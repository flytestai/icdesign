/* IC 后端学院 · 前端交互：进度同步 / 目录 / 术语卡 / 自测 / 代码复制 */
/* ---------------- 旧页面自愈 ----------------
   症状：改了样式和逻辑、也部署了，用户却说「还是老样子」。
   根因是 HTML 本身被浏览器/代理近似缓存，页面里引用的 ?v= 还是旧的，
   于是 CSS/JS 全是旧的 —— 页面看起来「什么都没变」。
   做法：<html data-build> 是构建指纹，/api/health 返回服务端当前指纹，
   不一致就让浏览器重新拉一次页面（带 cache-bust 参数绕过缓存层）。
   只刷一次：用 sessionStorage 记标记，避免服务端也旧时来回死循环。 */
(function () {
  try {
    var local = document.documentElement.getAttribute('data-build');
    if (!local) return;                       // 老构建没这个属性，交给下面正常流程
    fetch('/api/health', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.build || d.build === local) return;
        var KEY = 'icl.healed';
        if (sessionStorage.getItem(KEY) === d.build) return;   // 本会话已经刷过
        sessionStorage.setItem(KEY, d.build);
        var u = new URL(location.href);
        u.searchParams.set('_v', d.build);
        location.replace(u.toString());
      })
      .catch(function () { });
  } catch (e) { }
})();

