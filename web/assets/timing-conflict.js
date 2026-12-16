(() => {
  'use strict';
  const ink='#183853', green='#006f65', red='#ad3c10', blue='#2a5a9a', gray='#5a7486';
  const ps=v=>(v>0?'+':v<0?'−':'')+Math.abs(v);
  const text=(x,y,s,c=ink,size=13,anchor='middle')=>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}">${s}</text>`;
  const rect=(x,y,w,h,c,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const wire=(d,c=ink,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const diagram=(h,g,desc)=>`<svg viewBox="0 0 360 ${h}" role="img" aria-label="${desc}">${rect(0,0,360,h,'white',9)}${g}</svg>`;
  const badge=(x,y,w,s,c=ink)=>rect(x,y,w,28,c)+text(x+w/2,y+19,s,'white',13);
  const metric=(name,value)=>`<span>${name}<b class="${value<0?'bad':'good'}">${ps(value)} ps</b></span>`;
  const message=(el,s)=>{el.querySelector('output').textContent=s};
  function choices(el,name,items,act){
    const row=document.createElement('div');
    row.className='tc-choices'; row.setAttribute('role','group'); row.setAttribute('aria-label',name);
    items.forEach((item,i)=>{
      const b=document.createElement('button'); b.type='button'; b.textContent=item;
      b.addEventListener('click',()=>act(i)); row.append(b);
    });
    el.querySelector('.tc-controls').append(row);
    return index=>Array.from(row.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  }
  function cppr(el,plot){
    let view=0,mode=0;
    const tabs=choices(el,'检查类型',['慢角 · Setup','快角 · Hold'],i=>{view=i;draw()});
    const levels=choices(el,'公共段假设，分别为慢角和快角的标称时间',['原图 0 / 0','100 / 50 ps','140 / 70 ps'],i=>{mode=i;draw()});
    function draw(){
      tabs(view); levels(mode);
      const slow=[0,100,140][mode], fast=slow/2;
      const setup=slow/20-4,hold=fast/5-13,common=view?fast:slow;
      let g=text(180,23,view?'Hold  ·  同一拍，新数据别太早':'Setup  ·  下一拍，新数据别太晚',ink,14);
      g+=badge(15,65,62,'FF1',blue)+badge(283,65,62,'FF2',blue)+wire('M77 79 H283 m-7 -5 l7 5 -7 5',ink);
      g+=rect(91,46,178,55,'#e8f3f6')+text(180,65,'CK→Q ＋ 组合逻辑与线',ink,12)+text(180,87,view?'100 × 0.90 = 90':'340 × 1.05 = 357',green,14);
      g+=wire('M46 93 V150 H314 V93',blue);
      g+=text(94,125,view?'190 × 0.90':'380 × 1.05',blue)+text(266,125,view?'150 × 1.10':'300 × 1.00',blue);
      g+=text(93,171,'发射 '+(view?171:399)+' ps',blue)+text(266,171,'捕获 '+(view?165:300)+' ps',blue);
      g+=wire('M180 150 V196',common?green:gray,common?5:2)+rect(176,146,8,8,ink,4);
      g+=text(180,213,common?'假设公共段 '+common+' ps（已含在两支总量中）':'CLK · 原例没有可抵消的公共段',common?green:gray,12);
      const extra=view?fast/5:slow/20;
      g+=rect(10,227,340,40,'#f0f5f8')+text(180,252,view?'261 − 274 ＋ '+extra+' = '+ps(hold)+' ps':'752 − 756 ＋ '+extra+' = '+ps(setup)+' ps',ink,15);
      plot.innerHTML=diagram(279,g,(view?'Hold':'Setup')+' 公共段 '+common+' ps，补偿 '+extra+' ps')+
        '<div class="tc-metrics">'+metric('Setup Slack',setup)+metric('Hold Slack',hold)+'</div>';
      message(el,[
        '原图按 CPPR 为零复算。两个检查都没有通过，单独加快或拖慢整条路径都有代价。',
        '假设 Setup 修正 5 ps，Hold 修正 10 ps。Setup 刚过零，Hold 仍差 3 ps。',
        '假设 Setup 修正 7 ps，Hold 修正 14 ps。两项刚好都过零。真实改树会改变插入延迟和负载，必须重跑。'
      ][mode]);
    }
    draw();
  }
  function branch(el,plot){
    let kind=0,trial=0;
    const tabs=choices(el,'比较路径',['不同起点','同起点，分两路','完全同路'],i=>{kind=i;trial=0;draw()});
    const experiments=choices(el,'修复试验',['原始','试验一','试验二'],i=>{trial=i;draw()});
    const cases=[
      [[12,-15,'先看合流点。上支 Setup 还有 12 ps，下支 Hold 差 15 ps。'],
       [-13,3,'试验一 · 在公共段插延时单元。慢角多 25 ps、快角多 18 ps，修好下支却让上支变慢。'],
       [12,3,'试验二 · 将同一单元放到下支合流前。假设上支延时不变，还要检查下支自身的 Setup。']],
      [[-18,12,'起点终点相同，上下支经过的逻辑不同。观察共用驱动器会影响哪两条路。'],
       [12,-6,'试验一 · 假设 D8 让慢路径快 30 ps、快路径快 18 ps，Setup 达标，Hold 又差了 6 ps。'],
       [2,4,'试验二 · 换用 D4。相对原始慢路径快 20 ps、快路径快 8 ps，两项过零。档位收益只代表本例。']],
      [[-4,-13,'两个角经过同一串逻辑。先对齐单元、引脚、转换方向与有效弧。'],
       [-24,2,'试验一 · 在同路上加延时，慢角增加 20 ps、快角增加 15 ps。Hold 达标，Setup 更难。'],
       [4,2,'试验二 · 假设等价替换后慢角数据延时缩短 8 ps、快角延长 15 ps，才有机会同时改善。需用库和提取后报告证明。']]
    ];
    function draw(){
      tabs(kind); experiments(trial);
      const [s,h,msg]=cases[kind][trial];
      let g='';
      if(kind===2){
        g+=text(180,24,'同一串逻辑，两个分析视图',ink,14)+wire('M27 91 H332');
        ['FF1','G1','G2','G3','FF2'].forEach((v,i)=>{g+=badge(9+i*74,77,46,v,i===2&&trial===2?green:ink)});
        g+=text(180,53,'慢角检查最大延时',blue)+text(180,142,'快角检查最小延时',red);
        if(trial===1)g+=badge(202,77,28,'Δ',red);
      }else{
        g+=text(180,21,'上支看 Setup， 下支看 Hold',ink,14);
        if(!kind)g+=badge(7,38,48,'FFa',blue)+badge(7,116,48,'FFb',red);
        else g+=badge(7,77,48,'FF1')+wire('M55 91 H68 V52 H78 M68 91 V130 H78');
        g+=wire('M'+(kind?78:55)+' 52 H152 L177 91',blue,3)+wire('M'+(kind?78:55)+' 130 H152 L177 91',red,3)+wire('M177 91 H314',green,3);
        g+=badge(82,38,62,'逻辑 A',blue)+badge(82,116,62,'逻辑 B',red)+badge(305,77,48,'FF2');
        g+=text(177,65,'合流',green,12);
        if(!kind){
          for(let j=0;j<4;j++)g+=rect(187+23*j,83,15,16,green,2);
          g+=text(229,119,'共用四级',green,12);
          if(trial===1)g+=badge(273,77,27,'Δ',red);
          if(trial===2)g+=badge(56,116,25,'Δ',red);
        }else g+=badge(207,77,73,['原驱动','D8','D4'][trial],green);
      }
      plot.innerHTML=diagram(164,g,msg)+'<div class="tc-metrics">'+metric('观察路径 · Setup',s)+metric('观察路径 · Hold',h)+'</div>';
      message(el,msg);
    }
    draw();
  }
  function skew(el,plot){
    const tests=[[0,0],[40,0],[0,40],[20,25],[30,30]];
    const select=choices(el,'调整方案',['原始','只提前 ②','只推迟 ③','两端分担','借得太多'],i=>{
      inputs.forEach((input,j)=>input.value=tests[i][j]);draw();
    });
    const inputs=['② 发射提前','③ 捕获推迟'].map(title=>{
      const label=document.createElement('label');
      label.innerHTML='<span>'+title+'</span><input type="range" min="0" max="60" step="5" value="0"><b></b>';
      el.querySelector('.tc-controls').append(label);
      const range=label.querySelector('input');range.addEventListener('input',draw);return range;
    });
    function draw(){
      const [x,y]=inputs.map(input=>Number(input.value)),delta=x+y;
      select(tests.findIndex(([a,b])=>a===x&&b===y));
      inputs.forEach(i=>i.nextElementSibling.textContent=i.value+' ps');
      const rows=[['A',25-x,12+x],['B',-40+delta,55-delta],['C',30-y,18+y]];
      let g='';
      for(let i=0;i<3;i++){
        const ox=24+104*i;
        g+=wire('M'+ox+' 61 h85 m-7 -5 l7 5 -7 5',i===1?green:ink);
        g+=text(ox+52,26,'路径 '+'ABC'[i],i===1?green:ink,13);
        g+=rect(ox+33,48,38,26,i===1?'#ceeae4':'#e3edf7')+text(ox+52,65,'逻辑',ink,12);
      }
      g+=wire('M24 138 H336',gray);
      [0,-x,y,0].forEach((v,i)=>{
        const px=24+i*104,c=v===0?ink:green;
        g+=wire('M'+px+' 138 V79',c,2)+rect(px-21,39,42,44,c)+text(px,57,'FF'+(i+1),'white',13)+text(px,75,'CK','white',11);
        g+=rect(px-22,95,44,26,'white',1)+text(px,113,ps(v),c,14);
        g+=text(px,157,'①②③④'[i],c,15);
      });
      g+=text(180,180,'各时钟脚到达时间的变化量 / ps',gray,12);
      g+=rect(9,193,342,28,'#ecf3f7')+text(52,212,'路径')+text(153,212,'Setup')+text(276,212,'Hold');
      rows.forEach(([n,s,h],i)=>{
        const yy=243+34*i;
        g+=text(52,yy,n,ink,15);
        [s,h].forEach((v,j)=>{
          const xc=153+j*123;
          g+=rect(xc-52,yy-19,104,27,v<0?'#fce9de':'#e1f3ee')+text(xc,yy,ps(v)+' ps',v<0?red:green,15);
        });
      });
      const fails=rows.flatMap(([n,s,h])=>[s<0?n+' 的 Setup':'',h<0?n+' 的 Hold':''].filter(Boolean));
      const values=rows.map(row=>row.join(' ')).join('，');
      plot.innerHTML=diagram(328,g,'各路径 Setup、Hold 裕量，单位 ps。'+values);
      message(el,'B 的可用时间增加 '+delta+' ps。'+(fails.length?'仍有违例，检查'+fails.join('、')+'。':'六项均非负，最小裕量 '+Math.min(...rows.flatMap(row=>row.slice(1)))+' ps。换角和其他扇出还要重查。'));
    }
    draw();
  }
  const demos={cppr:['同一条路径，慢角晚了多少、快角早了多少？',cppr],branch:['同一个终点，缓冲器应该插在哪一段？',branch],skew:['把 B 的时间从 A 和 C 分别借一点',skew]};
  for(const el of document.querySelectorAll('.timing-conflict')){
    const [title,draw]=demos[el.dataset.demo];
    el.innerHTML='<div class="tc-title"><strong>'+title+'</strong><small>交互示意 · 教学算例</small></div><div class="tc-controls"></div><div class="tc-plot"></div><output aria-live="polite"></output>';
    draw(el,el.querySelector('.tc-plot'));
  }
})();
