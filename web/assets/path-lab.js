(() => {
  const navy='#112f45',paper='#f1f9ff',gold='#ffc772',mint='#61e0c9',blue='#9ecbff';
  const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>`;
  const label=(x,y,t,c=paper,size=15)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-size="${size}">${t}</text>`;
  const picture=(h,desc,body)=>`<svg viewBox="0 0 400 ${h}" role="img" aria-label="${desc}">${box(0,0,400,h,navy)}${body}</svg>`;
  function mount(el,name,tag,choices,render,extra=''){
    el.innerHTML=`<div class="pt-title">${name}<small>${tag}</small></div>
      <div class="pt-tabs">${choices.map((s,i)=>`<button type="button" aria-pressed="${i===0}">${s}</button>`).join('')}</div>
      ${extra}<div class="pt-result"></div><output aria-live="polite"></output>`;
    const buttons=[...el.querySelectorAll('.pt-tabs button')], input=el.querySelector('input');
    function update(index){
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
      if(input)input.nextElementSibling.textContent=input.value+' ps';
      const [figure,lesson]=render(index,Number(input?.value));
      el.querySelector('.pt-result').innerHTML=figure;
      el.querySelector('output').textContent=lesson;
    }
    buttons.forEach((b,i)=>b.addEventListener('click',()=>update(i)));
    if(input)input.addEventListener('input',()=>update(buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')));
    update(0);
  }
  function timing(i,net){
    const cap=[80,120,80][i],period=[1000,1000,500][i],req=period+cap-60-40,arr=120+240+390+net;
    const slack=req-arr;
    let x=16;
    let g=label(200,26,'Arrival · 发射时钟 + 读出 + 逻辑 + 连线');
    for(const [v,c] of [[120,blue],[240,mint],[390,gold],[net,'#ff9995']]){
      const w=v*.302;
      g+=box(x,42,w,34,c)+label(x+w/2,64,v,navy,14);x+=w;
    }
    g+=label(200,103,`Required · ${period} + ${cap} − 60 − 40 = ${req}`)+box(16,117,req*.302,18,mint)+
      `<path d="M${16+req*.302} 38v102" stroke="white" stroke-width="2" stroke-dasharray="3 5"/>`+
      label(200,167,`Setup Slack = ${req} − ${arr} = ${slack} ps`,slack<0?gold:mint,18);
    const notes=['同一时钟，捕获支路比发射支路早 40 ps。试把连线从 410 ps 调到 230 ps。','捕获和发射支路都为 120 ps。只改捕获时钟会影响相邻路径和 Hold，不能只看这一条。','假设报告只给了半周期。先核对边沿和波形，确认真的是半周期路径再讨论提速。'];
    return [picture(190,'数据到达 '+arr+' ps，要求 '+req+' ps，建立裕量 '+slack+' ps',g),notes[i]];
  }
  function hotspot(i){
    const rows=[[17.6,556.8,24,633.6],[16,617.6,25.6,630.4],[19.2,601.6,25.6,611.2]];
    let g=label(200,25,'同一坐标系 · 横向放大以便读图',gold);
    const x=v=>26+(v-16)*17,y=v=>46+(633.6-v)*2.3;
    for(let k=0;k<=8;k++)g+=box(26,46+k*22,164,1,'#315169');
    rows.forEach(([l,b,r,t],j)=>{
      g+=`<rect x="${x(l)}" y="${y(t)}" width="${x(r)-x(l)}" height="${y(b)-y(t)}" stroke="${j===i?gold:blue}" stroke-width="${j===i?3:1.4}" fill="${j===i?gold:blue}" fill-opacity="${j===i ? 0.2 : 0.04}"/>`;
      g+=label(x(l)+12,y(t)+16,j+1,j===i?gold:paper,14);
    });
    const [l,b,r,t]=rows[i];
    g+=label(294,69,'左下角',mint)+label(294,92,l.toFixed(2)+' , '+b.toFixed(2))+
       label(294,135,'右上角',mint)+label(294,158,r.toFixed(2)+' , '+t.toFixed(2))+
       label(294,205,'窗口 '+(i+1),gold,18);
    return [picture(242,'热点 '+(i+1)+' 的左下角 '+l+' '+b+'，右上角 '+r+' '+t,g),
      '宽 '+(r-l).toFixed(2)+'，高 '+(t-b).toFixed(2)+'（原报告坐标单位）。'+
      (i===0?'先看长通道。另两框与它有重叠，不能直接把三个面积相加。':'对比窗口 1 的同一段。追穿越线，再判断两个标记是否共用瓶颈。')];
  }
  function families(el){
    const lines=[...el.querySelectorAll('pre .ln')].map(l=>l.textContent);
    // 样本只从课内 Tcl 的字面量读取，不执行 Tcl。
    const rows=lines.map(l=>l.match(/^lappend rows \{([\w/\[\]]+) ([\w/\[\]]+) ([-+]?\d+)\}/)).filter(Boolean)
      .map(([,a,b,s])=>[a,b,Number(s)]);
    if(!rows.length)return;
    const cost=rows.reduce((s,r)=>s+Math.max(0,-r[2]),0);
    const pattern=s=>s.replace(/\[\d+\]/g,'[*]');
    function report(i){
      if(i===0)return [rows.map(([a,b,s])=>`<div class="pt-raw">${a} → ${b}　${s} ps</div>`).join(''),
        '只取负裕量。先找最差的一条，再切换起点、终点和起终点组合。'];
      const groups=new Map();
      for(const [a,b,s] of rows){
        if(s>=0)continue;
        const key=[null,pattern(a),pattern(b),pattern(a)+' → '+pattern(b)][i];
        const g=groups.get(key) || {key,n:0,wns:0,tns:0};
        g.n++;g.wns=Math.min(g.wns,s);g.tns+=s;
        groups.set(key,g);
      }
      const html=[...groups.values()].sort((a,b)=>a.wns-b.wns).map(g=>{
        const share=(-100*g.tns/cost).toFixed(1);
        return `<div class="pt-entry"><strong>${g.key}</strong><span>${share}%</span><span class="pt-bar"><i style="width:${share}%"></i></span><small>${g.n} 条 · 最差 ${g.wns} ps · 负裕量和 ${g.tns} ps</small></div>`;
      }).join('');
      return [html,`${groups.size} 类，样本负裕量和 −${cost} ps。按最差裕量从低到高排列，横条表示这类占样本负裕量的比例。`];
    }
    mount(el.querySelector('.pt-work'),'同一批路径，换个方向归类','教学样本 · mem2reg / late',['原始路径','按起点','按终点','起终点组合'],report);
    const link=document.createElement('a');
    link.href='data:text/plain;charset=utf-8,'+encodeURIComponent(lines.join('\n')+'\n');
    link.download='trace.tcl';link.textContent='下载 trace.tcl · 含样本与中文注释';
    el.append(link);
  }
  for(const el of document.querySelectorAll('.path-lab')){
    if(el.dataset.demo==='families')families(el);
    if(el.dataset.demo==='hotspot')mount(el,'从 BBox 找回版图位置','按报告坐标重绘 · 非等比例',['热点 1','热点 2','热点 3'],hotspot);
    if(el.dataset.demo==='timing')mount(el,'为什么差了 180 ps？','简化 Setup 教学模型',['原路径','两支延时相同','半周期检查'],timing,
      '<label>连线延时<input type="range" min="150" max="450" step="10" value="410"><span></span></label>');
  }
})();
