(() => {
  'use strict';
  const ink='#15384d',green='#006f64',blue='#2a5894',red='#af4016',lite='#e3ecf2';
  const ps=v=>(v>0?'+':v<0?'−':'')+Math.abs(v);
  const text=(x,y,s,c=ink,size=13,anchor='middle')=>
    `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const rect=(x,y,w,h,c,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`;
  const wire=(d,c,w=2)=>`<path d="${d}" stroke="${c}" fill="none" stroke-width="${w}" stroke-linejoin="round"/>`;
  const svg=(h,g,desc)=>`<svg viewBox="0 0 360 ${h}" role="img" aria-label="${desc}">${rect(0,0,360,h,'#fff',9)}${g}</svg>`;
  const badge=(x,y,w,name,c)=>rect(x,y,w,30,c)+text(x+w/2,y+20,name,'white');
  function floor(i){
    const x=[286,155,115][i],right=[332,225,164][i];
    let g=rect(12,14,336,177,'#edf3f6');
    for(let j=0;j<13;j++)g+=wire('M104 '+(23+j*13)+' H348','#cedeeb',1);
    g+=rect(20,24,79,154,ink)+text(59,60,'SRAM','white',15)+text(74,89,'Q','white')+text(70,145,'DIN','white');
    if(i)g+=`<rect x="${x-7}" y="47" width="${right-x+7}" height="117" fill="${i===1?'#cff0e8':'#ffe3d4'}" stroke="${i===1?green:red}" stroke-width="2" stroke-dasharray="5 3"/>`;
    g+=wire('M98 84 H'+x+' m-7 -5 l7 5 -7 5',green,3)+wire('M'+x+' 139 H98 m7 -5 l-7 5 7 5',blue,3);
    g+=badge(x,69,44,'读 FF',green)+badge(x,124,44,'写 FF',blue);
    g+=text(302,38,['散开','引导区','窄框'][i],i===2?red:ink);
    if(i===2)g+=wire('M100 42 H112 V171 H100',red,3);
    const desc=['原布局：两组寄存器在远端','引导区：两组寄存器靠近引脚，仍有走线空间','窄框：SRAM 引脚出口和寄存器挤在一起'][i];
    g+=text(180,216,'框内占用示例　'+['未设框','60 ÷ 100 = 60%','60 ÷ 65 ≈ 92%'][i],i===2?red:ink,14);
    return [svg(232,g,desc),[ '先查哪些位真在绕远。图中 Q 送往读寄存器，写寄存器送往 DIN。只按模块名圈人，可能把无关逻辑也带来。','示例中成员占 60 份面积，候选窗口可摆 100 份。布线出口还留有空间，接下来比较线延迟和拥塞。','同样的 60 份成员挤进 65 份空间，位置近了，出口却变窄。先查合法性、引脚可达性和邻区绕行。'][i]];
  }
  function budget(i){
    const datapath=[150,95,150][i],cq=[800,800,730][i];
    const slack=1000-cq-datapath-40-50,available=1000-cq-40-50;
    let g=badge(14,17,96,'SRAM',ink)+wire('M110 32 H265 m-7 -5 l7 5 -7 5',green,3)+badge(265,17,80,'读 FF',blue);
    g+=text(187,24,'Q → D',green)+text(14,73,'本拍预算 1,000 ps',ink,14,'start');
    let left=14;
    const parts=[[cq,ink,'CK→Q'],[datapath,green,'逻辑与线'],[40,blue,'库 Setup'],[50,'#956000','不确定度']];
    parts.forEach(([v,c,s],j)=>{
      g+=rect(left,85,v*.313,26,c,0);left+=v*.313;
      const x=14+(j%2)*176,y=154+Math.floor(j/2)*28;
      g+=rect(x,y-10,11,11,c,2)+text(x+17,y,s+'  '+v+' ps',ink,13,'start');
    });
    g+=wire('M327 76 V118',red,2)+text(346,133,'周期终点',red,12,'end');
    g+=rect(12,199,336,53,slack<0?'#fff0e7':'#e3f5f0')+text(180,220,'留给逻辑与线 '+available+' ps，实际 '+datapath+' ps')+text(180,242,'Setup Slack　'+ps(slack)+' ps',slack<0?red:green,16);
    return [svg(264,g,'读出路径裕量 '+ps(slack)+' ps'),['800 ps 已经花在 SRAM 内部。再扣 40 ps 建立要求和 50 ps 不确定度，外部只剩 110 ps。','只改外部路径，逻辑与线由 150 降到 95 ps，Setup 由 −40 变为 +15 ps。最短数据路径也可能变快，要复查 Hold。','独立假设：换用经验证的读出弧为 730 ps 的宏，外部仍为 150 ps。还要重新评估接口、时序库、面积、功耗和测试。'][i]];
  }
  function clock(d){
    const rows=[['reg2mem',70-d,-20+d],['mem2reg',-40+d,55-d]];
    let g=text(180,23,'同一颗 SRAM，左边收数据，右边发数据',ink,14);
    g+=badge(9,55,64,'写 FF',blue)+badge(137,55,86,'SRAM',ink)+badge(287,55,64,'读 FF',blue);
    g+=wire('M73 70 H137 m-7 -5 l7 5 -7 5',blue)+wire('M223 70 H287 m-7 -5 l7 5 -7 5',green);
    g+=text(105,49,'DIN',blue)+text(255,49,'Q',green);
    g+=wire('M41 85 V119 H319 V85 M180 119 V85',ink,2);
    g+=rect(139,91,82,22,'white')+text(180,107,'CK '+ps(-d)+' ps',green);
    g+=text(180,142,'两端 FF 的时钟不动 · 裕量单位 ps',ink,12);
    g+=rect(9,157,342,28,lite)+text(65,176,'方向')+text(175,176,'Setup')+text(288,176,'Hold');
    rows.forEach(([name,s,h],j)=>{
      const y=211+j*37;
      g+=text(65,y,name,ink,14);
      [s,h].forEach((v,t)=>{
        const x=175+t*113;
        g+=rect(x-52,y-20,104,28,v<0?'#ffece1':'#e1f3ed')+text(x,y,ps(v),v<0?red:green,16);
      });
    });
    const bad=rows.flatMap(([n,s,h])=>[s<0?n+' Setup':'',h<0?n+' Hold':''].filter(Boolean));
    return [svg(265,g,rows.map(row=>row.join(' ')).join('，')),bad.length?'仍需处理 '+bad.join('、')+'。'+(d>55?'继续提前会压缩读 Hold 和写 Setup。':'先确认最差端点和所在视图。'):'四项均非负，最小裕量 '+Math.min(...rows.flatMap(v=>v.slice(1)))+' ps。还要检查同支路的其他端点和测试模式。'];
  }
  function region(i){
    const x=i===2?200:70,y=i===2?105:85;
    const titles=['未设置 · 观察原始分布','固定 Region · 原框内摆放','浮动 Region · 一种可能的结果'];
    const positions=[
      [[38,55],[239,75],[126,135],[287,195]],
      [[78,95],[126,95],[78,135],[126,155]],
      [[256,115],[208,115],[256,175],[208,155]]
    ][i];
    let g=text(180,22,titles[i],ink,15)+rect(20,40,320,195,'#eef4f8',2);
    for(let row=55;row<230;row+=20)g+=wire('M20 '+row+' H340','#d3e0e9',1);
    if(i===2){
      g+='<rect x="70" y="85" width="100" height="100" fill="none" stroke="#6c8292" stroke-width="1.5" stroke-dasharray="5 4"/>';
      g+=text(120,165,'初始框',ink)+wire('M132 102 H182 V122 H196 m-5 -5 l5 5 -5 5',red,2);
    }
    if(i)g+='<rect x="'+x+'" y="'+y+'" width="100" height="100" fill="#c8ece5" stroke="'+green+'" stroke-width="2"/>';
    for(const [a,b] of [[81,115],[253,135],[26,115],[107,55],[172,195],[280,55],[45,215]]){
      g+=rect(a,b,32,17,'#8799a6',2);
    }
    positions.forEach(([a,b],j)=>{g+=rect(a,b,36,17,green,2)+text(a+18,b+13,'ABCD'[j],'white',12)});
    g+=rect(317,87,15,83,blue,2)+text(324,121,'接','white',12)+text(324,139,'口','white',12);
    g+=rect(33,247,14,12,green,2)+text(54,258,'DSP 成员',ink,12,'start')+rect(141,247,14,12,'#8799a6',2)+text(162,258,'组外单元',ink,12,'start')+text(289,258,'坐标单位 µm',blue,12);
    const bounds=i?'左下 ('+(x+30)+', '+(185-y)+')    右上 ('+(x+130)+', '+(285-y)+')':'未指定矩形边界';
    g+=text(180,287,bounds,ink,14);
    if(i)g+=text(180,311,i===1?'宽高 100 × 100 · 框的位置固定':'宽高 100 × 100 · 右移 130，下移 20',green,13);
    const msg=['四个实例属于同一层次。没有设置区域时，位置可能分散，也可能本来就很集中。','A 在 B 左边，灰色单元也在框内。框的位置固定，内部实例仍可调整。','虚线是原框。实框靠近右侧接口，B 已经在 A 左边。灰色单元仍可共享空位。'][i];
    return [svg(327,g,titles[i]+'，'+bounds+'。'+msg),msg];
  }
  const demos={
    region:['同一组实例，换三种放法',region,['设置前','固定 Region','加 -floating']],
    floor:['离宏越近，时序就越好吗？',floor,['原布局','靠近引脚','框得太紧']],
    budget:['读出要 800 ps，剩下的时间够用吗？',budget,['原始','缩短外部路径','更快的读出弧']],
    clock:['调整 SRAM 时钟，观察四项裕量',clock,['晚到 20','原始','提前 20','提前 45','提前 80']]
  };
  for(const el of document.querySelectorAll('.memory-lab')){
    const [title,draw,options]=demos[el.dataset.demo];
    const slider=el.dataset.demo==='clock',values=slider?[-20,0,20,45,80]:options.map((_,i)=>i);
    el.innerHTML='<div class="ml-title"><strong>'+title+'</strong><small>教学示意 · 假设数据</small></div><div class="ml-choices" role="group" aria-label="'+title+'"></div>'+
      (slider?'<label><span>CK 提前量</span><input type="range" min="-40" max="100" step="5" value="0"><b></b></label>':'')+
      '<div class="ml-plot"></div><output aria-live="polite"></output>';
    const buttons=el.querySelector('.ml-choices'),range=el.querySelector('input');
    function show(v){
      const [chart,msg]=draw(v);
      el.querySelector('.ml-plot').innerHTML=chart;
      el.querySelector('output').textContent=msg;
      if(range){range.value=v;range.nextElementSibling.textContent=ps(v)+' ps'}
      [...buttons.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(values[i]===v)));
    }
    options.forEach((s,i)=>{const btn=document.createElement('button');btn.type='button';btn.textContent=s;btn.onclick=()=>show(values[i]);buttons.append(btn)});
    if(range)range.oninput=()=>show(Number(range.value));
    show(0);
  }
})();
