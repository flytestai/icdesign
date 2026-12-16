(() => {
  const lab = document.querySelector('.sta-lab');
  if (!lab) return;
  lab.innerHTML = `
    <header><strong>两次检查 · 同一条路径</strong><button type="button">复位</button></header>
    <div class="sta-axes">
      <label>源时钟周期 T <b></b><input type="range" min="900" max="1100" step="5" value="1000"></label>
      <label>捕获支路延迟 <b></b><input type="range" min="50" max="250" step="5" value="150"></label>
    </div>
    <div class="sta-context"></div>
    <div class="sta-results" aria-live="polite" aria-atomic="true">
      <div><strong>Setup · 下一拍</strong><output></output><div class="sta-axis"><i></i></div><small></small></div>
      <div><strong>Hold · 当前拍</strong><output></output><div class="sta-axis"><i></i></div><small></small></div>
    </div>
    <small>中线为零，向左表示欠缺，向右表示有余量。两条横轴范围均为 −250 至 +250 ps。固定其余延迟，只改变上方两项。</small>`;
  const [period, capture] = lab.querySelectorAll('input');
  const signed = n => (n > 0 ? '+' : '') + n + ' ps';
  function render() {
    for (const input of [period, capture]) {
      input.previousElementSibling.textContent = input.value + ' ps';
      input.setAttribute('aria-valuetext', input.value + ' ps');
    }
    const t = period.valueAsNumber, c = capture.valueAsNumber;
    lab.querySelector('.sta-context').textContent = '发射支路 100 ps　偏斜 ' + signed(c - 100);
    // 上文教学模型，所有时间均以 ps 表示。建立与保持使用不同的早晚延迟。
    const latest = 100 + 80 + 900, earliest = 100 + 30 + 40;
    const deadline = t + c - 50 - 50, stableUntil = c + 20 + 10;
    const rows = [[deadline, latest, '要求 − 到达'], [earliest, stableUntil, '到达 − 要求']];
    lab.querySelectorAll('.sta-results > div').forEach((card, index) => {
      const [a, b, label] = rows[index], slack = a - b;
      card.dataset.fail = String(slack < 0);
      card.querySelector('output').textContent = signed(slack) + (slack < 0 ? '　违例' : slack ? '　满足' : '　临界');
      card.querySelector('small').textContent = label + '　' + a + ' − ' + b;
      const bar = card.querySelector('i');
      bar.style.left = 50 + Math.min(0, slack) / 5 + '%';
      bar.style.width = Math.abs(slack) / 5 + '%';
    });
  }
  lab.addEventListener('input', render);
  lab.querySelector('button').addEventListener('click', () => {
    for (const input of [period, capture]) input.value = input.defaultValue;
    render();
  });
  render();
})();
