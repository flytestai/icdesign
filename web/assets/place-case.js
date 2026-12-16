(() => {
  'use strict';
  const ink='#12334b', teal='#007160', muted='#537080', amber='#b34116', pale='#e2edf2';
  const label=(x,y,s,c=ink,size=13,anchor='middle')=>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}">${s}</text>`;
  const box=(x,y,w,h,fill,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const wire=(d,c,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const svg=(h,g,desc)=>`<svg viewBox="0 0 360 ${h}" role="img" aria-label="${desc}">${box(0,0,360,h,'#fff',9)}${g}</svg>`;
  const ps=n=>n>0?'+'+n:n<0?'−'+(-n):'0';
  function port(i){
    const x=[36,248,322][i],fast=Math.abs(x-266)+55,far=Math.abs(x-80)+110;
    let g=box(15,42,330,154,ink)+label(180,20,'同一条输入总线，两个接收区域',ink,14);
    for(let j=0;j<5;j++)g+=box(115+j*19,139,16,49,'#52778c',1);
    g+=label(161,168,'SRAM','#fff',12)+box(220,76,94,53,'#116c65')+box(32,130,67,49,'#385687');
    g+=wire('M'+x+' 42 V97 H266','#ffcf56',3)+wire('M'+x+' 42 V60 H80 V152','#95e6ff',2);
    g+=box(x-7,35,14,14,'#ffca4b',2)+box(262,93,8,8,'#ffcf56')+box(76,148,8,8,'#95e6ff');
    g+=label(266,119,'A · 主接收端','white',12)+label(64,170,'B · 旁支','white',11);
    g+=label(90,222,'至 A　'+fast+' µm',teal,15)+label(268,222,'至 B　'+far+' µm',amber,15);
    const msg=['外部端口靠左，A 在右侧。先看同一组关键位是不是都要横穿版图。','A 的距离从 285 降到 73 µm，B 却从 154 增至 278 µm。检查 B 的时序余量，还要看顶层能不能接。','继续向右移，A 的距离反而回升，B 也更远。贴近边角并不一定有益。'][i];
    return [svg(240,g,'到 A 的距离 '+fast+' 微米，到 B 的距离 '+far+' 微米'),msg];
  }
  function density(i){
    const data=[[82,55,50],[70,62,55],[60,77,50]][i];
    let g=label(180,23,'三个等面积窗口 · 总占用保持不变',ink,14);
    const color=n=>n>=75?'#ad4219':n>=60?'#c48c20':'#087c74';
    data.forEach((n,j)=>{
      const x=15+115*j;
      g+=box(x,47,100,100,pale,0);
      for(let k=0;k<n;k++)g+=box(x+10*(k%10)+.6,138-10*Math.floor(k/10),8.7,8.7,color(n),1);
      g+=label(x+50,172,['出口 A','邻区 B','邻区 C'][j],ink,13)+label(x+50,194,n+'%',n>=75?amber:ink,17);
    });
    if(i)g+=wire('M11 43 H119 V151 H11 Z',ink,2);
    const msg=['A 用了 82 份，先核对热点和通道是否重合。转到布线图，再确认是否确实缺轨道。','A 腾出 12 份。假设 B 接收 7 份、C 接收 5 份。是否有效，还要比较原处及邻区的 H/V 溢出。','独立试验中，A 腾出 22 份，全挤到了 B。局部数字更低，拥挤却可能转移。先回到基线再试别的框。'][i];
    return [svg(210,g,'窗口 A、B、C 的占用率为 '+data.join('、')+'%'),msg];
  }
  function groups(i){
    const rows=[['reg2reg',316,'先把重复的发射与捕获寄存器按模块、位号归类，查共有的逻辑锥或绕行。'],['in2reg',488,'先核对输入延迟和参考时钟，再看端口距首级寄存器有多远。'],['reg2out',477,'核对输出预算、外部负载及末级寄存器到输出端口的物理距离。'],['in2out',495,'这组达到图中 all 的最差值。核实组合直通是否有效，再查两端接口预算。'],['ram_in',454,'先看分组定义，确认是送往存储器的哪些引脚。逐类核查宏朝向、输入侧绕行和库检查。']];
    let g=label(16,24,'Setup 缺口大小  /  ps',ink,14,'start')+label(343,24,'越长越紧',muted,12,'end');
    rows.forEach(([s,n],j)=>{
      const y=42+j*36;
      g+=label(74,y+15,s,ink,13,'end')+box(83,y,203,21,pale,3)+box(83,y,n*.406,21,i===j?amber:'#428b94',3)+label(341,y+15,ps(-n),i===j?amber:ink,13,'end');
    });
    return [svg(225,g,rows[i][0]+' 组 WNS '+ps(-rows[i][1])+' ps'),rows[i][2]];
  }
  function edges(i){
    const cycles=[1,2,2,3][i],hold=[0,1,0,0][i],xs=[37,131,225,319];
    let g=label(180,22,'同频同沿 · 周期 2 ns · 固定发射沿为 0',ink,13);
    xs.forEach((x,j)=>{
      g+=wire('M'+x+' 47 V205',pale,1.5)+label(x,42,j*2+' ns');
      g+=wire('M'+(x-18)+' 79 H'+x+' V57 H'+(x+22)+' V79 H'+(x+26),ink,2);
    });
    const a=xs[cycles],b=xs[hold];
    g+=wire('M37 103 H'+a+' m-8 -5 l8 5 -8 5',teal,3)+label(180,130,'Setup　0 → '+cycles*2+' ns',teal,15);
    g+=hold?wire('M37 158 H'+b+' m-8 -5 l8 5 -8 5',amber,3):box(31,152,12,12,amber,6);
    g+=label(180,187,'Hold　0 → '+hold*2+' ns',amber,15);
    const msg=['默认第 1 拍采新值，当前沿检查旧值。这里画的是边沿关系，真实预算还要扣除库要求等。','只改 Setup 后，在这个示例中 Hold 参考沿也移到了 2 ns，最小延时要求可能陡增。','确认接收端中间一拍不采这份数据、源保持有效后，Setup 看第 2 拍，Hold 回到原同沿。','对照原课的三周期例子，Setup 看第 3 拍，Hold 配 2 回到原同沿。不能套用到异频、移相场景。'][i];
    return [svg(211,g,'Setup 捕获 '+cycles*2+' ns，Hold 捕获 '+hold*2+' ns'),msg];
  }
  function skew(i){
    const d=[0,40,50,90][i], values=[-40+d,60-d,75-d,20+d];
    let g=label(180,24,'只让 B 的时钟晚到 '+d+' ps',ink,15);
    g+=wire('M65 62 H149 m-8 -5 l8 5 -8 5 M211 62 H295 m-8 -5 l8 5 -8 5',muted);
    [40,180,320].forEach((x,j)=>{g+=box(x-24,43,48,38,j===1?teal:ink)+label(x,68,'ABC'[j],'white',16)});
    g+=label(180,108,'相对基线 · 其余延时不变 · 单位 ps',muted,12);
    values.forEach((n,j)=>{
      const x=12+170*(j%2),y=121+62*Math.floor(j/2);
      g+=box(x,y,164,55,n<0?'#fff0e5':'#e4f5ef')+label(x+82,y+18,['A → B   Setup','A → B   Hold','B → C   Setup','B → C   Hold'][j])+label(x+82,y+44,ps(n),n<0?amber:teal,20);
    });
    const msg=['A 到 B 晚了 40 ps。B 同时负责发射下一段数据，调它会影响两段。','前段 Setup 刚好为零。数学上达标，项目如需额外余量还不够。','四项都为正，最少剩 10 ps。还要检查全视图、同一时钟分支其他端点和实际实现代价。','A 到 B 的 Setup 好看了，但前段 Hold 与后段 Setup 同时变负，不能采用。'][i];
    return [svg(249,g,'四项裕量分别是 '+values.join('、')+' ps'),msg];
  }
  const labs={
    port:['把输入端口挪到哪边？',['原位置','靠近 A','继续右移'],port],
    density:['限密以后，单元去哪里了？',['不加框','上限 70%','上限 60%'],density],
    groups:['红框外还有更差的路径吗？',['reg2reg','in2reg','reg2out','in2out','ram_in'],groups],
    edges:['多周期约束改变了哪个沿？',['单周期','只设 Setup 2','Setup 2 / Hold 1','Setup 3 / Hold 2'],edges],
    skew:['推迟中间寄存器的时钟',['不调整','晚 40 ps','晚 50 ps','晚 90 ps'],skew]
  };
  for(const el of document.querySelectorAll('.place-case')){
    const [title,labels,draw]=labs[el.dataset.demo];
    el.innerHTML='<div class="pc-title"><strong>'+title+'</strong><small>'+(el.dataset.demo==='groups'?'截图读数 · 近似值':'教学示意 · 假设数据')+'</small></div><div class="pc-choice" role="group" aria-label="'+title+'"></div><div class="pc-chart"></div><output aria-live="polite"></output>';
    const row=el.querySelector('.pc-choice');
    function paint(i){
      const [chart,msg]=draw(i);
      el.querySelector('.pc-chart').innerHTML=chart;
      el.querySelector('output').textContent=msg;
      Array.from(row.children).forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    }
    labels.forEach((choice,i)=>{const b=document.createElement('button');b.type='button';b.textContent=choice;b.addEventListener('click',()=>paint(i));row.append(b)});
    paint(0);
  }
})();
