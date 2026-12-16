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
  const quiz = document.getElementById('quiz');
  const cards = [...quiz.querySelectorAll('.s3-test,.s3-recall')];
  const meter = quiz.querySelector('.s3-meter output');
  const filter = quiz.querySelector('[data-review]');
  let reviewing = false;
  function update() {
    const ok = cards.filter(c => c.dataset.status === 'ok').length;
    const retry = cards.filter(c => c.dataset.status === 'retry').length;
    meter.textContent = '已掌握 ' + ok + ' / ' + cards.length + '　待复习 ' + retry;
    filter.textContent = reviewing ? '显示全部' : '只看待复习';
    filter.disabled = !reviewing && !retry;
    cards.forEach(card => card.hidden = reviewing && card.dataset.status !== 'retry');
  }
  quiz.addEventListener('click', ev => {
    const btn = ev.target.closest('button');
    if (!btn) return;
    const card = btn.closest('.s3-test,.s3-recall');
    if (btn === filter) {
      reviewing = !reviewing;
      cards.forEach(c => {if (c.dataset.status === 'retry') c.querySelectorAll('details').forEach(d => d.open = false);});
    } else if (btn.hasAttribute('data-reset')) {
      reviewing = false;
      cards.forEach(c => delete c.dataset.status);
      quiz.querySelectorAll('details').forEach(d => d.open = false);
      quiz.querySelectorAll('[aria-pressed]').forEach(b => b.removeAttribute('aria-pressed'));
      quiz.querySelector('.s3-test output').textContent = '';
    } else if (card) {
      if (btn.hasAttribute('data-choice')) {
        const pass = btn.dataset.choice === '1';
        card.dataset.status = pass ? 'ok' : 'retry';
        card.querySelector('output').textContent = pass ? '判断正确，请核对理由。' : '这一步需要复查，可以再选一次。';
        card.querySelector('details').open = true;
      } else if (btn.dataset.self) {
        card.dataset.status = btn.dataset.self;
        card.open = false;
        card.querySelector('summary').focus({preventScroll:true});
      }
      card.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      if (!cards.some(c => c.dataset.status === 'retry')) reviewing = false;
    }
    update();
  });
  update();
})();
