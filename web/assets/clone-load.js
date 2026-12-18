// 按两侧接收脚和线电容演算，图中的节点数保持不变。
(() => {
  const figure = document.querySelector('img[src*="cts-clone-split.svg"]')?.closest('figure');
  if (!figure) return;
  const lab = document.createElement('fieldset');
  lab.className = 'clone-load';
  lab.style.cssText = 'margin:1em 0;padding:1em;min-width:0;border:1px solid #8ea8c0;border-radius:12px';
  lab.innerHTML = `
    <legend><strong>试一试 · 让两边的总负载相等</strong></legend>
    <p>每个输入脚 4 fF。保持 B 的线电容为 6 fF，只调 A 的线电容。</p>
    <label>A 的线电容　<output></output>
      <input type="range" min="0" max="30" value="18" step="1" style="width:100%;margin:.8em 0" aria-label="A 的线电容，单位飞法">
    </label>
    <div data-a></div>
    <div data-b></div>
    <p aria-live="polite" data-verdict></p>
    <button type="button" style="font:inherit;cursor:pointer;color:#174974;background:#eef6ff;border:1px solid #95b6d6;padding:.4em .8em;border-radius:6px">恢复示例</button>`;
  figure.after(lab);
  const input = lab.querySelector('input');
  function branch(selector, title, pins, color) {
    const row = lab.querySelector(selector);
    const text = document.createElement('div');
    const bar = document.createElement('div');
    bar.style.cssText = 'height:12px;border-radius:3px;margin:.35em 0 1em;background:' + color;
    row.append(text, bar);
    return wire => {
      const total = pins * 4 + wire;
      text.textContent = title + '　' + pins + ' × 4 + ' + wire + ' = ' + total + ' fF';
      bar.style.width = (100 * total / 42) + '%';
      return total;
    };
  }
  const loadA = branch('[data-a]', 'A', 3, '#3377ca');
  const loadB = branch('[data-b]', 'B', 5, '#118672');
  function update() {
    const wire = input.valueAsNumber;
    lab.querySelector('output').textContent = wire + ' fF';
    const delta = loadA(wire) - loadB(6);
    lab.querySelector('[data-verdict]').textContent = delta === 0
      ? '两边都是 26 fF。线阻和输入边沿还可能不同，要用报告确认延迟。'
      : (delta > 0 ? 'A 比 B' : 'B 比 A') + ' 多 ' + Math.abs(delta) + ' fF。' +
        (delta > 0 ? '试着减小 A 的线电容。' : '试着增大 A 的线电容。');
  }
  input.addEventListener('input', update);
  lab.querySelector('button').addEventListener('click', () => {
    input.value = input.defaultValue;
    update();
  });
  update();
})();
