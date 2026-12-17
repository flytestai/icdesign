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
  // 同一组寄存器分别看数据、捕获边沿和最早变化时刻。时间单位均为 ps。
  function samplePath(i){
    const launch=100, capture=150, period=1000;
    const setup=i===1, edge=capture+(setup?period:0);
    const arrival=launch+(setup?80+900:30+40);
    const required=edge+(setup?-50-50:20+10);
    const slack=setup?required-arrival:arrival-required;
    let g=text(101,24,'UFF0 · 发射')+text(286,24,'UFF1 · 捕获');
    for(const x of [68,253]){
      g+=box(x,37,66,81,ink)+text(x+12,60,'D','white')+text(x+54,60,'Q','white')
        +line('M'+x+' 87 l9 6 -9 6','white')+text(x+23,97,'CK','white',11);
    }
    g+=line('M134 55H253m-6 -4l6 4 -6 4',teal,2.5)+box(154,40,76,30,'#dcf3ee')
      +text(192,60,'组合逻辑',teal)+text(192,85,setup?'900 ps':'40 ps',teal)
      +text(22,151,'CLK')+line('M40 147H237V93H253 M52 147V93H68',orange,2.5)
      +text(101,138,'100 ps',orange)+text(283,138,edge+' ps',orange);
    if(!i){
      g+=text(180,184,'最早到达 D ＝ 100 ＋ 30 ＋ 40 ＝ 170 ps',teal,14);
      return [svg(201,g,'橙线为两条时钟支路，绿线从发射 Q 到捕获 D。'),'先看最快的数据。100 ps 时发射，经过 30 ps 才从 Q 出来，再走 40 ps 到 D。切到 Hold，检查它是否来得太早。'];
    }
    g+=text(180,173,'放大捕获窗口 · 单位 ps · 各图刻度不同',ink,12);
    // 横轴只画捕获沿、要求时间和数据到达三个事件。
    const start=Math.min(arrival,required,edge), end=Math.max(required,arrival,edge);
    const pos=t=>48+(t-start)*264/(end-start);
    g+=line('M23 210H338',ink,1.3);
    for(const [t,name,c,above] of [[edge,'时钟',orange,true],[arrival,'数据',teal,false],[required,'要求',ink,true]]){
      const px=pos(t);
      g+=line('M'+px+' 202v16',c,3)+text(px,above?196:233,name+' '+t,c,12);
    }
    const msg=setup?'下一拍时钟在 1150 ps 到。扣掉建立时间和不确定度，1050 ps 前要稳定，实际最晚 1080 ps，晚了 30 ps。':'当前拍时钟在 150 ps 到。旧数据要守到 180 ps，新数据最快 170 ps 就到，早了 10 ps。';
    g+=box(18,247,324,33,'#fff2e8')+text(180,269,(setup?'Setup   '+required+' − '+arrival:'Hold   '+arrival+' − '+required)+' ＝ '+slack+' ps',orange,15);
    return [svg(293,g,msg),msg];
  }
  function treeLevels(i){
    const direct=i===0, sinks=[24,24,8,4][i], leaves=i===1?8:4;
    const slots=264, mid=171, y=(n,k)=>39+slots*(k+.5)/n;
    const buffer=(x,cy,c)=>'<path d="M'+x+' '+(cy-7)+'v14l16 -7Z" fill="'+c+'"/>';
    let g=text(21,22,'Root',ink,12)+text(323,22,'CK × '+sinks,teal);
    const xs=[55,128,209], ns=[1,2,leaves];
    if(!direct){
      xs.forEach((x,j)=>{
        g+=text(x+10,22,'第 '+(j+1)+' 级',ink,12);
        for(let k=0;k<ns[j];k++){
          const cy=y(ns[j],k), px=j?xs[j-1]+16:29;
          const py=j?y(ns[j-1],Math.floor(k*ns[j-1]/ns[j])):mid;
          g+=line('M'+px+' '+py+'H'+(px+x)/2+'V'+cy+'H'+x,ink,1.6)+buffer(x,cy,j===2?teal:ink);
        }
      });
    }
    for(let k=0;k<sinks;k++){
      const cy=y(sinks,k), ly=y(leaves,Math.floor(k*leaves/sinks));
      g+=line(direct?'M29 171L307 '+cy:'M225 '+ly+'H264V'+cy+'H307',direct?'#648da6':teal,1.4)
        +box(307,cy-4,32,8,teal,2);
    }
    g+=box(10,165,19,12,orange,2);
    const count=direct?0:1+2+leaves;
    g+=text(180,327,'全树 '+count+' 个 Buffer   ·   单路 '+(direct?0:3)+' 级   ·   '+sinks+' 个接收脚',ink,14);
    const msg=['入口直接带 24 个 CK。图上每条线表示连接，实际电容要看引脚和互连。','接收脚仍有 24 个。入口先带 1 个缓冲器，再分到 2 个、8 个。末级每个带 3 个 CK。','沿一条线经过 3 个三角形。全树 1 ＋ 2 ＋ 4 ＝ 7 个缓冲器，4 个末级各带 2 个 CK。','撤掉每对 CK 中的一个，保留相同驱动结构。接收脚剩 4 个，单路仍然经过 3 级。'][i];
    return [svg(345,g,msg),msg];
  }
  function clockBoundary(i){
    const [origin,ref,a,b]=i?['板上时钟','芯片端口',180,130]:['片上 PLL','定义引脚',60,250];
    let g=text(180,24,'以同一个参考上升沿为起点',ink,14);
    [[14,origin,orange],[133,ref,ink],[252,'FF / CK',teal]].forEach(([x,s,c])=>{
      g+=box(x,47,94,38,c)+text(x+47,71,s,'white',14);
    });
    g+=line('M108 66h24m-6 -4 6 4 -6 4',orange)+line('M227 66h24m-6 -4 6 4 -6 4',teal)
      +line('M61 94v9H180V94',orange)+line('M180 94v9H299V94',teal)
      +text(120,123,'Source',orange)+text(240,123,'Network',teal)
      +text(120,145,a+' ps',orange,16)+text(240,145,b+' ps',teal,16)
      +box(30,166,a,13,orange,0)+box(30+a,166,b,13,teal,0)
      +text(180,207,a+' ＋ '+b+' ＝ '+(a+b)+' ps',ink,16);
    const msg=i?'本例在芯片端口定义时钟。板上源到端口占 180 ps，端口到 CK 占 130 ps。两例总时间相等，片内网络延迟却不同。':'本例在 PLL 下游的引脚定义时钟。若直接在 PLL 输出定义并以此为源，前段可以为零。';
    return [svg(224,g,msg),msg];
  }
  function skewPair(i){
    const ts=[[240,310,210,360],[240,230,210,360],[260,330,230,380],[240,310,210,320]][i];
    const global=Math.max(...ts)-Math.min(...ts), local=ts[1]-ts[0];
    let g=text(180,22,'数据只从 FF1 / Q 经逻辑传到 FF2 / D',teal)
      +text(180,45,'同一组时钟到达时间 · ps',ink,12);
    ts.forEach((t,k)=>{
      const y=63+k*35,c=k<2?teal:orange;
      g+=text(39,y+13,'P'+(k+1)+' · FF'+(k+1),c,12)+box(77,y,226,17,pale,3)
        +box(77,y,t*.565,17,c,3)+text(328,y+13,t,c,14);
    });
    g+=box(12,208,336,33,'#fff0e5')+text(180,230,'Global   P4 − P3 ＝ '+ts[3]+' − '+ts[2]+' ＝ '+global+' ps',orange,14)
      +box(12,248,336,33,'#ddf4ee')+text(180,270,'Local   P2 − P1 ＝ '+ts[1]+' − '+ts[0]+' ＝ '+(local>0?'+':'')+local+' ps',teal,14);
    const msg=['最早和最晚的是 P3、P4。它们之间没有画出数据路径。检查 FF1 到 FF2 的时序要看 P1 和 P2。','FF2 早到 80 ps，局部偏斜从 +70 变为 −10 ps。其他条件不变，这条路径的 Setup 少 80 ps，Hold 多 80 ps。全局跨度不变。','四个 CK 同时晚到 20 ps。每个点的延迟都增加，但全局跨度和这对寄存器的偏斜都没变。','只把最晚的 P4 提前 40 ps。全局跨度降到 110 ps，FF1 到 FF2 的偏斜仍为 +70 ps。'][i];
    return [svg(294,g,msg),msg];
  }
  // 两行波形共用同一条时间轴，便于核对边沿。单位为 ns。
  function sdcWave(divider,i){
    const rise=divider?0:[0,0,3][i], high=divider?5:[5,10,5][i];
    const x=t=>30+10*t;
    function trace(y,period,start,width,color){
      let path='M14 '+y;
      if(start===width && period===2*width)path='M14 '+(y-31)+'H30v31';
      for(let t=start;t<31;t+=period){
        path+='H'+x(t)+'v-31H'+x(Math.min(31,t+width));
        if(t+width<=31)path+='v31';
      }
      return line(path+'H340',color,2.5);
    }
    const marks=divider?[0,5,10,15,20,25,30]:[rise,rise+high,rise+20,rise+20+high];
    let g=marks.map(t=>line('M'+x(t)+' 34V185',pale,1)+text(x(t),202,t)).join('');
    g+=text(337,221,'ns',ink,12);
    let msg;
    if(divider){
      const offset=i?10:0;
      g+=text(180,21,'CLKP   ·   周期 10 ns   ·   100 MHz',ink,14)
        +trace(77,10,0,5,ink)
        +text(180,110,'CLKPDIV2   ·   周期 20 ns   ·   50 MHz',teal,14)
        +trace(166,20,offset,10,teal);
      for(let t=0;t<=30;t+=10){
        g+=line('M'+x(t)+' 39v41',orange,2);
        g+=box(x(t)-3,(t-offset)%20===0?132:163,6,6,orange,1);
      }
      msg=i?'若图内首个上升沿移到 10 ns，下一个在 30 ns，频率仍是 50 MHz。这个假设用于比较相位，不能只根据频率套用左图的约束。':'橙色标出主钟上升沿。分频输出在 0 ns 上升，10 ns 下降，20 ns 再上升。这里只画理想边沿，未画 CK→Q 和线延迟。';
    }else{
      g+=text(180,22,'SYSCLK   ·   20 ns   ·   50 MHz',ink,15)
        +trace(88,20,rise,high,teal)
        +box(x(rise),106,high*10,28,teal,0)+box(x(rise+high),106,(20-high)*10,28,ink,0)
        +text(x(rise+high/2),125,'高 '+high,'white',12)+text(x(rise+10+high/2),125,'低 '+(20-high),'white',12)
        +line('M'+x(rise)+' 147v8h200v-8',orange)
        +text(x(rise+10),176,'占空比 '+high+' ÷ 20 ＝ '+high*5+'%',orange,14);
      msg=['相邻上升沿在 0 和 20 ns，下降沿在 5 和 25 ns。上升到下降只有 5 ns，下降到下一上升有 15 ns。','只把下降沿移到 10 ns。高、低电平各占一半，相邻上升沿仍隔 20 ns。','上升在 3 ns，下降在 8 ns。高电平宽度是 8 减 3，整个波形晚了 3 ns，周期和占空比都没变。'][i];
    }
    return [svg(230,g,msg),msg];
  }
  function virtualIO(i){
    const input=i===0;
    const left=input?'片外发送':'片内发送',right=input?'片内接收':'片外接收';
    const pin=input?'DIN':'DOUT',a=input?14:194,b=input?194:14;
    let g=box(b-6,10,164,193,'#e4f5f1')+text(b+76,32,'设计内部',teal)
      +text(a+76,32,'外部器件',ink)+line('M180 6V208','#8ca6b3',1);
    for(const [x,title,c,clock] of [[a,input?left:right,ink,'VCLK'],[b,input?right:left,teal,'CORE_CLK']]){
      g+=box(x+24,52,104,43,c)+text(x+76,78,title,'white')
        +box(x+15,151,122,31,c)+text(x+76,172,clock,'white',14);
      const path='M'+(x+76)+' 151V95m-5 7 5 -7 5 7';
      g+=clock==='VCLK'?'<path d="'+path+'" stroke="'+ink+'" fill="none" stroke-width="2" stroke-dasharray="5 4"/>':line(path,c);
    }
    g+=line('M142 73H218m-7 -5 7 5 -7 5',orange,2.5)
      +box(151,88,58,22,'#fff2e8')+text(180,104,pin,orange,12)
      +text(180,226,input?'输入到达窗口   0.40 ～ 2.00 ns':'输出约束   min −0.10 / max 1.20 ns',orange,14);
    const msg=input?'数据从片外进入 DIN。虚线代表外部发射参考，片内寄存器用实际的 CORE_CLK 采样。':'数据从片内经过 DOUT 送到外部。虚线表示片外采样参考。两种情况下，CTS 都不会给 VCLK 建树。';
    return [svg(244,g,msg),msg];
  }
  function clockBudget(i){
    // 整数 ps 做减法，避免小数显示误差。
    const setup=i<2, raw=setup?380:80, reserve=[0,300,0,50][i];
    const left=raw-reserve, used=300*left/raw;
    const name=setup?'Setup':'Hold';
    let g=text(180,25,name+' · '+(setup?'新数据最晚何时要到？':'旧数据最早何时能变？'),ink,15)
      +text(180,55,setup?'要求时间提前   '+reserve+' ps':'要求时间推迟   '+reserve+' ps',orange,14)
      +box(30,75,300,23,teal,0)+box(30+used,75,300-used,23,orange,0)
      +text(30,120,'剩余 '+left+' ps',teal,13,'start')+text(330,120,'预留 '+reserve+' ps',orange,13,'end')
      +text(180,155,'Slack ＝ '+raw+' − '+reserve+' ＝ '+left+' ps',ink,16);
    const msg=setup?'本例原有 380 ps 建立余量。增加建立不确定度会提前截止时间，时钟源仍然每 20 ns 跳一个周期。':'本例原有 80 ps 保持余量。增加保持不确定度要求旧数据多保持一段时间。两组条形按各自的原始余量归一化。';
    return [svg(176,g,msg),msg];
  }
  // 按相同时间刻度画理想逻辑波形，不叠加工艺延迟。
  function clockCells(i){
    const clk=[0,1,0,1,0,1,0,1,0], inv=clk.map(a=>1-a);
    const en=[1,1,0,0,0,1,1,1,1], slow=[0,1,1,0,0,1,1,0,0];
    const [rows,msg]=[
      [[['A',clk],['BUF / Y',clk]],'缓冲器把边沿传下去，保持逻辑极性。图中为便于比较省略了传播延迟，实际输出会晚一些。'],
      [[['A',clk],['INV ①',inv],['INV ②',clk]],'沿第一条竖线看，一级反相后上升变下降，第二级再翻回去。逻辑同相不保证延迟、负载或功耗相等。'],
      [[['CLK',clk],['EN',en],['GCLK',[0,1,0,0,0,0,0,1,0]]],'低电平透明的锁存器在第 3 个高脉冲开始时仍保存 0。即便 EN 随后变为 1，也要等低电平更新，下一个完整高脉冲才放行。'],
      [[['I0 快',clk],['I1 慢',slow],['Y · S=0',clk]],'选择端固定为 0，输出跟随 I0。I1 仍可能在芯片其他位置工作。'],
      [[['I0 快',clk],['I1 慢',slow],['Y · S=1',slow]],'选择端固定为 1，输出跟随 I1。这只说明稳态选择。运行中切换还要验证无毛刺协议。']
    ][i];
    const h=rows.length*56+46;
    let g=text(180,21,'同一时间轴 · 省略传播延迟',ink,12);
    for(let n=1;n<9;n++)g+=line('M'+(76+30*n)+' 32V'+(h-10),pale,1);
    rows.forEach(([name,values],j)=>{
      const y=65+j*56;
      let d='';
      values.forEach((a,k)=>{
        const x=76+k*30, top=y-26*a;
        if(!k)d='M'+x+' '+top;
        const shift=i===2&&j===1&&k===5?15:0;
        if(shift)d+='h15';
        if(k&&a!==values[k-1])d+='V'+top;
        d+='h'+(30-shift);
      });
      g+=text(39,y-8,name,ink,12)+line(d,j===0?ink:j===rows.length-1?teal:orange,2.3);
    });
    return [svg(h,g,msg),msg];
  }
  function pinOffset(i){
    const offset=[0,45,-45][i], target=300, arrival=target-offset;
    const end=25+arrival*.88, ref=25+target*.88;
    const signed=offset>0?'+'+offset:String(offset);
    let g=text(180,24,'组参考 300 ps · 同一角、同一边沿',ink,14);
    g+=text(25,56,'普通接收脚',ink,13,'start')+box(25,65,ref-25,15,ink,2)
      +text(25,108,'宏 CK 期望到达   '+arrival+' ps',teal,13,'start')+box(25,117,end-25,15,teal,2)
      +line('M'+ref+' 43V148',orange,1.5);
    if(offset)g+=line('M'+end+' 144H'+ref+'m'+(offset>0?-6:6)+' -4L'+ref+' 144l'+(offset>0?-6:6)+' 4',orange);
    g+=text(180,173,'脚上到达 ＋ 脚后模型 ＝ 平衡参考',ink,13)
      +text(180,202,arrival+' ＋ ('+signed+') ＝ 300 ps',teal,17);
    const msg=['参考值固定，偏移为零时，宏脚和普通接收脚的目标都为 300 ps。','把宏内部的 45 ps 算进平衡，外面的 CK 要争取在 255 ps 到。此时正偏移对应提前。','负偏移把外部 CK 的目标推迟到 345 ps。这里的负值是平衡模型的偏移，实际导线没有负延迟。'][i];
    return [svg(221,g,msg),msg];
  }
  function ctsBoundary(i){
    const [mode,drive,balance,next,msg]=[
      ['stop','检查','本点','停止','这只脚是边界。先保证时钟能驱动到这里，再按有效组的要求对齐这个点。'],
      ['ignore','检查','不对齐本点','停止','橙点仍在时钟图里，只要求送到这里并处理电气问题。它不再作为普通平衡目标。'],
      ['exclude','不作时钟目标','不对齐本点','排除','从 CTS 图中排除此点。灰线还在网表里，负载和其他电气规则仍需核查。'],
      ['through','检查沿途','看下游','继续','沿合法时钟弧走到下游 CK，再检查哪些接收脚被纳入平衡组。'],
      ['min','检查','尽早到达','最小延迟目标','给本点最小插入延迟意图，不能据此推断引脚延迟为零。回读实际组成员和树路径。']
    ][i];
    const muted='#b6c8cf', up=i===2?muted:ink, down=i===3?teal:muted;
    let g=text(180,24,'sink_type   ·   '+mode,ink,16)
      +text(38,81,'CLK',up)+line('M57 76H133',up,3)
      +box(133,54,92,44,i===2?muted:i===0?teal:orange)+text(179,81,'引脚 P','#fff',14)
      +line('M225 76H260V54H290 M260 76V98H290',down,3);
    for(const y of [54,98])g+=box(290,y-15,57,30,down)+text(318,y+5,y===54?'CK1':'CK2',i===3?'white':ink);
    for(const [j,label] of ['时钟驱动','平衡目标','追踪行为'].entries()){
      const y=144+32*j;
      g+=box(19,y-19,322,28,j%2?'#f2f7fa':'#e4f5f1')+text(33,y,label,ink,13,'start')
        +text(326,y,[drive,balance,next][j],ink,14,'end');
    }
    return [svg(228,g,msg),msg];
  }
  function precheck(i){
    const [tag,rows,msg]=[
      ['A · 基线',['BUF  4     INV  0     ICG  1','Top / Trunk / Leaf   已分配','Leaf   100 ps   ·   Trunk   120 ps','候选 X8   ·   参考距离 180 µm','CORE / func    800 个平衡点','All good'],'先记下基线。这里只表示检查通过，不能推断偏斜或时序已过。'],
      ['B · 收紧末级',['BUF  4     INV  0     ICG  1','Top / Trunk / Leaf   已分配','Leaf    80 ps   ·   Trunk   120 ps','候选 X8   ·   参考距离 150 µm','CORE / func    800 个平衡点','All good'],'只把 Leaf 目标从 100 改到 80 ps。本例参考距离缩短。正式建树后再查实际缓冲数量、功耗和违例。'],
      ['C · 候选不足',['BUF  0     INV  0     ICG  1','未继续检查','未继续检查','没有可用驱动','待核对','停止 · 返回候选库检查'],'ICG 无法代替常规驱动候选。先查激活库、候选名、过滤原因和电源域。缺失的数据请记录为未检查。']
    ][i];
    let g=text(180,23,tag+'   ·   预检摘要示意',ink,14);
    rows.forEach((r,k)=>{
      const y=55+k*34, on=i===1&&(k===2||k===3)||i===2&&(k===0||k===5);
      g+=box(12,y-20,336,30,on?'#fff0e5':'#eef5f8')+text(32,y,k+1,on?orange:teal,14)+text(55,y,r,on?orange:ink,13,'start');
    });
    return [svg(246,g,msg),msg];
  }
  const demos={
    ctscells:['同一个时钟，经过不同单元会怎样？',['BUF','两级 INV','ICG','MUX 选 0','MUX 选 1'],clockCells],
    pinoffset:['正偏移为什么要早到？',['无偏移','+45 ps','−45 ps'],pinOffset],
    ctsboundary:['在 P 点停下，还是继续往下追？',['stop','ignore','exclude','through','min'],ctsBoundary],
    precheck:['换一份预检记录，哪几行变了？',['基线','改目标','候选耗尽'],precheck],
    sdcwave:['下降沿变了，频率会变吗？',['{0 5}','{0 10}','{3 8}'],i=>sdcWave(false,i)],
    sdcdivide:['从主时钟的哪一拍开始？',['首个上升沿 0 ns','首个上升沿 10 ns'],i=>sdcWave(true,i)],
    sdcio:['VCLK 在接口的哪一边？',['看输入 DIN','看输出 DOUT'],virtualIO],
    sdcbudget:['预留时间以后还剩多少？',['Setup 原值','预留 300 ps','Hold 原值','预留 50 ps'],clockBudget],
    samplepath:['一条数据线，两条时钟支路',['沿 Q 找 D','查 Setup','查 Hold'],samplePath],
    treelevels:['数一数时钟到 CK 经过几级',['直连 24 点','分级 24 点','分级 8 点','分级 4 点'],treeLevels],
    clockboundary:['从哪里开始算网络延迟？',['片上时钟源','片外时钟源'],clockBoundary],
    skewpair:['全局数字能代表这条路径吗？',['原始分布','P2 提前','全部晚到','P4 提前'],skewPair],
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
