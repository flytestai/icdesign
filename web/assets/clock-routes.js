// 复用课文的日志表，保证互动题和原始读数来自同一组数据。
(() => {
  const figure = document.querySelector('img[src*="cts-route-delta.svg"]')?.closest('figure');
  if (!figure) return;
  const rows = [...figure.closest('.s3-topic').querySelectorAll('tr')]
    .filter(row => row.cells[0]?.textContent.trim().startsWith('CTS_'));
  if (!rows.length) return;
  const lab = document.createElement('fieldset');
  lab.className = 'clock-routes';
  lab.style.cssText = 'min-width:0;margin:1rem 0;padding:1em;border:1px solid #91a9c2;border-radius:12px';
  lab.innerHTML = `
    <legend><strong>换一根网，自己算一遍</strong></legend>
    <label>网名 <select aria-label="网名"></select></label>
    <label>看哪一列 <select aria-label="线长类型"><option value="1">最长路径</option><option value="3">整网总长</option></select></label>
    <div style="padding:.5em 0"></div>
    <output aria-live="polite" style="display:block"></output>
    <small>根据显示值复算，结果保留两位小数。条形满格为 60 µm。</small>`;
  const [net, metric] = lab.querySelectorAll('select');
  for (const select of [net, metric]) {
    select.style.cssText = 'font:inherit;padding:.25em .5em;margin:.25em .5em .25em 0;border-radius:6px';
  }
  for (const row of rows) net.add(new Option(row.cells[0].textContent.trim()));
  net.value = 'CTS_1195';
  function show() {
    const row = rows[net.selectedIndex];
    const [before, after] = row.cells[Number(metric.value)].textContent.split('→').map(Number);
    const chart = lab.querySelector('div');
    chart.replaceChildren();
    for (const [label, val, color] of [['Guided', before, '#547392'], ['Routed', after, '#007966']]) {
      const bar = document.createElement('div');
      bar.style.cssText = 'height:.75em;border-radius:3px;margin:.25em 0 .5em;background:' + color;
      bar.style.width = Math.min(100, 100 * val / 60) + '%';
      chart.append(label + '　' + val.toFixed(3) + ' µm', bar);
    }
    const diff = after - before;
    const percent = before ? '，变化率为 ' + (diff / before * 100).toFixed(2) + '%' : '，基准为零，跳过百分比';
    lab.querySelector('output').textContent = metric.selectedOptions[0].text +
      (diff < 0 ? '缩短 ' : '增加 ') + Math.abs(diff).toFixed(3) + ' µm' + percent + '。';
  }
  lab.addEventListener('change', show);
  figure.after(lab);
  show();
})();