(function () {
  'use strict';
  var API = '/api';
  /* HTML 转义（放在最前面，供全文件使用；避免依赖文件末尾定义的顺序问题） */
  function esc2(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  var LS_UID = 'icl.uid', LS_DONE = 'icl.done', LS_QUEUE = 'icl.queue';

  /* ---------------- 排行榜名次奖杯（前三名专用） ----------------
     三个名次用三种**不同造型**的奖杯，不是同一个杯换颜色：
       第 1 名 金杯：宽口弧形碗身 + 大双耳 + 杯身五角星 + 三层底座，带放射光芒；
       第 2 名 银杯：高脚窄碗 + 小耳 + 束腰立柱 + 圆盘底座；
       第 3 名 铜杯：直筒带箍 + 无耳 + 方形底座。
     全部用内联 SVG，不依赖 emoji 字体 —— 不同系统上 emoji 长得不一样，
     「荣誉感」会被系统字体吃掉。
     画布 64×80（比原来的 24×26 大得多）：小画布塞不下描边、高光、
     底座层次这些细节，放大后就是一团色块，所以整体重绘。 */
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
    /* 尺寸放大：榜首 46px（原 34），二三名 40px（原 29）。
       首页侧栏宽度只有约 300px，small 版必须更小（26 / 22），
       否则会压到姓名 —— 这里由 JS 直接给尺寸，不靠 CSS 覆盖。 */
    var size = small ? (rank === 1 ? 26 : 22) : (rank === 1 ? 46 : 40);
    var uid = 'r' + rank + (small ? 's' : 'l') + Math.random().toString(36).slice(2, 7);
    var gid = uid + 'g', sid = uid + 's', rid = uid + 'r';
    /* 金属渐变用「斜向 + 三段」：亮 → 中 → 暗，模拟圆柱反光；
       再叠一层横向高光，比单色渐变立体得多。 */
    var stops = rank === 1
      ? '<stop offset="0" stop-color="#fff3c4"/><stop offset=".28" stop-color="#f9d24e"/>' +
        '<stop offset=".58" stop-color="#e0a91b"/><stop offset="1" stop-color="#9c6a08"/>'
      : rank === 2
        ? '<stop offset="0" stop-color="#ffffff"/><stop offset=".28" stop-color="#dfe7f0"/>' +
          '<stop offset=".58" stop-color="#b3c2d3"/><stop offset="1" stop-color="#77879c"/>'
        : '<stop offset="0" stop-color="#f9dcc0"/><stop offset=".28" stop-color="#dc9f63"/>' +
          '<stop offset=".58" stop-color="#b87333"/><stop offset="1" stop-color="#7d4a1c"/>';
    var edge = rank === 1 ? '#8a5f06' : rank === 2 ? '#6d7d92' : '#6b3d13';
    var shine = rank === 1 ? '#fffbe4' : rank === 2 ? '#ffffff' : '#ffeede';

    var art = '';
    if (rank === 1) {
      /* ---- 冠军金杯：宽口弧形碗身 + 大双耳 + 杯身星 + 三层阶梯底座 ---- */
      art =
        /* 杯口沿（上沿略宽，双线做出厚度） */
        '<path d="M12.5 14.5 H51.5 V19.6 H12.5 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<path d="M14.6 17 H49.4" stroke="' + shine + '" stroke-width="1.1" opacity=".8"/>' +
        /* 碗身：上宽下收的圆弧，底部收到小半径 */
        '<path d="M14.6 19.6 H49.4 C49.4 33.5 43.6 43.4 32 45.4 C20.4 43.4 14.6 33.5 14.6 19.6 Z" ' +
        'fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.9" stroke-linejoin="round"/>' +
        /* 左侧竖向高光（金属反光的关键） */
        '<path d="M20.4 22 C20.4 31.5 23 39 27.2 42.2 C23.4 40.4 20.9 33.6 20.9 25.6 Z" fill="' + shine + '" opacity=".62"/>' +
        /* 右侧暗部，加强圆柱感 */
        '<path d="M43.4 22.6 C43 31.6 40.2 39 36.4 42.3 C40.8 40 43.8 32 43.8 24 Z" fill="' + edge + '" opacity=".2"/>' +
        /* 双耳：先粗描边再叠渐变，做出环形厚度 */
        '<path d="M14.9 22 C6 23 6 35.4 14.9 36.4" fill="none" stroke="' + edge + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M14.9 22 C6 23 6 35.4 14.9 36.4" fill="none" stroke="url(#' + gid + ')" stroke-width="2.9" stroke-linecap="round"/>' +
        '<path d="M49.1 22 C58 23 58 35.4 49.1 36.4" fill="none" stroke="' + edge + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M49.1 22 C58 23 58 35.4 49.1 36.4" fill="none" stroke="url(#' + gid + ')" stroke-width="2.9" stroke-linecap="round"/>' +
        /* 杯身五角星 */
        '<path d="M32 24.2 L34.6 30.8 L41.6 31.2 L36.2 35.6 L38 42.4 L32 38.6 L26 42.4 L27.8 35.6 L22.4 31.2 L29.4 30.8 Z" ' +
        'fill="' + shine + '" stroke="' + edge + '" stroke-width="1" stroke-linejoin="round"/>' +
        /* 束腰立柱（上宽下窄） */
        '<path d="M26.4 45.4 H37.6 L35.8 53.4 H28.2 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        /* 三层阶梯底座：颈台 → 斜腰 → 底盘，每层都比上层宽 */
        '<path d="M21.5 53.4 H42.5 V57.2 H21.5 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M16.5 57.2 H47.5 L50.5 64.4 H13.5 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M10.5 64.4 H53.5 V71.6 H10.5 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<path d="M12.8 67.2 H51.2" stroke="' + shine + '" stroke-width="1.2" opacity=".65"/>' +
        /* 底盘投影，把奖杯「坐实」在台子上 */
        '<ellipse cx="32" cy="72.4" rx="22" ry="2.6" fill="' + edge + '" opacity=".22"/>';
    } else if (rank === 2) {
      /* ---- 亚军银杯：高脚窄碗 + 小耳 + 杯颈 + 阶梯圆台底座 ---- */
      art =
        '<path d="M16.5 15.5 H47.5 V20 H16.5 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M18.4 17.6 H45.6" stroke="' + shine + '" stroke-width=".95" opacity=".8"/>' +
        /* 碗身：比金杯窄、比金杯深，显得优雅 */
        '<path d="M18.4 20 H45.6 C45.6 32.8 40.6 40.6 32 42.4 C23.4 40.6 18.4 32.8 18.4 20 Z" ' +
        'fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<path d="M22.8 22.4 C22.8 30.4 25 36.8 28.4 39.6 C25.2 37.8 23.2 31.4 23.2 25.6 Z" fill="' + shine + '" opacity=".62"/>' +
        '<path d="M41.2 22.8 C40.8 30.2 38.6 36.4 35.4 39.2 C39 37.2 41.6 30.4 41.6 24.6 Z" fill="' + edge + '" opacity=".18"/>' +
        /* 小耳 */
        '<path d="M18.7 22.4 C12.8 23.2 12.8 32.6 18.7 33.4" fill="none" stroke="' + edge + '" stroke-width="3.9" stroke-linecap="round"/>' +
        '<path d="M18.7 22.4 C12.8 23.2 12.8 32.6 18.7 33.4" fill="none" stroke="url(#' + gid + ')" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M45.3 22.4 C51.2 23.2 51.2 32.6 45.3 33.4" fill="none" stroke="' + edge + '" stroke-width="3.9" stroke-linecap="round"/>' +
        '<path d="M45.3 22.4 C51.2 23.2 51.2 32.6 45.3 33.4" fill="none" stroke="url(#' + gid + ')" stroke-width="2.2" stroke-linecap="round"/>' +
        /* 杯身环纹 + 中央菱形，比金杯克制 */
        '<path d="M20.6 27.6 H43.4" stroke="' + shine + '" stroke-width="1.1" opacity=".85"/>' +
        '<path d="M32 28.8 L35 32 L32 35.2 L29 32 Z" fill="' + shine + '" stroke="' + edge + '" stroke-width=".85"/>' +
        /* 杯颈：细长，是「高脚杯」的关键，缺了就变矮胖 */
        '<path d="M28.8 42.4 H35.2 L34.2 50.6 H29.8 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.3" stroke-linejoin="round"/>' +
        /* 阶梯圆台底座：颈环 → 圆台 → 底盘，底面要厚，否则看着像压扁的圆饼 */
        '<ellipse cx="32" cy="51" rx="7.2" ry="2.4" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.3"/>' +
        '<path d="M24.8 51 C24.8 55.4 28 58 32 58 C36 58 39.2 55.4 39.2 51" ' +
        'fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.3" stroke-linejoin="round"/>' +
        '<ellipse cx="32" cy="62.2" rx="16" ry="5.2" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5"/>' +
        /* 底盘侧面加高：从 62.2 拉到 69，厚度感才出得来 */
        '<path d="M16 62.2 V69 C16 72.2 23.2 74.6 32 74.6 C40.8 74.6 48 72.2 48 69 V62.2" ' +
        'fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<ellipse cx="32" cy="69.4" rx="16" ry="5.2" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5"/>' +
        '<path d="M19.6 66.4 C19.6 66.4 24.8 69.6 32 69.6" stroke="' + shine + '" stroke-width="1.2" fill="none" opacity=".55"/>' +
        '<ellipse cx="32" cy="75.6" rx="18.5" ry="2.4" fill="' + edge + '" opacity=".2"/>';
    } else {
      /* ---- 季军铜杯：短耳窄碗 + 束腰 + 方底座，轮廓比前两款更朴素紧凑 ---- */
      art =
        /* 杯口沿 */
        '<path d="M20 16 H44 V20.4 H20 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M21.8 18.1 H42.2" stroke="' + shine + '" stroke-width=".9" opacity=".75"/>' +
        /* 碗身：直壁略带收腰，和「宽口碗」「高脚窄碗」都不同 */
        '<path d="M20 20.4 H44 L41.8 37.6 C41.8 40 37.4 41.8 32 41.8 C26.6 41.8 22.2 40 22.2 37.6 Z" ' +
        'fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<path d="M23.4 22 C23.4 28 24.1 33.8 25.2 38 C23.8 36.4 22.7 30.4 22.7 25.4 Z" fill="' + shine + '" opacity=".5"/>' +
        '<path d="M40.6 22.4 C40.4 29 39.5 34.8 38.2 38.2 C40.2 36.4 41.4 30 41.4 24 Z" fill="' + edge + '" opacity=".16"/>' +
        /* 短耳：铜杯也有耳，只是比金杯小，避免像水桶 */
        '<path d="M20.3 22.8 C15.5 23.6 15.5 31.2 20.3 32" fill="none" stroke="' + edge + '" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path d="M20.3 22.8 C15.5 23.6 15.5 31.2 20.3 32" fill="none" stroke="url(#' + gid + ')" stroke-width="1.9" stroke-linecap="round"/>' +
        '<path d="M43.7 22.8 C48.5 23.6 48.5 31.2 43.7 32" fill="none" stroke="' + edge + '" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path d="M43.7 22.8 C48.5 23.6 48.5 31.2 43.7 32" fill="none" stroke="url(#' + gid + ')" stroke-width="1.9" stroke-linecap="round"/>' +
        /* 一道箍：铜杯的标志性纹样 */
        '<path d="M21.2 26.2 H42.8" stroke="' + edge + '" stroke-width="2.6"/>' +
        '<path d="M21.2 26.2 H42.8" stroke="url(#' + gid + ')" stroke-width="1.5"/>' +
        /* 束腰立柱 */
        '<path d="M27.8 41.8 H36.2 L35 51.2 H29 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        /* 方底座：颈台 → 斜腰 → 底盘 */
        '<path d="M22.5 51.6 H41.5 V55.4 H22.5 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M17.5 55.4 H46.5 L49 62.6 H15 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M12 62.6 H52 V69.6 H12 Z" fill="url(#' + gid + ')" stroke="' + edge + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M14.2 65.4 H49.8" stroke="' + shine + '" stroke-width="1.1" opacity=".55"/>' +
        '<ellipse cx="32" cy="70.4" rx="20.5" ry="2.4" fill="' + edge + '" opacity=".2"/>';
    }

    var defs = '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' + stops + '</linearGradient>';
    if (rank === 1) {
      /* 冠军独有：杯后光晕（径向渐变）+ 顶部微光，衬托「最高荣誉」 */
      defs += '<radialGradient id="' + rid + '" cx=".5" cy=".42" r=".58">' +
        '<stop offset="0" stop-color="#ffe9a0" stop-opacity=".62"/>' +
        '<stop offset=".55" stop-color="#ffd75e" stop-opacity=".22"/>' +
        '<stop offset="1" stop-color="#ffd75e" stop-opacity="0"/></radialGradient>';
    }
    return '<svg class="rkb ' + m.cls + (small ? ' sm' : '') + '" viewBox="0 0 64 80" width="' + size +
      '" height="' + Math.round(size * 80 / 64) + '" role="img" aria-label="第 ' + rank + ' 名 ' + m.name +
      '" xmlns="http://www.w3.org/2000/svg"><defs>' + defs + '</defs>' +
      (rank === 1 ? '<circle cx="32" cy="36" r="31" fill="url(#' + rid + ')"/>' : '') +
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
  function loadDone() {
    try { return JSON.parse(localStorage.getItem(LS_DONE) || '{}'); } catch (e) { return {}; }
  }
  function saveDone(d) { localStorage.setItem(LS_DONE, JSON.stringify(d)); }

  var done = loadDone();
  var lessonId = document.body.getAttribute('data-lesson') || '';
  var isLesson = document.body.getAttribute('data-page') === 'lesson' && !!lessonId;
  var sections = [].slice.call(document.querySelectorAll('section.ch'));
  var below = {};                        // 章 → 底边是否已在视口 65% 线上方（跨越检测基线）
  var pendingMark = {};                  // 章 → 已读完但当时时长不够，等时长够再补打卡
  var retryAt = {};                      // 章 → 被服务端拒绝后，等 known 涨到多少秒再重试
  var reanchor = null;                   // 服务器进度回填后校正落点（课程页赋值）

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

  function queue(payload) {
    var q = [];
    try { q = JSON.parse(localStorage.getItem(LS_QUEUE) || '[]'); } catch (e) { }
    q.push(payload);
    localStorage.setItem(LS_QUEUE, JSON.stringify(q.slice(-200)));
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
      saveDone(done); paint();
      /* 服务器进度到位后再校正落点：本地无位置记录时按进度推导 */
      if (typeof reanchor === 'function') reanchor();
    }).catch(function () { });
  }

  /* 离线队列补传 */
  (function flush() {
    var q = [];
    try { q = JSON.parse(localStorage.getItem(LS_QUEUE) || '[]'); } catch (e) { return; }
    if (!q.length) return;
    localStorage.removeItem(LS_QUEUE);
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
    lesson: 1, playground: 1, quiz: 1, exam: 1, glossary: 1, abbr: 1,
    cheatsheet: 1, search: 1, progress: 1, leaderboard: 1
  };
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
            return b && typeof b.id === 'string' && typeof b.seconds === 'number' && b.seconds > 0;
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
          paused === 'away' ? '已暂停：本页不在前台，切回继续计时' :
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
      function active() { return !away && !document.hidden && document.hasFocus(); }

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
        if (now - last > IDLE_MS) {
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
            known = Math.max(known, d.lesson_seconds);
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
      window.addEventListener('blur', function () { setForeground(false); });
      window.addEventListener('focus', function () { setForeground(active()); });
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
    var LS_POS = 'icl.pos.' + lessonId;
    var lastPosSave = 0;

    function savePos() {
      var now = Date.now();
      if (now - lastPosSave < 800) return;
      lastPosSave = now;
      var s = curSection();
      if (s) { try { localStorage.setItem(LS_POS, s.getAttribute('data-ch')); } catch (e) { } }
    }
    /* 定位目标：优先本地位置记录；没有（换设备/清缓存）则按进度推导 =
       第一个未完成的章节；全部完成则停在最后一章。 */
    function targetIdx() {
      /* URL 里带 #chapter 锚点（从「继续学习」或「下一章」跳转而来）时优先用它 */
      var hash = (location.hash || '').replace(/^#/, '');
      if (hash) {
        for (var h = 0; h < sections.length; h++) {
          if (sections[h].getAttribute('data-ch') === hash) return h;
        }
      }
      var rec = null;
      try { rec = localStorage.getItem(LS_POS); } catch (e) { }
      if (rec) {
        for (var i = 0; i < sections.length; i++) {
          if (sections[i].getAttribute('data-ch') === rec) {
            if (i > 0) return i;
            break;                                  // 记在第一章：按进度重新推导
          }
        }
      }
      for (var j = 0; j < sections.length; j++) {
        if (!isDone(sections[j].getAttribute('data-ch'))) return j;   // 第一个未学
      }
      return sections.length - 1;                   // 全学完：停最后一章
    }

    var anchored = false;
    function anchorTo(idx, notify) {
      if (idx <= 0 || !sections[idx]) return false;
      var y = Math.max(0, sections[idx].offsetTop - 80);
      if (Math.abs(window.scrollY - y) < 160 && anchored) return false;
      window.scrollTo(0, y);
      anchored = true;
      if (notify) {
        var no = (idx + 1 < 10 ? '0' : '') + (idx + 1);
        var h2 = sections[idx].querySelector('h2');
        var pct = Math.round(sections.filter(function (s) {
          return isDone(s.getAttribute('data-ch'));
        }).length / sections.length * 100);
        showToast('↩ 已定位到学习位置：' + no + ' · ' + (h2 ? h2.textContent : '') +
          '（本课进度 ' + pct + '%）');
      }
      return true;
    }

    function restorePos() {
      anchorTo(targetIdx(), true);
    }

    /* 服务器进度回填后调用：若之前按空进度落在第 1 章，则按真实进度重新定位 */
    reanchor = function () {
      if (!anchored) { anchorTo(targetIdx(), true); return; }
      var cur = curSection();
      var curIdx = sections.indexOf(cur);
      var ti = targetIdx();
      if (curIdx <= 0 && ti > 0) anchorTo(ti, true);
    };
    /* 图片加载后布局会变化，load 后再校准一次（保持同一目标章节，不弹提示） */
    window.addEventListener('load', function () {
      if (!anchored) return;
      var ti = targetIdx();
      if (ti <= 0) return;
      window.scrollTo(0, Math.max(0, sections[ti].offsetTop - 80));
    });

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
    restorePos();
  }

  /* ---------------- 目录 + 滚动高亮 ---------------- */
  var nav = document.getElementById('toc-nav');
  if (nav && sections.length) {
    var html = sections.map(function (s, i) {
      var ch = s.getAttribute('data-ch');
      return '<a href="#' + ch + '" data-ch="' + ch + '"><span class="n">' + (i + 1 < 10 ? '0' : '') + (i + 1) +
        '</span>' + s.querySelector('h2').textContent + '</a>';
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
            '<span class="h-nm">' + esc2(r.name) + (r.is_me ? '<b class="h-you">我</b>' : '') + '</span>' +
            '<span class="h-tm">' + formatStudyTime(r.seconds) + '</span></a>';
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

    /* 首页主按钮改为「继续学习」：按账号真实进度决定去哪 */
    (function continueBtn() {
      var btn = document.getElementById('hh-continue');
      var sub = document.getElementById('hh-sub');
      if (!btn) return;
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

  /* ---------------- 自测答案 ---------------- */
  document.querySelectorAll('.q-item').forEach(function (q, i) {
    var btn = q.querySelector('.q-show');
    if (btn) btn.addEventListener('click', function () { q.classList.add('open'); });
    var no = q.querySelector('.q-no');
    if (no) no.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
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
  var LS_DONE = 'icl.done';
  function loadJSON(k, def) {
    try { return JSON.parse(localStorage.getItem(k) || def); } catch (e) { return JSON.parse(def); }
  }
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

    /* 3) 首页：续学卡（按主线顺序找下一章没学完的位置） */
    if (page === 'home') {
      var done = loadJSON(LS_DONE, '{}');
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
      if (anchor) {
        var card = document.createElement('div');
        card.className = 'resumecard';
        if (nDone === 0) {
          card.innerHTML = '<span class="rc-t">第一次来？</span><b>从第 1 课开始，按顺序学，每课都有实战和自测</b>' +
            '<a class="pri" href="/lesson/' + lessons[0].id + '/">开始学习 →</a>' +
            '<a class="ghost" href="/#plan">先看学习路线</a>';
        } else if (target) {
          card.innerHTML = '<span class="rc-t">继续学习</span><b>上次学到：第 ' + target.L.no + ' 课 · ' +
            esc2(target.L.title) + '</b><span class="rc-p">' + nDone + '/' + nAll + ' 章已完成</span>' +
            '<a class="pri" href="/lesson/' + target.L.id + '/#' + target.c.id + '">接着学 →</a>';
        } else {
          card.innerHTML = '<span class="rc-t">全部学完 🎉</span><b>' + nAll + ' 章全部完成，去做各阶段验收卷</b>' +
            '<a class="pri" href="/exam/">去验收</a><a class="ghost" href="/progress/">看进度</a>';
        }
        anchor.parentNode.insertBefore(card, anchor);
      }
    }
  }).catch(function () { /* 目录加载失败时静默：页面其余功能不受影响 */ });

})();
