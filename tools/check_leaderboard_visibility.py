"""使用临时数据库和模拟登录会话检查排行榜，不连接线上服务。"""
import os
import secrets
import sys
import time
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

from fastapi.testclient import TestClient


def main():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))
    with TemporaryDirectory() as temp:
        os.environ["ICL_BASE"] = temp
        (Path(temp) / "web").mkdir()
        import app

        config = app.DATA / "leaderboard_private_ids.txt"
        tokens = {}
        with closing(app.db()) as db:
            admin = db.execute("SELECT id FROM users WHERE role='admin'").fetchone()[0]
            for i, seconds in enumerate([600, 500, 400, 300, 200, 100], 1):
                name = "同名" if i in (2, 3) else f"学员{i}"
                uid = db.execute(
                    "INSERT INTO users(name,account,pw_hash,salt,status,created_at,updated_at) "
                    "VALUES(?,?,'','','approved',0,0)", (name, str(i))).lastrowid
                db.execute("INSERT INTO study_time VALUES(?,?,?,0)",
                           (uid, app.EXTRA_STUDY_PAGES[0], seconds))
                if i == 2:
                    private = uid
                if i == 6:
                    other = uid
            for uid in (admin, private, other):
                tokens[uid] = secrets.token_hex(32)
                db.execute("INSERT INTO sessions VALUES(?,?,?)",
                           (tokens[uid], uid, int(time.time()) + 600))
            db.commit()

        with TestClient(app.app) as client:
            url = "/api/leaderboard"

            def board(uid):
                client.cookies.set(app.SESSION_COOKIE, tokens[uid])
                response = client.get(url)
                assert response.status_code == 200
                assert "no-store" in response.headers["cache-control"]
                rows = response.json()["rows"]
                assert [r["rank"] for r in rows] == list(range(1, len(rows) + 1))
                assert sum(r["is_me"] for r in rows) == 1
                return rows

            assert client.get(url).status_code == 401
            baseline = board(private)
            assert baseline[1]["is_me"] and baseline[1]["seconds"] == 500
            config.write_text(str(private), encoding="utf-8")
            assert board(private) == baseline
            for uid in (other, admin):
                rows = board(uid)
                assert [r["seconds"] for r in rows] == [600, 400, 300, 200, 100, 0]
                assert rows[1]["name"] == "同名"
                assert rows[4 if uid == other else 5]["is_me"]
            with closing(app.db()) as db:
                db.execute("UPDATE users SET name='新名字' WHERE id=?", (private,))
                db.commit()
            assert board(private)[1]["name"] == "新名字"
            assert all(r["name"] != "新名字" for r in board(other))
            config.write_text("invalid", encoding="utf-8")
            assert client.get(url).status_code == 503
            config.write_text("", encoding="utf-8")
            assert board(other)[1]["seconds"] == 500

            # 迁移的总时长只影响累计值，不增加今天或某章的学习时间。
            with closing(app.db()) as db:
                db.execute("INSERT INTO study_time VALUES(?,?,?,0)", (other, "_prior_study", 900))
                db.commit()
            mine = board(other)[0]
            assert mine["is_me"] and mine["seconds"] == 1000 and mine["today_seconds"] == 0
            for seconds in (30, -30):
                response = client.post("/api/study-time", json={
                    "lesson": "_prior_study", "seconds": seconds, "batch_id": str(uuid4())})
                assert response.status_code == 400
            stats = client.get("/api/study-time").json()
            assert stats["total"] == 1000 and not stats["by_ch"]
            assert board(admin)[0]["seconds"] == 1000
            assert client.get("/api/study-time").json()["total"] == 0
    print("OK: private ranking, public top five, admin, names, sessions and configuration")


if __name__ == "__main__":
    main()
