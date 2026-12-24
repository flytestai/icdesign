#!/usr/bin/env python3
"""
IC 后端学院 · 后端服务
- 静态站点托管（web/）
- 课程目录 API
- 学习进度同步（匿名设备 ID）
- 课后笔记
- 用户注册 / 登录 / 管理员审核（未通过审核不能看课程内容）
"""
import base64
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import random
import sqlite3
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from urllib.parse import quote
from contextlib import closing
from pathlib import Path
from typing import List, Optional, Dict
from uuid import UUID

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

try:
    from PIL import Image
except ImportError:          # 服务器没装 Pillow 时图片压缩自动降级为原样存储
    Image = None

BASE = Path(os.environ.get("ICL_BASE", Path(__file__).resolve().parent))
WEB = BASE / "web"
DATA = BASE / "data"
DB = DATA / "app.db"
# 管理员上传/替换图片的持久目录：全量部署会原子切换 web/，存这里不受影响
MIRROR = DATA / "fig_mirror"
VERSION = "1.2.0"

DATA.mkdir(exist_ok=True)

app = FastAPI(title="IC 后端学院 API", version=VERSION, docs_url="/api/docs", openapi_url="/api/openapi.json")
app.add_middleware(GZipMiddleware, minimum_size=1024)


@app.middleware("http")
async def no_cache_html(request: Request, call_next):
    """HTML 页面一律 no-cache：页面逻辑都在 HTML 里改（内嵌样式/脚本），
    被 Heuristic 缓存住就会出现「改了看不见」。资源文件带 ?v=指纹，
    不受影响；该头只对 text/html 生效。"""
    resp = await call_next(request)
    if resp.headers.get("content-type", "").startswith("text/html"):
        resp.headers["Cache-Control"] = "no-cache"
    return resp


UID_RE = re.compile(r"^[A-Za-z0-9_\-]{4,40}$")
KEY_RE = re.compile(r"^[A-Za-z0-9_\-]{1,48}$")
PHONE_RE = re.compile(r"^1[3-9]\d{9}$")

SESSION_COOKIE = "ic_session"
# 设备认领令牌的派生密钥（首次启动随机生成并落盘，重启后保持稳定）
def _load_claim_key() -> bytes:
    p = DB.parent / ".claim_key"
    try:
        if p.exists():
            return p.read_bytes()
        k = secrets.token_bytes(32)
        p.write_bytes(k)
        try:
            os.chmod(p, 0o600)
        except Exception:
            pass
        return k
    except Exception:
        return b"ic-academy-claim-fallback-key"


CLAIM_KEY = _load_claim_key()
SESSION_TTL = 7 * 24 * 3600  # 7 天

# 管理员内置账号
ADMIN_ACCOUNT = "weizhen"
ADMIN_NAME = "魏振"
ADMIN_PASSWORD = "wz729729"
ADMIN_PHONE = "19919930729"


def db():
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), 120_000
    ).hex()


def init_db():
    with closing(db()) as c:
        c.execute("""CREATE TABLE IF NOT EXISTS progress(
            uid TEXT NOT NULL, lesson TEXT NOT NULL, chapter TEXT NOT NULL,
            done INTEGER NOT NULL DEFAULT 1, ts INTEGER NOT NULL,
            PRIMARY KEY(uid, lesson, chapter))""")
        c.execute("""CREATE TABLE IF NOT EXISTS notes(
            uid TEXT NOT NULL, lesson TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL,
            PRIMARY KEY(uid, lesson))""")
        c.execute("""CREATE TABLE IF NOT EXISTS users(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            account TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL DEFAULT '',
            pw_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            status TEXT NOT NULL DEFAULT 'pending',
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL)""")
        c.execute("""CREATE TABLE IF NOT EXISTS sessions(
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires INTEGER NOT NULL)""")
        c.execute("""CREATE TABLE IF NOT EXISTS section_overrides(
            lesson TEXT NOT NULL, chapter TEXT NOT NULL,
            title TEXT, body TEXT, updated_at INTEGER NOT NULL,
            PRIMARY KEY(lesson, chapter))""")
        c.execute("""CREATE TABLE IF NOT EXISTS ai_settings(
            user_id INTEGER PRIMARY KEY,
            provider TEXT NOT NULL DEFAULT 'openai',
            base_url TEXT NOT NULL,
            api_key TEXT NOT NULL,
            model TEXT NOT NULL,
            updated_at INTEGER NOT NULL)""")
        c.execute("""CREATE TABLE IF NOT EXISTS ai_notes(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            lesson TEXT NOT NULL DEFAULT '',
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            ts INTEGER NOT NULL)""")
        c.execute("""CREATE TABLE IF NOT EXISTS ai_chats(
            user_id INTEGER NOT NULL,
            lesson TEXT NOT NULL,
            messages TEXT NOT NULL,
            digest TEXT NOT NULL DEFAULT '',
            updated_at INTEGER NOT NULL,
            PRIMARY KEY(user_id, lesson))""")
        c.execute("""CREATE TABLE IF NOT EXISTS study_time(
            user_id INTEGER NOT NULL,
            lesson TEXT NOT NULL DEFAULT '',
            seconds INTEGER NOT NULL DEFAULT 0,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY(user_id, lesson))""")
        c.execute("""CREATE TABLE IF NOT EXISTS study_time_ch(
            user_id INTEGER NOT NULL,
            lesson TEXT NOT NULL DEFAULT '',
            chapter TEXT NOT NULL DEFAULT '',
            seconds INTEGER NOT NULL DEFAULT 0,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY(user_id, lesson, chapter))""")
        c.execute("""CREATE TABLE IF NOT EXISTS study_time_receipts(
            user_id INTEGER NOT NULL,
            batch_id TEXT NOT NULL,
            ts INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, batch_id)) WITHOUT ROWID""")
        # 按天累计的学习时长。study_time 只有「累计总数 + 最后更新时间」，
        # 无法反推某一天学了多少：同一门课昨天 1000s、今天 500s，表里只有
        # 1500s 和今天的 ts。排行榜要显示「当日：XX小时XX分钟」，就必须
        # 有按日聚合的地方。day 用本地日期 YYYY-MM-DD（学生看的是自己的日子，
        # 不是 UTC 日期）。
        c.execute("""CREATE TABLE IF NOT EXISTS study_time_day(
            user_id INTEGER NOT NULL,
            day TEXT NOT NULL,
            seconds INTEGER NOT NULL DEFAULT 0,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY(user_id, day)) WITHOUT ROWID""")
        c.execute("""CREATE TABLE IF NOT EXISTS user_uids(
            user_id INTEGER NOT NULL,
            uid TEXT NOT NULL,
            ts INTEGER NOT NULL,
            PRIMARY KEY(user_id, uid))""")
        # 老库的回执表没有 ts 列（早期只用来去重，不关心时间），这里补上，
        # 供定期清理使用；已有数据填当前时间，避免被判成过期。
        cols = {r[1] for r in c.execute("PRAGMA table_info(study_time_receipts)").fetchall()}
        if "ts" not in cols:
            c.execute("ALTER TABLE study_time_receipts ADD COLUMN ts INTEGER NOT NULL DEFAULT 0")
            c.execute("UPDATE study_time_receipts SET ts=? WHERE ts=0", (int(time.time()),))
        c.execute("""CREATE TABLE IF NOT EXISTS quiz_stats(
            user_id INTEGER PRIMARY KEY,
            answered INTEGER NOT NULL DEFAULT 0,
            correct INTEGER NOT NULL DEFAULT 0,
            exam_passed INTEGER NOT NULL DEFAULT 0,
            best_exam INTEGER NOT NULL DEFAULT 0,
            updated_at INTEGER NOT NULL)""")
        # 3D 课逐题错题记录：right_at=0 表示「还没做对」，做对后写时间戳即为移出。
        # quiz_stats 只存聚合数，答错哪一题、错在哪个知识点无处可查，这张表补这个洞。
        c.execute("""CREATE TABLE IF NOT EXISTS quiz_wrong(
            user_id INTEGER NOT NULL,
            course TEXT NOT NULL,
            qid TEXT NOT NULL,
            stem TEXT NOT NULL DEFAULT '',
            section TEXT NOT NULL DEFAULT '',
            tries INTEGER NOT NULL DEFAULT 0,
            wrong_at INTEGER NOT NULL DEFAULT 0,
            right_at INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, course, qid)) WITHOUT ROWID""")
        c.execute("""CREATE TABLE IF NOT EXISTS progress_u(
            user_id INTEGER NOT NULL, lesson TEXT NOT NULL, chapter TEXT NOT NULL,
            done INTEGER NOT NULL DEFAULT 1, ts INTEGER NOT NULL,
            PRIMARY KEY(user_id, lesson, chapter))""")
        # 课内阅读位置（进度条百分比）：返回首页前写入，跨设备续学依据
        c.execute("""CREATE TABLE IF NOT EXISTS read_pos(
            user_id INTEGER NOT NULL, lesson TEXT NOT NULL, chapter TEXT NOT NULL,
            pct REAL NOT NULL DEFAULT 0, ts INTEGER NOT NULL,
            PRIMARY KEY(user_id, lesson))""")
        c.execute("""CREATE TABLE IF NOT EXISTS notes_u(
            user_id INTEGER NOT NULL, lesson TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL,
            PRIMARY KEY(user_id, lesson))""")
        c.execute("CREATE INDEX IF NOT EXISTS idx_progress_u_user ON progress_u(user_id)")
        c.execute("CREATE INDEX IF NOT EXISTS idx_progress_uid ON progress(uid)")
        c.execute("CREATE INDEX IF NOT EXISTS idx_progress_lesson ON progress(lesson)")
        c.execute("CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)")
        # 种子管理员
        now = int(time.time())
        cur = c.execute("SELECT id FROM users WHERE account=?", (ADMIN_ACCOUNT,))
        if not cur.fetchone():
            salt = secrets.token_hex(16)
            c.execute(
                "INSERT INTO users(name,account,phone,pw_hash,salt,role,status,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?)",
                ("魏振", ADMIN_ACCOUNT, ADMIN_PHONE, hash_password(ADMIN_PASSWORD, salt), salt,
                 "admin", "approved", now, now))
        else:
            # 已有管理员但手机号为空时补录
            c.execute("UPDATE users SET phone=?, updated_at=? WHERE account=? AND (phone='' OR phone IS NULL)",
                      (ADMIN_PHONE, now, ADMIN_ACCOUNT))
            # 管理员显示名统一为「魏振」（旧库里是「管理员」）
            c.execute("UPDATE users SET name=?, updated_at=? WHERE account=? AND name<>?",
                      (ADMIN_NAME, now, ADMIN_ACCOUNT, ADMIN_NAME))
        # 清理过期会话
        c.execute("DELETE FROM sessions WHERE expires < ?", (now,))
        # 一次性迁移：旧的设备 uid 数据 → 按账号存储（仅迁移已能判定归属的部分）
        has_links = c.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='user_uids'").fetchone()[0]
        if has_links:
            c.execute(
                "INSERT OR IGNORE INTO progress_u(user_id,lesson,chapter,done,ts) "
                "SELECT l.user_id, p.lesson, p.chapter, p.done, p.ts "
                "FROM progress p JOIN user_uids l ON l.uid=p.uid WHERE p.done=1")
            c.execute(
                "INSERT OR IGNORE INTO notes_u(user_id,lesson,body,ts) "
                "SELECT l.user_id, n.lesson, n.body, n.ts "
                "FROM notes n JOIN user_uids l ON l.uid=n.uid")
        c.commit()


