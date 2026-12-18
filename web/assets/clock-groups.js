// 教学模型只改变 MUX 后 C、D 的共同延迟。两组各自比较，时间单位为 ps。
(() => {
  const figure = document.querySelector('img[src*="cts-shared-mux.svg"]')?.closest('figure');
  if (!figure) return;
  const lab = document.createElement('fieldset');
  lab.className = 'clock-groups';
  lab.style.cssText = 'min-width:0;padding:1em;border:1px solid #a8bdd2;border-radius:12px;margin:1.2em 0';
  lab.innerHTML = `
    <legend><strong>动手试 · 两个组都能在 40 ps 以内吗？</strong></legend>
    <label>共享段延迟变化　<output></output>
      <input type="range" min="-30" max="30" step="5" value="0" aria-label="共享段延迟变化，单位 ps" style="width:100%;margin:1em 0">
    </label>
    <div style="display:flex;flex-wrap:wrap;gap:.5em">
      <button type="button" data-step="0">恢复原值</button>
      <button type="button" data-step="20">试加 20 ps</button>
      <button type="button" data-step="-10">试减 10 ps</button>
    </div>
    <div data-results aria-live="polite"></div>
    <small>条形满格为 80 ps。只比较本例有效接收脚的极差，实际结果以相同模式和角的报告为准。</small>`;
  const input = lab.querySelector('input');
  const results = lab.querySelector('[data-results]');
  const signed = n => (n > 0 ? '+' : '') + n + ' ps';
  function update() {
    const shift = Number(input.value);
    lab.querySelector('output').textContent = signed(shift);
    input.setAttribute('aria-valuetext', signed(shift));
    results.replaceChildren();
    for (const [group, pin, base] of [['SG1', 'A', 260], ['SG2', 'B', 200]]) {
      const c = 230 + shift, d = 240 + shift;
      const max = Math.max(base, c, d), min = Math.min(base, c, d);
      const span = max - min;
      const section = document.createElement('div');
      section.style.margin = '1em 0';
      const bar = document.createElement('div');
      bar.style.cssText = 'height:10px;border-radius:6px;margin:.35em 0;background:#dce6f0';
      const fill = document.createElement('div');
      fill.style.cssText = 'height:100%;border-radius:6px';
      fill.style.width = span / 80 * 100 + '%';
      fill.style.background = span <= 40 ? '#057460' : '#b44d12';
      bar.append(fill);
      const label = document.createElement('strong');
      label.textContent = group + '　' + span + ' ps · ' + (span <= 40 ? '达标' : '超出 ' + (span - 40) + ' ps');
      section.append(label, bar, pin + ' ' + base + '，C ' + c + '，D ' + d + '。最大 ' + max + ' − 最小 ' + min + ' = ' + span + ' ps');
      results.append(section);
    }
  }
  for (const button of lab.querySelectorAll('button')) {
    button.style.cssText = 'border:1px solid #b6cce6;border-radius:7px;padding:.4em .7em;background:#edf5ff;color:#164373;cursor:pointer;font:inherit';
    button.addEventListener('click', () => {
      input.value = button.dataset.step;
      update();
    });
  }
  input.addEventListener('input', update);
  figure.after(lab);
  update();
})();
