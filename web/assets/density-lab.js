(() => {
  // 按同一组网格切换观察对象，保持坐标不变。
  const cases = {
    legend: ['宏间通道与显示下限', ['隐藏低于 50%', '显示全部数值']],
    map: ['看同一片区域', ['单元密度', '水平走线', '模块染色']],
    space: ['8 Site 宽的单元', ['原始', '左右各 4', '左右各 8']],
    tiles: ['局部限密 60%', ['一整块', '四个小块']]
  };
  const density = [57,83,87,80,53,81,27,22,25,84,86,24,20,23,88,85,26,28,25,82,50,80,83,79,54.4];
  const demand = [7,9,8,7,6,8,9,11,8,10,9,11,14,12,13,8,8,11,9,9,6,8,9,8,7];
  const groups = 'AABBBAABBBACCCBBCACBBCACC';
  const color = n => n < 50 ? '#173661' : n < 65 ? '#2573ad' : n < 75 ? '#66c7bc' :
    n < 80 ? '#ffdc7b' : n < 85 ? '#ee7826' : '#ab2c3e';
  function map(k) {
    const values = [density, demand, Array.from(groups)][k];
    const tiles = values.map((v,i) => {
      const fill = k === 0 ? color(v) : k === 1 ? (v > 10 ? '#ab2c3e' : '#176864') :
        {A:'#4159a0',B:'#096960',C:'#883e81'}[v];
      const ink = k === 0 && v >= 65 && v < 85 ? '#152330' : '#fff';
      return '<span style="background:'+fill+';color:'+ink+'">'+v+(k===0?'%':'')+'</span>';
    }).join('');
    const avg = (density.reduce((a,b)=>a+b,0) / density.length).toFixed(3);
    const head = ['等面积 25 格 · 平均 '+avg+'%', '每格容量为 10 · 数字为水平需求', '字母代表每格面积占比最大的模块'][k];
    const note = [
      '中间一格只有 20%，右边中间一格却有 88%。切换到水平走线，观察这两格。',
      '中间一格要走 14，容量只有 10，溢出 4。右边中间一格溢出 3。这里的局部需求不能反算实际项目的全局溢出率。',
      '右侧多个高密度格以 B 为主，但上方也有 B，仍要查它在热点内外的占比和引脚分布。'
    ][k];
    const scale = k===0 ? '<div class="dn-scale"><span>低于 50%</span><i></i><span>85% 及以上</span></div>' : '';
    return '<strong>'+head+'</strong><div class="dn-field"><b>SRAM</b><div class="dn-matrix">'+tiles+'</div><b>SRAM</b></div>'+scale+'<p>'+note+'</p>';
  }
  function legend(k) {
    const windows = [56,54,51,62,65,58,67,75,78,73,82,88,92,85,71,64,50,59,46,32,42,28,34,36];
    const scale = ['#20499b','#09838d','#7fcc83','#f7d457','#ee812d','#bd263d','#fff'];
    const ticks = [50,58,66,74,82,86,90];
    const tiles = windows.map(v => {
      const i = ticks.filter(t=>v>=t).length-1;
      const value = i < 0 && !k ? '' : v+'%';
      return '<span style="background:'+(scale[i]||'#102135')+';color:'+
        ([2,3,4,6].includes(i)?'#102135':'#fff')+'">'+value+'</span>';
    }).join('');
    const key = ticks.map((v,i)=>'<span><i style="background:'+scale[i]+'"></i>≥ '+v+'%</span>').reverse().join('');
    return '<div class="dn-corridor"><b>MEM</b><div>'+tiles+'</div><b>MEM</b><aside>'+key+
      '</aside></div><p>'+(k?'下方原来看似空白的六格，实际密度为 28%～46%。'+
      ' 同一张图中，92% 已经到白色高值档。':'教学图刻意隐藏了低于 50% 的读数。看下方两行，再切换到“显示全部数值”。')+'</p>';
  }
  function space(k) {
    const pad = 4*k, width = 8+2*pad;
    const cells = Array.from({length:72},(_,i)=>{
      const col=i%24, mid=i>=24 && i<48;
      const body=col>=8 && col<16;
      const reserve=k && (mid ? col>=8-pad && col<16+pad : body);
      return '<i class="'+(mid && body?'dn-core':reserve?'dn-pad':'')+'"></i>';
    }).join('');
    return '<strong>本体 8 × 1　外接范围 '+width+' × '+(k ? 3 : 1)+'</strong><div class="dn-sites" aria-hidden="true">'+cells+'</div><p>绿格是本体，斜纹是示意留白。'+(k?'上下各示意留 1 行，水平方向 8 ＋ '+pad+' ＋ '+pad+' ＝ '+width+' 格。四角是否占用由工具实现决定。':'每一格横向为 1 个 Site，纵向为 1 条 Row。切换上方按钮比较留白。')+'</p>';
  }
  function block(k) {
    const grid=[90,70,50,30].map(v=>'<div class="'+(k && v>60?'dn-over':'')+'">'+v+'%<small>'+(k?(v>60?'超 '+(v-60)+' 个百分点':'限额内'):'局部占用')+'</small></div>').join('');
    return '<strong>保持同一份摆放 · 平均 60%</strong><div class="dn-zones '+(k?'dn-split':'')+'">'+grid+'</div><p>'+(k?'逐格检查后，左上和右上超限。这里只标出要疏散的地方，尚未重跑布局。':'四块有效面积相同。若只查总量，平均刚好满足 60%。切到四个小块试试。')+'</p>';
  }
  for (const lab of document.querySelectorAll('.density-lab')) {
    const type=lab.dataset.demo;
    const [title, options]=cases[type];
    lab.innerHTML='<div class="dn-top"><strong>'+title+'</strong><small>教学模型 · 非实测</small></div><div class="dn-switch" role="group" aria-label="'+title+'">'+options.map(label=>'<button type="button">'+label+'</button>').join('')+'</div><div class="dn-panel" aria-live="polite"></div>';
    const buttons=lab.querySelectorAll('button');
    const draw = index => {
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
      lab.querySelector('.dn-panel').innerHTML=({map,legend,space,tiles:block})[type](index);
    };
    buttons.forEach((btn,i)=>btn.addEventListener('click',()=>draw(i)));
    draw(0);
  }
})();
