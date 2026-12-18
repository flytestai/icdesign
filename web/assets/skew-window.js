// 六个教学接收点，单位 ps。按包含两个边界的窗口统计。
(() => {
  const figure = document.querySelector('img[src*="sg-window-lab.svg"]')?.closest('figure');
  if (!figure) return;
  const groups = [[400, 428, 445, 468, 485, 513], [400, 405, 410, 503, 508, 513]];
  const lab = document.createElement('fieldset');
  lab.className = 'skew-window';
  lab.style.cssText = 'margin:1.2em 0;padding:1em;min-width:0;border:1px solid #95b2cf;border-radius:12px';
  lab.innerHTML = `
    <legend><strong>拖动时间窗口，找最密的一段</strong></legend>
    <label>接收点分布
      <select style="font:inherit;border-radius:6px;padding:.3em .5em">
        <option>组 A</option><option>组 B</option>
      </select>
    </label>
    <p data-stats></p>
    <label>窗口起点　<output></output>
      <input style="width:100%;margin:.7em 0" type="range" min="400" max="453" value="428" step="1" aria-label="窗口起点，单位 ps">
    </label>
    <div aria-hidden="true" style="position:relative;height:42px;background:#e3edf6;margin:0 .45em">
      <div data-band style="position:absolute;height:100%;background:#b1d5fc;border-inline:2px dashed #185887;box-sizing:border-box"></div>
    </div>
    <p data-result aria-live="polite"></p>
    <button type="button" style="font:inherit;color:#15447a;background:#edf5ff;border:1px solid #a8c3df;border-radius:7px;padding:.4em .7em;cursor:pointer">移到覆盖最多的位置</button>
    <small style="display:block;margin-top:.6em">窗口固定宽 60 ps，含两端。练习按总体标准差计算，真实报告以工具统计范围为准。</small>`;
  const select = lab.querySelector('select');
  const start = lab.querySelector('input');
  const band = lab.querySelector('[data-band]');
  const scale = v => (100 * v / 113) + '%';
  band.style.width = scale(60);
  const markers = groups[0].map(() => {
    const point = document.createElement('span');
    point.style.cssText = 'position:absolute;top:50%;transform:translate(-50%,-50%);width:8px;height:14px;border-radius:6px';
    band.parentElement.append(point);
    return point;
  });
  function covered(values, left) {
    return values.filter(x => x >= left && x <= left + 60);
  }
  function update() {
    const values = groups[select.selectedIndex];
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const sigma = Math.sqrt(values.reduce((s, x) => s + (x - mean) ** 2, 0) / values.length);
    lab.querySelector('[data-stats]').textContent = '平均 ' + mean + ' ps　·　标准差 ' + sigma.toFixed(1) + ' ps';
    const left = Number(start.value);
    const inside = covered(values, left);
    const range = left + ' 至 ' + (left + 60) + ' ps';
    start.setAttribute('aria-valuetext', range);
    lab.querySelector('output').textContent = range;
    band.style.left = scale(left - 400);
    values.forEach((x, i) => {
      markers[i].style.left = scale(x - 400);
      markers[i].style.background = inside.includes(x) ? '#006757' : '#a85017';
    });
    const pct = (100 * inside.length / values.length).toFixed(1);
    lab.querySelector('[data-result]').textContent = '当前覆盖 ' + inside.length + ' / 6（' + pct + '%）。' +
      (inside.length ? '窗口内的到达时间为 ' + inside.join('、') + ' ps。' : '试着移向两端。');
  }
  start.addEventListener('input', update);
  select.addEventListener('change', update);
  lab.querySelector('button').addEventListener('click', () => {
    const values = groups[select.selectedIndex];
    let best = 400;
    for (let x = 401; x <= 453; x++) {
      if (covered(values, x).length > covered(values, best).length) best = x;
    }
    start.value = best;
    update();
  });
  figure.after(lab);
  update();
})();
