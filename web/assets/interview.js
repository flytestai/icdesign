/* ============================================================
   面试题库页（/interview/）渲染脚本
   数据源 /data/interview.json（tools/build.py 从 _interview.md 解析），
   每题带 stage（课程阶段）、topics（技术环节，可多标签）、
   round（面试轮次）、hot（高频标记）。

   功能：
   1) 阶段 pill 导航筛选（带计数与阶段色点）
   2) 技术环节 pill 筛选（第二行，多标签维度，place/cts 交集天然支持）
   3) 关键词搜索（问题 + 参考答案 + 追问点，命中高亮由浏览器原生处理）
   3) 每题两张 AI 讲解按钮（简单 / 工作），调 aiwidget 的
      ICL_AI.explain(mode, {title, text})，把题目 + 参考答案 +
      追问点一起喂给模型 —— 与课程页 AI 按钮同一套交互。

   页面本身计学习时长（app.js PAGE_STUDY.interview + 服务端
   EXTRA_STUDY_PAGES 已含 interview），右上角 lp-time 正常走动。
   ============================================================ */
(function () {
  var pillsEl = document.getElementById('ivp-pills');
  var tpillsEl = document.getElementById('ivp-tpills');
  var listEl = document.getElementById('ivp-list');
  var qEl = document.getElementById('ivp-q');
  var nEl = document.getElementById('ivp-n');
  if (!listEl) return;

  var data = null;      // {total, stages:[...], topics:[...], items:[...]}
  var curStage = 0;     // 0 = 全部阶段
  var curTopic = '';    // '' = 全部技术环节；题可多标签，命中即显示（交集天然支持）
  var kw = '';

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 本页自己的轻提示（复用 app.css 的 .aiw-toast 样式）
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'aiw-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.remove(); }, 350);
    }, 2200);
  }

  // 缓存穿透：interview.js 由构建期 bust() 加了 ?v=构建指纹，
  // 用同一个版本号请求 /data/interview.json，保证数据和脚本同步更新，
  // 不会出现「新脚本 + 旧题库数据」的错位。
  function dataUrl() {
    var v = '';
    var tag = document.querySelector('script[src*="interview.js"]');
    if (tag) {
      var m = (tag.getAttribute('src') || '').match(/v=([^&]+)/);
      if (m) v = m[1];
    }
    if (!v) v = document.documentElement.getAttribute('data-build') || String(Date.now());
    return '/data/interview.json?v=' + encodeURIComponent(v);
  }

  fetch(dataUrl())
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(init)
    .catch(function () {
      listEl.innerHTML = '<p class="ivp-err">题库数据加载失败，请刷新重试。</p>';
    });

  function init(d) {
    data = d;
    renderPills();
    renderTopicPills();
    paintCount();
    render();
    qEl.addEventListener('input', function () {
      kw = qEl.value.trim().toLowerCase();
      render();
    });
    pillsEl.addEventListener('click', function (e) {
      var pill = e.target.closest ? e.target.closest('.ivp-pill') : null;
      if (!pill) return;
      curStage = +pill.getAttribute('data-stage') || 0;
      [].slice.call(pillsEl.querySelectorAll('.ivp-pill')).forEach(function (p) {
        p.classList.toggle('on', p === pill);
      });
      render();
    });
    tpillsEl.addEventListener('click', function (e) {
      var pill = e.target.closest ? e.target.closest('.ivp-pill') : null;
      if (!pill) return;
      curTopic = pill.getAttribute('data-topic') || '';
      [].slice.call(tpillsEl.querySelectorAll('.ivp-pill')).forEach(function (p) {
        p.classList.toggle('on', p === pill);
      });
      render();
    });
    // AI 讲解按钮（与课程页 .ch-ai-btn 同一套按钮，这里的事件源是题卡）
    listEl.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.ch-ai-btn') : null;
      if (!btn) return;
      e.preventDefault();
      var card = btn.closest('.iv-card');
      var it = card && data ? data.items[+card.getAttribute('data-idx')] : null;
      if (!it) return;
      if (!window.ICL_AI || !window.ICL_AI.explain) {
        toast('AI 组件还没加载好，稍等一秒再点');
        return;
      }
      var text = '面试题：' + it.q + '\n参考答案：' + it.a +
        (it.extra ? '\n追问/加分点：' + it.extra : '');
      window.ICL_AI.explain(btn.getAttribute('data-mode') || 'simple',
        { title: it.q, text: text });
    });
  }

  function renderPills() {
    var html = '<button type="button" class="ivp-pill on" data-stage="0">全部 <i>' + data.total + '</i></button>';
    data.stages.forEach(function (s) {
      html += '<button type="button" class="ivp-pill" data-stage="' + s.id + '">' +
        '<i class="ivp-dot" style="background:' + s.color + '"></i>' + esc(s.name) +
        ' <i>' + s.count + '</i></button>';
    });
    pillsEl.innerHTML = html;
  }

  // 技术环节筛选行：一题可属于多个环节（place/cts 交集），计数按含该标签的题数
  function renderTopicPills() {
    if (!tpillsEl || !data.topics) return;
    var html = '<button type="button" class="ivp-pill ivp-tpill on" data-topic="">' +
      '全部环节 <i>' + data.total + '</i></button>';
    data.topics.forEach(function (t) {
      html += '<button type="button" class="ivp-pill ivp-tpill" data-topic="' + esc(t.id) + '">' +
        '<i class="ivp-dot" style="background:' + t.color + '"></i>' + esc(t.name) +
        ' <i>' + t.count + '</i></button>';
    });
    tpillsEl.innerHTML = html;
  }

  function paintCount() {
    // render() 里会重算，这里先占位
    if (nEl) nEl.textContent = '';
  }

  function match(it) {
    if (curStage && it.stage !== curStage) return false;
    if (curTopic && (it.topics || []).indexOf(curTopic) < 0) return false;
    if (!kw) return true;
    return (it.q + ' ' + it.a + ' ' + (it.extra || '')).toLowerCase().indexOf(kw) >= 0;
  }

  function render() {
    if (!data) return;
    var shown = [];
    data.items.forEach(function (it, i) {
      if (match(it)) shown.push({ it: it, idx: i });
    });
    if (nEl) nEl.textContent = '共 ' + shown.length + ' 题';
    if (!shown.length) {
      listEl.innerHTML = '<p class="ivp-err">没有命中的题目，换个关键词试试。</p>';
      return;
    }
    var stageMeta = {};
    data.stages.forEach(function (s) { stageMeta[s.id] = s; });
    var topicMeta = {};
    (data.topics || []).forEach(function (t) { topicMeta[t.id] = t; });
    var html = '';
    shown.forEach(function (row) {
      var it = row.it;
      var st = stageMeta[it.stage] || { id: 0, name: '', color: '#888' };
      // 技术环节小标签：一题可能多环节（如 布局+时钟树），逐个展示
      var tchips = (it.topics || []).map(function (tid) {
        var tm = topicMeta[tid] || { name: tid, color: '#888' };
        return '<span class="iv-topic" style="color:' + tm.color + '">#' + esc(tm.name) + '</span>';
      }).join('');
      // q_html / a_html / extra_html 由构建期用课程页同款 inline() 渲染
      // （**粗体**、`代码`），答案已按句自动分段成 <p>，直接 innerHTML。
      // 整卡为 details 折叠结构：summary 是题头+题干，默认 open 展开答案。
      var q = it.q_html || esc(it.q);
      var a = it.a_html || (it.a ? '<p>' + esc(it.a) + '</p>' : '');
      var ex = it.extra_html || (it.extra ? '<p>' + esc(it.extra) + '</p>' : '');
      html += '<details class="iv-card" data-idx="' + row.idx + '" open>' +
        '<summary class="iv-sum">' +
          '<div class="iv-card-h">' +
            '<span class="iv-twist" aria-hidden="true"></span>' +
            '<span class="iv-tag" style="background:' + st.color + '">' + esc(st.name) + '</span>' +
            tchips +
            '<span class="iv-round">' + esc(it.round) + '</span>' +
            (it.hot ? '<span class="iv-hot">高频</span>' : '') +
            '<span class="ch-ai">' +
              '<button type="button" class="ch-ai-btn" data-mode="simple" title="AI 讲解：小学生也能懂" aria-label="AI 讲解：简单模式"><span>🧒</span><span class="aiw-txt">简单</span></button>' +
              '<button type="button" class="ch-ai-btn" data-mode="work" title="AI 讲解：按工作场景" aria-label="AI 讲解：工作模式"><span>💼</span><span class="aiw-txt">工作</span></button>' +
            '</span>' +
          '</div>' +
          '<div class="iv-q">' + q + '</div>' +
        '</summary>' +
        '<div class="iv-body">' +
          (a ? '<div class="iv-a"><b>参考答案</b>' + a + '</div>' : '') +
          (ex ? '<div class="iv-extra"><b>追问 / 加分</b>' + ex + '</div>' : '') +
        '</div>' +
        '</details>';
    });
    listEl.innerHTML = html;
  }
})();
