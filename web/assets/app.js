/* IC 后端学院 · 前端交互：进度同步 / 目录 / 术语卡 / 代码复制 */
/* 注：旧页面自愈脚本已移到 build.py 的 HEAD 模板里，以**内联**方式随 HTML 下发。
   放这里没用 —— app.js 自身也会被缓存成旧版，旧版里根本没有这段代码。
   内联脚本只要 HTML 是新的就一定能执行到。 */

(function () {
  'use strict';
  var API = '/api';
  /* HTML 转义（放在最前面，供全文件使用；避免依赖文件末尾定义的顺序问题） */
  function esc2(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  var LS_UID = 'icl.uid';

  /* ---------------- 排行榜名次奖杯（前三名专用） ----------------
     设计语言：三档**统一造型** —— 经典宽口弧形碗身 + 细双耳 + 束腰颈 +
     两级圆角底座，金 / 银 / 铜三种金属渐变区分名次，冠军额外叠一层
     极淡的径向光晕。旧版三款造型各异 + 星星 / 环纹 / 阶梯底座等细节，
     缩到侧栏 22px 时糊成一团；新版全程无描边，立体感完全靠
     「斜向四段金属渐变 + 左侧柔和高光 + 右侧暗部」塑造，
     大尺寸高级、小尺寸依然干净。 */
  var RANK_META = [
    { k: 'g', name: '金杯', cls: 'rk-gold' },
    { k: 's', name: '银杯', cls: 'rk-silver' },
    { k: 'b', name: '铜杯', cls: 'rk-bronze' }
  ];

  function rankBadge(rank, opts) {
    opts = opts || {};
    var small = !!opts.small;
    var m = RANK_META[rank - 1];
    if (!m) return '';
    /* 榜单 46 / 40px；首页侧栏窄（约 300px），small 版 26 / 22px，
       由 JS 直接给尺寸，不靠 CSS 覆盖。 */
    var size = small ? (rank === 1 ? 26 : 22) : (rank === 1 ? 46 : 40);
    var uid = 'r' + rank + (small ? 's' : 'l') + Math.random().toString(36).slice(2, 7);
    var gid = uid + 'g', rid = uid + 'r';
    /* 金属配色：亮 → 中 → 深 → 暗四段，水平轻斜向渐变模拟圆柱反光。 */
    var C = rank === 1
      ? { s: ['#fdf1c1', '#f4cd62', '#d19f13', '#8f6b0e'], sh: '#fffbe6', e: '#7d5e0a' }
      : rank === 2
        ? { s: ['#ffffff', '#e4eaf1', '#c0ccd9', '#87939f'], sh: '#ffffff', e: '#66748a' }
        : { s: ['#f7d9bc', '#dda567', '#b0702f', '#7a4719'], sh: '#ffeeda', e: '#6b3c14' };
    var defs = '<linearGradient id="' + gid + '" x1="0" y1=".05" x2="1" y2=".95">' +
      '<stop offset="0" stop-color="' + C.s[0] + '"/><stop offset=".3" stop-color="' + C.s[1] + '"/>' +
      '<stop offset=".62" stop-color="' + C.s[2] + '"/><stop offset="1" stop-color="' + C.s[3] + '"/>' +
      '</linearGradient>';
    if (rank === 1) {
      /* 冠军独有：杯后光晕，只有冠军有，克制到刚好衬出「最高荣誉」 */
      defs += '<radialGradient id="' + rid + '" cx=".5" cy=".42" r=".62">' +
        '<stop offset="0" stop-color="#f7d774" stop-opacity=".32"/>' +
        '<stop offset=".6" stop-color="#f7d774" stop-opacity=".12"/>' +
        '<stop offset="1" stop-color="#f7d774" stop-opacity="0"/></radialGradient>';
    }
    var g = 'url(#' + gid + ')', e = C.e, sh = C.shine;
    var art =
      /* 双耳：细弧线，先画（耳根会被碗身压住，衔接自然） */
      '<path d="M15 17 C5.5 18 5.5 30.5 16 33.5" fill="none" stroke="' + g + '" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M49 17 C58.5 18 58.5 30.5 48 33.5" fill="none" stroke="' + g + '" stroke-width="2.6" stroke-linecap="round"/>' +
      /* 碗身：宽口、下收圆底的经典剪影 */
      '<path d="M14.5 14 C14.5 30 21 41.5 32 44 C43 41.5 49.5 30 49.5 14 Z" fill="' + g + '"/>' +
      /* 右侧暗部 + 左侧柔和高光：圆柱金属感的全部来源 */
      '<path d="M43.5 17 C43.2 28 40 36.5 35.5 40.5 C41 37.2 44.8 28.5 44.6 18.6 Z" fill="' + e + '" opacity=".15"/>' +
      '<path d="M20.5 17 C20.5 28.5 24.5 36.8 29.5 40.6 C23.6 37.5 19.6 29 19.5 18.5 Z" fill="' + sh + '" opacity=".55"/>' +
      /* 杯口：沿面 + 内腔两层椭圆，给出厚度与纵深 */
      '<ellipse cx="32" cy="14" rx="17.5" ry="3" fill="' + g + '"/>' +
      '<ellipse cx="32" cy="14" rx="14.6" ry="2.1" fill="' + e + '" opacity=".45"/>' +
      /* 束腰颈 + 颈台 */
      '<path d="M28.6 44 H35.4 L34.3 51 H29.7 Z" fill="' + g + '"/>' +
      '<path d="M24.4 51 H39.6 L41.8 55.6 H22.2 Z" fill="' + g + '"/>' +
      /* 圆角底盘 + 顶面高光线 */
      '<rect x="15.8" y="55.6" width="32.4" height="8" rx="2.4" fill="' + g + '"/>' +
      '<path d="M19.5 57.4 H44.5" stroke="' + sh + '" stroke-width="1" opacity=".45"/>' +
      /* 落地阴影：轻，只求把杯子「放稳」 */
      '<ellipse cx="32" cy="77.5" rx="16.5" ry="2" fill="' + e + '" opacity=".14"/>';
    return '<svg class="rkb ' + m.cls + (small ? ' sm' : '') + '" viewBox="0 0 64 80" width="' + size +
      '" height="' + Math.round(size * 80 / 64) + '" role="img" aria-label="第 ' + rank + ' 名 ' + m.name +
      '" xmlns="http://www.w3.org/2000/svg"><defs>' + defs + '</defs>' +
      (rank === 1 ? '<circle cx="32" cy="33" r="30" fill="url(#' + rid + ')"/>' : '') +
      art + '</svg>';
  }

  function rankCell(rank, small) {
    if (rank >= 1 && rank <= 3) {
      return '<span class="rk-wrap rank-' + rank + '">' + rankBadge(rank, { small: small }) +
        '<em>' + rank + '</em></span>';
    }
    return String(rank);
  }

  function uid() {
    var u = localStorage.getItem(LS_UID);
    if (!u) {
      u = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(LS_UID, u);
    }
    return u;
  }
  /* 学习进度只存服务器（按账号隔离），本地不再落盘。
     done 只是本页内存中的工作副本；持久化全部经由 push() 直接上送服务器。
     saveDone 保留为空实现：调用点无需逐个删除，行为即「不再写本地」。 */
  function saveDone() { /* no-op：进度持久化只走服务器 */ }

  var done = {};
  var lessonId = document.body.getAttribute('data-lesson') || '';
  var isLesson = document.body.getAttribute('data-page') === 'lesson' && !!lessonId;
  var sections = [].slice.call(document.querySelectorAll('section.ch'));
  var below = {};                        // 章 → 底边是否已在视口 65% 线上方（跨越检测基线）
  var pendingMark = {};                  // 章 → 已读完但当时时长不够，等时长够再补打卡
  var retryAt = {};                      // 章 → 被服务端拒绝后，等 known 涨到多少秒再重试
  var reanchor = null;                   // 服务器进度回填后校正落点（课程页赋值）

  /* ---------------- 账号隔离守卫 ----------------
     进度/位置/「上次在读」全部只存服务器；本地残留的只有与账号相关的
     草稿类数据（笔记、学习时长批次、练习代码、题库错题）。
     boot 时向服务器问一次当前账号：与本设备记录的 forAccount 不一致
     （换了账号登录）就把前一个账号的本地残留全部擦掉，避免串号。 */
  (function accountGuard() {
    var FOR = 'icl.forAccount';
    function sweep(prefix) {
      var del = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(prefix) === 0) del.push(k);
      }
      del.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { } });
    }
    fetch(API + '/auth/me').then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (u) {
        if (!u || !u.id) return;
        var mark = u.id + ':' + (u.account || u.phone || u.name);
        var prev = null;
        try { prev = localStorage.getItem(FOR); } catch (e) { }
        if (prev && prev !== mark) {
          /* 换账号：擦掉绑定前账号的本地草稿类残留 */
          ['icl.note.', 'icl.studyq.', 'pg_code_v3_', 'icl.wrong'].forEach(sweep);
        }
        /* 旧版本的本地进度键已完成历史使命（进度/位置全部迁服务器），无条件清掉 */
        ['icl.done', 'icl.queue', 'icl.lastLesson'].forEach(function (k) {
          try { localStorage.removeItem(k); } catch (e) { }
        });
        sweep('icl.pos.');
        try { localStorage.setItem(FOR, mark); } catch (e) { }
      }).catch(function () { });
  })();

  /* ---------------- 共享工具：当前所在章 / 轻提示 ---------------- */
  function curSection() {
    if (!sections.length) return null;
    var y = window.scrollY + 140, cur = sections[0];
    sections.forEach(function (s) { if (s.offsetTop <= y) cur = s; });
    return cur;
  }
  function showToast(msg) {
    var t = document.createElement('div');
    t.className = 'aiw-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 400); }, 2800);
  }

  /* ---------------- 整课预计时长 + 打卡防刷分（课级 1/5 规则） ----------------
     每课在构建时估算一个总预计学习分钟数（article 的 data-est-min）。
     校验：打卡第 k/N 章时，本课累计有效学习秒数须 ≥ 预计×60/5 × k/N，
     即学完整课至少要花预计时长的 1/5；刷太快，后面的章不计分。
     只认服务器已确认的课级秒数（known），前后端口径一致，避免上报竞态。 */
  var artEl = document.getElementById('article');
  function lessonEstMin() {
    var v = artEl ? parseInt(artEl.getAttribute('data-est-min'), 10) : 0;
    return v > 0 ? v : Math.max(2, sections.length * 2);   // 兜底：每章约 2 分钟
  }
  var known = 0;               // 本课服务器已确认的累计秒数（studyTimer 维护）
  var lastBlockAt = 0;         // 上次"学太快"提示时间（节流 10 秒）
  function markNeed(ch) {
    var n = Math.max(1, sections.length), idx = 1;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getAttribute('data-ch') === ch) { idx = i + 1; break; }
    }
    /* 必须与服务端 _need_seconds 同一口径：单章课按 1/8、多章课按 1/5。
       阶段三一课只有一章，全用 1/5 会把门槛抬到 est/5（十几分钟就 156 秒），
       用户读完停在 100 秒上下就打不上卡。 */
    var share = n === 1 ? 8 : 5;
    return Math.max(10, Math.round(lessonEstMin() * 60 / share * idx / n));
  }
  function canMark(ch) { return known >= markNeed(ch); }
  function fmtSec(s) { return s >= 60 ? Math.round(s / 60 * 10) / 10 + ' 分钟' : s + ' 秒'; }
  function blockToast(ch, need, have) {
    var now = Date.now();
    if (now - lastBlockAt < 10000) return;
    lastBlockAt = now;
    showToast('本课预计学习 ' + lessonEstMin() + ' 分钟，学到这里至少需累计 ' + fmtSec(need) +
      '，当前已学 ' + fmtSec(have) + ' —— 时间不够暂不计分，正常看完就够啦');
  }

  /* ---------------- 进度（滚动自动记录，无需手动标记） ---------------- */
  function key(ch) { return lessonId + '/' + ch; }
  function isDone(ch) { return !!done[key(ch)]; }

  function paint() {
    var total = sections.length, n = 0;
    sections.forEach(function (s) {
      var ch = s.getAttribute('data-ch');
      if (isDone(ch)) n++;
      var link = document.querySelector('.toc nav a[data-ch="' + ch + '"]');
      if (link) link.classList.toggle('done', isDone(ch));
    });
    var pct = total ? Math.round(n / total * 100) : 0;
    var bar = document.getElementById('lp-bar'), txt = document.getElementById('lp-txt');
    if (bar) bar.style.width = pct + '%';
    if (txt) txt.textContent = pct === 100 ? '100% ✓' : pct + '%';
    paintDoneState(pct, n, total);
  }

  /* 本课完成状态条：明确指出「已记录 / 还差多少时间 / 往下读就记」。
     之前只有滚动和顶部一个小百分比，用户读完了却因为时长没到门槛
     没打上卡，页面上没有任何说明 —— 只能以为「系统没记录」。
     这里把状态说清楚，避免再猜。 */
  function paintDoneState(pct, n, total) {
    var host = document.getElementById('done-state');
    if (!host) return;
    var need = 0, idx = 0;
    if (sections.length) {
      /* 最后一章的打卡门槛 = 本课预计时长的 1/5 */
      idx = sections.length;
      need = markNeed(sections[sections.length - 1].getAttribute('data-ch'));
    }
    if (pct >= 100) {
      host.className = 'done-state ok';
      host.innerHTML = '<b>✓ 本课已记录</b><span>' + n + '/' + total +
        ' 章已完成，进度已同步</span>';
      return;
    }
    if (need && known < need) {
      var left = need - known;
      host.className = 'done-state wait';
      host.innerHTML = '<b>本课还没记录完成（还差 ' + Math.max(1, Math.ceil(left / 60)) +
        ' 分钟阅读时间）</b><span>本课预计 ' + lessonEstMin() +
        ' 分钟；正常读完就会自动记上，已读 ' + fmtSec(known) + ' / ' + fmtSec(need) +
        '。现在离开也不会丢已读时长。</span>';
      return;
    }
    host.className = 'done-state read';
    host.innerHTML = '<b>继续往下读完就自动记录</b><span>已读 ' +
      (n ? n + '/' + total + ' 章' : '0 章') + '，读完最后一章即完成打卡</span>';
  }

  /* 打卡上报失败时的重试队列：只存内存（进度以服务器为准，
     跨页/跨会话不保留 —— 下次进课页服务器合并会补回真实状态） */
  var pendingQueue = [];
  function queue(payload) {
    pendingQueue.push(payload);
    if (pendingQueue.length > 200) pendingQueue.shift();
  }

  function push(items) {
    if (!isLesson || !items.length) return;
    var body = { items: items };
    fetch(API + '/progress', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.rejected || !d.rejected.length) return;
      /* 服务端校验未通过（本章有效学习时长不足）：回滚本地打卡并提示，
         同时把它放回 pendingMark，等时长再涨一点再补记。retryAt 用来做退避，
         否则每秒一次的 sweep 会变成请求风暴。 */
      var touched = false;
      d.rejected.forEach(function (x) {
        if (x.lesson !== lessonId) return;
        if (isDone(x.chapter)) { delete done[key(x.chapter)]; touched = true; }
        pendingMark[x.chapter] = true;
        retryAt[x.chapter] = known + 15;
        blockToast(x.chapter, x.need, x.have);
      });
      if (touched) { saveDone(done); paint(); }
    }).catch(function () { queue(body); });
  }

  function setDone(ch, val) {
    done[key(ch)] = val ? 1 : 0;
    if (!val) delete done[key(ch)];
    saveDone(done);
    paint();
    push([{ lesson: lessonId, chapter: ch, done: !!val }]);
  }

  var btnReset = document.getElementById('btn-reset');
  if (btnReset) btnReset.addEventListener('click', function () {
    if (!confirm('清除本课的学习进度？\n清除后重新滚动阅读会再次自动记录。')) return;
    Object.keys(done).forEach(function (k) {
      if (k.indexOf(lessonId + '/') === 0) delete done[k];
    });
    saveDone(done);
    /* 位置记忆存服务器，DELETE /api/progress/{lesson} 会连带清掉 read_pos */
    /* 重新基线：当前位置已在线上方的章不瞬间重记，重新滚过才记录 */
    below = {};
    var line = window.innerHeight * 0.65;
    sections.forEach(function (s) {
      below[s.getAttribute('data-ch')] = s.getBoundingClientRect().bottom < line;
    });
    paint();
    fetch(API + '/progress/' + lessonId, { method: 'DELETE' }).catch(function () { });
  });

  /* 全站：登录后立刻把当前设备 uid 登记到账号名下（排行榜按账号汇总进度）。
     这一步必须放在所有页面，否则用户只浏览首页/题库时不建立关联，
     排行榜里就看不到他的进度。 */
  /* 与服务端合并（换浏览器 / 清缓存后可恢复） */
  if (isLesson) {
    fetch(API + '/progress').then(function (r) { return r.json(); }).then(function (d) {
      (d.items || []).forEach(function (it) {
        if (it.lesson === lessonId && it.done) done[key(it.chapter)] = 1;
      });
      paint();
      /* 本课全部学完时把服务器阅读位置清零：
         首页「继续学习」自然回落到主线下一课 */
      if (sections.length && sections.every(function (s) { return isDone(s.getAttribute('data-ch')); })) {
        try {
          fetch(API + '/progress/pos', { method: 'POST', keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lesson: lessonId,
              chapter: (sections[0] && sections[0].getAttribute('data-ch')) || '', pct: 0 })
          }).catch(function () { });
        } catch (e) { }
      }
      /* 服务器进度到位后再校正落点：本地无位置记录时按进度推导 */
      if (typeof reanchor === 'function') reanchor();
    }).catch(function () { });
  }

  /* 离线队列补传 */
  (function flush() {
    if (!pendingQueue.length) return;
    var q = pendingQueue.slice();
    pendingQueue.length = 0;
    q.forEach(function (b) {
      fetch(API + '/progress', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b)
      }).catch(function () { queue(b); });
    });
  })();

  function formatStudyTime(seconds) {
    var s = Math.max(0, Math.floor(Number(seconds) || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? h + ' 小时' + (m ? ' ' + m + ' 分钟' : '') : m + ' 分钟';
  }

  /* 当日学习时长：跟在累计时长下面的一行灰色小字。
     不足 1 小时只显示分钟（「当日：35 分钟」），够 1 小时才带小时。
     0 秒也照常显示「当日：0 分钟」，否则有人有、有人没有，
     行高不一致，榜单看着会跳。 */
  function formatTodayStudy(seconds) {
    var s = Math.max(0, Math.floor(Number(seconds) || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return '当日：' + (h ? h + ' 小时' + (m ? ' ' + m + ' 分钟' : '') : m + ' 分钟');
  }

  /* ============================================================
     学习时长：只在「本页在前台」且「真的在学」时累计。

     设计要点（每条都是为了不漏记、不多记）：

     1) 心跳式累计，不是跳段式
        每 TICK 采样一次，按「真实流逝时间」累加，而不是按「两次操作
        的间隔」累加。间隔式会漏掉「用户停手后到切走之间」的那段；
        心跳式每秒结算一次，误差不超过一个 TICK。

     2) 超时整段不计，但不白送
        last 只在真实操作时更新。某次 tick 发现 now-last > IDLE_MS，
        说明人已经走了 —— 这一 tick 一秒都不加，并且从这一刻起停表。
        既不把 IDLE 白送出去，也不继续累积。

     3) 批次持久化
        flush 出来的批次立刻写 localStorage。页面被关掉、浏览器崩了，
        下次打开还能补传。receipt 表按 (user, batch_id) 去重，重复补传
        不会多记。

     4) 多标签页只让一个页面上报
        同一个页面开多个 tab 时，用 BroadcastChannel + localStorage
        选一个 leader 负责上报，其他 tab 只累计自己那份并在切到前台时
        把额度转给 leader。避免同一段时间被 N 个 tab 各记一遍。
     ============================================================ */
  var PAGE_STUDY = {
    lesson: 1, playground: 1, glossary: 1, abbr: 1,
    cheatsheet: 1, interview: 1, search: 1, progress: 1, leaderboard: 1,
/* 流程动画：整页就是一节课，当然要记。 */
  animation: 1,
  /* 完整 flow 实战：长篇技术推演，读它就是在学 */
  'flow-lab': 1,
    /* 3D 互动教学：整节课就是一个全屏课件，读了多久就该记多久 */
    '3d/placement': 1, '3d/dft': 1, '3d/powerplan': 1, '3d/floorplan': 1,
'3d/cts': 1, '3d/routing': 1, '3d/sta': 1, '3d/power': 1, '3d/signoff': 1,
  '3d/synthesis': 1
};
  /* 内容是跨域 iframe 的页面（/animation/ 里放的是 bilibilitoy 的 H5）：
     学员在里面的点击、滚轮、触摸都冒泡不到外层，10 分钟挂机判定会把整段
     时长误判成「人走了」再退回去——看半小时动画只记到 10 分钟。这类页
     改成「页面可见即计时」，只靠 document.hidden 停表。 */
  var NO_IDLE_PAGE = { animation: 1 };
  var studyKey = isLesson && sections.length ? lessonId :
    (PAGE_STUDY[document.body.getAttribute('data-page')] ? '_' + document.body.getAttribute('data-page') : '');
  if (studyKey) {
    (function studyTimer() {
      var IDLE_MS = 600000;   // 10 分钟无操作 → 判挂机
      var TICK_MS = 1000;     // 采样周期
      var FLUSH_MS = 15000;   // 上报周期
      var MAX_BATCH = 60;     // 单批上限，与服务端校验一致
      var LS_BATCH = 'icl.studyq.' + studyKey;   // 未上报批次（按页隔离）
      var LS_LEADER = 'icl.study.leader';

      var accMs = 0;          // 已累计但还没切成批次的毫秒
      var last = performance.now();
      var lastTick = last;
      var away = false;
      var stopped = false;
      var foreground = active();
      var noIdle = !!NO_IDLE_PAGE[document.body.getAttribute('data-page')];
      var batches = loadQueue();
      var posted = false;
      var hasServerTotal = false;
      var timeEl = document.getElementById('lp-time');
      var paused = '';        // 暂停原因，用于文案

      /* ---------- 批次持久化 ---------- */
      function loadQueue() {
        try {
          var q = JSON.parse(localStorage.getItem(LS_BATCH) || '[]');
          return Array.isArray(q) ? q.filter(function (b) {
            // seconds 允许负值：挂机追减的负向修正批也要持久化补传
            return b && typeof b.id === 'string' && typeof b.seconds === 'number' &&
              b.seconds !== 0 && Math.abs(b.seconds) <= 620;
          }) : [];
        } catch (e) { return []; }
      }
      function saveQueue() {
        try {
          // 只保留未确认的批次；上限防止 localStorage 被写爆
          localStorage.setItem(LS_BATCH, JSON.stringify(batches.slice(0, 200)));
        } catch (e) { }
      }

      function fmt(sec) {
        if (!sec) return '';
        if (sec < 60) return sec + ' 秒';
        var m = Math.floor(sec / 60);
        if (m < 60) return m + ' 分钟';
        return Math.floor(m / 60) + ' 时 ' + (m % 60) + ' 分';
      }
      function paintTime() {
        if (!timeEl) return;
        var pending = batches.length || accMs >= 1000;
        var state = stopped ? '登录已失效，请重新登录' :
          paused === 'away' ? '已暂停：页面已切到后台，切回继续计时' :
          paused === 'idle' ? '已暂停：10 分钟无操作，动一下鼠标或滚动继续' :
          batches.some(function (b) { return b.failed; }) ? '上报未成功，正在重试' :
          pending ? '计时中，待同步' : '计时中';
        // 窄屏顶栏放不下「已记录 1 分钟 · 计时中，待同步」这种长句，
        // 会挤成一条竖排看不见。窄屏只显示时长（没有时长就显示一个点），
        // 完整状态放进 title，鼠标悬停/长按可看。
        var narrow = window.matchMedia('(max-width:900px)').matches;
        timeEl.textContent = narrow
          ? '⏱ ' + (known ? fmt(known) : (stopped ? '—' : ''))
          : '⏱ ' + (known ? '已记录 ' + fmt(known) + ' · ' : '') + state;
        timeEl.title = '本页累计学习时长' + (known ? '：' + fmt(known) : '') + '（' + state + '）';
        /* 时长变了，本课完成状态条的「还差几分钟」也要跟着变 */
        if (typeof paintDoneState === 'function') {
          var _t = sections.length, _n = 0;
          sections.forEach(function (s) { if (isDone(s.getAttribute('data-ch'))) _n++; });
          paintDoneState(_t ? Math.round(_n / _t * 100) : 0, _n, _t);
        }
      }

      fetch(API + '/study-time').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || (posted && !hasServerTotal)) return;
        known = Math.max(known, (d.by_lesson || {})[studyKey] || 0);
        paintTime();
      }).catch(function () { });

      /* ---------- 计时状态 ---------- */
      // 2026-12-08 放宽：只要页面可见就计时（焦点在别的窗口也算）——
      // 背题场景经常「开着页面对照手机/笔记」，之前焦点一走就整段不计，
      // 学员实际在学却记不到时间。防挂机仍由「10 分钟无真实操作」兜底。
      function active() { return !away && !document.hidden; }

      // 每秒结算：按真实流逝时间累加，但不超过空闲截止点。
      // winAcc：自上次真实操作以来累计了多少毫秒。判定挂机时整段退回，
      // 保证「人走了之后」这段时间一秒都不留在账上。
      var winAcc = 0;
      var pendingBack = 0;   // 需要向服务端追减的秒数（已上报的部分）
      function markIdle() {
        // 要退回的这段可能已经变成了待发批次（甚至已发出），所以按顺序扣：
        //   1) 先从本地未切批的 accMs 扣；
        //   2) 不够就撤掉还没发出去的批次；
        //   3) 还不够说明已经上报了，那就记进 pendingBack，下一次上报时
        //      作为负向修正发给服务端（服务端只减不增，且有下限保护）。
        var need = winAcc;
        winAcc = 0;
        if (need <= 0) { paused = 'idle'; return; }
        if (accMs >= need) { accMs -= need; paused = 'idle'; return; }
        need -= accMs; accMs = 0;
        for (var i = batches.length - 1; i >= 0 && need > 0; i--) {
          if (batches[i].sending) continue;            // 正在发的动不了
          var bsec = batches[i].seconds * 1000;
          if (bsec <= need) { need -= bsec; batches.splice(i, 1); }
          else {
            batches[i].seconds -= Math.ceil(need / 1000);
            need = 0;
            if (batches[i].seconds <= 0) batches.splice(i, 1);
          }
        }
        saveQueue();
        if (need > 0) pendingBack += Math.ceil(need / 1000);
        paused = 'idle';
      }
      function tick() {
        var now = performance.now();
        if (stopped) { lastTick = now; return; }
        if (!foreground) { lastTick = now; paused = 'away'; return; }
        var gap = now - lastTick;      // 距上一次采样（≈TICK_MS）
        lastTick = now;
        if (gap <= 0) return;
        // 关键：判「是否已经离开」要看距**最后一次真实操作**有多久，
        // 而不是距上一次采样。lastTick 每秒都在动，用它永远判不出空闲。
        // noIdle 的页（跨域 iframe）感知不到内部操作，不做这项判定。
        if (!noIdle && now - last > IDLE_MS) {
          markIdle();                  // 人已经走了：把这一窗口内已记的整段退回
          return;
        }
        // 累计这一 tick，同时记下它落在哪个「活动窗口」里。
        // 一旦后面判定超时，这个窗口内的累计要整段退回 —— 见 markIdle()。
        accMs += gap;
        winAcc += gap;
        paused = '';
      }

      function markActive() {
        var now = performance.now();
        last = now;                 // 只有真实操作才推进「最后一次活动」时刻
        winAcc = 0;                 // 新窗口开始，之前的累计已经"兑现"，不再退回
        if (foreground && !stopped) paused = '';
        lastTick = Math.min(lastTick, now);
        paintTime();
      }

      ['scroll', 'keydown', 'input', 'pointerdown', 'touchstart', 'wheel']
        .forEach(function (ev) {
          window.addEventListener(ev, function (e) {
            if (!e.isTrusted) return;
            markActive();
          }, { passive: true, capture: true });
        });
      var lastMove = 0;
      document.addEventListener('mousemove', function (e) {
        if (!e.isTrusted) return;
        var now = performance.now();
        if (now - lastMove < 2000) return;   // 只用于判定「还在」，无需毫秒精度
        lastMove = now;
        markActive();
      }, { passive: true, capture: true });
      /* 内嵌课件（3D 教学）里的操作不会冒泡到这里，由外壳页转发成自定义事件。
         自定义事件 isTrusted 恒为 false，故单独开通道，不混进上面的真实事件过滤。 */
      window.addEventListener('icl:activity', function () { markActive(); });

      /* ---------- 上报 ---------- */
      function batchId() {
        if (window.crypto.randomUUID) return window.crypto.randomUUID();
        var b = window.crypto.getRandomValues(new Uint8Array(16));
        b[6] = (b[6] & 15) | 64;
        b[8] = (b[8] & 63) | 128;
        return Array.from(b, function (x) { return ('0' + x.toString(16)).slice(-2); })
          .join('').replace(/^(........)(....)(....)(....)/, '$1-$2-$3-$4-');
      }

      // 只有一个 tab 拥有上报权：避免多标签重复计入同一段时间。
      // 用 localStorage 里带时间戳的「leader 记录」做选举：先到先得，
      // leader 每 10 秒续约，超过 25 秒没续约就允许别的 tab 接管。
      var tabId = batchId();
      var isLeader = true;
      // 命名函数声明（不是 IIFE）：后面 flush 定时器里要再调用它来重新选主。
      // 之前写成 (function electLeader(){...})() 具名函数表达式，名字只在
      // 函数体内可见，外部调用会抛 ReferenceError，每 15 秒报错一次。
      function electLeader() {
        try {
          var cur = localStorage.getItem(LS_LEADER);
          var now = Date.now();
          var rec = cur ? JSON.parse(cur) : null;
          // 心跳续约：leader 每 10 秒刷新时间戳；超过 25 秒视为已死
          if (!rec || rec.id === tabId || now - rec.at > 25000) {
            localStorage.setItem(LS_LEADER, JSON.stringify({ id: tabId, at: now }));
            isLeader = true;
          } else {
            isLeader = false;
          }
        } catch (e) { isLeader = true; }
      }
      electLeader();

      function send(batch, drain) {
        batch.sending = true;
        posted = true;
        fetch(API + '/study-time', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
          body: JSON.stringify({
            lesson: studyKey, seconds: batch.seconds, batch_id: batch.id
          })
        }).then(function (r) {
          if (r.ok) return r.json();
          if (r.status >= 400 && r.status < 500 &&
              r.status !== 408 && r.status !== 425 && r.status !== 429) {
            return { rejected: r.status };
          }
          throw new Error('学习时长上报暂时失败');
        }).then(function (d) {
          if (stopped) return;
          if (!d) throw new Error('缺少学习时长回执');
          var i = batches.indexOf(batch);
          if (i >= 0) batches.splice(i, 1);
          saveQueue();                 // 确认后立即从持久化队列里移除
          if (d.rejected) {
            if (d.rejected === 401 || d.rejected === 403) {
              stopped = true;
              batches.length = 0;
              accMs = 0;
              saveQueue();
            }
          } else if (Number.isFinite(d.lesson_seconds)) {
            hasServerTotal = true;
            /* 负向追减批以服务端回执为准（显示要跟着降）；
               正向仍取较大值，避免多 tab 乱序回包把显示抖下去 */
            known = batch.seconds < 0 ? d.lesson_seconds : Math.max(known, d.lesson_seconds);
          } else if (!hasServerTotal) {
            known += Number.isFinite(d.added) ? d.added : batch.seconds;
          }
          paintTime();
          /* 时长刚刚增长：立刻检查有没有「读完但当时不够时长」的章可以补记 */
          if (typeof window.__iclSweepPending === 'function') window.__iclSweepPending();
          if (drain) sendNext();
        }).catch(function () {
          batch.sending = false;
          batch.failed = true;
          saveQueue();
          paintTime();
        }); // 保留同一批次与 UUID，下次重试（服务端按 UUID 去重，重传不会多记）
      }

      function sendNext() {
        if (away || stopped || !isLeader) return;
        for (var i = 0; i < batches.length; i++) {
          if (!batches[i].sending) { send(batches[i], true); return; }
        }
      }

      function flush(leaving) {
        if (stopped) return;
        var s;
        /* 先排挂机追减的负向修正批（服务端只减不增、保底归零），
           再排正向批次 —— 修正必须真的发出去，之前只攒不发导致多记。 */
        while (pendingBack > 0) {
          var cut = Math.min(pendingBack, 620);
          batches.unshift({ id: batchId(), seconds: -cut, sending: false });
          pendingBack -= cut;
        }
        while ((s = Math.min(MAX_BATCH, Math.floor(accMs / 1000))) > 0) {
          batches.push({ id: batchId(), seconds: s, sending: false });
          accMs -= s * 1000;
        }
        saveQueue();                     // 先落盘，再发；关页也不会丢
        if (!isLeader) { paintTime(); return; }   // 非 leader 不占上报通道
        if (leaving) {
          batches.forEach(function (b) { if (!b.sending) send(b, false); });
        } else {
          sendNext();
        }
        paintTime();
      }

      function setForeground(next) {
        var now = performance.now();
        var leaving = foreground && !next;
        // 离开前台前结算最后一段（tick 已覆盖大部分，这里补边界）
        tick();
        foreground = next;
        paused = next ? '' : 'away';
        if (leaving) flush(true);
        if (!next) last = now;    // 离开时冻结 last，回来不会把离开时长算进去
        paintTime();
      }

      // 结算 + 刷新提示
      setInterval(function () {
        if (away || stopped) return;
        tick();
        paintTime();
      }, TICK_MS);

      // 定期上报
      setInterval(function () {
        if (away || stopped) return;
        // 续约 leader
        if (isLeader) {
          try { localStorage.setItem(LS_LEADER, JSON.stringify({ id: tabId, at: Date.now() })); } catch (e) { }
        } else {
          electLeader();
        }
        flush(false);
      }, FLUSH_MS);

      window.addEventListener('online', function () { flush(false); });
      /* 焦点切换不再暂停计时（页面可见即计时）；只有切到后台/最小化
         （visibilitychange → hidden）和关页才停。 */
      document.addEventListener('visibilitychange', function () { setForeground(active()); });
      window.addEventListener('pagehide', function () {
        tick();
        away = true;
        foreground = false;
        flush(true);
      });
      window.addEventListener('pageshow', function () {
        if (!away) return;
        away = false;
        lastTick = performance.now();
        last = performance.now();
        foreground = active();
        flush(false);
      });

      // 页面加载时若还有上次没传完的批次，立刻补传
      if (batches.length) setTimeout(function () { flush(false); }, 1200);
    })();
  }

  /* ============================================================
     每小节的「AI 讲解」按钮。

     两种模式：
       简单 —— 小学生也能懂（多打比方、拆开缩写）
       工作 —— 按真实工作场景讲（上游给什么、这步产出什么、坑在哪）

     点击后打开站内 AI 对话框，直接把整理好的提示词发出去，
     用户不需要自己再组织语言。正文从 DOM 现取，管理员改过的内容
     也能立刻反映进来。
     ============================================================ */
  (function aiExplain() {
    var secs = [].slice.call(document.querySelectorAll('section.ch[data-ch]'));
    if (!secs.length) return;

    // 去掉不该喂给模型的交互件：完成按钮、上下章按钮、AI 按钮自身
    var DROP = '.ch-done,.ch-next,.ch-ai,.fig-gallery';

    function sectionText(sec) {
      var clone = sec.cloneNode(true);
      var h = clone.querySelector('.ch-h');
      var title = h ? (h.querySelector('h2') || {}).textContent || '' : '';
      [].slice.call(clone.querySelectorAll(DROP)).forEach(function (n) { n.remove(); });
      if (h) h.remove();
      var text = (clone.textContent || '')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
      return { title: title.trim(), text: text };
    }

    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.ch-ai-btn') : null;
      if (!btn) return;
      e.preventDefault();
      var sec = btn.closest('section.ch');
      if (!sec) return;
      if (!window.ICL_AI || !window.ICL_AI.explain) {
        showToast('AI 组件还没加载好，稍等一秒再点');
        return;
      }
      var info = sectionText(sec);
      window.ICL_AI.explain(btn.getAttribute('data-mode') || 'simple', info);
    });
  })();

  /* ---------------- 阅读进度条 + 滚动自动记录 + 位置记忆 ---------------- */
  if (isLesson && sections.length) {
    var readbar = document.createElement('div');
    readbar.className = 'readbar';
    readbar.innerHTML = '<i></i>';
    document.body.appendChild(readbar);
    var rbi = readbar.querySelector('i');
    var lastPosSave = 0, lastPosSync = 0;
    /* 阅读位置只存服务器（按账号隔离）：srvPos 是 /api/progress/pos
       回来后填充的内存副本 {chapter, pct}，供落点推导使用 */
    var srvPos = null;

    function curPct() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      return h > 0 ? Math.min(100, Math.round(window.scrollY / h * 1000) / 10) : 0;
    }
    /* 进度条位置写服务器（跨设备续学依据）。force=离开页面前调用，
       用 sendBeacon / fetch keepalive 保证导航前发出。 */
    function syncPos(ch, pct, force) {
      var now = Date.now();
      if (!force && now - lastPosSync < 10000) return;
      lastPosSync = now;
      var body = JSON.stringify({ lesson: lessonId, chapter: ch, pct: pct });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(API + '/progress/pos',
            new Blob([body], { type: 'application/json' }));
        } else {
          fetch(API + '/progress/pos', {
            method: 'POST', keepalive: true,
            headers: { 'Content-Type': 'application/json' }, body: body
          }).catch(function () { });
        }
      } catch (e) { }
    }
    function savePos(force) {
      var now = Date.now();
      if (!force && now - lastPosSave < 800) return;
      lastPosSave = now;
      var s = curSection();
      if (!s) return;
      /* 只上送服务器：章 + 进度条百分比（百分比跨设备通用，px 偏移随屏宽变化）。
         「上次在读的课」同样由服务器 read_pos 承载，本地不再写任何键。 */
      var ch = s.getAttribute('data-ch'), pct = curPct();
      srvPos = { chapter: ch, pct: pct };
      syncPos(ch, pct, force);
    }
    /* 离开页面（点返回首页 / 切走标签页 / 关闭页面）的瞬间强制落盘+上送服务器，
       不受节流限制 —— 保证记下的是「返回当时」的进度。 */
    window.addEventListener('pagehide', function () { savePos(true); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') savePos(true);
    });
    /* 随时返回首页：课页左下角玻璃质感胶囊，点击前先把当前位置落盘 */
    var fab = document.createElement('a');
    fab.className = 'fab-home';
    fab.href = '/';
    fab.title = '返回首页（记住当前学习进度）';
    fab.setAttribute('aria-label', '返回首页');
    fab.innerHTML = '<span class="fh-i">⌂</span><span>首页</span>';
    fab.addEventListener('click', function () { savePos(true); });
    document.body.appendChild(fab);
    /* 定位目标：返回 {i: 章下标, pct: 进度条百分比}。优先级 =
       URL #chapter 锚点 > 服务器位置记录(srvPos) > 进度推导（第一个未完成的章节；
       全部完成则停在最后一章）。服务器记录就是离开时的真实位置，
       一律采用（含第 0 章——一课一章的课，位置百分比是唯一有效的记忆）；
       锚点章与记录一致时沿用记录的百分比。 */
    function targetIdx() {
      var hash = (location.hash || '').replace(/^#/, '');
      var recCh = (srvPos && srvPos.chapter) || null;
      var recPct = (srvPos && srvPos.pct) || 0;
      function idxOf(ch) {
        for (var k = 0; k < sections.length; k++) {
          if (sections[k].getAttribute('data-ch') === ch) return k;
        }
        return -1;
      }
      if (hash) {
        var hi = idxOf(hash);
        if (hi >= 0) return { i: hi, pct: recCh === hash ? recPct : 0 };
      }
      if (recCh) {
        var ri = idxOf(recCh);
        if (ri >= 0) return { i: ri, pct: recPct };
      }
      for (var j = 0; j < sections.length; j++) {
        if (!isDone(sections[j].getAttribute('data-ch'))) return { i: j, pct: 0 };   // 第一个未学
      }
      return { i: sections.length - 1, pct: 0 };    // 全学完：停最后一章
    }

    var anchored = false, anchoredY = 0;
    function scrollToPctOrTop(idx, pct) {
      var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      var y;
      if (pct > 0) {
        y = Math.round(maxScroll * pct / 100);
      } else {
        if (idx < 0 || !sections[idx]) return false;
        y = Math.max(0, sections[idx].offsetTop - 80);
      }
      y = Math.min(y, maxScroll);
      window.scrollTo(0, y);
      anchored = true;
      anchoredY = y;
      return true;
    }
    function anchorTo(idx, notify, pct) {
      if (idx < 0 || !sections[idx]) return false;
      /* 第 0 章且无百分比：本就在页顶，无需定位 */
      if (idx === 0 && !pct) return false;
      var y;
      if (pct > 0) {
        var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        y = Math.min(Math.round(maxScroll * pct / 100), maxScroll);
      } else {
        y = Math.max(0, sections[idx].offsetTop - 80);
      }
      if (Math.abs(window.scrollY - y) < 160 && anchored) return false;
      window.scrollTo(0, y);
      anchored = true;
      anchoredY = y;
      if (notify) {
        var no = (idx + 1 < 10 ? '0' : '') + (idx + 1);
        var h2 = sections[idx].querySelector('h2');
        /* h2 可能在「一课一章」的课上被省略，回落到 data-title */
        var secTitle = (h2 && h2.textContent) || sections[idx].getAttribute('data-title') || '';
        var pct = Math.round(sections.filter(function (s) {
          return isDone(s.getAttribute('data-ch'));
        }).length / sections.length * 100);
        showToast('↩ 已定位到学习位置：' + no + (secTitle ? ' · ' + secTitle : '') +
          '（本课进度 ' + pct + '%）');
      }
      return true;
    }

    function restorePos() {
      if (window.scrollY > 400) return;   // 用户已自行开始阅读，不打断
      var t = targetIdx();
      anchorTo(t.i, true, t.pct);
    }

    /* 服务器进度回填后调用：若之前按空进度落在第 1 章，则按真实进度重新定位。
       必须等位置记录（posReady）就绪后再推导，否则会先落到错误位置。 */
    reanchor = function () {
      posReady.then(function () {
        if (!anchored) { var t0 = targetIdx(); anchorTo(t0.i, true, t0.pct); return; }
        var cur = curSection();
        var curIdx = sections.indexOf(cur);
        var ti = targetIdx();
        if (curIdx <= 0 && ti.i > 0) anchorTo(ti.i, true, ti.pct);
      });
    };
    /* 图片加载后布局会变化，load 后再校准一次（保持同一目标，不弹提示） */
    window.addEventListener('load', function () {
      if (!anchored) return;
      var ti = targetIdx();
      if (ti.i < 0) return;
      if (ti.pct > 0) {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, Math.min(Math.round(h * ti.pct / 100), Math.max(0, h)));
        anchoredY = window.scrollY;
      } else if (ti.i > 0) {
        window.scrollTo(0, Math.max(0, sections[ti.i].offsetTop - 80));
        anchoredY = window.scrollY;
      }
    });

    /* 服务器端阅读位置（跨设备、按账号隔离）：唯一位置来源。
       取回后填入 srvPos 并立即落点定位；失败则按进度推导落点。
       posReady 在 reanchor 里被等待，保证「服务器进度合并」先有位置可用。 */
    var posReady = fetch(API + '/progress/pos')
      .then(function (r) { return r.json(); })
      .then(function (pd) {
        var rows = (pd.items || []).filter(function (x) { return x.lesson === lessonId; });
        if (rows.length && rows[0].chapter) {
          var spct = Math.max(0, Math.min(100, Number(rows[0].pct) || 0));
          srvPos = { chapter: rows[0].chapter, pct: spct };
        }
      })
      .then(function () { restorePos(); })
      .catch(function () { restorePos(); });

    function autoTrack() {
      /* 顶部阅读进度条 */
      var y = window.scrollY;
      var dy = y - lastY;
      lastY = y;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      rbi.style.width = (h > 0 ? Math.min(100, Math.round(y / h * 100)) : 0) + '%';
      savePos();
      /* 跨越检测：章节底边向下越过视口 65% 线的那一刻记为已学。
         只在向下滚动时触发 —— 清除进度后停在中部不会瞬间全部重记，
         重新滚过才会再次记录。 */
      var line = window.innerHeight * 0.65;
      var items = [];
      sections.forEach(function (s) {
        var ch = s.getAttribute('data-ch');
        var isBelow = s.getBoundingClientRect().bottom < line;
        var was = below[ch];
        below[ch] = isBelow;
        if (dy > 0 && isBelow && !was && !isDone(ch)) {
          /* 防刷分：本课有效学习时长不足时不打卡，但要记进 pendingMark ——
             用户已经读到这一章底部了，只是时长还没攒够。滚到底部之后
             通常不会再产生 scroll 事件，如果这里只提示不记账，这章就永远
             打不上卡（阶段三一课只有一章，100% 会踩到）。 */
          if (canMark(ch)) {
            done[key(ch)] = 1;
            items.push({ lesson: lessonId, chapter: ch, done: true });
          } else {
            pendingMark[ch] = true;
            below[ch] = false;
            blockToast(ch, markNeed(ch), known);
          }
        }
      });
      if (items.length) { saveDone(done); paint(); push(items); }
    }

    /* 时长攒够后补记 pendingMark 里的章。
       调用时机：定时器每秒一次 + 每次上报成功后 + 窗口重新获得焦点。
       known 只会随真实学习时间增长，所以这里补记仍然严格受 1/5 规则约束。 */
    function sweepPending() {
      /* 已经滚到页面底部 = 整课都读过了。把还没记的章都挂进 pendingMark，
         之后时长一攒够就自动补记。没有这条，滚到底就停手的用户
         （尤其阶段三一课只有一章的课）永远等不到下一次 scroll。
         前提：必须真的向下滚动过（scrollDepth 达到页面高度的大半），
         或者页面本来就短到一屏装得下 —— 否则打开就判定「读完」等于白送。 */
      var docH = document.documentElement.scrollHeight - window.innerHeight;
      var shortPage = docH <= 80;                       // 一屏装得下
      var atBottom = window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 48;
      var reached = atBottom && (shortPage || maxScrollY >= docH * 0.6);
      if (reached) {
        sections.forEach(function (s) {
          var ch = s.getAttribute('data-ch');
          if (!isDone(ch)) pendingMark[ch] = true;
        });
      }

      var chs = Object.keys(pendingMark);
      if (!chs.length) return;
      var items = [];
      chs.forEach(function (ch) {
        if (isDone(ch)) { delete pendingMark[ch]; delete retryAt[ch]; return; }
        if (retryAt[ch] && known < retryAt[ch]) return;   // 退避中，别发请求
        if (!canMark(ch)) return;
        delete pendingMark[ch];
        delete retryAt[ch];
        done[key(ch)] = 1;
        items.push({ lesson: lessonId, chapter: ch, done: true });
      });
      if (items.length) { saveDone(done); paint(); push(items); }
    }
    window.__iclSweepPending = sweepPending;

    var lastY = window.scrollY || 0;
    var maxScrollY = lastY;              // 本页到达过的最深位置（判「是否真的读到底」）
    window.addEventListener('scroll', function () {
      if (window.scrollY > maxScrollY) maxScrollY = window.scrollY;
    }, { passive: true });
    window.addEventListener('scroll', autoTrack, { passive: true });
    window.addEventListener('resize', autoTrack, { passive: true });
    window.addEventListener('focus', sweepPending);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) sweepPending();
    });
    setInterval(sweepPending, 1000);
    autoTrack();
    /* 落点定位由 posReady（服务器位置取回）驱动，不再从本地记录同步恢复 */
  }

  /* ---------------- 目录 + 滚动高亮 ---------------- */
  var nav = document.getElementById('toc-nav');
  if (nav && sections.length) {
    var html = sections.map(function (s, i) {
      var ch = s.getAttribute('data-ch');
      /* 阶段三一课一章时，章节 h2 与页面 h1 重复会被构建器省略，
         标题改从 data-title 取（老页面没有该属性时回落到 h2）。 */
      var h2 = s.querySelector('h2');
      var title = (h2 && h2.textContent) || s.getAttribute('data-title') || ('第 ' + (i + 1) + ' 章');
      return '<a href="#' + ch + '" data-ch="' + ch + '"><span class="n">' + (i + 1 < 10 ? '0' : '') + (i + 1) +
        '</span>' + title + '</a>';
    }).join('');
    nav.innerHTML = html;
    var cnt = document.getElementById('toc-count');
    if (cnt) cnt.textContent = sections.length + ' 章';
  }

  var links = [].slice.call(document.querySelectorAll('.toc nav a'));
  function spy() {
    var y = window.scrollY + 120, cur = sections[0];
    sections.forEach(function (s) { if (s.offsetTop <= y) cur = s; });
    links.forEach(function (a) { a.classList.toggle('on', cur && a.getAttribute('data-ch') === cur.getAttribute('data-ch')); });
  }
  if (sections.length) { window.addEventListener('scroll', spy, { passive: true }); spy(); }

  /* ---------------- 目录完成标识（首页 .lrow + 导读页课时表 tr[data-period]） ----------------
     同一个「已完成」既要画在首页课程列表上，也要画在阶段三导读的课时表上。
     导读页那张表的每一行是 <tr data-period="N">，链接指向 /lesson/<id>/#<anchor>，
     而之前这里只找 .lrow，导读页的课时表因此永远不显示 ✓。
     现在按「课时行」下发一个通用绘制函数，两处共用同一套判定。 */
  function paintDoneMarks(cat) {
    var perStage = {};
    (cat.lessons || []).forEach(function (L) {
      var chs = L.chapters || [];
      var total = chs.length, n = 0, latest = '';
      chs.forEach(function (c) { if (done[L.id + '/' + c.id]) n++; });
      var full = total > 0 && n === total;
      if (full && chs.length) latest = chs[chs.length - 1].id;

      /* 1) 首页课程行：/lesson/<id>/ 或 /lesson/<id>/#<anchor> 都算 */
      var row = document.querySelector('.lrow[href^="/lesson/' + L.id + '/"]');
      if (row) {
        row.classList.toggle('done', full);
        row.classList.toggle('partial', !full && n > 0);
        var isPeriod = row.hasAttribute('data-period');
        var lno = row.querySelector('.lno');
        /* 阶段三课时行的 lno 是课时号（01/02…），替换成 ✓ 会丢编号，只给普通行换 */
        if (lno && full && !isPeriod) lno.textContent = '✓';
        if (full && !row.querySelector('.ldone')) {
          var lh = row.querySelector('.lh');
          if (lh) lh.insertAdjacentHTML('beforebegin', '<span class="ldone">✓ 已完成</span>');
        }
        if (!full && n > 0 && !row.querySelector('.lpart')) {
          var lh2 = row.querySelector('.lh');
          if (lh2) lh2.insertAdjacentHTML('beforebegin', '<span class="lpart">' + n + '/' + total + '</span>');
        }
        var stage = row.closest('.stage');
        if (stage) {
          var agg = perStage[stage.id] || (perStage[stage.id] = [0, 0, stage]);
          agg[0] += n; agg[1] += total;
        }
      }

      /* 2) 导读页课时表：src 与 href 里的课程 id 都对，就按课时号的单元格打标 */
      var cells = document.querySelectorAll(
        '.stage3-period-table a[href^="/lesson/' + L.id + '/"]');
      Array.prototype.forEach.call(cells, function (a) {
        var tr = a.closest('tr');
        if (!tr || tr.querySelector('.ml-done')) return;
        tr.classList.toggle('done', full);
        /* 编号格与首页 .lrow.done .lno 保持一致：学完就把编号换成绿底 ✓ 小方块。
           用 span 包一层画方块，别直接给 td 上背景 —— td 会被行高撑成一整块绿。 */
        var no = tr.querySelector('td.ml-h');
        if (no) {
          if (!no.getAttribute('data-no')) {
            no.setAttribute('data-no', no.textContent.trim());
          }
          if (full) {
            no.innerHTML = '<span class="ml-yes">✓</span>';
          } else {
            no.textContent = no.getAttribute('data-no');
          }
        }
        if (full) {
          var td = tr.lastElementChild;
          if (td) td.insertAdjacentHTML('beforeend', ' <span class="ml-done">✓ 已完成</span>');
        } else if (n > 0) {
          var td2 = tr.lastElementChild;
          if (td2) td2.insertAdjacentHTML('beforeend', ' <span class="ml-part">' + n + '/' + total + '</span>');
        }
      });
    });
    Object.keys(perStage).forEach(function (sid) {
      var dn = perStage[sid][0], tt = perStage[sid][1], stage = perStage[sid][2];
      if (!tt) return;
      var pct = Math.round(dn / tt * 100);
      var r = stage.querySelector('.stage-r');
      if (!r) return;
      var el = stage.querySelector('.stage-prog');
      if (!el) {
        el = document.createElement('div');
        el.className = 'stage-prog';
        r.insertBefore(el, r.querySelector('.lrows'));
      }
      el.innerHTML = '<div class="sp-bar"><i style="width:' + pct + '%"></i></div>' +
        '<span>' + dn + '/' + tt + ' 章已完成' + (pct === 100 ? ' 🎉' : '') + '</span>';
    });
  }

  /* 导读页也是 data-page="lesson"（它本身是一节课），所以不能再用 !isLesson
     做守卫 —— 那样导读页的课时表永远不绘制完成标识。
     改为按「页面上有没有目录/课时表」判断，页面形态自己说明要不要画。 */
  if (document.querySelector('.lrow') || document.querySelector('.stage3-period-table')) {
    (function () {
      function startCatalog() {
        fetch('/data/catalog.json', { credentials: 'same-origin' })
          .then(function (r) { return r.json(); })
          .then(paintDoneMarks).catch(function () { });
      }
      /* 与服务器进度合并后绘制（换设备也能看到完成标识） */
      fetch(API + '/progress').then(function (r) { return r.json(); }).then(function (d) {
        (d.items || []).forEach(function (it) { if (it.done) done[it.lesson + '/' + it.chapter] = 1; });
        saveDone(done);
        startCatalog();
      }).catch(startCatalog);
    })();

    /* 首页学习排行榜预览：我的排名 + TOP5 */
    (function homeLeaderboard() {
      var list = document.getElementById('hlb-list');
      var me = document.getElementById('hlb-me');
      if (!list) return;
      var loading = false, loaded = false;
      function refresh() {
        if (document.hidden || loading) return;
        loading = true;
        fetch(API + '/leaderboard', { cache: 'no-store' }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, j: j }; });
      }).then(function (res) {
        if (!res.ok) {
          list.innerHTML = '<div class="hlb-empty">登录后查看排行榜</div>';
          return;
        }
        loaded = true;
        var rows = res.j.rows || [];
        if (!rows.length) { list.innerHTML = '<div class="hlb-empty">还没有数据</div>'; return; }
        list.innerHTML = rows.slice(0, 5).map(function (r) {
          var top3 = r.rank >= 1 && r.rank <= 3;
          var rk = rankCell(r.rank, true);
          return '<a class="hlb-row' + (r.is_me ? ' me' : '') + (top3 ? ' top' + r.rank : '') +
            '" href="/leaderboard/">' +
            '<span class="h-rk">' + rk + '</span>' +
            '<span class="h-nm">' + esc2(r.name) + (r.is_me ? '<b class="h-you">我</b>' : '') +
            (r.rank === 1 ? '<i class="hlb-lead">遥遥领先</i>' : '') + '</span>' +
            '<span class="h-tm">' + formatStudyTime(r.seconds) +
            '<i class="h-td">' + formatTodayStudy(r.today_seconds) + '</i></span></a>';
        }).join('');
        var mine = rows.filter(function (r) { return r.is_me; })[0];
        if (mine && me) {
          me.hidden = false;
          me.innerHTML = '我的排名 <b>第 ' + mine.rank + ' 名</b> / 共 ' + rows.length +
            ' 人 · 学习时长 <b>' + formatStudyTime(mine.seconds) + '</b>';
        }
      }).catch(function (e) {
        if (!loaded) list.innerHTML = '<div class="hlb-empty">排行榜加载失败，稍后自动重试</div>';
        if (window.console) console.warn('[排行榜]', e);
      }).finally(function () { loading = false; });
      }
      refresh();
      window.addEventListener('focus', refresh);
      window.addEventListener('pageshow', refresh);
      document.addEventListener('visibilitychange', refresh);
      setInterval(refresh, 15000);
    })();

    /* 首页主按钮「继续学习」：优先用服务器记录的最近阅读位置（按账号隔离、跨设备），
       其次按账号主线进度决定去哪。
       目标链接一律不带锚点——进入课页后由服务器阅读位置精确恢复。 */
    (function continueBtn() {
      var btn = document.getElementById('hh-continue');
      var sub = document.getElementById('hh-sub');
      if (!btn) return;
      function useLast(lesson) {
        btn.href = '/lesson/' + lesson + '/';
        btn.textContent = '继续学习 →';
        if (sub) sub.textContent = '接着上次的位置';
      }
      function fallback() {
        fetch(API + '/next').then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.lesson) return;
          var href = '/lesson/' + d.lesson + '/';
          if (d.chapter) href += '#' + d.chapter;
          btn.href = href;
          if (d.reason === 'anonymous' || d.reason === 'next-undone' && !d.chapter) {
            btn.textContent = '从第一课开始 →';
            return;
          }
          if (d.reason === 'all-done') {
            btn.textContent = '全部学完 · 去复习 →';
            if (sub) sub.textContent = '恭喜，主线课程都学过了';
            return;
          }
          btn.textContent = '继续学习 →';
          if (sub) {
            sub.textContent = d.reason === 'resume' ? '接着上次的位置' : '下一门没学完的课';
          }
        }).catch(function () { });
      }
      fetch(API + '/progress/pos').then(function (r) { return r.json(); }).then(function (d) {
        var first = (d.items || [])[0];
        if (first && first.lesson && first.pct > 0) useLast(first.lesson);
        else fallback();
      }).catch(fallback);
    })();
  }

  /* ---------------- 每章底部「继续下一章」 ---------------- */
  document.querySelectorAll('.ch-next-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      /* 当前章未打卡时先尝试打卡（防刷分：时长不够则提示且不计分） */
      var sec = btn.closest('section.ch');
      var ch = sec && sec.getAttribute('data-ch');
      if (ch && !isDone(ch)) {
        if (canMark(ch)) {
          setDone(ch, true);
        } else {
          blockToast(ch, markNeed(ch), known);
        }
      }

      /* 参考页末节带 data-go：固定回本模块主课，不走主线续学位置 */
      var go = btn.getAttribute('data-go');
      if (go) { location.href = go; return; }

      var nextCh = btn.getAttribute('data-next');
      if (nextCh) {
        var target = document.getElementById(nextCh);
        if (target) {
          window.scrollTo({ top: Math.max(0, target.offsetTop - 80), behavior: 'smooth' });
          return;
        }
      }
      /* 本课最后一章：问服务端下一门该学什么（主线续学位置） */
      fetch(API + '/next').then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.lesson && d.lesson !== lessonId) {
          location.href = '/lesson/' + d.lesson + '/' + (d.chapter ? '#' + d.chapter : '');
        } else {
          var nav = document.querySelector('.end-nav .nav-btn:last-child');
          if (nav) location.href = nav.getAttribute('href');
        }
      }).catch(function () {
        var nav = document.querySelector('.end-nav .nav-btn:last-child');
        if (nav) location.href = nav.getAttribute('href');
      });
    });
  });

  /* ---------------- 阶段折叠（默认展开，状态记忆） ---------------- */
  (function stageCollapse() {
    var LS_STG = 'icl.stageCollapsed';
    function loadCollapsed() {
      try { return JSON.parse(localStorage.getItem(LS_STG) || '{}'); } catch (e) { return {}; }
    }
    function saveCollapsed(o) {
      try { localStorage.setItem(LS_STG, JSON.stringify(o)); } catch (e) { }
    }
    var collapsed = loadCollapsed();
    var toggles = [].slice.call(document.querySelectorAll('.stage-toggle'));
    if (!toggles.length) return;

    function apply(t, stage) {
      var stageEl = t.closest('.stage');
      if (!stageEl) return;
      var isCollapsed = !!collapsed[stage];
      stageEl.classList.toggle('collapsed', isCollapsed);
      t.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
    }
    toggles.forEach(function (t) {
      var stage = t.getAttribute('data-stage');
      apply(t, stage);                              // 初始化：按记忆状态渲染
      t.addEventListener('click', function () {
        collapsed[stage] = !collapsed[stage];
        saveCollapsed(collapsed);
        apply(t, stage);
      });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.click(); }
      });
    });
  })();

  /* ---------------- 术语卡 ---------------- */
  document.querySelectorAll('.term').forEach(function (t) {
    function toggle() { t.classList.toggle('open'); }
    t.addEventListener('click', toggle);
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });

  /* ---------------- 复制代码 ---------------- */
  document.querySelectorAll('.code').forEach(function (box) {
    var btn = box.querySelector('.copy');
    var code = box.querySelector('code');
    if (!btn || !code) return;
    btn.addEventListener('click', function () {
      var text = code.innerText.replace(/\n{3,}/g, '\n\n');
      var ok = function () { btn.textContent = '已复制'; setTimeout(function () { btn.textContent = '复制'; }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok).catch(function () { fallback(text, ok); });
      else fallback(text, ok);
    });
  });
  function fallback(text, cb) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); cb(); } catch (e) { }
    document.body.removeChild(ta);
  }


  /* ---------------- 我的笔记 ---------------- */
  (function notes() {
    var box = document.getElementById('note-box');
    var save = document.getElementById('note-save');
    var msg = document.getElementById('note-msg');
    var state = document.getElementById('note-state');
    if (!box || !save || !isLesson) return;
    var LS_NOTE = 'icl.note.' + lessonId;
    var local = localStorage.getItem(LS_NOTE) || '';

    function saved(text, cls, note) {
      msg.textContent = text;
      msg.className = cls || '';
      if (note) state.textContent = note;
    }

    fetch(API + '/notes/' + lessonId).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.body) {
        box.value = d.body;
        localStorage.setItem(LS_NOTE, d.body);
        if (d.ts) saved('', '', '已从服务器恢复上次保存的内容');
      } else if (local) {
        box.value = local;
      }
    }).catch(function () {
      if (local) { box.value = local; saved('离线：显示本机缓存', 'err'); }
    });

    save.addEventListener('click', function () {
      var body = box.value;
      localStorage.setItem(LS_NOTE, body);
      saved('保存中…');
      fetch(API + '/notes', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson: lessonId, body: body })
      }).then(function (r) {
        if (!r.ok) throw new Error('bad');
        return r.json();
      }).then(function () {
        saved('已保存 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
      }).catch(function () {
        saved('服务器没连上，已存在本机', 'err');
      });
    });

    box.addEventListener('input', function () {
      localStorage.setItem(LS_NOTE, box.value);
    });
  })();

  paint();
  /* 排行榜页由 page.js 渲染，徽章要共用同一套，所以从主块导出。
     注意：本文件由多个独立 IIFE 组成（主块在这里结束），
     导出语句必须留在主块内部，否则拿不到 rankBadge / rankCell。 */
  window.ICL_RANK = { badge: rankBadge, cell: rankCell };
})();

