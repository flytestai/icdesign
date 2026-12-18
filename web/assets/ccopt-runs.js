// 只比较同一报告阶段的最差余量，不保存输入。
(() => {
  const figure = document.querySelector('img[src*="ccopt-run-tradeoff.svg"]')?.closest('figure');
  if (!figure) return;
  const lab = document.createElement('fieldset');
  lab.className = 'ccopt-runs';
  lab.style.cssText = 'min-width:0;margin:1em 0;padding:1em;border:1px solid #95b2cf;border-radius:12px';
  const checks = ['Setup', 'Hold'];
  const trials = [['A ×1.0', -44, 14], ['B ×1.5', 9, 4], ['C ×2.0', 16, -31]];
  const row = ([name, ...values]) => `
    <strong>${name}</strong>
    ${values.map((v, i) => `<input type="number" step="any" required
      style="box-sizing:border-box;width:100%;min-width:0;font:inherit;padding:.25em"
      value="${v}" aria-label="${name} ${checks[i]}（ps）">`).join('')}`;
  lab.innerHTML = `
    <legend><strong>哪组值得继续验证？</strong></legend>
    <p>填入最差余量和最低要求，单位为 ps。上图保留原例，修改只影响下方判断。</p>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4em;align-items:center">
      <span>试验</span><strong>Setup</strong><strong>Hold</strong>
      ${trials.map(row).join('')}
      ${row(['门槛', 0, 0])}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:.6em;margin:1em 0">
      <button type="button">Hold 至少 5 ps</button>
      <button type="button">恢复例题</button>
    </div>
    <div aria-live="polite" aria-atomic="true"></div>`;
  const inputs = [...lab.querySelectorAll('input')];
  const [reserve, reset] = lab.querySelectorAll('button');
  const feedback = lab.querySelector('[aria-live]');
  function compare() {
    const values = inputs.map(el => el.valueAsNumber);
    if (!values.every(Number.isFinite)) {
      feedback.textContent = '请填齐每项数值。没有报告的项目不能按 0 ps 计算。';
      return;
    }
    const limits = values.slice(-2);
    const results = trials.map(([name], i) => {
      const shortages = [];
      limits.forEach((limit, j) => {
        const gap = limit - values[2 * i + j];
        if (gap > 0) shortages.push(checks[j] + ' 差 ' + Number(gap.toPrecision(10)) + ' ps');
      });
      const line = document.createElement('div');
      line.textContent = name + '　' + (shortages.join('，') || '两项达标，继续查各视图及 DRV');
      return line;
    });
    feedback.replaceChildren(...results);
  }
  lab.addEventListener('input', compare);
  reserve.addEventListener('click', () => {
    inputs[inputs.length - 1].value = '5';
    compare();
  });
  reset.addEventListener('click', () => {
    inputs.forEach(el => { el.value = el.defaultValue; });
    compare();
  });
  figure.after(lab);
  compare();
})();