init_db()


def check_uid(uid: str):
    if not UID_RE.match(uid or ""):
        raise HTTPException(status_code=400, detail="invalid uid")


# ================================================================ 认证
class RegisterIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=20)
    phone: str = Field(..., max_length=16)
    password: str = Field(..., min_length=6, max_length=64)


class LoginIn(BaseModel):
    account: str = Field(..., max_length=32)
    password: str = Field(..., max_length=64)


class ReviewIn(BaseModel):
    uid: int
    action: str  # approve / reject / reset / delete


class RenameIn(BaseModel):
    uid: int
    name: str = Field(..., max_length=24)


def current_user(request: Request) -> Optional[sqlite3.Row]:
    token = request.cookies.get(SESSION_COOKIE, "")
    if not token or not re.match(r"^[a-f0-9]{64}$", token):
        return None
    with closing(db()) as c:
        row = c.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id "
            "WHERE s.token=? AND s.expires>?",
            (token, int(time.time())),
        ).fetchone()
    return row


def start_session(response, user_id: int):
    token = secrets.token_hex(32)
    exp = int(time.time()) + SESSION_TTL
    with closing(db()) as c:
        c.execute("DELETE FROM sessions WHERE user_id=? OR expires<?", (user_id, int(time.time())))
        c.execute("INSERT INTO sessions(token,user_id,expires) VALUES(?,?,?)", (token, user_id, exp))
        c.commit()
    response.set_cookie(
        SESSION_COOKIE, token, max_age=SESSION_TTL, path="/",
        httponly=True, samesite="lax",
    )


def user_public(u: sqlite3.Row) -> dict:
    return {
        "id": u["id"], "name": u["name"], "account": u["account"],
        "phone": u["phone"], "role": u["role"], "status": u["status"],
        "created_at": u["created_at"],
    }


@app.post("/api/auth/register")
def auth_register(r: RegisterIn):
    name = r.name.strip()
    phone = r.phone.strip()
    if not PHONE_RE.match(phone):
        raise HTTPException(400, "手机号格式不正确（仅支持中国大陆手机号）")
    if r.password != r.password.strip() or " " in r.password:
        raise HTTPException(400, "密码不能包含空格")
    now = int(time.time())
    salt = secrets.token_hex(16)
    with closing(db()) as c:
        if c.execute("SELECT id FROM users WHERE account=?", (phone,)).fetchone():
            raise HTTPException(400, "该手机号已注册，请直接登录或等待审核")
        c.execute(
            "INSERT INTO users(name,account,phone,pw_hash,salt,role,status,created_at,updated_at) "
            "VALUES(?,?,?,?,?,'user','pending',?,?)",
            (name, phone, phone, hash_password(r.password, salt), salt, now, now))
        c.commit()
    return {"ok": True, "message": "注册成功，请等待管理员审核通过后再登录使用"}


@app.post("/api/auth/login")
def auth_login(r: LoginIn, request: Request, response: Response):
    account = r.account.strip()
    with closing(db()) as c:
        # 账号或手机号均可登录（精确账号命中优先）
        u = c.execute(
            "SELECT * FROM users WHERE account=? OR phone=? "
            "ORDER BY CASE WHEN account=? THEN 0 ELSE 1 END",
            (account, account, account),
        ).fetchone()
    if not u:
        raise HTTPException(401, "账号不存在（请使用注册的手机号登录）")
    if hash_password(r.password, u["salt"]) != u["pw_hash"]:
        raise HTTPException(401, "密码不正确")
    start_session(response, u["id"])
    return {"ok": True, "status": u["status"], "role": u["role"], "name": u["name"]}


@app.post("/api/auth/logout")
def auth_logout(request: Request):
    token = request.cookies.get(SESSION_COOKIE, "")
    if re.match(r"^[a-f0-9]{64}$", token):
        with closing(db()) as c:
            c.execute("DELETE FROM sessions WHERE token=?", (token,))
            c.commit()
    resp = JSONResponse({"ok": True})
    resp.delete_cookie(SESSION_COOKIE, path="/")
    return resp


