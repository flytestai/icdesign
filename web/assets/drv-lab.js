(() => {
  const bg='#122f44', white='#f8fbff', mint='#60e3bf', gold='#ffca75', blue='#a9d6ff';
  const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="3"/>`;
  const txt=(x,y,t,c=white,size=15)=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${c}">${t}</text>`;
  const path=(d,c,w=1,dash='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
  const signed=n=>(n>0?'+':'')+n;
  const stats=items=>'<div class="dr-stats">'+items.map(([s,n])=>
    `<span>${s}<b class="${n<0?'dr-negative':''}">${signed(n)} ps</b></span>`).join('')+'</div>';
  function lab(el,title,note,rows,draw){
    const indices=rows.map(()=>0);
    el.innerHTML=`<div class="dr-heading">${title}<small>${note}</small></div>`+
      rows.map(([name,...opts])=>`<div class="dr-row" role="group" aria-label="${name}"><span>${name}</span>`+
      opts.map(o=>`<button type="button">${o}</button>`).join('')+'</div>').join('')+
      '<div class="dr-plot"></div><output aria-live="polite"></output>';
    const groups=[...el.querySelectorAll('.dr-row')].map(r=>[...r.querySelectorAll('button')]);
    function refresh(){
      groups.forEach((g,i)=>g.forEach((b,j)=>b.setAttribute('aria-pressed',String(indices[i]===j))));
      const [plot,comment]=draw(...indices);
      el.querySelector('.dr-plot').innerHTML=plot;
      el.querySelector('output').textContent=comment;
    }
    groups.forEach((g,i)=>g.forEach((b,j)=>b.addEventListener('click',()=>{indices[i]=j;refresh()})));
    refresh();
  }
  function edge(count,wire,fall,range){
    const n=[3,1,6][count], cap=n*10+(wire?70:10);
    // 1 kΩ × 1 fF = 1 ps。一阶 RC 示意仅体现负载的影响。
    const lo=range?0.1:0.2,hi=1-lo, t1=-cap*Math.log(hi),t2=-cap*Math.log(lo);
    const slew=(t2-t1).toFixed(1), x=t=>52+t*0.94,y=v=>245-114*v;
    const left=wire?280:156;
    let g=rect(0,0,400,303,bg)+rect(15,36,58,35,blue)+txt(44,59,'U1',bg)+path('M73 53 H'+left,mint,2);
    const first=53-7*(n-1);
    g+=path(`M${left} ${first}v${14*(n-1)}`,mint,2);
    for(let j=0;j<n;j++){
      const cy=first+j*14;
      g+=path(`M${left} ${cy}h18`,mint,2)+rect(left+18,cy-5,31,10,gold);
    }
    g+=txt(98,99,'Fanout = '+n,blue)+txt(280,99,'Load = '+cap+' fF',gold);
    g+=path('M52 120 V245 H386',blue)+txt(25,121,'VDD',blue,13);
    for(const level of [lo,hi]){
      g+=path('M52 '+y(level)+' H384','#94b1c2',1,'4 4')+txt(26,y(level)+5,Math.round(level*100)+'%',white,13);
    }
    let d='';
    for(let t=0;t<=350;t+=2){
      const decay=Math.exp(-t/cap);
      d+=(t?'L':'M')+x(t).toFixed(2)+' '+y(fall?decay:1-decay).toFixed(2);
    }
    g+=path(d,mint,3);
    for(const t of [t1,t2])g+=path('M'+x(t)+' 129 V250',gold,1.5,'3 3');
    g+=path(`M${x(t1)} 252 H${x(t2)}`,gold,4);
    for(const t of [0,100,200,300])g+=txt(x(t),270,t,blue,13);
    g+=txt(200,293,'Slew = '+slew+' ps     ·     横轴时间 (ps)',gold);
    const desc=`扇出 ${n}，负载 ${cap} fF，转换时间 ${slew} ps`;
    return [`<svg viewBox="0 0 400 303" role="img" aria-label="${desc}">${g}</svg>`,
      `${n} × 10 + ${wire?70:10} = ${cap} fF。电压在 ${t1.toFixed(1)} ps 和 ${t2.toFixed(1)} ps 先后越过两条阈值线。按未取整的时刻相减，${fall?'下降':'上升'}时间为 ${slew} ps。`];
  }
  function margin(index,action){
    const adj=[-100,-200,150,0][index], gain=[40,0,100][action], actual=-20+gain;
    const msg=gain===0?'电路没有变化，恢复原约束后仍差 20 ps。':`同一条路径实际改善 ${gain} ps。恢复原约束后${actual>=0?'有 '+actual+' ps 余量':'仍差 '+(-actual)+' ps'}。`;
    return [stats([['① 原始 Setup',-20],['② 加调整，未改电路',-20+adj],['③ 优化后，仍带调整',actual+adj],['④ 恢复原约束后',actual]]),
      msg+' 练习假设优化收益固定，实际收益要由重跑报告验证。'];
  }
  function clock(where,guard){
    const [launch,capture]=[[0,0],[200,0],[0,200],[200,200]][where];
    const delta=capture-launch,unc=guard?40:0;
    return [stats([['捕获减发射的变化',delta],['Setup 额外扣减',-unc],['新 Setup Slack',-20+delta-unc],['新 Hold Slack',30-delta]]),
      'Setup = −20 + ('+signed(delta)+') − '+unc+'。Hold = 30 − ('+signed(delta)+')。'+
      (delta>0?'本条 Setup 改善，但同沿 Hold 变差。':delta<0?'数据发射更晚，Setup 更紧。':'两端相对到达时间没有变化。')];
  }
  for(const el of document.querySelectorAll('.drv-lab')){
    switch(el.dataset.demo){
      case 'edge':lab(el,'一条网，三个读数','一阶 RC 教学模型',[
        ['接收脚','3 个','1 个','6 个'],['线电容','10 fF','70 fF'],['边沿','上升','下降'],['阈值','20%–80%','10%–90%']],edge);break;
      case 'margin':lab(el,'撤掉临时余量后，还差多少？','同一路径 · 教学数据',[
        ['Slack 调整','−100 ps','−200 ps','+150 ps','0 ps'],['电路提速','40 ps','0 ps','100 ps']],margin);break;
      case 'clock':lab(el,'时钟晚到，谁受益？','同一对寄存器 · 单周期',[
        ['晚到 200 ps','都不改','仅发射','仅捕获','两端一起'],['Setup 不确定度','80 ps','120 ps']],clock);break;
    }
  }
})();
