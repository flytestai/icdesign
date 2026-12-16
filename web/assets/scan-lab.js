(() => {
  const lab = document.querySelector('.scan-lab');
  if (!lab) return;
  // 四个实例的位置不动。切换的只是扫描链的前后级关系。
  const pos = { A: 0, B: 90, C: 10, D: 100 };
  const orders = ['ABCD', 'ACBD'];
  const x = id => 36 + pos[id] * 4.2;
  let order, bits, tick, shiftedOut;
  lab.innerHTML = `
    <div class="scan-head"><strong>四级扫描链 · 逐拍练习</strong><span>教学模型</span></div>
    <div class="scan-switch" role="group" aria-label="切换扫描连接，切换时从零开始">
      <button type="button" data-order="0">重排前</button>
      <button type="button" data-order="1">重排后</button>
    </div>
    <p class="scan-route"></p>
    <svg viewBox="0 0 492 196" role="img" aria-label="四个扫描寄存器的水平位置与当前数据">
      <defs><marker id="scan-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#006f74"/></marker></defs>
      <g class="scan-wires"></g><g class="scan-cells"></g>
    </svg>
    <div class="scan-buttons">
      <button type="button" data-bit="1">移入 1</button>
      <button type="button" data-bit="0">移入 0</button>
      <button type="button" data-clear>清零</button>
    </div>
    <output aria-live="polite"></output>
    <small>每按一次走一拍。先移入 1，再移入 0，看 1 在哪只寄存器。换序会清零，再做一遍。弧线只表示连接，距离按横坐标计算。</small>`;
  const find = s => lab.querySelector(s);
  function paint() {
    find('.scan-cells').innerHTML = Array.from('ACBD', id => {
      const value = bits[id];
      return `<g transform="translate(${x(id)},111)">
        <rect x="-17" y="-22" width="34" height="44" rx="5" fill="${value ? '#006f74' : '#fff'}" stroke="#006f74" stroke-width="1.5"/>
        <text y="7" fill="${value ? '#fff' : '#143449'}" font-weight="700">${value}</text>
        <text y="44">${id}</text><text y="68" font-size="15">${pos[id]}</text>
      </g>`;
    }).join('') + '<text x="246" y="179" font-size="16">位置（µm）</text>';
    const state = Array.from('ACBD', id => id + '=' + bits[id]).join('　');
    find('output').textContent = '第 ' + tick + ' 拍　' + state + '　移出 ' + shiftedOut;
  }
  function reset(index) {
    order = orders[index];
    bits = {A:0, B:0, C:0, D:0};
    tick = 0;
    shiftedOut = '—';
    lab.querySelectorAll('[data-order]').forEach(btn =>
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.order) === index)));
    const lens = [];
    find('.scan-wires').innerHTML = Array.from(order.slice(1), (to,i) => {
      const from = order[i];
      lens.push(Math.abs(pos[from] - pos[to]));
      const a = x(from) + 6, b = x(to) - 6;
      const top = [0, 53, 25][i];
      return `<path d="M${a} 88 C${a} ${top},${b} ${top},${b} 86" marker-end="url(#scan-arrow)" />`;
    }).join('');
    find('.scan-route').textContent = order.split('').join(' → ') + '　' + lens.join(' + ') + ' = ' +
      lens.reduce((a,b) => a+b,0) + ' µm';
    paint();
  }
  lab.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-order')) return reset(Number(button.dataset.order));
    if (button.hasAttribute('data-clear')) return reset(orders.indexOf(order));
    // 每一级在同一时钟沿读取前级旧值，避免一拍穿过整条链。
    shiftedOut = bits[order[order.length-1]];
    const before = bits;
    bits = {};
    Array.from(order).forEach((id,i) => {
      bits[id] = i ? before[order[i-1]] : Number(button.dataset.bit);
    });
    tick++;
    paint();
  });
  reset(0);
})();
