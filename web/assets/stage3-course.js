(() => {
  const nav = document.querySelector('.s3-nav');
  if (!nav) return;
  const bar = document.querySelector('.top');
  const links = Array.from(nav.querySelectorAll('a'));
  const parts = links.map(a => document.getElementById(a.hash.slice(1)));
  if (parts.some(p => !p)) return;
  function mark() {
    const line = nav.getBoundingClientRect().bottom + 75;
    const index = parts.reduce((last, el, i) => el.getBoundingClientRect().top <= line ? i : last, 0);
    links.forEach((a,i) => i === index ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
  }
  function resize() {
    nav.parentElement.style.setProperty('--s3-head', (bar ? bar.offsetHeight : 56) + 'px');
    mark();
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', mark, {passive:true});

  // 从目录或其他课的深链接进入时，先展开原文所在的折叠区。
  function reveal(hash) {
    const target = document.getElementById(hash.slice(1));
    if (!target || !target.closest('.s3-part')) return;
    for (let el = target; el; el = el.parentElement) {
      if (el.tagName === 'DETAILS') el.open = true;
    }
    target.scrollIntoView({block:'start'});
    mark();
  }
  document.addEventListener('click', ev => {
    const a = ev.target.closest('.s3-part a[href^="#"]');
    if (a && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) reveal(a.hash);
  });
  window.addEventListener('hashchange', () => reveal(location.hash));
  for (const button of document.querySelectorAll('.s3-expand')) {
    const topics = [...button.closest('.s3-part').querySelectorAll('details.s3-topic')];
    const label = () => {
      const all = topics.every(node => node.open);
      button.textContent = (all ? '收起全部' : '展开全部') + button.dataset.label + '进阶';
      button.setAttribute('aria-expanded', String(all));
    };
    topics.forEach(node => node.addEventListener('toggle', label));
    button.addEventListener('click', () => {
      const open = !topics.every(node => node.open);
      topics.forEach(node => { node.open = open; });
      label();
    });
    label();
  }

  const quiz = document.getElementById('quiz');
  const cards = [...quiz.querySelectorAll('[data-qid]')];
  const meter = quiz.querySelector('.s3-meter output');
  const filter = quiz.querySelector('[data-review]');
  const extra = quiz.querySelector('.s3-more');
  const saveNote = quiz.querySelector('.s3-save');
  const backlog = quiz.querySelector('.s3-backlog');
  const lesson = document.body.dataset.lesson;
  const period = Number(nav.dataset.period);
  let reviewing = false;
  let prefix = '';
  const changed = new Set();

  function renderQuiz() {
    const retry = cards.filter(c => c.dataset.status === 'retry').length;
    if (!retry) reviewing = false;
    const ok = list => list.filter(c => c.dataset.status === 'ok').length;
    meter.textContent = `本轮 ${ok(cards.slice(0,6))} / 6　进阶 ${ok(cards.slice(6))} / ${cards.length-6}　待复习 ${retry}`;
    filter.textContent = reviewing ? '显示全部' : '只看待复习';
    filter.disabled = !retry;
    for (const card of cards) {
      card.hidden = reviewing && card.dataset.status !== 'retry';
      for (const btn of card.querySelectorAll('[data-self],[data-choice]')) {
        const state = btn.dataset.self || (btn.dataset.choice === '1' ? 'ok' : 'retry');
        btn.setAttribute('aria-pressed', String(card.dataset.status === state));
      }
    }
    extra.hidden = reviewing && !cards.slice(6).some(card => !card.hidden);
    if (reviewing && !extra.hidden) extra.open = true;
  }

  function memoryOnly() {
    prefix = '';
    backlog.replaceChildren();
    saveNote.textContent = '未登录或浏览器存储不可用。练习标记仅保留在本页。';
  }
  function readLocal(key) {
    try { return JSON.parse(localStorage.getItem(prefix + key) || '{}') || {}; }
    catch { return {}; }
  }
  function writeLocal(key, value) {
    if (!prefix) return;
    try { localStorage.setItem(prefix + key, JSON.stringify(value)); }
    catch { memoryOnly(); }
  }
  function showBacklog() {
    backlog.replaceChildren();
    if (!prefix) return;
    const entries = [];
    for (let n = 1; n <= 41; n++) {
      if (n === period) continue;
      const record = readLocal('q' + n);
      if (!/^03-[\w-]+$/.test(record.lesson)) continue;
      const total = Object.values(record.states || {}).filter(s => s === 'retry').length;
      if (!total) continue;
      const a = document.createElement('a');
      a.href = '/lesson/' + record.lesson + '/#review';
      a.textContent = `第 ${n} 课 · ${total} 题`;
      entries.push(a);
    }
    if (entries.length) backlog.append('其他课待复习　', ...entries);
  }
  function persist() {
    if (!prefix) return;
    const states = {};
    for (const card of cards) {
      if (card.dataset.status) states[card.dataset.qid] = card.dataset.status;
    }
    writeLocal('q' + period, {lesson, states});
  }
  function showReview() {
    reviewing = true;
    for (const node of quiz.querySelectorAll('.s3-recall, .s3-test details')) node.open = false;
    renderQuiz();
  }
  function openReview() {
    if (location.hash !== '#review') return;
    showReview();
    quiz.scrollIntoView();
  }
  window.addEventListener('hashchange', openReview);
  quiz.addEventListener('click', ev => {
    const btn = ev.target.closest('button');
    if (!btn) return;
    const card = btn.closest('[data-qid]');
    if (btn === filter) {
      if (!reviewing) return showReview();
      reviewing = false;
      extra.open = false;
    } else if (btn.hasAttribute('data-reset')) {
      reviewing = false;
      cards.forEach(c => {delete c.dataset.status; changed.add(c.dataset.qid);});
      quiz.querySelectorAll('details').forEach(d => {d.open = false;});
      quiz.querySelector('.s3-test output').textContent = '';
      persist();
    } else if (card) {
      changed.add(card.dataset.qid);
      if (btn.hasAttribute('data-choice')) {
        const pass = btn.dataset.choice === '1';
        card.dataset.status = pass ? 'ok' : 'retry';
        card.querySelector('output').textContent = pass ? '判断正确，请核对理由。' : '请复查依据，读完解析再试一次。';
        card.querySelector('details').open = true;
      } else if (btn.dataset.self) {
        card.dataset.status = btn.dataset.self;
        card.open = false;
        card.querySelector('summary').focus({preventScroll:true});
      }
      persist();
    }
    renderQuiz();
  });
  renderQuiz();

  // 同一组教学数据贯穿 15～18 课，演练结果与工程验收、账号成绩分开。
  const panel = document.querySelector('[data-walk]');
  const samples = {
    15: ['摆放 · 乙占三格，拖动起点避开甲', '乙的起点', 1, 8, 5],
    16: ['拥塞 · 横向需要 38 条，只能过 33 条', '改走其他通道的条数', 0, 8, 0],
    17: ['时序 · 两种分析的数据都提前相同时间', '提前量（ps）', 0, 20, 0]
  };
  function handoff() {
    const row = readLocal('demo15'), net = readLocal('demo16'), timing = readLocal('demo17');
    const rows = [
      ['15 · 合法性', row.value, row.value >= 6, '乙从第 '+row.value+' 格开始'],
      ['16 · 拥塞', net.value, net.value === 5 || net.value === 6, '分流 '+net.value+' 条'],
      ['17 · 时序', timing.value, timing.value === 10, '数据提前 '+timing.value+' ps']
    ];
    panel.innerHTML = `<b>交接演练 · 前三课的试算能支持交接吗？</b>
      <p>下表只读本机当前账号保存的教学试算。未做过可返回前课，也可直接判断下面的独立案例。</p>
      <ul>${rows.map(([label,value,pass,description],i) => {
        const page = readLocal('q'+(15+i)).lesson;
        const state = !Number.isFinite(value) ? '未试算' : description + (pass ? ' · 样例通过' : ' · 需要复查');
        const link = /^03-[\w-]+$/.test(page) ? `<a href="/lesson/${page}/#worked">${label}</a>` : label;
        return `<li>${link}　${state}</li>`;
      }).join('')}</ul>
      <p>独立案例 · 合法性和拥塞已复查，建立通过，计划中的保持视图缺报告。电气检查只完成了时钟网。可以交接吗？</p>
      <div class="s3-choices"><button type="button">可以交接</button><button type="button">先补证据</button></div>
      <output aria-live="polite"></output>`;
    panel.querySelectorAll('button').forEach((button,i) => button.onclick = () => {
      panel.querySelector('output').textContent = (i ? '判断正确。' : '还缺两项。') +
        '保持视图未跑，数据网电气检查也未覆盖。补齐同版报告后再判断，未运行不等于零违例。';
    });
  }
  function setupSample() {
    if (!(period in samples) && period !== 18) return;
    panel.className = 's3-case';
    if (period === 18) return handoff();
    const [title, label, min, max, start] = samples[period];
    panel.innerHTML = `<b>动手试算 · ${title}</b>
      <label>${label} <strong></strong><input type="range" min="${min}" max="${max}" value="${start}"></label>
      <div class="s3-result" aria-live="polite"></div>
      <div class="s3-trial"><button type="button">记入第 18 课演练</button><small role="status"></small></div>`;
    const range = panel.querySelector('input');
    const result = panel.querySelector('.s3-result');
    const status = panel.querySelector('small');
    const signed = n => n > 0 ? '+' + n : String(n);
    function draw() {
      const v = range.valueAsNumber;
      panel.querySelector('strong').textContent = v;
      status.textContent = '';
      if (period === 15) {
        const cells = Array.from({length:10}, (_,i) => {
          const x = i+1, a = x>=2 && x<=5, b = x>=v && x<v+3;
          return `<span data-cell="${a&&b?'bad':a?'a':b?'b':'free'}">${a&&b?'撞':a?'甲':b?'乙':x}</span>`;
        });
        result.innerHTML = `<div class="s3-sites">${cells.join('')}</div>甲占第 2～5 格，乙占第 ${v}～${v+2} 格。`
          + (v<6 ? '仍有重叠。向右挪动乙再试。' : '两者已错开。实机还要核对行、朝向和禁放区。');
      } else if (period === 16) {
        result.textContent = `原通道 ${38-v}/33，邻道 ${14+v}/20。` +
          (v<5 ? `原处仍缺 ${5-v} 条。` : v>6 ? `邻道又缺 ${v-6} 条，问题被转移了。` : '两边都够用。实际还要验证换层接入和绕行代价。');
      } else {
        result.innerHTML = `建立　980 − ${990-v} ＝ <b>${signed(v-10)} ps</b><br>保持　${80-v} − 70 ＝ <b>${signed(10-v)} ps</b><br>`
          + (v<10 ? '新数据仍然迟到。试着加速，观察保持的余量。' : v>10 ? '新数据来得太快，旧数据守不住了。' : '两项刚好到零。实际快慢视图的变化可能不同。');
      }
    }
    const saved = readLocal('demo'+period);
    if (Number.isFinite(saved.value)) range.value = saved.value;
    range.oninput = draw;
    draw();
    panel.querySelector('button').onclick = () => {
      writeLocal('demo'+period, {value:range.valueAsNumber});
      status.textContent = prefix ? '已记下本次教学试算。' : '请登录并允许本地存储后再记录。';
    };
  }
  async function restore() {
    try {
      const res = await fetch('/api/auth/me', {cache:'no-store'});
      if (!res.ok) throw new Error();
      const account = await res.json();
      if (!account.id) throw new Error();
      prefix = 'icl.s3.review.v1:' + account.id + ':';
      const {states = {}} = readLocal('q'+period);
      for (const card of cards) {
        const id = card.dataset.qid;
        if (!changed.has(id) && ['ok','retry'].includes(states[id])) card.dataset.status = states[id];
      }
      saveNote.textContent = '按账号保存在当前浏览器，换设备不会同步。重做只清本课练习，不改学习进度。';
      persist();
      showBacklog();
      renderQuiz();
    } catch { memoryOnly(); }
    setupSample();
    openReview();
  }
  restore();
  reveal(location.hash);
})();