/* ---------- 配图放大（灯箱） ---------- */
(function () {
  if (typeof document === 'undefined') return;
  function boot() {
    var links = document.querySelectorAll('.fig-img .fig-a');
    if (!links.length) return;
    var lb = document.createElement('div');
    lb.id = 'lb';
    lb.innerHTML = '<span class="lb-x" role="button" aria-label="关闭">×</span><img alt=""><div class="lb-t"></div>';
    document.body.appendChild(lb);
    var img = lb.querySelector('img'), tip = lb.querySelector('.lb-t');
    function close() { lb.classList.remove('on'); document.body.style.overflow = ''; }
    lb.addEventListener('click', function (e) { if (e.target.tagName !== 'IMG') close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (e) {
        e.preventDefault();
        var a = this, cap = a.parentNode.querySelector('figcaption');
        img.src = a.getAttribute('href');
        tip.textContent = cap ? cap.textContent : '';
        lb.classList.add('on');
        document.body.style.overflow = 'hidden';
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* ---------- 学习导航：阅读进度条 / 上一课·下一课 / 首页续学 ---------- */
(function () {
  if (typeof document === 'undefined') return;
  var body = document.body;
  var page = body.getAttribute('data-page') || '';

  /* 1) 课程页：顶部阅读进度条（万字长课读到哪，一眼可见） */
  if (page === 'lesson') {
    var bar = document.createElement('div');
    bar.id = 'rbar';
    document.body.appendChild(bar);
    var paint = function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? Math.min(100, Math.round(window.scrollY / h * 100)) : 0) + '%';
    };
    window.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  /* 2) 与 3) 都依赖课程目录 */
  fetch('/data/catalog.json', { credentials: 'same-origin' }).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (cat) {
    var all = cat.lessons || [];
    var byId = {};
    all.forEach(function (L) { byId[L.id] = L; });
    /* 学习顺序以 catalog.route 为准（课表主线）；没有 route 才退回课号排序 */
    var route = (cat.route || []).map(function (id) { return byId[id]; }).filter(Boolean);
    var lessons = route.length ? route : all.slice().sort(function (a, b) {
      return String(a.no).localeCompare(String(b.no), 'zh-Hans-CN', { numeric: true });
    });

    /* 2) 课程页：底部「上一课 / 下一课」已由构建器按主线渲染，这里不再追加
       第二套导航，避免同页出现两条顺序不同的翻页。 */

    /* 3) 首页：续学卡。进度与「最近在读」都取自服务器（按账号隔离）：
       先拉 /api/progress 算总进度与下一章，再拉 /api/progress/pos
       拿最近阅读位置，最后一次性渲染。 */
    if (page === 'home') {
      fetch(API + '/progress').then(function (r) { return r.json(); })
        .catch(function () { return {}; })
        .then(function (pd) {
          var done = {};
          ((pd && pd.items) || []).forEach(function (it) {
            if (it.done) done[it.lesson + '/' + it.chapter] = 1;
          });
          var nDone = 0, nAll = 0, target = null;
          lessons.forEach(function (L) {
            (L.chapters || []).forEach(function (c) {
              nAll++;
              if (done[L.id + '/' + c.id]) nDone++;
            });
          });
          for (var j = 0; j < lessons.length && !target; j++) {
            var chs = lessons[j].chapters || [];
            for (var c2 = 0; c2 < chs.length; c2++) {
              if (!done[lessons[j].id + '/' + chs[c2].id]) { target = { L: lessons[j], c: chs[c2] }; break; }
            }
          }
          var anchor = document.querySelector('.stages');
          if (!anchor) return;
          return fetch(API + '/progress/pos').then(function (r) { return r.json(); })
            .catch(function () { return {}; })
            .then(function (spd) {
              var card = document.createElement('div');
              card.className = 'resumecard';
              var serverLast = spd && spd.items && spd.items[0];
              var lastL = serverLast && byId[serverLast.lesson];
              if (lastL) {
                card.innerHTML = '<span class="rc-t">继续学习</span><b>上次学到：第 ' + lastL.no + ' 课 · ' +
                  esc2(lastL.title) + '</b><span class="rc-p">接着上次的位置</span>' +
                  '<a class="pri" href="/lesson/' + lastL.id + '/">继续学 →</a>' +
                  '<a class="ghost" href="/progress/">看进度</a>';
              } else if (nDone === 0) {
                card.innerHTML = '<span class="rc-t">第一次来？</span><b>从第 1 课开始，按顺序学，每课都有实战</b>' +
                  '<a class="pri" href="/lesson/' + lessons[0].id + '/">开始学习 →</a>' +
                  '<a class="ghost" href="/#plan">先看学习路线</a>';
              } else if (target) {
                card.innerHTML = '<span class="rc-t">继续学习</span><b>上次学到：第 ' + target.L.no + ' 课 · ' +
                  esc2(target.L.title) + '</b><span class="rc-p">' + nDone + '/' + nAll + ' 章已完成</span>' +
                  '<a class="pri" href="/lesson/' + target.L.id + '/#' + target.c.id + '">接着学 →</a>';
              } else {
                card.innerHTML = '<span class="rc-t">全部学完 🎉</span><b>' + nAll + ' 章全部完成</b>' +
                  '<a class="pri" href="/progress/">看进度</a><a class="ghost" href="/">回课程页</a>';
              }
              anchor.parentNode.insertBefore(card, anchor);
            });
        })
        .catch(function () { /* 目录/进度加载失败时静默：页面其余功能不受影响 */ });
    }
  }).catch(function () { /* 目录加载失败时静默：页面其余功能不受影响 */ });

})();
