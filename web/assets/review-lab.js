(() => {
  const navy = '#122f44', ink = '#092438', sky = '#8ecbff', gold = '#ffbc65',
    mint = '#57dec3', red = '#ff6862', grey = '#c4d0db', white = '#f7fafc';
  const rect = (x,y,w,h,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>`;
  const text = (x,y,t,c=white,size=15) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${c}">${t}</text>`;
  const plot = (h,desc,body) => `<svg viewBox="0 0 400 ${h}" role="img" aria-label="${desc}">${rect(0,0,400,h,navy)}${body}</svg>`;
  const line = (d,c) => `<path d="${d}" stroke="${c}" fill="none" stroke-width="3" stroke-dasharray="6 4"/>`;
  const chip = (x,y,w,h,c,name) => rect(x,y,w,h,c)+text(x+w/2,y+h/2+5,name,ink);
  const buttons = names => '<div class="rv-choices">'+names.map((n,i)=>
    `<button type="button" aria-pressed="${i===0}">${n}</button>`).join('')+'</div>';
  function mounted(el,title,controls,draw) {
    el.innerHTML=`<div class="rv-title">${title}<small>教学示意 · 可交互</small></div>${controls}<div class="rv-display"></div><output aria-live="polite"></output>`;
    const opts=[...el.querySelectorAll('button')];
    const sliders=[...el.querySelectorAll('input')];
    function update(){
      const params = sliders.length ? sliders.map(s=>{
        s.nextElementSibling.textContent=s.value+' ps';
        return Number(s.value);
      }) : [opts.findIndex(b=>b.getAttribute('aria-pressed')==='true')];
      const [figure,lesson]=draw(...params);
      el.querySelector('.rv-display').innerHTML=figure;
      el.querySelector('output').textContent=lesson;
    }
    for(const b of opts)b.addEventListener('click',()=>{
      for(const o of opts)o.setAttribute('aria-pressed',String(b===o));
      update();
    });
    el.addEventListener('input',update);
    update();
  }
  function hier(i){
    const captions=['同一父层下的两块 SRAM 与读写逻辑','u_dma 下钻一层 · 只换颜色，不移动单元','排除 u_dma · 查通道里的外来实例','另一种情形 · 框内空，仍有线经过'];
    const notes=[
      '蓝色属于 u_dma。两块 SRAM 之间还夹着灰色单元。先切到“子层染色”，看蓝色内部是谁靠近存储器。',
      '读、写子模块分开后，可以看到红色单元属于 u_dma 本层。红色在本例表示直属关系，和拥塞程度无关。',
      '暂时淡化 u_dma。通道里仍有 8 个灰色 u_aux 单元。检查左侧可放区域或围栏，再试给 u_aux 腾出空间。',
      '另一个案例中，橙色模块的总线穿过通道接到蓝色接口。筛选框内单元会漏掉它。沿线追两端，量通道容量，试着对齐接口。'
    ];
    const dim='#476075', mem=i===2?dim:sky;
    let g=text(200,25,captions[i],white,14);
    for(const y of [42,154]) {
      g+=chip(135,y,135,53,mem,y===42?'SRAM 0':'SRAM 1');
    }
    g+=rect(132,102,141,45,'#204859')+
      '<rect x="132" y="102" width="141" height="45" rx="3" stroke="#fff" stroke-dasharray="4 3" fill="none"/>';
    if(i===3){
      g+=chip(12,94,101,61,gold,'u_link')+chip(287,94,101,61,sky,'u_dma');
      for(let y=110;y<145;y+=9)g+=`<path d="M113 ${y} H287 l-6 -3 m6 3 -6 3" stroke="${gold}" fill="none" stroke-width="2"/>`;
      g+=text(200,236,'橙色线束经过白框 · 两端都在框外',gold);
    }else{
      g+=chip(15,42,95,38,grey,'u_aux');
      for(let k=0;k<20;k++) g+=rect(15+k%4*25,88+Math.floor(k/4)*21,20,16,grey);
      for(let k=0;k<8;k++) g+=rect(141+k%4*32,108+Math.floor(k/4)*18,27,14,grey);
      for(let k=0;k<24;k++){
        const c=i===1?(k<9?mint:k<15?red:gold):mem;
        g+=rect(295+k%3*31,42+Math.floor(k/3)*21,25,16,c);
      }
      g+=text(200,236,['蓝色 DMA   ·   灰色 AUX   ·   白框为通道','青色 u_rd   /   红色直属   /   橙色 u_wr','灰色从左侧延伸到白框中'][i]);
    }
    return [plot(254,captions[i],g),notes[i]];
  }
  function mbist(i) {
    const title=['按功能看 · 两块 DMA 存储器在左侧','按测试组看 · 组 0 横跨两个模块','只移动 CPU 的 mem0 · 组号保持不变'][i];
    const x=i===2?277:234, y=i===2?152:47;
    let g=text(200,24,title,white,14);
    if(i)g+=line(`M60 74 H${x+50} V${y+27}`,mint)+line('M60 179 H85',gold);
    g+=chip(9,57,52,34,mint,'C0')+chip(9,162,52,34,gold,'C1');
    g+=chip(83,47,100,54,i?mint:sky,'DMA / 0')+chip(83,152,100,54,i?gold:sky,'DMA / 1')+
      chip(x,y,107,54,i?mint:grey,'CPU / 0');
    if(i===2)g+='<rect x="234" y="47" width="107" height="54" fill="none" stroke="#c4d0db" stroke-dasharray="5 4"/>'+text(287,81,'原位置',grey);
    g+=text(200,233,i?'青色 C0 组 0    /    橙色 C1 组 1':'蓝色 DMA    /    灰色 CPU    /    C 为控制器',white,14);
    return [plot(250,title,g),[
      '先按功能核对读写逻辑。DMA / 0 和 DMA / 1 属于同一模块。现在切到“测试分组”，看看哪两块共用 C0。',
      'C0 连 DMA / 0 和 CPU / 0。两块 mem0 的完整实例名不同。虚线只表示测试关系，实际时序要查对应测试视图。',
      'CPU / 0 移到右下角，C0 组仍然是两块。连线可能变长，复查控制器到存储器的测试路径和功能读写路径。'
    ][i]];
  }
  const rows=[
    ['reg2reg','寄存器 → 寄存器','−223','−12,443',1158,841000,'违例多。先按共同端点、总线位和层次归类，排查是否与 SRAM 路径共用逻辑。'],
    ['mem2reg','SRAM 读数据口 → 接收寄存器','−197','−5,066',92,3250,'从读数据脚追到接收寄存器。看存储器读出时间、引脚朝向和出线绕行。'],
    ['reg2mem','寄存器 → SRAM 地址、数据或控制脚','−102','−2,602',90,25800,'沿写入或地址路径查末级驱动和宏输入脚的建立要求。确认对应的时钟和工作模式。'],
    ['in2reg','输入端口 → 寄存器','−89','−527',56,18128,'核对外部到达时间和相应参考时钟，再看端口到首级寄存器有没有绕行。'],
    ['reg2out','寄存器 → 输出端口','−475','−1,260',4,5732,'这一组最差。先查输出预算、参考时钟和四个端点，即使优化力度低也要查。'],
    ['in2out','输入端口 → 输出端口','N/A','N/A','N/A','N/A','查是否有组合直通、是否被分组及约束覆盖，不能把 N/A 算成通过。'],
    ['reg2ckg','寄存器 → 时钟门控使能端','−129','−1,905',41,7858,'先核对分组定义与门控检查类型。若为使能路径，查看门控单元的时钟和使能稳定窗口。']
  ];
  function group(i){
    const [name,desc,...values]=rows[i];
    const stats=['WNS (ps)','TNS (ps)','Violating Paths','All Paths'].map((s,j)=>
      `<span>${s}<b>${values[j]}</b></span>`).join('');
    return [`<div class="rv-path">${name} · ${desc}</div><div class="rv-stats">${stats}</div>`,values[4]];
  }
  function budget(a,b){
    const link=1000-a-b,x=20+a*.36,y=380-b*.36;
    const g=text(200,25,'同一条路径 · 单周期 1,000 ps')+
      chip(12,47,107,52,sky,'A 寄存器')+chip(281,47,107,52,mint,'B 寄存器')+
      text(200,62,'OUT → IN',gold)+line('M119 78 H281',gold)+
      chip(20,122,a*.36,43,sky,a+'')+chip(x,122,y-x,43,gold,link+'')+chip(y,122,b*.36,43,mint,b+'')+
      text(200,192,'蓝色 A    /    橙色顶层    /    青色 B   (ps)',white,14)+
      text(200,219,`A 外部 ${1000-a} ps      B 外部 ${1000-b} ps`,white,15);
    const result=`顶层可用 ${link} ps。A 的 output delay 为 ${link} + ${b} = ${1000-a} ps，B 的 input delay 为 ${a} + ${link} = ${1000-b} ps。两个外部预算都含顶层段。`;
    return [plot(240,result,g),result];
  }
  const slider=block=>`<label>${block} 内部预算<input type="range" min="200" max="425" step="25" value="300"><span></span></label>`;
  for(const el of document.querySelectorAll('.review-lab')){
    switch(el.dataset.demo){
      case 'hier':mounted(el,'谁占了 SRAM 通道？',buttons(['父层','子层染色','排除 DMA','穿越总线']),hier);break;
      case 'mbist':mounted(el,'三块存储器，两种分组',buttons(['功能层次','测试分组','移动后复查']),mbist);break;
      case 'groups':mounted(el,'换一组路径，决定先查什么',buttons(rows.map(r=>r[0])),group);break;
      case 'budget':mounted(el,'把一个周期分给三段',slider('A')+slider('B'),budget);break;
    }
  }
})();
