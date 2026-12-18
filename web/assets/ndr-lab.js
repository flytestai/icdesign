// 仅用于第 21 课工艺表示例。按千分之一微米计算，避免小数舍入误差。
(() => {
  const figure = document.querySelector('img[src*="cts-ndr-width.svg"]')?.closest('figure');
  if (!figure) return;
  const lab = document.createElement('fieldset');
  lab.className = 'ndr-lab';
  lab.style.cssText = 'min-width:0;border:1px solid #93abc8;border-radius:12px;padding:1em;margin:1.2em 0';
  lab.innerHTML = `
    <legend><strong>自己算一次 · 两根线能放得下吗？</strong></legend>
    <label>金属层 <select name="metal"></select></label>
    <label>规则 <select name="factor"><option value="1">默认</option><option value="2" selected>2W2S</option><option value="3">3W3S</option></select></label>
    <div aria-hidden="true" style="background:#e1eaf4;margin:1em 0;height:2rem;position:relative">
      <div style="height:100%;background:linear-gradient(90deg,#165abd 33.333%,white 33.333% 66.667%,#165abd 66.667%)"></div>
      <span style="position:absolute;top:-15%;height:130%;border-left:3px dashed #b34512;left:50%"></span>
    </div>
    <small>橙色虚线是 0.25 µm 通道的右边界。图示范围固定为 0.50 µm，超出部分省略。</small>
    <output aria-live="polite" style="display:block;margin-top:.6em"></output>`;
  const [metal, factor] = lab.querySelectorAll('select');
  for (let i = 1; i <= 9; i++) metal.add(new Option('M' + i, i));
  metal.value = '5';
  for (const select of [metal, factor]) {
    select.style.cssText = 'font:inherit;padding:.25em .6em;border-radius:6px;margin:.25em .65em .25em 0';
  }
  function calculate() {
    const layer = Number(metal.value);
    const covered = layer >= 2 && layer <= 6;
    const base = layer < 7 ? 50 : layer < 9 ? 500 : 2000;
    const w = base * (covered ? Number(factor.value) : 1);
    const total = 3 * w;
    const um = n => (n / 1000).toFixed(2);
    const reason = covered ? '按所选倍率计算' : '在 M2～M6 范围外，沿用默认值';
    const result = total > 250 ? '放不下，差 ' + um(total - 250) : '几何上放得下，剩 ' + um(250 - total);
    const bar = lab.querySelector('div > div');
    bar.style.width = Math.min(100, total / 5) + '%';
    bar.style.backgroundSize = Math.max(100, total / 5) + '% 100%';
    lab.querySelector('output').textContent =
      'M' + layer + ' ' + reason + '。W 和 S 各为 ' + um(w) + ' µm，两线一缝共 ' + um(total) + ' µm。' + result + ' µm。';
  }
  lab.addEventListener('change', calculate);
  figure.after(lab);
  calculate();
})();
