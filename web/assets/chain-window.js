// 两组单周期教学路径，时钟变化量以 ps 表示，保持数据延迟不变。
(() => {
  const figure = document.querySelector('img[src*="cts-repeat-schedule.svg"]')?.closest('figure');
  if (!figure) return;
  const lab = document.createElement('fieldset');
  lab.className = 'chain-window';
  lab.style.cssText = 'min-width:0;margin:1em 0;padding:1em;border:1px solid #95b2cf;border-radius:12px';
  lab.innerHTML = `
    <legend><strong>移动 F2 · 哪一段让出了时间？</strong></legend>
    <label>切换例题
      <select style="max-width:100%;font:inherit;padding:.25em">
        <option>图 6 · 提前发射</option>
        <option>图 10 · 推迟捕获</option>
      </select>
    </label>
    <p>单位为 ps。窗口与 Hold 是练习假设，仅检查三段 Setup 和中段 Hold。</p>
    <div data-controls></div>
    <div style="display:grid;grid-template-columns:repeat(3, minmax(0,1fr));gap:5px;text-align:center">
      <div>第一段</div><div>中间段</div><div>第三段</div>
      <strong></strong><strong></strong><strong></strong>
    </div>
    <p data-feedback aria-live="polite"></p>
    <button type="button" style="font:inherit;color:#174974;background:#eef6ff;border:1px solid #95b6d6;border-radius:6px;padding:.4em .8em;cursor:pointer">恢复初值</button>`;
  figure.after(lab);
  const select = lab.querySelector('select');
  const values = lab.querySelectorAll('div > strong');
  const feedback = lab.querySelector('[data-feedback]');
  function slider(name, start) {
    const label = document.createElement('label');
    label.style.display = 'block';
    label.innerHTML = name + '　<output></output><input type="range" style="width:100%;margin:.7em 0" min="0" max="200" step="5" value="' + start + '">';
    lab.querySelector('[data-controls]').append(label);
    return label.querySelector('input');
  }
  const limit = slider('窗口允许的最大移动量', 180);
  const hold = slider('中段原有 Hold 余量', 170);
  const move = slider('F2 实际移动量', 0);
  const signed = n => n > 0 ? '+' + n : String(n);
  function render() {
    const early = select.selectedIndex === 0;
    move.max = limit.value;
    const x = move.valueAsNumber;
    const remaining = hold.valueAsNumber - x;
    for (const input of [limit, hold, move]) {
      input.parentElement.querySelector('output').textContent = input.value + ' ps';
    }
    const setup = early ? [200 - x, x - 100, 50] : [200, x - 100, 200 - x];
    setup.forEach((slack, i) => {
      values[i].textContent = signed(slack);
      values[i].style.cssText = 'padding:.5em 0;border-radius:5px;' + (slack < 0 ?
        'color:#922a10;background:#ffe5dc' : 'color:#075949;background:#dbf4ed');
    });
    const allowed = Math.min(limit.valueAsNumber, hold.valueAsNumber);
    const range = allowed < 100 ? '没有可行值，最多能借 ' + allowed + ' ps。' :
      '可行移动量为 100～' + allowed + ' ps。';
    const issues = [];
    if (setup[1] < 0) issues.push('中段 Setup 还差 ' + (-setup[1]) + ' ps');
    if (remaining < 0) issues.push('中段 Hold 还差 ' + (-remaining) + ' ps');
    feedback.textContent = 'F2 ' + (early ? '提前' : '推迟') + x + ' ps，中段 Hold 剩 ' +
      signed(remaining) + ' ps。' + (issues.length ? issues.join('，') + '。' : '本例四项均非负。') + range;
  }
  lab.addEventListener('input', render);
  select.addEventListener('change', render);
  lab.querySelector('button').addEventListener('click', () => {
    limit.value = limit.defaultValue;
    hold.value = hold.defaultValue;
    move.value = move.defaultValue;
    render();
  });
  render();
})();