@app.get("/api/auth/me")
def auth_me(request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    return user_public(u)


# ================================================================ 管理员
def require_admin(request: Request) -> sqlite3.Row:
    u = current_user(request)
    if not u or u["role"] != "admin":
        raise HTTPException(403, "需要管理员权限")
    return u


@app.get("/api/admin/users")
def admin_users(request: Request):
    require_admin(request)
    with closing(db()) as c:
        rows = c.execute(
            "SELECT * FROM users ORDER BY "
            "CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, "
            "role='admin' DESC, created_at DESC").fetchall()
    return {"users": [user_public(r) for r in rows]}


@app.post("/api/admin/rename")
def admin_rename(r: RenameIn, request: Request):
    """管理员修改指定用户的显示名（account/密码不变）。"""
    require_admin(request)
    name = r.name.strip()
    if not name or len(name) > 24:
        raise HTTPException(400, "名字需为 1~24 个字符")
    with closing(db()) as c:
        row = c.execute("SELECT id,name FROM users WHERE id=?", (r.uid,)).fetchone()
        if not row:
            raise HTTPException(404, "用户不存在")
        c.execute("UPDATE users SET name=?, updated_at=? WHERE id=?",
                  (name, int(time.time()), r.uid))
        c.commit()
    return {"ok": True, "uid": r.uid, "old": row["name"], "name": name}


@app.post("/api/admin/review")
def admin_review(r: ReviewIn, request: Request):
    admin = require_admin(request)
    with closing(db()) as c:
        row = c.execute("SELECT * FROM users WHERE id=?", (r.uid,)).fetchone()
        if not row:
            raise HTTPException(404, "用户不存在")
        if row["role"] == "admin":
            raise HTTPException(400, "不能对管理员账号执行该操作")
        if r.action == "approve":
            status = "approved"
        elif r.action == "reject":
            status = "rejected"
        elif r.action == "reset":
            status = "pending"
        elif r.action == "delete":
            c.execute("DELETE FROM sessions WHERE user_id=?", (r.uid,))
            c.execute("DELETE FROM users WHERE id=?", (r.uid,))
            c.commit()
            return {"ok": True, "deleted": r.uid}
        else:
            raise HTTPException(400, "未知操作")
        c.execute("UPDATE users SET status=?, updated_at=? WHERE id=?",
                  (status, int(time.time()), r.uid))
        if status != "approved":
            c.execute("DELETE FROM sessions WHERE user_id=?", (r.uid,))
        c.commit()
    return {"ok": True, "uid": r.uid, "status": status, "by": admin["name"]}


# ================================================================ 管理员·课程内容编辑
# 设计：课程页是构建产物，编辑走"覆盖层"——管理员改的内容存进 section_overrides，
# lesson_page 出页时动态注入覆盖，所有人立即看到；重建/重新部署不会丢覆盖。
CH_RE = re.compile(r"^[\w-]{1,64}$")
FIG_RE = re.compile(r"^fig/[\w][\w\-./ ]*$")
FIG_EXT_OK = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
MAX_SECTION_HTML = 300_000
MAX_FIG_BYTES = 12 * 1024 * 1024


class SectionIn(BaseModel):
    title: Optional[str] = Field(None, max_length=200)
    body: Optional[str] = None


@app.get("/api/admin/sections/{lesson}")
def admin_get_sections(lesson: str, request: Request):
    require_admin(request)
    if not KEY_RE.match(lesson):
        raise HTTPException(400, "invalid lesson")
    with closing(db()) as c:
        rows = c.execute(
            "SELECT chapter,title,body,updated_at FROM section_overrides WHERE lesson=?",
            (lesson,)).fetchall()
    return {"overrides": {r["chapter"]: {"title": r["title"], "body": r["body"], "ts": r["updated_at"]}
                          for r in rows}}


@app.post("/api/admin/section/{lesson}/{chapter}")
def admin_set_section(lesson: str, chapter: str, r: SectionIn, request: Request):
    require_admin(request)
    if not KEY_RE.match(lesson) or not CH_RE.match(chapter):
        raise HTTPException(400, "invalid lesson/chapter")
    if not (WEB / "lesson" / lesson / "index.html").exists():
        raise HTTPException(404, "lesson not found")
    body = r.body
    n_conv = 0
    if body is not None:
        # 兜底：正文里任何外链/base64 图片一律转存到服务器本机，杜绝超链接引用
        body, n_conv = _localize_images(lesson, chapter, body)
        # 兜底：旧版折叠标记（"点击看解释"小字/看答案按钮）已改为默认展开，统一清掉
        body = re.sub(r'<i class="term-ico"[^>]*>[^<]*</i>', "", body)
        body = re.sub(r'<button class="q-show"[^>]*>[^<]*</button>', "", body)
    if body is not None and len(body) > MAX_SECTION_HTML:
        raise HTTPException(400, "小节内容过大（上限 30 万字符）")
    # 标题清洗：历史版本的编辑按钮曾挂在 h2 里，保存的标题可能带"✏️ 编辑"尾巴
    title = (r.title or "").strip() or None
    if title:
        title = re.sub(r"\s*✏️?\s*编辑\s*$", "", title).strip() or None
        title = title.replace("✏️ 编辑", "").replace("✏️编辑", "").replace("✏️", "").strip() or None
    body = body if (body is not None and body.strip()) else None
    with closing(db()) as c:
        c.execute(
            """INSERT INTO section_overrides(lesson,chapter,title,body,updated_at) VALUES(?,?,?,?,?)
               ON CONFLICT(lesson,chapter) DO UPDATE
               SET title=excluded.title, body=excluded.body, updated_at=excluded.updated_at""",
            (lesson, chapter, title, body, int(time.time())))
        c.commit()
    return {"ok": True, "lesson": lesson, "chapter": chapter, "images_localized": n_conv}


@app.delete("/api/admin/section/{lesson}/{chapter}")
def admin_del_section(lesson: str, chapter: str, request: Request):
    require_admin(request)
    if not KEY_RE.match(lesson) or not CH_RE.match(chapter):
        raise HTTPException(400, "invalid lesson/chapter")
    with closing(db()) as c:
        c.execute("DELETE FROM section_overrides WHERE lesson=? AND chapter=?", (lesson, chapter))
        c.commit()
    return {"ok": True}


@app.post("/api/admin/fig")
async def admin_fig(request: Request):
    """替换/新增 web/fig/ 下的图片：路径放 query（?path=fig/xxx.png），body 为图片原始字节。
    同名覆写 → 页面引用不变，/fig/ 本就是 no-cache，保存后刷新即见。"""
    require_admin(request)
    rel = request.query_params.get("path", "").strip().lstrip("/")
    if ".." in rel or not FIG_RE.match(rel):
        raise HTTPException(400, "非法图片路径")
    ext = os.path.splitext(rel)[1].lower()
    if ext not in FIG_EXT_OK:
        raise HTTPException(400, "不支持的图片格式（png/jpg/jpeg/webp/svg）")
    data = await request.body()
    if not data:
        raise HTTPException(400, "图片内容为空")
    if len(data) > MAX_FIG_BYTES:
        raise HTTPException(400, "图片超过 12MB")
    sub = rel[4:]                                   # 去掉 fig/ 前缀
    if ".." in sub:
        raise HTTPException(400, "非法图片路径")
    if sub.startswith("custom/"):
        # 粘贴/转存的新图 → 持久镜像（部署不受影响）
        target = MIRROR / sub
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    else:
        # 替换构建产物里的同名图：写 web（当前立即可见）+ 持久镜像（部署后仍生效）
        target = WEB / rel
        fig_root = os.path.realpath(WEB / "fig")
        real = os.path.realpath(target)
        if not real.startswith(fig_root + os.sep):
            raise HTTPException(400, "路径必须位于 fig/ 目录下")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        mtarget = MIRROR / sub
        mtarget.parent.mkdir(parents=True, exist_ok=True)
        mtarget.write_bytes(data)
    return {"ok": True, "path": rel, "size": len(data)}


# ---- 粘贴图片一律转存到服务器本机（杜绝外链/base64 引用） ----
PRIV_HOST_RE = re.compile(
    r"^(localhost|127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|\[::1)\S*$", re.I)
IMG_SRC_ATTR_RE = re.compile(r'(<img\b[^>]*?\bsrc=")([^"]+)(")', re.I)
CT_EXT = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg"}

# 图片压缩：默认关闭，保留原始画质。
# 课程配图（尤其 Innovus 界面截图和小字表格）一旦转 WebP + 有损压缩，
# 小字和表格线会发糊，用户明确要求「不要压缩画质」。
# 若将来要恢复压缩，把 COMPRESS_ENABLE 置 True 即可，下面的实现仍保留。
COMPRESS_ENABLE = False
MAX_IMG_W = 1400
COMPRESS_Q = 82


def _compress_image(data: bytes, ext: str) -> tuple:
    """默认原样返回，不做任何压缩（见 COMPRESS_ENABLE）。

    保留原实现：需要时打开开关即可恢复「PNG/大图 → WebP、宽上限 1400px」。
    """
    if not COMPRESS_ENABLE:
        return data, ext
    if ext == "svg" or Image is None:
        return data, ext
    try:
        im = Image.open(io.BytesIO(data))
        # 已经足够小且不是臃肿的 PNG → 原样
        if ext in ("jpg", "jpeg", "webp") and im.width <= MAX_IMG_W and len(data) < 300_000:
            return data, ext
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(im, mask=im.split()[-1])
            im = bg
        elif im.mode != "RGB":
            im = im.convert("RGB")
        if im.width > MAX_IMG_W:
            im = im.resize((MAX_IMG_W, round(im.height * MAX_IMG_W / im.width)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=COMPRESS_Q, method=6)
        out = buf.getvalue()
        if len(out) < len(data):
            return out, "webp"
        return data, ext
    except Exception:
        return data, ext


def _store_fig(data: bytes, ext: str, prefix: str = "paste") -> str:
    """压缩后按内容哈希落盘到持久镜像 fig_mirror/custom/（部署切换 web 不受影响）。
    重复图片自动复用同一文件。返回相对路径 fig/custom/xxx。"""
    data, ext = _compress_image(data, ext)
    h = hashlib.sha1(data).hexdigest()[:12]
    name = "%s-%s.%s" % (prefix, h, ext)
    target = MIRROR / "custom" / name
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.exists():
        target.write_bytes(data)
    return "fig/custom/" + name


def _fetch_ext_image(url: str) -> tuple:
    """下载外链图片，返回 (bytes, ext)。失败抛异常。"""
    host = urllib.parse.urlparse(url).hostname or ""
    if not host or PRIV_HOST_RE.match(host):
        raise ValueError("不允许的地址")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (icacademy-admin)"})
    with urllib.request.urlopen(req, timeout=12) as r:
        data = r.read(MAX_FIG_BYTES + 1)
        ct = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
    if not data or len(data) > MAX_FIG_BYTES:
        raise ValueError("图片为空或超过 12MB")
    if ct and ct in CT_EXT:
        ext = CT_EXT[ct]
    else:
        ext = os.path.splitext(urllib.parse.urlparse(url).path)[1].lower().lstrip(".")
        if ext not in FIG_EXT_OK:
            raise ValueError("不是可识别的图片格式")
    return data, ext


def _localize_images(lesson: str, chapter: str, body: str) -> tuple:
    """把 body 里 <img src="http外链/data:base64"> 转存本机并替换。返回 (新body, 转换张数)。"""
    prefix = "%s-%s" % (lesson, chapter)
    cache = {}
    converted = 0

    def repl(m):
        nonlocal converted
        src = m.group(2)
        if src.startswith("/") or src.startswith("fig/"):
            return m.group(0)                      # 已是站内引用
        if src in cache:
            return m.group(1) + cache[src] + m.group(3)
        new_src = None
        try:
            if src.startswith("data:image/"):
                head, b64 = src.split(",", 1)
                mm = re.search(r"data:image/([a-z0-9+]+)", head, re.I)
                ext = {"jpeg": "jpg", "svg+xml": "svg"}.get(
                    (mm.group(1).lower() if mm else "png"),
                    (mm.group(1).lower() if mm else "png"))
                data = base64.b64decode(b64, validate=False)
                if data and len(data) <= MAX_FIG_BYTES:
                    new_src = _store_fig(data, ext, prefix)
            elif re.match(r"^https?://", src, re.I):
                data, ext = _fetch_ext_image(src)
                new_src = _store_fig(data, ext, prefix)
        except Exception:
            new_src = None
        if new_src:
            cache[src] = new_src
            converted += 1
            return m.group(1) + new_src + m.group(3)
        return m.group(0)                          # 转存失败保留原样

    return IMG_SRC_ATTR_RE.sub(repl, body), converted


class FigFetchIn(BaseModel):
    url: str = Field(..., max_length=2000)


@app.post("/api/admin/fig-fetch")
def admin_fig_fetch(r: FigFetchIn, request: Request):
    """按 URL 抓取外链图片并存到服务器 fig/custom/，返回本地路径（编辑器粘贴外链图时用）。"""
    require_admin(request)
    url = r.url.strip()
    try:
        data, ext = _fetch_ext_image(url)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(400, "下载失败：%s" % str(e)[:80])
    rel = _store_fig(data, ext, "paste")
    return {"ok": True, "path": rel}


# ================================================================ AI 浮窗助教
# 每个用户配置自己的 AI 接口（OpenAI 兼容或 Anthropic），聊天由服务端代理转发：
# 浏览器不接触 API Key、也没有跨域问题；课程页自动附带课程上下文。
AI_PROVIDERS = {
    "openai": {"name": "OpenAI 兼容", "base": "https://api.openai.com/v1", "model": "gpt-4o-mini"},
    "anthropic": {"name": "Anthropic Claude", "base": "https://api.anthropic.com", "model": "claude-sonnet-4-20250514"},
}


class AISettingsIn(BaseModel):
    provider: str = Field("openai", max_length=24)
    base_url: str = Field(..., max_length=300)
    api_key: str = Field("", max_length=300)
    model: str = Field(..., max_length=120)


class AIModelsIn(BaseModel):
    provider: str = Field("openai", max_length=24)
    base_url: str = Field(..., max_length=300)
    api_key: str = Field("", max_length=300)


class AIChatIn(BaseModel):
    messages: List[dict] = Field(..., max_length=40)
    lesson: Optional[str] = None
    digest: Optional[str] = Field(None, max_length=2000)   # 早期对话压缩摘要


class AIChatSaveIn(BaseModel):
    """保存某节课的对话（按用户 + 课程隔离持久化）。"""
    lesson: str = Field("", max_length=64)
    messages: List[dict] = Field(default_factory=list, max_length=200)


# 上下文压缩阈值：超过就保留摘要 + 最近若干轮
CHAT_KEEP_TURNS = 12          # 压缩后保留的最近消息条数（约 6 轮）
CHAT_MSG_MAX = 200            # 单课最多存多少条消息


def _ai_settings_of(user_id: int) -> Optional[sqlite3.Row]:
    with closing(db()) as c:
        return c.execute("SELECT * FROM ai_settings WHERE user_id=?", (user_id,)).fetchone()


def _safe_ai_host(base_url: str) -> str:
    """SSRF 防护：AI 接口地址不允许指向内网。本地测试可用 ICL_ALLOW_PRIVATE_AI=1 放开。"""
    host = urllib.parse.urlparse(base_url).hostname or ""
    if not host:
        raise HTTPException(400, "接口地址无效")
    if PRIV_HOST_RE.match(host) and not os.environ.get("ICL_ALLOW_PRIVATE_AI"):
        raise HTTPException(400, "接口地址不允许指向内网/本机")
    return host


@app.get("/api/ai/settings")
def ai_get_settings(request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    row = _ai_settings_of(u["id"])
    if not row:
        return {"configured": False, "providers": AI_PROVIDERS}
    key = row["api_key"]
    return {
        "configured": True, "provider": row["provider"], "base_url": row["base_url"],
        "model": row["model"],
        "api_key_masked": (key[:4] + "****" + key[-4:]) if len(key) > 8 else "****",
        "providers": AI_PROVIDERS,
    }


@app.post("/api/ai/settings")
def ai_set_settings(r: AISettingsIn, request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if r.provider not in ("openai", "anthropic"):
        raise HTTPException(400, "provider 仅支持 openai / anthropic")
    base = r.base_url.strip().rstrip("/")
    if not re.match(r"^https?://", base, re.I):
        raise HTTPException(400, "接口地址必须以 http(s):// 开头")
    _safe_ai_host(base)
    model = r.model.strip()
    if not model:
        raise HTTPException(400, "请填写模型名称")
    key = r.api_key.strip()
    old = _ai_settings_of(u["id"])
    if not key and old:                      # 不填 key 表示沿用旧 key
        key = old["api_key"]
    if not key:
        raise HTTPException(400, "请填写 API Key")
    now = int(time.time())
    with closing(db()) as c:
        c.execute(
            """INSERT INTO ai_settings(user_id,provider,base_url,api_key,model,updated_at)
               VALUES(?,?,?,?,?,?)
               ON CONFLICT(user_id) DO UPDATE SET provider=excluded.provider,
               base_url=excluded.base_url, api_key=excluded.api_key,
               model=excluded.model, updated_at=excluded.updated_at""",
            (u["id"], r.provider, base, key, model, now))
        c.commit()
    return {"ok": True}


@app.delete("/api/ai/settings")
def ai_del_settings(request: Request):
    """删除当前用户的大模型配置。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        cur = c.execute("DELETE FROM ai_settings WHERE user_id=?", (u["id"],))
        c.commit()
    return {"ok": True, "deleted": cur.rowcount}


@app.post("/api/ai/models")
def ai_models(r: AIModelsIn, request: Request):
    """代理拉取厂商模型列表：OpenAI 兼容走 GET {base}/models，Anthropic 走 GET {base}/v1/models。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if r.provider not in ("openai", "anthropic"):
        raise HTTPException(400, "provider 仅支持 openai / anthropic")
    base = r.base_url.strip().rstrip("/")
    if not re.match(r"^https?://", base, re.I):
        raise HTTPException(400, "接口地址必须以 http(s):// 开头")
    _safe_ai_host(base)
    key = r.api_key.strip()
    if not key:
        old = _ai_settings_of(u["id"])
        if old:
            key = old["api_key"]             # key 留空时沿用已保存的 key
    if not key:
        raise HTTPException(400, "请先填写 API Key")
    if r.provider == "anthropic":
        url = re.sub(r"/v1/?$", "", base) + "/v1/models"
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    else:
        url = base + "/models"
        headers = {"Authorization": "Bearer " + key}
    headers["User-Agent"] = "icacademy/1.2"
    try:
        req = urllib.request.Request(url, headers=headers, method="GET")
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8", "ignore"))
    except urllib.error.HTTPError as e:
        try:
            msg = (e.read().decode("utf-8", "ignore") or "").strip()[:200]
        except Exception:
            msg = str(e.reason or "")
        raise HTTPException(502, "拉取模型列表失败 HTTP %s：%s" % (e.code, msg))
    except Exception as e:
        raise HTTPException(502, "拉取模型列表失败：%s" % str(e)[:120])
    ids = []
    for it in (data.get("data") or data.get("models") or []):
        mid = (it.get("id") or it.get("name")) if isinstance(it, dict) else str(it)
        if mid:
            ids.append(str(mid))
    ids = sorted(set(ids))
    if not ids:
        raise HTTPException(502, "接口返回了空模型列表，请确认地址和 Key 是否正确")
    return {"models": ids}


class AINoteIn(BaseModel):
    question: str = Field(..., max_length=4000)
    answer: str = Field(..., max_length=12000)
    lesson: str = Field("", max_length=64)


@app.post("/api/ai/notes")
def ai_note_add(r: AINoteIn, request: Request):
    """保存一条 AI 问答为笔记。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    lesson = r.lesson.strip()
    if lesson and not KEY_RE.match(lesson):
        lesson = ""
    q = r.question.strip()
    a = r.answer.strip()
    if not q or not a:
        raise HTTPException(400, "问答内容为空")
    now = int(time.time())
    with closing(db()) as c:
        cur = c.execute(
            "INSERT INTO ai_notes(user_id,lesson,question,answer,ts) VALUES(?,?,?,?,?)",
            (u["id"], lesson, q[:4000], a[:12000], now))
        c.commit()
    return {"ok": True, "id": cur.lastrowid}


@app.get("/api/ai/notes")
def ai_note_list(request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        rows = c.execute(
            "SELECT id,lesson,question,answer,ts FROM ai_notes WHERE user_id=? "
            "ORDER BY id DESC LIMIT 200", (u["id"],)).fetchall()
    return {"notes": [
        {"id": r["id"], "lesson": r["lesson"], "question": r["question"],
         "answer": r["answer"], "ts": r["ts"]} for r in rows]}


@app.delete("/api/ai/notes/{note_id}")
def ai_note_del(note_id: int, request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        cur = c.execute("DELETE FROM ai_notes WHERE id=? AND user_id=?", (note_id, u["id"]))
        c.commit()
    if cur.rowcount == 0:
        raise HTTPException(404, "笔记不存在")
    return {"ok": True}


class QuizStatIn(BaseModel):
    answered: int = Field(0, ge=0, le=100000)   # 累计答过多少题（去重后的题数）
    correct: int = Field(0, ge=0, le=100000)    # 其中答对多少
    exam_passed: int = Field(0, ge=0, le=100)   # 通过验收的阶段数
    best_exam: int = Field(0, ge=0, le=100)     # 验收最高分


@app.post("/api/quiz-stats")
def quiz_stats_save(r: QuizStatIn, request: Request):
    """刷题进度上报（题数只增不减，避免清本地存储后倒退）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    now = int(time.time())
    with closing(db()) as c:
        old = c.execute("SELECT answered,correct,exam_passed,best_exam FROM quiz_stats WHERE user_id=?",
                        (u["id"],)).fetchone()
        if old:
            answered = max(old["answered"], r.answered)
            correct = min(answered, max(old["correct"], r.correct))
            exam_passed = max(old["exam_passed"], r.exam_passed)
            best_exam = max(old["best_exam"], r.best_exam)
        else:
            answered, correct = r.answered, min(r.answered, r.correct)
            exam_passed, best_exam = r.exam_passed, r.best_exam
        c.execute(
            "INSERT INTO quiz_stats(user_id,answered,correct,exam_passed,best_exam,updated_at) "
            "VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET answered=excluded.answered, "
            "correct=excluded.correct, exam_passed=excluded.exam_passed, "
            "best_exam=excluded.best_exam, updated_at=excluded.updated_at",
            (u["id"], answered, correct, exam_passed, best_exam, now))
        c.commit()
    return {"ok": True, "answered": answered, "correct": correct,
            "exam_passed": exam_passed, "best_exam": best_exam}


@app.get("/api/quiz-stats")
def quiz_stats_get(request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        r = c.execute("SELECT * FROM quiz_stats WHERE user_id=?", (u["id"],)).fetchone()
    if not r:
        return {"answered": 0, "correct": 0, "exam_passed": 0, "best_exam": 0}
    return {"answered": r["answered"], "correct": r["correct"],
            "exam_passed": r["exam_passed"], "best_exam": r["best_exam"]}


# 3D 课件目录（与 tools/build.py 的 TEACHING3D_COURSES 对应）。
# 这里再写一份是为了校验入参：不接受任意 course 值被写进库。
QUIZ_COURSES = ("synthesis", "floorplan", "powerplan", "placement", "dft", "cts",
                "routing", "sta", "power", "signoff")
QUIZ_QID_RE = re.compile(r"^q\d{1,3}$")


class QuizWrongIn(BaseModel):
    course: str = Field(..., max_length=32)
    qid: str = Field(..., max_length=8)          # 题号形如 q3，按题序稳定
    ok: bool                                      # 这次作答是否正确
    stem: str = Field("", max_length=200)         # 题干摘要，错题本里不用再回页面找
    section: str = Field("", max_length=64)       # 回看锚点（s-xxx）


@app.post("/api/quiz-wrong")
def quiz_wrong_answer(r: QuizWrongIn, request: Request):
    """记一次 3D 课自测作答。

    答错：写入/更新这条记录，right_at 归零，表示「仍未掌握」。
    答对：只把它从错题里移出（写 right_at），不删除记录——保留做过几次、
          错在什么时候，后面要做「错题重练」和统计都靠这两个时间戳。
    """
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    course = (r.course or "").strip()
    qid = (r.qid or "").strip()
    if course not in QUIZ_COURSES:
        raise HTTPException(400, "unknown course")
    if not QUIZ_QID_RE.match(qid):
        raise HTTPException(400, "bad qid")
    user_id = u["id"]
    now = int(time.time())
    removed = False
    with closing(db()) as c, c:
        if r.ok:
            cur = c.execute(
                "UPDATE quiz_wrong SET right_at=?, tries=tries+1 "
                "WHERE user_id=? AND course=? AND qid=? AND right_at=0",
                (now, user_id, course, qid))
            removed = cur.rowcount > 0
        else:
            c.execute(
                "INSERT INTO quiz_wrong(user_id,course,qid,stem,section,tries,wrong_at,right_at) "
                "VALUES(?,?,?,?,?,1,?,0) ON CONFLICT(user_id,course,qid) DO UPDATE SET "
                "stem=excluded.stem, section=excluded.section, wrong_at=excluded.wrong_at, "
                "right_at=0, tries=quiz_wrong.tries+1",
                (user_id, course, qid, (r.stem or "")[:200], (r.section or "")[:64], now))
        total = c.execute(
            "SELECT COUNT(*) FROM quiz_wrong WHERE user_id=? AND right_at=0",
            (user_id,)).fetchone()[0]
    return {"ok": True, "removed": removed, "total": total}


@app.get("/api/quiz-wrong")
def quiz_wrong_list(request: Request, course: str = ""):
    """取仍没掌握的错题。course 为空则返回全部（供汇总页用）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    course = (course or "").strip()
    sql = ("SELECT course,qid,stem,section,tries,wrong_at FROM quiz_wrong "
           "WHERE user_id=? AND right_at=0")
    args = [u["id"]]
    if course:
        if course not in QUIZ_COURSES:
            raise HTTPException(400, "unknown course")
        sql += " AND course=?"
        args.append(course)
    sql += " ORDER BY wrong_at DESC"
    with closing(db()) as c:
        rows = c.execute(sql, args).fetchall()
    items = [{"course": r["course"], "qid": r["qid"], "stem": r["stem"],
              "section": r["section"], "tries": r["tries"], "wrong_at": r["wrong_at"]}
             for r in rows]
    return {"items": items, "total": len(items)}


PRACTICE_TIME_KEY = "_playground"

# 除课程页外，这些站内学习页也计入学习时长（前端 app.js 的 PAGE_STUDY 与此对应）。
# 键名形如 "_quiz"，避免与课程 id 冲突。
EXTRA_STUDY_PAGES = (
    PRACTICE_TIME_KEY,
    "_quiz", "_exam", "_glossary", "_abbr",
    "_cheatsheet", "_interview", "_search", "_progress", "_leaderboard",
    # 流程动画（跨域 iframe，前端对该页不做挂机判定）
    "_animation",
    # 完整 flow 实战（长篇技术推演）
    "_flow-lab",
    # 3D 互动教学（每个 3D 课件一页，键 = 页面 slug）
    "_3d/placement", "_3d/dft", "_3d/powerplan", "_3d/floorplan",
    "_3d/cts", "_3d/routing", "_3d/sta", "_3d/power", "_3d/signoff",
    "_3d/synthesis",
)


def _study_pages() -> tuple:
    return (*_lesson_catalog(), *EXTRA_STUDY_PAGES)


def _counted_study_keys() -> tuple:
    # 迁移前的总时长没有课程和日期明细，只计入累计值，不开放客户端上报。
    return (*_study_pages(), "_prior_study")


class StudyTimeIn(BaseModel):
    lesson: str = Field(..., max_length=64)
    # 正向计时单批 ≤60 秒；负向为挂机追减（客户端判 10 分钟无操作后，把已上报
    # 的最后窗口退回），上限 = 挂机窗口 600 秒 + 富余。
    seconds: int = Field(..., ge=-620, le=60)
    by_chapter: Dict[str, int] = Field(default_factory=dict)  # 章级秒数（防刷分校验用）
    # 必填：没有它就无法去重，同一次学习会被重复累加。
    batch_id: UUID


@app.post("/api/study-time")
def study_time_add(r: StudyTimeIn, request: Request):
    """累计学习页上报的有效学习时间。

    去重靠 (user_id, batch_id)：客户端对同一批数据重试时用同一个 batch_id，
    服务端只会入账一次。所以 batch_id 是必填，不提供「无 ID 也能加」的路径。
    """
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    lesson = (r.lesson or "").strip()
    user_id = u["id"]
    now = int(time.time())
    with closing(db()) as c, c:
        receipt = c.execute(
            "INSERT INTO study_time_receipts(user_id,batch_id,ts) VALUES(?,?,?) "
            "ON CONFLICT(user_id,batch_id) DO NOTHING",
            (user_id, str(r.batch_id), now))
        duplicate = receipt.rowcount == 0
        if not duplicate and lesson not in _study_pages():
            raise HTTPException(400, "unknown study page")
        added = 0 if duplicate else r.seconds
        day = time.strftime("%Y-%m-%d", time.localtime(now))
        if added > 0:
            c.execute(
                "INSERT INTO study_time(user_id,lesson,seconds,updated_at) VALUES(?,?,?,?) "
                "ON CONFLICT(user_id,lesson) DO UPDATE SET seconds=seconds+excluded.seconds, "
                "updated_at=excluded.updated_at",
                (user_id, lesson, added, now))
            # 同时按「本地日期」记一份日累计，供排行榜显示当日学习时长。
            # 用本地时区而不是 UTC：学生看到的是自己当天的学习量。
            c.execute(
                "INSERT INTO study_time_day(user_id,day,seconds,updated_at) VALUES(?,?,?,?) "
                "ON CONFLICT(user_id,day) DO UPDATE SET seconds=seconds+excluded.seconds, "
                "updated_at=excluded.updated_at",
                (user_id, day, added, now))
            # 章级计时（防刷分校验依据）：只接受本课的章，单章单次上限同 2 小时
            for ch, s in (r.by_chapter or {}).items():
                if not (KEY_RE.match(ch) and isinstance(s, int) and s > 0):
                    continue
                c.execute(
                    "INSERT INTO study_time_ch(user_id,lesson,chapter,seconds,updated_at) VALUES(?,?,?,?,?) "
                    "ON CONFLICT(user_id,lesson,chapter) DO UPDATE SET seconds=seconds+excluded.seconds, "
                    "updated_at=excluded.updated_at",
                    (user_id, lesson, ch, min(int(s), 7200), now))
        elif added < 0:
            # 挂机追减：判挂机时已上报的那段窗口要退回。只减不增、保底归零；
            # 日账没有对应行（如跨天追减）就跳过——宁可少减不可减成负数。
            c.execute(
                "UPDATE study_time SET seconds=MAX(0, seconds+?), updated_at=? "
                "WHERE user_id=? AND lesson=?",
                (added, now, user_id, lesson))
            c.execute(
                "UPDATE study_time_day SET seconds=MAX(0, seconds+?), updated_at=? "
                "WHERE user_id=? AND day=?",
                (added, now, user_id, day))
        row = c.execute("SELECT seconds FROM study_time WHERE user_id=? AND lesson=?",
                        (user_id, lesson)).fetchone()
        # 惰性清理：回执只用于「短时间内重试去重」，超过 7 天就没意义了。
        # 概率性执行（约 1%），避免每次上报都跑一次 DELETE。
        if random.random() < 0.01:
            c.execute("DELETE FROM study_time_receipts WHERE ts < ?", (now - 7 * 86400,))
    return {"ok": True, "added": added, "lesson_seconds": row["seconds"] if row else 0}


@app.get("/api/study-time")
def study_time_mine(request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        rows = c.execute("SELECT lesson,seconds FROM study_time WHERE user_id=?", (u["id"],)).fetchall()
        rows_ch = c.execute(
            "SELECT lesson,chapter,seconds FROM study_time_ch WHERE user_id=?", (u["id"],)).fetchall()
    study_pages = set(_counted_study_keys())
    total = sum(r["seconds"] for r in rows if r["lesson"] in study_pages)
    by_ch: Dict[str, Dict[str, int]] = {}
    for r in rows_ch:
        by_ch.setdefault(r["lesson"], {})[r["chapter"]] = r["seconds"]
    return {"total": total, "by_lesson": {r["lesson"]: r["seconds"] for r in rows}, "by_ch": by_ch}


def _private_leaderboard_ids():
    """仅本人可见的榜单账号。配置随服务端数据保存，避免同名或改名误判。"""
    try:
        raw = (DATA / "leaderboard_private_ids.txt").read_text(encoding="utf-8-sig")
        return {int(value) for value in raw.split()}
    except FileNotFoundError:
        return set()
    except (OSError, ValueError) as exc:
        # 配置损坏时不回退到公开完整榜单。
        raise HTTPException(503, "排行榜暂不可用") from exc


@app.get("/api/leaderboard")
def leaderboard(request: Request):
    """按有效学习页面时长和迁移前的累计学习秒数排名。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    study_pages = _counted_study_keys()
    slots = ",".join("?" for _ in study_pages)
    today = time.strftime("%Y-%m-%d", time.localtime())
    with closing(db()) as c:
        ranked = c.execute(f"""
            SELECT u.id, u.name, u.role, COALESCE(t.seconds, 0) AS seconds,
                   COALESCE(d.seconds, 0) AS today_seconds
            FROM users u LEFT JOIN (
                SELECT user_id, SUM(seconds) AS seconds FROM study_time
                WHERE lesson IN ({slots}) GROUP BY user_id
            ) t ON t.user_id = u.id
            LEFT JOIN study_time_day d
                ON d.user_id = u.id AND d.day = ?
            WHERE u.status = 'approved' OR u.role = 'admin'
            ORDER BY seconds DESC, u.name, u.id
        """, (*study_pages, today)).fetchall()
    # 先按登录身份过滤，再编号。首页和完整榜单共用该结果，管理员也遵守此规则。
    hidden = _private_leaderboard_ids() - {u["id"]}
    visible = (row for row in ranked if row["id"] not in hidden)
    rows = [{"name": row["name"], "role": row["role"], "seconds": row["seconds"],
             "today_seconds": row["today_seconds"],
             "rank": rank, "is_me": row["id"] == u["id"]}
            for rank, row in enumerate(visible, 1)]
    return {"rows": rows, "me": u["name"], "today": today}


_EST_CACHE: Dict[str, dict] = {}


def _lesson_catalog() -> dict:
    """{lesson: {"est_min": 分钟, "chapters": [章id 按顺序]}}，从 catalog.json 读取。

    est_min 是构建时按阅读速度估算的本课总预计学习时长；
    打卡校验：学完第 k/N 章时，本课累计学习秒数须 ≥ est_min*60/5 * k/N，
    即学完整课至少要花预计时长的 1/5，刷太快不计分。"""
    if _EST_CACHE:
        return _EST_CACHE
    p = WEB / "data" / "catalog.json"
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        for L in (data.get("lessons") or []):
            _EST_CACHE[L["id"]] = {
                "est_min": int(L.get("est_min") or 0),
                "chapters": [c["id"] for c in (L.get("chapters") or [])],
            }
    except Exception:
        _EST_CACHE.clear()
    return _EST_CACHE


def _need_seconds(lesson: str, chapter: str) -> Optional[int]:
    """打卡该章所需的本课最少累计学习秒数；课程不在课表中返回 None（不校验）。

    口径：本课预计时长的 1/5 按章份摊。防刷分只需挡住「几秒钟扫到底」，
    不必要求停下来干等。

    单章课（阶段三一课一章）要特别处理：整课只有一章时，1/5 全压在这
    一章上，门槛就会高达 est/5（第 5 课 est=13 → 156 秒）。而用户实际
    是「一边读一边看界面」，读完就走，很容易停在 100 秒上下 → 明明读完
    却打不上卡。所以单章课按 1/8 计，与多章课「读完一章」的严格程度接近。
    """
    info = _lesson_catalog().get(lesson)
    if not info or not info["est_min"]:
        return None
    chs = info["chapters"]
    try:
        idx = chs.index(chapter) + 1          # 第几章（1-based）
    except ValueError:
        return None
    n = max(1, len(chs))
    share = 8 if n == 1 else 5                # 单章课放宽到 1/8
    return max(10, round(info["est_min"] * 60 / share * idx / n))


def _plan_total_seconds() -> int:
    """课表计划总学时（秒）：所有课程 minutes 之和。用作学习时长分的绝对基准。"""
    p = WEB / "data" / "catalog.json"
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        mins = sum(int(L.get("minutes") or 0) for L in (data.get("lessons") or []))
        return mins * 60
    except Exception:
        return 0


def _total_quizzes() -> int:
    """题库总题数（web/data/quiz.json）。"""
    p = WEB / "data" / "quiz.json"
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return len(data if isinstance(data, list) else (data.get("quizzes") or []))
    except Exception:
        return 0


def _total_stages() -> int:
    """阶段总数（catalog.json 的 stages）。"""
    p = WEB / "data" / "catalog.json"
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return len(data.get("stages") or [])
    except Exception:
        return 0


@app.get("/api/next")
def next_lesson(request: Request):
    """计算「继续学习」该去哪儿。

    规则（按账号的真实进度）：
    1. 优先回到「上一次学习的位置」（lessons_progress 记录的最后访问课程 + 章节）
       —— 但若该课已全部学完，则跳过它去下一课
    2. 否则取第一门「没学完」的课程，定位到它第一个未完成的章节
    3. 全部学完则返回最后一课
    """
    u = current_user(request)
    if not u:
        return {"lesson": _first_lesson(), "chapter": "", "reason": "anonymous"}
    cat = _catalog()
    lessons = cat.get("lessons") or []
    if not lessons:
        return {"lesson": "", "chapter": "", "reason": "no-catalog"}
    order = _study_order(lessons)
    ch_of = {L["id"]: [c["id"] for c in (L.get("chapters") or [])] for L in lessons}

    with closing(db()) as c:
        rows = c.execute(
            "SELECT lesson, chapter FROM progress_u WHERE user_id=? AND done=1", (u["id"],)).fetchall()
    done_set = {(r["lesson"], r["chapter"]) for r in rows}

    def first_undone(lid):
        for ch in ch_of.get(lid, []):
            if (lid, ch) not in done_set:
                return ch
        return None

    # 1) 上次学习位置
    #    参考页（阶段三选学、不在主线上）只在最近一段时间内优先恢复：
    #    否则学员某天点开一篇参考页，之后每次「继续学习」都被拉回那里，
    #    主线永远推不动。主线课不受此限制。
    last = None
    try:
        last = localStorage_last_lesson(u["id"])
    except Exception:
        last = None
    if last and last in ch_of:
        is_ref = last not in set(order)
        fresh = _last_seen_seconds(u["id"], last)
        if first_undone(last) is not None and (not is_ref or fresh <= RESUME_REF_SECONDS):
            return {"lesson": last, "chapter": first_undone(last), "reason": "resume"}

    # 2) 第一门没学完的课
    for lid in order:
        ch = first_undone(lid)
        if ch is not None:
            return {"lesson": lid, "chapter": ch,
                    "reason": "resume" if (last == lid) else "next-undone"}

    # 3) 全部学完
    return {"lesson": order[-1], "chapter": "", "reason": "all-done"}


RESUME_REF_SECONDS = 3 * 86400   # 参考页的「续学」有效期，主线课不受限


def _last_seen_seconds(user_id: int, lesson: str) -> float:
    """该课最近一次进度写入距今多少秒；查不到当作很久以前。"""
    with closing(db()) as c:
        r = c.execute(
            "SELECT ts FROM progress_u WHERE user_id=? AND lesson=? ORDER BY ts DESC LIMIT 1",
            (user_id, lesson)).fetchone()
    if not r:
        return float("inf")
    return max(0.0, time.time() - float(r["ts"] or 0))


def _study_order(lessons: list) -> list:
    """「继续学习」的顺序：构建时写入 catalog 的课表主线。

    阶段三的物理目录里混着导读、31a–31p 和补充页，直接按目录找「下一门
    没学完的课」会把学员带进参考课。catalog 里的 route 是构建器按上传课表
    生成的唯一学习顺序；缺失时退回目录顺序，保证旧数据也能用。
    """
    route = _catalog().get("route") or []
    ids = {L["id"] for L in lessons}
    ordered = [i for i in route if i in ids]
    # 新加、但还没进 route 的课补在末尾，避免它们永远不出现在继续学习里
    seen = set(ordered)
    ordered.extend(L["id"] for L in lessons if L["id"] not in seen)
    return ordered


def localStorage_last_lesson(user_id: int) -> Optional[str]:
    """最近一次有进度写入的课程（作为「上次学习位置」）。"""
    with closing(db()) as c:
        r = c.execute(
            "SELECT lesson FROM progress_u WHERE user_id=? ORDER BY ts DESC LIMIT 1",
            (user_id,)).fetchone()
    return r["lesson"] if r else None


def _catalog() -> dict:
    p = WEB / "data" / "catalog.json"
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _first_lesson() -> str:
    lessons = _catalog().get("lessons") or []
    return lessons[0]["id"] if lessons else ""


class TclRunIn(BaseModel):
    code: str = Field(..., max_length=20000)
    stdin: str = Field("", max_length=8000)


# 服务器上的真实 Tcl 解释器路径（优先 9.1，回退系统 8.6）
TCL_CANDIDATES = ["/usr/local/tcl9.1/bin/tclsh9.1", "/usr/local/bin/tclsh9.1", "/usr/bin/tclsh"]


def _tclsh_path() -> Optional[str]:
    for p in TCL_CANDIDATES:
        if os.path.isfile(p) and os.access(p, os.X_OK):
            return p
    return None


@app.get("/api/tcl/version")
def tcl_version():
    """返回服务器真实 Tcl 版本（前端展示 / 判断真机模式可用性）。"""
    p = _tclsh_path()
    if not p:
        return {"available": False, "version": "", "path": ""}
    try:
        out = subprocess.run([p], input='puts [info patchlevel]\n', capture_output=True,
                             text=True, timeout=10).stdout.strip()
        return {"available": True, "version": out, "path": p}
    except Exception as e:
        return {"available": False, "version": "", "path": p, "error": str(e)[:100]}


@app.post("/api/tcl/run")
def tcl_run(r: TclRunIn, request: Request):
    """在服务器上用真实 tclsh 执行 Tcl（沙箱限制，用于课程「真机模式」）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    p = _tclsh_path()
    if not p:
        raise HTTPException(503, "服务器未安装 tclsh")
    # 安全：禁用危险命令，限制执行时间与输出大小
    guard = (
        "rename exec {}\n"
        "rename open {}\n"
        "rename socket {}\n"
        "rename source {}\n"
        "rename load {}\n"
        "rename glob {}\n"
        "rename file {}\n"
        "rename cd {}\n"
        "rename pwd {}\n"
        "rename exit {}\n"
    )
    script = guard + r.code + "\n"
    try:
        # 定位 Tcl 脚本库目录（含 init.tcl）。各版本布局不同：
        # 8.6 是 lib/tcl8.6/init.tcl；9.x 可能是 lib/tcl9/init.tcl 或 lib/tcl9/9.1/init.tcl
        base = os.path.dirname(os.path.dirname(p))       # .../tcl9.1
        libdir = ""
        for cand in ("lib/tcl9/9.1", "lib/tcl9", "lib/tcl9.1", "lib/tcl8.6"):
            d = os.path.join(base, cand)
            if os.path.isfile(os.path.join(d, "init.tcl")):
                libdir = d
                break
        if not libdir:
            for root, dirs, files in os.walk(os.path.join(base, "lib")):
                if "init.tcl" in files:
                    libdir = root
                    break
        env = {"PATH": "/usr/local/bin:/usr/bin:/bin", "HOME": "/tmp", "LANG": "C.UTF-8"}
        if libdir:
            env["TCL_LIBRARY"] = libdir
        # 关键：脚本必须走「文件名参数」，不能塞进 stdin，
        # 否则 gets stdin 会读到脚本自身内容（或 EOF），无法交互输入。
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            sp = os.path.join(td, "user.tcl")
            with open(sp, "w", encoding="utf-8") as f:
                f.write(script)
            pr = subprocess.run([p, sp], input=r.stdin or "", capture_output=True,
                                text=True, timeout=5, cwd=td, env=env)
        out = (pr.stdout or "")[:20000]
        err = (pr.stderr or "")[:4000]
        return {"ok": pr.returncode == 0, "stdout": out, "stderr": err,
                "code": pr.returncode,
                "version": subprocess.run([p], input='puts [info patchlevel]', capture_output=True,
                                          text=True, timeout=5).stdout.strip()}
    except subprocess.TimeoutExpired:
        raise HTTPException(408, "执行超时（5 秒上限）")
    except Exception as e:
        raise HTTPException(500, "执行失败：%s" % str(e)[:120])


def _total_chapters() -> int:
    """全站章节总数（读 web/data/catalog.json）。读不到则回退 0。"""
    p = WEB / "data" / "catalog.json"
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return sum(len(L.get("chapters") or []) for L in (data.get("lessons") or []))
    except Exception:
        return 0


def _strip_html(html: str) -> str:
    html = re.sub(r"<script\b.*?</script>", " ", html, flags=re.S | re.I)
    html = re.sub(r"<style\b.*?</style>", " ", html, flags=re.S | re.I)
    html = re.sub(r"<[^>]+>", " ", html)
    return re.sub(r"\s{2,}", " ", html).strip()


def _lesson_context(lesson_id: str, limit: int = 8000) -> str:
    """取本课的正文（只取 <article>，不要导航和目录）。

    早期版本直接 strip 整页再截前 6000 字，结果开头六七百字都是导航栏、
    面包屑和本课目录，真正的课程内容被挤掉大半；用户点「AI 讲解」时
    正文又已经在消息里，等于同一段内容占了两份上下文。
    """
    if not KEY_RE.match(lesson_id):
        return ""
    p = WEB / "lesson" / lesson_id / "index.html"
    if not p.exists():
        return ""
    try:
        html = p.read_text(encoding="utf-8")
    except Exception:
        return ""
    m = re.search(r'<article[^>]*id="article"[^>]*>(.*?)</article>', html, re.S | re.I)
    body = m.group(1) if m else html
    # 去掉按钮等交互件，它们对问答没有意义
    body = re.sub(r'<button\b.*?</button>', " ", body, flags=re.S | re.I)
    body = re.sub(r'<svg\b.*?</svg>', " ", body, flags=re.S | re.I)
    return _strip_html(body)[:limit]


def _chat_key(lesson: str) -> str:
    """课程页用 lesson id；非课程页统一存在空 lesson（全局会话）。"""
    lesson = (lesson or "").strip()
    return lesson if lesson and KEY_RE.match(lesson) else ""


def _clean_msgs(raw) -> List[dict]:
    out = []
    for m in raw or []:
        if not isinstance(m, dict):
            continue
        role = m.get("role")
        content = str(m.get("content", "")).strip()
        if role in ("user", "assistant") and content:
            item = {"role": role, "content": content[:8000]}
            # label 是界面短标题（用于气泡显示），不参与发给模型的消息；
            # 保存下来是为了刷新页面后气泡仍显示短标题而不是几百字提示词。
            label = str(m.get("label", "")).strip()
            if role == "user" and label:
                item["label"] = label[:200]
            out.append(item)
    return out


def _compress(msgs: List[dict], digest: str) -> tuple:
    """上下文超长时压缩：保留最近 N 条，更早的折成一句摘要（不调用大模型，纯文本提炼）。"""
    if len(msgs) <= CHAT_KEEP_TURNS:
        return msgs, digest
    cut = len(msgs) - CHAT_KEEP_TURNS
    old, keep = msgs[:cut], msgs[cut:]
    # 提炼被丢弃部分的问题要点，接到 digest 末尾
    qs = [m["content"].replace("\n", " ")[:60] for m in old if m["role"] == "user"]
    if qs:
        add = "；".join(qs[-12:])
        digest = (digest + "；" + add) if digest else add
        digest = digest[-1200:]
    return keep, digest


@app.get("/api/ai/chat/history")
def ai_chat_get(lesson: str = "", request: Request = None):
    """读取该用户在这节课的历史对话（刷新后可恢复）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    key = _chat_key(lesson)
    with closing(db()) as c:
        row = c.execute("SELECT messages, digest, updated_at FROM ai_chats WHERE user_id=? AND lesson=?",
                        (u["id"], key)).fetchone()
    if not row:
        return {"messages": [], "digest": "", "updated_at": 0, "compressed": False}
    try:
        msgs = json.loads(row["messages"])
    except Exception:
        msgs = []
    return {"messages": msgs, "digest": row["digest"], "updated_at": row["updated_at"],
            "compressed": bool(row["digest"])}


@app.post("/api/ai/chat/history")
def ai_chat_save(r: AIChatSaveIn, request: Request):
    """保存对话（按用户 + 课程隔离）。超长自动压缩：保留最近若干轮 + 早期要点摘要。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    key = _chat_key(r.lesson)
    msgs = _clean_msgs(r.messages)[-CHAT_MSG_MAX:]
    with closing(db()) as c:
        old = c.execute("SELECT digest FROM ai_chats WHERE user_id=? AND lesson=?",
                        (u["id"], key)).fetchone()
        digest = old["digest"] if old else ""
        msgs, digest = _compress(msgs, digest)
        c.execute(
            "INSERT INTO ai_chats(user_id,lesson,messages,digest,updated_at) VALUES(?,?,?,?,?) "
            "ON CONFLICT(user_id,lesson) DO UPDATE SET messages=excluded.messages, "
            "digest=excluded.digest, updated_at=excluded.updated_at",
            (u["id"], key, json.dumps(msgs, ensure_ascii=False), digest, int(time.time())))
        c.commit()
    return {"ok": True, "count": len(msgs), "compressed": bool(digest)}


@app.delete("/api/ai/chat/history")
def ai_chat_clear(lesson: str = "", request: Request = None):
    """清空该课的对话（用户主动清空）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    key = _chat_key(lesson)
    with closing(db()) as c:
        cur = c.execute("DELETE FROM ai_chats WHERE user_id=? AND lesson=?", (u["id"], key))
        c.commit()
    return {"ok": True, "cleared": cur.rowcount}


@app.post("/api/ai/chat/reply")
def ai_chat(r: AIChatIn, request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if u["status"] != "approved" and u["role"] != "admin":
        raise HTTPException(403, "pending review")
    row = _ai_settings_of(u["id"])
    if not row:
        raise HTTPException(400, "NO_AI_CONFIG")
    # 组装消息：课程上下文（system）+ 早期摘要（system）+ 最近若干轮对话
    msgs = [m for m in r.messages if m.get("role") in ("user", "assistant") and str(m.get("content", "")).strip()]
    msgs = msgs[-10:]
    sys_parts = []
    if r.lesson:
        ctx = _lesson_context(r.lesson)
        if ctx:
            sys_parts.append(
                "你是「IC 后端学院」的课程助教，读者是零基础学数字 IC 后端的在职工程师或转行者。\n"
                "回答要求：\n"
                "1. 优先依据下面的课程内容作答；课程里没讲的可以补通识，但要说明「这部分课程没细讲」。\n"
                "2. 用中文，口语化，不要写成报告。英文缩写第一次出现先给中文全称。\n"
                "3. 涉及流程和判据时，落到「看哪份报告、哪个数字、下什么命令」这种可操作的程度，"
                "不要停在概念层面。\n"
                "4. 不确定的地方直接说不确定，不要编造命令、参数或项目数据。\n"
                "5. 不要重复用户已经贴给你的原文，直接讲重点。\n\n"
                "---- 本课内容开始（标题为《%s》）----\n%s\n---- 本课内容结束 ----"
                % (r.lesson, ctx))
    if r.digest:
        sys_parts.append("用户在这节课早前问过（供你保持上下文连贯，不必复述）：" + r.digest)
    if sys_parts:
        msgs = [{"role": "system", "content": "\n\n".join(sys_parts)}] + msgs
    if not msgs:
        raise HTTPException(400, "消息为空")
    try:
        if row["provider"] == "anthropic":
            sys_txt = "\n".join(m["content"] for m in msgs if m["role"] == "system")
            chat_msgs = [{"role": m["role"], "content": m["content"]} for m in msgs if m["role"] != "system"]
            payload = {"model": row["model"], "max_tokens": 2000, "system": sys_txt, "messages": chat_msgs}
            url = row["base_url"] + "/v1/messages"
            headers = {"x-api-key": row["api_key"], "anthropic-version": "2023-06-01",
                       "Content-Type": "application/json"}
        else:
            payload = {"model": row["model"], "messages": msgs, "temperature": 0.5, "max_tokens": 2000}
            url = row["base_url"] + "/chat/completions"
            headers = {"Authorization": "Bearer " + row["api_key"], "Content-Type": "application/json"}
        req = urllib.request.Request(url, data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                                     method="POST", headers=headers)
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8", "replace"))
        if row["provider"] == "anthropic":
            reply = "".join(b.get("text", "") for b in (data.get("content") or []) if isinstance(b, dict))
        else:
            reply = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
        if not reply:
            raise ValueError("AI 返回为空")
        return {"ok": True, "reply": reply}
    except urllib.error.HTTPError as e:
        body = ""
        try:
            body = e.read().decode("utf-8", "replace")[:300]
        except Exception:
            pass
        raise HTTPException(502, "AI 接口返回 %s：%s" % (e.code, body or "无详情"))
    except Exception as e:
        raise HTTPException(502, "调用 AI 接口失败：%s" % str(e)[:200])


@app.post("/api/admin/fig-upload")
async def admin_fig_upload(request: Request):
    """粘贴图上传：服务端压缩（PNG→WebP、限宽 1400px）后按内容哈希落盘，
    返回本地路径。前端不用再指定文件名，保存的正文天然引用压缩后的小图。"""
    require_admin(request)
    data = await request.body()
    if not data:
        raise HTTPException(400, "图片内容为空")
    if len(data) > MAX_FIG_BYTES:
        raise HTTPException(400, "图片超过 12MB")
    head = data[:16]
    if head.startswith(b"\x89PNG"):
        ext = "png"
    elif head.startswith(b"\xff\xd8"):
        ext = "jpg"
    elif head[:4] == b"RIFF" and data[8:12] == b"WEBP":
        ext = "webp"
    elif b"<svg" in data[:1024].lower():
        ext = "svg"
    else:
        raise HTTPException(400, "不是可识别的图片格式")
    rel = _store_fig(data, ext, "paste")
    return {"ok": True, "path": rel}


# ================================================================ 原有 API
class Item(BaseModel):
    lesson: str = Field(..., max_length=48)
    chapter: str = Field(..., max_length=48)
    done: bool = True


class ProgressIn(BaseModel):
    items: List[Item]


class PosIn(BaseModel):
    lesson: str = Field(..., max_length=48)
    chapter: str = Field(..., max_length=48)
    pct: float = 0


class NoteIn(BaseModel):
    lesson: str
    body: str = Field("", max_length=8000)


@app.get("/api/health")
def health():
    """健康检查 + 构建指纹。

    build 取自 catalog.json（构建时写入的 asset_ver）。前端拿它和页面
    <html data-build> 比对：不一致就说明用户手里是旧缓存页，自动强刷一次。
    """
    build = ""
    p = WEB / "data" / "catalog.json"
    try:
        build = json.loads(p.read_text(encoding="utf-8")).get("build", "")
    except Exception:
        build = ""
    return {"ok": True, "version": VERSION, "build": build, "time": int(time.time())}


@app.get("/api/catalog")
def catalog():
    p = WEB / "data" / "catalog.json"
    if not p.exists():
        raise HTTPException(404, "catalog not built")
    return JSONResponse(json.loads(p.read_text(encoding="utf-8")),
                        headers={"Cache-Control": "public, max-age=60"})


@app.get("/api/progress")
def get_progress(request: Request):
    """读取当前登录账号的学习进度（按账号存储，换设备/浏览器自动同步）。

    同时返回 `lessons` 索引：{lesson_id: [chapter_id, ...]}。
    为什么要带上它：首页/导读页画「✓ 已完成」时既要知道哪些章已完成，
    也要知道这门课到底有几章，否则算不出 n/total。原来这两件事都靠
    另外拉 /data/catalog.json —— 那个文件一旦被浏览器缓存成旧版，
    新加的课程就查不到，绘制逻辑直接 return，页面看起来「什么都没画」。
    把章节索引并进这个本来就 no-store 的接口，绘制就不再依赖 catalog。
    """
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        rows = c.execute(
            "SELECT lesson, chapter, done, ts FROM progress_u WHERE user_id=? AND done=1",
            (u["id"],)).fetchall()
    lessons = {}
    p = WEB / "data" / "catalog.json"
    try:
        for L in json.loads(p.read_text(encoding="utf-8")).get("lessons", []):
            chs = [x["id"] for x in (L.get("chapters") or [])]
            if chs:
                lessons[L["id"]] = chs
    except Exception:
        lessons = {}
    return {"items": [dict(r) for r in rows], "lessons": lessons}


@app.post("/api/progress")
def post_progress(p: ProgressIn, request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if len(p.items) > 200:
        raise HTTPException(400, "too many items")
    now = int(time.time())
    rejected = []            # [{"lesson","chapter","reason"}] 打卡被拒（学习时长不足）
    saved = 0
    with closing(db()) as c:
        # 一次性取出该用户相关课程的课级累计秒数（防刷分校验依据）
        lessons = {it.lesson for it in p.items if it.done}
        les_secs: Dict[str, int] = {}
        if lessons:
            q = ",".join("?" for _ in lessons)
            for r in c.execute(
                    f"SELECT lesson,seconds FROM study_time "
                    f"WHERE user_id=? AND lesson IN ({q})", (u["id"], *lessons)).fetchall():
                les_secs[r["lesson"]] = r["seconds"]
        for it in p.items:
            if not (KEY_RE.match(it.lesson) and KEY_RE.match(it.chapter)):
                continue
            if it.done:
                # 防刷分校验：学完第 k/N 章时，本课累计学习时长须 ≥ 预计时长×1/5×k/N
                need = _need_seconds(it.lesson, it.chapter)
                if need is not None:
                    have = les_secs.get(it.lesson, 0)
                    if have < need:
                        rejected.append({"lesson": it.lesson, "chapter": it.chapter,
                                         "need": need, "have": have})
                        continue
                c.execute(
                    "INSERT INTO progress_u(user_id,lesson,chapter,done,ts) VALUES(?,?,?,1,?) "
                    "ON CONFLICT(user_id,lesson,chapter) DO UPDATE SET done=1, ts=excluded.ts",
                    (u["id"], it.lesson, it.chapter, now))
                saved += 1
            else:
                c.execute("DELETE FROM progress_u WHERE user_id=? AND lesson=? AND chapter=?",
                          (u["id"], it.lesson, it.chapter))
                saved += 1
        c.commit()
    return {"ok": True, "saved": saved, "rejected": rejected}


@app.post("/api/progress/pos")
def post_read_pos(p: PosIn, request: Request):
    """记录课内阅读位置（进度条百分比）。

    前端在返回首页 / 切后台 / 关闭页面前调用（sendBeacon / fetch keepalive），
    滚动过程中也会节流同步。首页「继续学习」与课页恢复位置都以这里为准，
    跨设备、换浏览器、清缓存都能续学。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if not (KEY_RE.match(p.lesson) and KEY_RE.match(p.chapter)):
        raise HTTPException(400, "bad key")
    pct = max(0.0, min(100.0, float(p.pct)))
    now = int(time.time())
    with closing(db()) as c:
        c.execute(
            "INSERT INTO read_pos(user_id,lesson,chapter,pct,ts) VALUES(?,?,?,?,?) "
            "ON CONFLICT(user_id,lesson) DO UPDATE SET chapter=excluded.chapter, "
            "pct=excluded.pct, ts=excluded.ts",
            (u["id"], p.lesson, p.chapter, pct, now))
        c.commit()
    return {"ok": True}


@app.get("/api/progress/pos")
def get_read_pos(request: Request):
    """当前账号所有课的阅读位置（按最近活动倒序，首页「继续学习」取第一条）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        rows = c.execute(
            "SELECT lesson, chapter, pct, ts FROM read_pos WHERE user_id=? ORDER BY ts DESC",
            (u["id"],)).fetchall()
    return {"items": [dict(r) for r in rows]}


@app.delete("/api/progress")
def reset_progress(request: Request):
    """清空当前账号的全部学习进度。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        c.execute("DELETE FROM progress_u WHERE user_id=?", (u["id"],))
        c.execute("DELETE FROM read_pos WHERE user_id=?", (u["id"],))
        c.commit()
    return {"ok": True}


@app.delete("/api/progress/{lesson}")
def reset_progress_lesson(lesson: str, request: Request):
    """清除单课学习进度（进度为滚动自动记录，清除后重新滚动会再次记录）。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if not KEY_RE.match(lesson):
        raise HTTPException(400, "bad lesson")
    with closing(db()) as c:
        c.execute("DELETE FROM progress_u WHERE user_id=? AND lesson=?", (u["id"], lesson))
        c.execute("DELETE FROM read_pos WHERE user_id=? AND lesson=?", (u["id"], lesson))
        c.commit()
    return {"ok": True}


@app.get("/api/notes/{lesson}")
def get_note(lesson: str, request: Request):
    """读取当前账号在某节课的课程笔记。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    with closing(db()) as c:
        r = c.execute("SELECT body, ts FROM notes_u WHERE user_id=? AND lesson=?",
                      (u["id"], lesson)).fetchone()
    return {"body": r["body"] if r else "", "ts": r["ts"] if r else 0}


@app.put("/api/notes")
def put_note(n: NoteIn, request: Request):
    """保存当前账号在某节课的课程笔记。"""
    u = current_user(request)
    if not u:
        raise HTTPException(401, "not logged in")
    if not KEY_RE.match(n.lesson):
        raise HTTPException(400, "bad lesson")
    with closing(db()) as c:
        c.execute(
            "INSERT INTO notes_u(user_id,lesson,body,ts) VALUES(?,?,?,?) "
            "ON CONFLICT(user_id,lesson) DO UPDATE SET body=excluded.body, ts=excluded.ts",
            (u["id"], n.lesson, n.body, int(time.time())))
        c.commit()
    return {"ok": True}


@app.get("/api/stats")
def stats():
    with closing(db()) as c:
        learners = c.execute("SELECT COUNT(DISTINCT user_id) FROM progress_u").fetchone()[0]
        done = c.execute("SELECT COUNT(*) FROM progress_u WHERE done=1").fetchone()[0]
    return {"learners": learners, "completions": done, "version": VERSION}


# ================================================================ 登录注册页（路由需在静态挂载前）
AUTH_PAGES = {
    "/login": "login.html",
    "/register": "register.html",
    "/pending": "pending.html",
    "/admin": "admin.html",
}


# HTML 页面统一不走缓存。
# no-cache 只是「每次用前必须校验」，个别浏览器/中间代理仍会在断网或
# 弱网时直接掏近似缓存（本次踩过：用户看到的是旧版首页，阶段三还是
# 「3/3 章」，而线上早已是 9/14 章，怎么改都「看不到」）。
# no-store + must-revalidate + max-age=0 三重声明，杜绝这个来源。
_NO_CACHE = {
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    "Pragma": "no-cache",
    "Expires": "0",
}


@app.get("/")
def index():
    return FileResponse(WEB / "index.html", headers=_NO_CACHE)


@app.get("/lesson/{lesson_id}/")
def lesson_page(lesson_id: str, request: Request):
    if not KEY_RE.match(lesson_id):
        raise HTTPException(404, "not found")
    p = WEB / "lesson" / lesson_id / "index.html"
    if not p.exists():
        raise HTTPException(404, "lesson not found")
    html = p.read_text(encoding="utf-8")

    # ---- 覆盖层与管理员编辑器：插在 app.js 之前，先应用覆盖，再让 app.js 绑定交互 ----
    user = current_user(request)
    is_admin = bool(user and user["role"] == "admin")
    inject = ""
    with closing(db()) as c:
        rows = c.execute(
            "SELECT chapter,title,body FROM section_overrides WHERE lesson=?", (lesson_id,)
        ).fetchall()
    ovs = {r["chapter"]: {"title": r["title"], "body": r["body"]}
           for r in rows if r["body"] or r["title"]}
    if ovs:
        inject += ("<script>window.ICL_OVERRIDES=" +
                   json.dumps(ovs, ensure_ascii=False) + ";</script>\n" + APPLY_JS + "\n")
    if is_admin:
        try:
            ver = int((WEB / "assets" / "editor.js").stat().st_mtime)
        except OSError:
            ver = 1
        inject += ('<script>window.ICL_ADMIN=true;</script>\n'
                   '<script src="/assets/editor.js?v=%d" defer></script>\n' % ver)
    if inject:
        marker = '<script src="/assets/app.js'
        if marker in html:
            html = html.replace(marker, inject + marker, 1)
        else:
            html = html.replace("</body>", inject + "</body>", 1)
    return HTMLResponse(html, headers=_NO_CACHE)


# 覆盖层应用脚本（所有用户都会执行）：按 data-ch 找到小节，
# 换标题、把正文节点（跳过 :::{fig,svg} 展示块与"已学完"勾选框）替换成覆盖 HTML。
APPLY_JS = """<script>
(function(){
  var O=window.ICL_OVERRIDES||{};
  function bodyNodes(sec){
    return [].slice.call(sec.children).filter(function(n){
      if(n.classList.contains('ch-h'))return false;
      if(n.matches('.ch-done,.lesson-tail'))return false;
      if(n.matches('.fig-gallery,figure.fig-ai,figure.fig'))return false;
      return true;
    });
  }
  Object.keys(O).forEach(function(ch){
    var sec=document.querySelector('section.ch[data-ch="'+ch+'"]');
    if(!sec)return;
    var ov=O[ch];
    if(ov.title){var h=sec.querySelector('.ch-h h2');if(h)h.textContent=ov.title;}
    if(ov.body!=null){
      var tail=sec.querySelector(':scope > .lesson-tail');
      var boundary=tail||sec.querySelector('label.ch-done');
      bodyNodes(sec).forEach(function(n){n.remove();});
      var tpl=document.createElement('template');tpl.innerHTML=ov.body;
      [].slice.call(tpl.content.childNodes).forEach(function(n){
        // 旧正文可能保存了原来的下一课按钮。新版页尾统一提供该按钮。
        if(tail&&n.nodeType===1&&n.matches('.ch-next,.lesson-tail'))return;
        sec.insertBefore(n,boundary);
      });
      [].slice.call(sec.querySelectorAll('img')).forEach(function(im){
        if(!im.getAttribute('loading'))im.setAttribute('loading','lazy');
      });
    }
  });
})();
</script>"""


def _asset_ver() -> str:
    """assets 目录最新的 mtime 作为版本号，与 tools/build.py 的 bust() 同一口径：
    构建产物里写 logo.svg?v=xxx，登录/注册页由服务端注入同一个值，两边必须一致，
    否则改了 logo 之后首页刷新了、登录页还吃旧缓存。"""
    d = WEB / "assets"
    try:
        return str(int(max(p.stat().st_mtime for p in d.iterdir())))
    except (OSError, ValueError):
        return "1"


_ASSET_RE = re.compile(r"/assets/(logo\.svg|app\.css|app\.js|page\.js|shell\.js)(?:\?v=\d+)?")


def _auth_page(name: str):
    p = WEB / name
    if not p.exists():
        raise HTTPException(404, "page not found")
    html = p.read_text(encoding="utf-8")
    v = _asset_ver()
    html = _ASSET_RE.sub(lambda m: "/assets/%s?v=%s" % (m.group(1), v), html)
    return HTMLResponse(html, headers=_NO_CACHE)


for _path, _file in AUTH_PAGES.items():
    def _make(f):
        def _handler():
            return _auth_page(f)
        return _handler
    app.get(_path)(_make(_file))

# ================================================================ 图片服务（持久镜像优先）
# 管理员上传/替换的图存在 data/fig_mirror/（部署切换 web 不受影响），
# 这里必须注册在下面的 "/" 静态挂载之前，才能抢到 /fig/* 的请求。
FIG_SERVE_RE = re.compile(r"^[\w][\w\-./ ]*$")


@app.get("/fig/{fig_path:path}")
def fig_file(fig_path: str):
    if ".." in fig_path or not FIG_SERVE_RE.match(fig_path):
        raise HTTPException(404, "not found")
    p = MIRROR / fig_path
    if not p.exists():
        p = WEB / "fig" / fig_path
    if not p.exists():
        raise HTTPException(404, "fig not found")
    # 内容哈希命名的转存图内容不变 → 浏览器可长缓存；其余同名可替换 → 每次校验
    cc = ("public, max-age=31536000, immutable"
          if fig_path.startswith("custom/") else "no-cache")
    return FileResponse(p, headers={"Cache-Control": cc})


app.mount("/", StaticFiles(directory=str(WEB), html=True), name="web")

# ================================================================ 全站访问控制
# /login /register /pending 公开；/admin 服务端强制管理员（见下方中间件）
PUBLIC_EXACT = {"/login", "/register", "/pending"} | {
    "/api/health", "/api/auth/register", "/api/auth/login", "/api/auth/logout",
    "/api/auth/me", "/favicon.ico", "/robots.txt",
}
PUBLIC_PREFIX = ("/assets/", "/api/auth/")


@app.middleware("http")
async def access_control(request: Request, call_next):
    path = request.url.path
    if path in PUBLIC_EXACT or path.startswith(PUBLIC_PREFIX):
        return await call_next(request)

    user = current_user(request)
    is_api = path.startswith("/api/")
    if user is None:
        if is_api:
            return JSONResponse({"detail": "not logged in"}, status_code=401)
        return RedirectResponse("/login?next=" + quote(path), status_code=302)

    approved = user["status"] == "approved" or user["role"] == "admin"
    if path == "/admin":
        if user["role"] != "admin":
            return RedirectResponse("/", status_code=302)
        return await call_next(request)

    if not approved:
        if is_api:
            return JSONResponse({"detail": "pending review"}, status_code=403)
        return RedirectResponse("/pending", status_code=302)
    return await call_next(request)


@app.middleware("http")
async def cache_control(request: Request, call_next):
    """HTML 一律 no-cache：页面里带着 /assets/xxx?v=版本号，只要 HTML 是新的，
    静态资源自然换新；反之 HTML 被浏览器启发式缓存，改了样式也看不到。
    静态资源反过来要长缓存——URL 里已有版本号，内容变了 URL 一定变。"""
    resp = await call_next(request)
    path = request.url.path
    if path == "/api/leaderboard":
        resp.headers["Cache-Control"] = "private, no-store"
    elif resp.status_code < 400:
        ctype = resp.headers.get("content-type", "")
        if path.startswith("/assets/"):
            resp.headers["Cache-Control"] = "public, max-age=604800"
        elif path.startswith("/data/"):
            # ★ 这一条之前缺失，是「首页完成态改了几次都不生效」的真凶。
            # /data/catalog.json、/data/quiz.json 等既不匹配 /assets/ 也不是
            # text/html，于是 Cache-Control 一个都没设上。浏览器对没有
            # Cache-Control 的响应会按 Last-Modified 做**启发式缓存**
            # （通常是 (now - Last-Modified) 的 10%），可能几小时不重新请求。
            # 而完成态绘制完全依赖 catalog 里的 chapters 列表 ——
            # 拿到旧 catalog 就查不到课程 → 直接 return → 什么都不画。
            # 这些文件很小且影响功能正确性，一律不缓存。
            for _k, _v in _NO_CACHE.items():
                resp.headers[_k] = _v
        elif path.startswith("/fig/") and not path.startswith("/fig/custom/"):
            # 配图路径里没有版本号，同名换图必须立刻能看到；no-cache 只是"每次校验"，
            # 文件没变走 304，不重复传字节。fig/custom/ 是内容哈希命名，走长缓存。
            resp.headers["Cache-Control"] = "no-cache"
        elif ctype.startswith("text/html"):
            for _k, _v in _NO_CACHE.items():
                resp.headers[_k] = _v
    return resp


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("PORT", "8710")))
