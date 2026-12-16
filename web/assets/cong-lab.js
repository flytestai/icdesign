(() => {
  const bg = '#102c40', teal = '#5be3c2', amber = '#ffbc61', white = '#f5f9ff';
  const box = (x,y,w,h,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>`;
  const label = (x,y,t,c=white,size=14) => `<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-size="${size}">${t}</text>`;
  const svg = (desc,h,body) => `<svg viewBox="0 0 400 ${h}" role="img" aria-label="${desc}">${box(0,0,400,h,bg)}${body}</svg>`;
  function choices(name, items) {
    return `<div class="cg-row" role="group" aria-label="${name}">${items.map((v,i)=>`<button type="button" aria-pressed="${i===0}">${v}</button>`).join('')}</div>`;
  }
  function lab(el,title,controls,render) {
    el.innerHTML = `<header>${title}<small>交互示意 · 教学数据</small></header>${controls}<div class="cg-plot"></div><output aria-live="polite"></output>`;
    const update = () => {
      const state = [...el.querySelectorAll('.cg-row')].map(row=>[...row.children].findIndex(btn=>btn.getAttribute('aria-pressed') === 'true'));
      el.querySelectorAll('input').forEach(input=>{
        state.push(+input.value);
        input.nextElementSibling.textContent = input.value + input.dataset.unit;
      });
      const [plot,detail] = render(...state);
      el.querySelector('.cg-plot').innerHTML = plot;
      el.querySelector('output').textContent = detail;
    };
    el.addEventListener('click', e=>{
      if (!e.target.matches('button')) return;
      for (const b of e.target.parentElement.children) b.setAttribute('aria-pressed', String(b===e.target));
      update();
    });
    el.addEventListener('input',update);
    update();
  }
  function grid(mode,cluster) {
    const colors=['#224459','#256781','#167a80','#ffc36c','#ff9767','#ff695e'];
    let g = label(200,25,'中心窗口   '+['H 38/33    V 19/21','H 38/33   缺 5','V 19/21   余 2'][mode]);
    for(let y=0;y<5;y++) for(let x=0;x<9;x++) {
      const center=x===4 && y===2;
      const h = center ? 5 : cluster && x>0 && x<8 && y>0 && y<4 ? 5-Math.abs(x-4)-Math.abs(y-2) : 0;
      const v = x===7 && y===0 ? 2 : 0;
      const d = (mode===2?0:h)+(mode===1?0:v);
      const a=13+x*42, b=38+y*33;
      g+=box(a,b,38,29,colors[d]);
      if(d) g+=label(a+19,b+20,(v?'V':'H')+'+'+d,d>2?bg:white);
      if(center) g+=`<rect x="${a-1}" y="${b-1}" width="40" height="31" fill="none" stroke="white" stroke-width="2" rx="3"/>`;
    }
    g+=label(200,225,'H ↔ 横向     V ↕ 纵向     +数字 = 缺口',white,15);
    const desc=mode===2?'白框的 V 方向尚余 2 个单位。右上角另有一处 V 缺 2。切回 H，检查同一个白框。':
      cluster?'横向缺口连成一片。相邻格也在争轨道，先查整段通道、PG 占用和穿越总线。':'中心 H 缺 5，周围没有显示同向溢出。先查邻层和绕行代价，再做试布线。';
    return [svg(desc,242,g)+'<div class="cg-scale">白框是固定观察点。深色表示当前方向未溢出，不能据此算出剩余容量。</div>',desc];
  }
  function channel(width,used) {
    const raw=width*17, cap=raw-used, scale=350/272;
    const desc=`${width} × 17 − ${used} = ${cap} 个可用单位。`+(cap<200?`还缺 ${200-cap}。先查能否分流或拓宽通道。`:`账面余量 ${cap-200}，还要验证引脚接入、过孔和邻层。`);
    const g=label(200,25,'横向总线 · 比较垂直截面的容量')+
      box(25,48,raw*scale,26,teal)+box(25+cap*scale,48,used*scale,26,amber)+
      box(25,111,200*scale,26,'#a3bcff')+
      `<path d="M${25+cap*scale} 40v107" stroke="white" stroke-width="2" stroke-dasharray="4 3"/>`+
      label(200,94,`可用 ${cap}   +   预留 ${used}   =   名义容量 ${raw}`,teal)+label(200,163,'总线需求 200   ·   虚线为可用上限');
    return [svg(desc,180,g),desc];
  }
  function crossing(show) {
    let g=label(200,25,'观察框  (100, 60) — (160, 100)',amber)+
      '<rect x="127" y="42" width="146" height="143" rx="6" stroke="#ffbc61" stroke-width="2" stroke-dasharray="6 4" fill="#223e51"/>';
    for(const y of [55,151]) for(const x of [140,188,236]) g+=box(x,y,25,21,'#94bdff');
    g+=label(200,210,'蓝色单元属于 AA/BB','#aacaff');
    if(show) {
      g+=box(10,83,75,60,teal)+box(315,83,75,60,'#ff9cbb')+label(47,118,'u_dma',bg)+label(352,118,'u_mem',bg);
      for(let y=91;y<=135;y+=11) g+=`<path d="M85 ${y} H315 m-7 -4 l7 4 -7 4" stroke="${amber}" stroke-width="2" fill="none"/>`;
    }
    const desc=show?'五条示例线段穿过方框，两端都在框外。查到网名后，再看驱动端、负载端和经过的层。':'只选框内实例，能看到 6 个蓝色单元。试着打开穿越线，看看还漏掉了谁。';
    return [svg(desc,228,g),desc];
  }
  const range=(name,min,max,value,unit)=>`<label>${name}<input type="range" min="${min}" max="${max}" value="${value}" data-unit="${unit}"><span></span></label>`;
  for(const el of document.querySelectorAll('.cong-lab')) {
    switch(el.dataset.demo) {
      case 'map':lab(el,'同一个窗口，换方向看',choices('方向',['H + V','只看 H','只看 V'])+choices('分布',['孤立热点','连续热点']),grid);break;
      case 'bus':lab(el,'200 条线能过吗？',range('通道净宽',6,16,10,' µm')+range('已占或预留',0,60,0,' 条'),channel);break;
      case 'trace':lab(el,'谁在借道？',choices('叠加对象',['只看框内单元','显示穿越线']),crossing);break;
    }
  }
})();
