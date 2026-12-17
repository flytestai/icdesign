(() => {
  'use strict';
  const ink='#163a50', teal='#007365', orange='#b94811', pale='#dbe9f1';
  const text=(x,y,s,c=ink,size=13,anchor='middle')=>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}">${s}</text>`;
  const box=(x,y,w,h,c,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const line=(d,c,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  const svg=(height,content,label)=>`<svg viewBox="0 0 360 ${height}" role="img" aria-label="${label}">${box(0,0,360,height,'#fff',9)}${content}</svg>`;
  function objects(i){
    const nodes=[[44,57,'head'],[158,34,'layers'],[158,81,'libCells'],[44,180,'top'],[158,133,'insts'],[158,180,'nets'],[158,227,'terms'],[287,133,'instTerms']];
    const [path,query,result,explain]=[
      [[3,4,7],'dbGet top.insts.instTerms.name','u_rx/D、u_rx/CK、u_rx/Q …','从当前设计往下，先找到实例，再查实例上的连接脚。这里演示属性路径，实机先限定一个实例。'],
      [[3,5],'dbGet top.nets.name','clk2x、data_0 …','同一条网可以连接多个引脚。想查顶层输入输出的名字，请切到端口。'],
      [[3,6],'dbGet top.terms.name','clk_in、out_valid …','端口在当前设计边界上。内部寄存器的数据脚 u_rx/D 属于 instTerms。'],
      [[0,1],'dbGet head.layers.name','M1、VIA1、M2 …','技术层表可能包含通孔层。数布线层时还要筛选 type 为 routing 的层。'],
      [[0,2],'dbGet head.libCells.name','DFF_X1、BUF_X2 …','库里的一种 DFF_X1 可以被实例化很多次。查本设计里放了几个要回到 top.insts。']
    ][i];
    let g=line('M83 57 H101 V34 H113 M101 57 V81 H113 M83 180 H101 V133 H113 M101 180 H113 M101 180 V227 H113 M203 133 H231','#9aafbd');
    g+=line(['M83 180 H101 V133 H113 M203 133 H231','M83 180 H113','M83 180 H101 V227 H113','M83 57 H101 V34 H113','M83 57 H101 V81 H113'][i],teal,3);
    nodes.forEach(([x,y,s],j)=>{const w=j===7?112:j===3||j===0?78:90,on=path.includes(j);
      g+=box(x-w/2,y-16,w,32,on?teal:pale)+text(x,y+5,s,on?'white':ink,14)});
    return [svg(260,g,query)+'<samp>'+query+'</samp>', '样例结果　'+result+'。'+explain];
  }
  function crossing(i){
    let g=box(10,14,340,220,'#102f42');
    for(let x=21;x<348;x+=14)g+=line('M'+x+' 20 v208','#214455',1);
    for(let y=25;y<230;y+=12)g+=line('M15 '+y+' H345','#214455',1);
    for(const y of [22,163])g+=box(112,y,128,61,'#49697e')+text(176,y+35,'SRAM','#fff');
    g+=box(135,91,88,64,i===0?'#883b2d':'#553b38')+text(179,108,'H 38/33','#fff');
    [[50,52,'A'],[176,136,'B'],[304,193,'C']].forEach(([x,y,s],j)=>{
      const on=i===1?j===1:i===2&&j!==1;
      g+=box(x-16,y-12,32,24,on?'#66f0c8':'#c1d5e2')+text(x,y+5,s,ink,14);
    });
    if(i===2)g+=line('M66 52 H86 V118 H274 V193 H288','#ffda67',3)+line('M280 187 L288 193 L280 199','#ffda67',3);
    const a=['缺 5 个横向布线资源单位。先固定视图和窗口，不能凭颜色判定哪条网负责。','热点内有实例 B。选中 B 只说明它住在这里，还不知道谁的线经过。','A 和 C 都在框外，A → C 仍穿过红框。示例中 B 不在这条网上。用全局布线路径或实际线段复核。'][i];
    return [svg(246,g,a),a];
  }
  function slack(i){
    const req=2.3676,arr=[1.2628,2.3676,2.4476][i],diff=req-arr;
    const x=v=>22+116*v, c=diff<0?orange:teal;
    let g=text(22,26,'Setup  ·  同一条路径  /  ns',ink,14,'start');
    for(let j=0;j<=5;j++)g+=line('M'+x(j/2)+' 47 V166',pale,1)+text(x(j/2),185,j/2);
    g+=box(22,65,x(req)-22,16,ink)+text(22,59,'最迟允许到达  2.3676',ink,13,'start');
    g+=box(22,117,x(arr)-22,16,c)+text(22,111,'数据实际到达  '+arr.toFixed(4),c,13,'start');
    g+=line('M'+x(req)+' 81 V164',ink,1.7)+line('M'+x(arr)+' 133 V161',c,1.7)+line('M'+x(arr)+' 152 H'+x(req),c,4);
    const eq='2.3676 − '+arr.toFixed(4)+' = '+diff.toFixed(4)+' ns';
    return [svg(204,g,eq)+'<samp>'+eq+'</samp>', ['按两个显示值相减得到普通差值。统计时序报告里的 Slack 可能采用单独的统计计算。','数据刚好准点，没有剩余裕量。','数据迟到 80 ps。先核对相同视图和相同检查类型，再找增加的路径延时。'][i]];
  }
  function stages(i){
    const names=['Place','CTS','Route'],series=[[-48,-186,-174],[-69,-35,-71]],v=series[i];
    let g=text(18,27,'同一视图的 Setup WNS  /  ps',ink,14,'start');
    for(let j=0;j<=4;j++)g+=line('M50 '+(49+j*36)+' H342',pale,1)+text(40,54+j*36,-50*j,ink,12,'end');
    v.forEach((value,j)=>{const x=92+j*102,h=-value*.72,color=value===Math.min(...v)?orange:teal;
      g+=box(x-25,49,50,h,color,2)+text(x,66+h,value,color,14)+text(x,222,names[j],ink,14)});
    const msg=i?'reg2out 在 CTS 后回升，布线后又下降。切回 in2reg 看看是否同趋势。':'in2reg 从 −48 到 −186 ps，先回查 CTS 新出现的端点、时钟传播和接口预算。布线后改善 12 ps，仍未过零。';
    return [svg(239,g,msg),msg];
  }
  function pin(x,y,w,s,on){
    return box(x,y,w,32,on?ink:pale)+text(x+w/2,y+21,s,on?'white':ink,13);
  }
  function branch(d,x,y,on){
    const c=on?teal:'#9cb0bd';
    return line(d,c,on?3:1.5)+line('M'+(x-6)+' '+(y-4)+' l6 4 -6 4',c,2);
  }
  function loads(i){
    const far=i===1;
    let g=text(180,24,far?'沿有效弧继续走到 D 脚':'只看 Q 所在的这一根网',ink,15);
    g+=pin(8,95,55,'Q',true)+branch('M63 111 H119',119,111,true);
    g+=pin(119,95,95,'A   BUF   Y',true);
    g+=line('M214 111 H249 M249 48 V174',far?teal:'#9cb0bd',far?3:1.5);
    for(let j=0;j<4;j++){
      const y=48+42*j;
      g+=branch('M249 '+y+' H281',281,y,far)+pin(281,y-16,71,'R'+j+'/D',far);
    }
    g+=text(180,218,far?'可达终点  4 个 D 脚':'直接负载  1 个 A 脚',teal,16);
    const msg=far?'穿过 BUF 的 A→Y 弧，下一根网分成四支。改动这个 Buffer 后要复查全部四个接收端。':'沿绿色线走，遇到 BUF/A 就停。后面四个 D 脚由 BUF/Y 直接驱动。';
    return [svg(235,g,msg),msg];
  }
  function cones(i){
    const fromA=i===1, fromB=i===0;
    let g=text(180,23,['从 R/D 向左找数据来源','从 A/Q 向右找受影响的终点','SEL 固定为 0，只选 I0'][i],ink,15);
    g+=pin(8,52,63,'A/Q',true)+pin(8,122,63,'B/Q',fromB);
    g+=branch('M71 68 H140',140,68,true)+branch('M71 138 H140',140,138,fromB);
    g+=box(140,48,84,110,ink)+text(155,73,'I0','white')+text(155,143,'I1','white')+text(193,108,'MUX','white');
    g+=text(182,43,i===2?'SEL=0':'SEL',orange,12);
    g+=branch('M224 103 H285',285,103,true)+pin(285,87,67,'R/D',true);
    g+=branch('M101 68 V203 H140',140,203,fromA)+box(97,64,8,8,teal,4);
    g+=pin(140,187,84,'A  BUF  Y',fromA)+branch('M224 203 H285',285,203,fromA)+pin(285,187,67,'S/D',fromA);
    if(i===2) g+=line('M111 130 l14 16 m0 -16 l-14 16',orange,3);
    g+=text(180,248,['两路数据源  A、B','两个终点  R/D、S/D','B 仍接在 I1，当前模式不选它'][i],teal,14);
    const msg=['只看数据支路。SEL 可切换时，A 和 B 都可能影响 R。反查 R 不需要走向 S。','A 同时送往 MUX 和 BUF。改分叉前的公共段，R 和 S 两边都要复查。','假设 case 分析禁用了 I1 的数据弧。橙色叉号表示这次追踪在此停止，物理连线仍保留。'][i];
    return [svg(264,g,msg),msg];
  }
  function common(i){
    const tap=i===0?'U1/Z':'U0/Z', sink=i===0?'FF2':'FF3';
    const blue='#3257a0',off='#8b9ba5';
    const node=(x,y,s,c)=>box(x-34,y-15,68,30,c)+text(x,y+5,s,'white',13);
    const ring=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="7" stroke="#fff" stroke-width="2" fill="'+teal+'"/>';
    let g=text(180,20,'只画时钟路径 · 数据从 FF1 送往 '+sink,ink,14);
    g+=text(39,48,'CLK',ink)+line('M39 98 H102 V109 H146',i===0?teal:blue,4);
    g+=line('M39 52 V98',teal,4);
    g+=line('M146 109 V155',i===0?teal:blue,4);
    g+=line('M146 155 L193 120 V68 H284',blue,3);
    g+=line('M146 155 H284',i===0?orange:off,3);
    g+=line('M39 98 V242 H284',i===1?orange:off,3);
    g+=node(39,75,'U0/Z',teal)+node(146,109,'U1/Z',i===0?teal:blue);
    g+=node(239,68,'UL/Z',blue)+node(239,155,'UC/Z',i===0?orange:off)+node(239,242,'UX/Z',i===1?orange:off);
    g+=node(318,68,'FF1/CK',blue)+node(318,155,'FF2/CK',i===0?orange:off)+node(318,242,'FF3/CK',i===1?orange:off);
    g+=text(316,45,'发射端',blue,12)+text(316,i===0?132:219,'捕获端',orange,12);
    g+=ring(39,98)+ring(146,155);
    g+=i===0?line('M146 163 V184',teal)+text(146,199,'最后公共点 U1/Z',teal,13):line('M46 92 L77 64',teal)+text(132,57,'最后公共点 U0/Z',teal,13);
    g+=text(64,286,'绿色 · 共用',teal)+text(180,286,'蓝色 · 发射',blue)+text(295,286,'橙色 · 捕获',orange);
    const msg='FF1 和 '+sink+' 最后共用 '+tap+'。'+(i===0?'两侧都经过 U1，再分别走 UL 和 UC。':'到 FF3 的时钟从 U0 输出就转向 UX，不经过 U1。');
    return [svg(301,g,msg),msg];
  }
  function latch(i){
    const rows=[
      ['Common point','已遮挡',0],['Analysis View','setup',0],
      ['Other End Arrival Time','30.351',1],['+ Time Borrowed','2.174',1],
      ['+ Phase Shift','0.000',1],['+ CPPR Adjustment','0.010',2],
      ['− Uncertainty','0.350',2],['= Required Time','32.184',3],
      ['− Arrival Time','32.184',3],['= Slack Time','0.000',3]
    ];
    let g=box(7,6,346,34,ink)+text(180,28,'MET  ·  Latch Borrowed Time Check','#fff',14);
    rows.forEach(([name,value,part],j)=>{
      const y=45+30*j, active=i===part, color=active?'#fff':ink;
      g+=box(7,y,346,28,active?teal:j%2?'#f1f6fa':'#fff',3);
      g+=text(16,y+19,name,color,14,'start')+text(340,y+19,value,color,14,'end');
    });
    g+=text(180,364,'原图字段重排 · 时间单位未显示',ink,12);
    const msg=['原图只露出字段名。setup 是分析视图，无法据此知道公共引脚的位置。','借时为 2.174，来自锁存器透明窗口。还要检查后一级的可用时间。','CPPR 加回 0.010，不确定度扣除 0.350。两项已经计入报告，不要重复相加。','报告显示 32.184 − 32.184 = 0.000。逐行复算有 0.001 的末位差，需查更高精度报告。'][i];
    return [svg(376,g,msg),msg];
  }
  function ecf(i){
    const [launch,capture]=[[0,0],[260,190],[270,190]][i];
    const skew=capture-launch, slack=40+skew;
    const sign=v=>v<0?'−'+(-v):v>0?'+'+v:'0';
    const color=slack<0?orange:teal;
    let g=text(180,23,['理想时钟 · 两端同时到达','ECF · 初步树预估','正式 CTS · 传播时钟'][i],ink,15);
    g+=text(180,45,'同一对寄存器的网络延迟（ps）',ink,12);
    for(let v=0;v<=300;v+=100){
      const x=94+0.7*v;
      g+=line('M'+x+' 70 V151',pale,1)+text(x,65,String(v),ink,11);
    }
    [launch,capture].forEach((v,j)=>{
      const y=79+j*42,c=j?teal:'#305a9f';
      g+=text(9,y+15,j?'FF2 捕获':'FF1 发射',ink,13,'start');
      g+=box(94,y,Math.max(3,v*.7),20,c,2)+text(348,y+15,String(v),c,14,'end');
    });
    g+=text(180,174,'捕获 − 发射 = '+capture+' − '+launch+' = '+sign(skew)+' ps');
    g+=box(10,187,340,45,slack<0?'#fff1e5':'#e2f5ef');
    g+=text(180,215,'Setup Slack   40 '+(skew<0?'− '+(-skew):'+ 0')+' = '+sign(slack)+' ps',color,16);
    const msg=['示例把两端的网络延迟都设为零。固定数据路径下，建立裕量还剩 40 ps。','捕获端比发射端早 70 ps，提前暴露了 30 ps 的缺口。现在查路径和单元位置。','偏斜为 −80 ps，最终差 40 ps。ECF 的预估只偏差 10 ps，但路径仍需修复。'][i];
    return [svg(244,g,msg),msg];
  }
  function gatepaths(i){
    const muted='#9aadb9', colors=[0,1,2].map(j=>i===j?[orange,'#305a9f',teal][j]:muted);
    const block=(x,y,w,label,c)=>box(x,y,w,32,c)+text(x+w/2,y+21,label,'white',13);
    const arrow=(d,x,y,c)=>line(d,c,3)+line('M'+(x-6)+' '+(y-5)+' l6 5 -6 5',c,2);
    const [en,ck,out]=colors;
    let g=text(180,22,'门控时钟 · 同一只 ICG 的三条连接',ink,15);
    g+=block(62,51,84,'控制 FF',ink)+text(157,58,'Q',ink,12);
    g+=arrow('M146 67 H192 V119 H211',211,119,en);
    g+=text(21,178,'CLK',ink,12)+arrow('M40 174 H211',211,174,ck);
    g+=arrow('M51 174 V67 H62',62,67,ck)+text(76,103,'CK',ink,12);
    g+=box(211,100,82,94,ink)+text(228,124,'EN','white')+text(228,179,'CK','white')+text(270,151,'GCK','white');
    g+=text(251,91,'ICG',ink,13);
    g+=line('M293 146 H325 V225 H53',out,3);
    [53,177,301].forEach(x=>{
      g+=line('M'+x+' 225 v22 m-5 -6 l5 6 5 -6',out,2)+block(x-44,248,88,'下游 FF/CK',ink);
    });
    g+=text(140,211,['使能要按时稳定','核对门控检查的参考沿','检查下游负载和线长'][i],colors[i],14);
    const msg=['橙色是控制寄存器发出的使能数据，终点是 EN。先核对译码逻辑和线延迟。','蓝色时钟分别到发射寄存器和 ICG 的 CK。预估两端到达差，有助于提前发现门控风险。','绿色是门控后的时钟。向控制寄存器移动 ICG 可能让这些下游分支更长。'][i];
    return [svg(293,g,msg),msg];
  }
  const demos={
    ecf:['为什么布局过了，建树后却没过？',['理想时钟','ECF 预估','正式 CTS'],ecf],
    gatepaths:['一眼分清 EN、CK 和 GCK',['使能数据','参考时钟','下游时钟'],gatepaths],
    common:['哪一个引脚是最后公共点？',['FF1 → FF2','FF1 → FF3'],common],
    latch:['原报告高清对照',['① 公共点','② 借时','③ 修正','④ 裕量'],latch],
    loads:['同一个 Q，为什么会数出 1 和 4？',['直接负载','可达终点'],loads],
    cones:['沿同一段电路追两次',['从 R/D 反查','从 A/Q 顺查','固定 SEL=0'],cones],
    objects:['从数据库入口找到对象',['引脚','网络','端口','技术层','库单元'],objects],
    crossing:['同一片热点，换三种看法',['看拥塞','选框内实例','追穿越网'],crossing],
    slack:['对齐同一条路径的两行时间',['按图中读数','刚好到达','迟到 80 ps'],slack],
    stages:['换一个路径组，结论会变吗？',['in2reg','reg2out'],stages]
  };
  for(const el of document.querySelectorAll('.query-lab')){
    const [name,choices,draw]=demos[el.dataset.demo];
    el.innerHTML='<div class="iq-title"><strong>'+name+'</strong><small>交互示意 · 教学数据</small></div><div class="iq-choice" role="group" aria-label="'+name+'"></div><div class="iq-chart"></div><output aria-live="polite"></output>';
    const actions=el.querySelector('.iq-choice');
    function show(i){
      const [figure,msg]=draw(i);
      el.querySelector('.iq-chart').innerHTML=figure;
      el.querySelector('output').textContent=msg;
      [...actions.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    }
    choices.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.textContent=s;b.onclick=()=>show(i);actions.append(b)});
    show(0);
  }
})();
