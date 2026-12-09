/* ---------------- Signoff 通用：配色与连线 ---------------- */
const C_PLATE = 0xf2f6fa, C_EDGE = 0xcfd9e4;
const C_LAYOUT = 0x2f7fd0, C_NET = 0x7a5cd6, C_MET = 0x4a7ba8;
const C_HOT = 0xd9534f, C_OK = 0x18a07a, C_WARN = 0xd9901e;

function sWire(ax, az, bx2, bz, y, color, t, op){
  const w = t || 0.08;
  const grp = new THREE.Group();
  grp.add(bx(Math.max(Math.abs(bx2 - ax), 0.02), w, w, (ax + bx2) / 2, y, az,
    color, {tr:true, op:(op === undefined ? 0.9 : op)}));
  grp.add(bx(w, w, Math.max(Math.abs(bz - az), 0.02), bx2, y, (az + bz) / 2,
    color, {tr:true, op:(op === undefined ? 0.9 : op)}));
  return grp;
}

/* ---------------- 场景 1：signoff 清单 ---------------- */
function buildSignoff(){
  const g = new THREE.Group();
  g.add(bx(13.6, 0.24, 7.6, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const items = ['DRC', 'LVS', 'ERC', 'Antenna', 'STA', 'IR/EM', 'DFM', 'GDS'];
  const state0 = [0, 0, 1, 1, 2, 0, 1, 0];   // 0 clean 1 warn 2 fail
  const slabs = [];
  const tops = [];

  for(let i = 0; i < items.length; i++){
    const c = i % 4, r = Math.floor(i / 4);
    const x = -4.6 + c * 3.1, z = -1.9 + r * 3.6;
    g.add(bx(2.5, 0.36, 2.6, x, 0.18, z, 0xffffff, {edge:C_EDGE, eop:0.95}));
    const top = bx(2.2, 0.24, 2.3, x, 0.48, z, C_OK, {tr:true, op:0.9});
    g.add(top); tops.push(top);
    slabs.push(x);
  }

  const st = {pass: false};
  function apply(){
    tops.forEach(function(t, i){
      const s = st.pass ? 0 : state0[i];
      t.material = mat(s === 0 ? C_OK : (s === 1 ? C_WARN : C_HOT), {tr:true, op:0.9});
    });
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'标记为全部 clean', value:false,
      on:function(v){ st.pass = v; apply(); }
    }],
    legend: '<div style="color:#18a07a">■ clean</div>' +
            '<div style="color:#d9901e">■ warning（有 waive）</div>' +
            '<div style="color:#d9534f">■ violation（不能签）</div>',
    stat: function(){
      return st.pass
        ? 'DRC <b>0</b> · LVS <b>0</b> · ERC <b>0</b> · antenna <b>0</b> · WNS <b>+0.02 ns</b> · ' +
          'IR <b>3.8%</b> · <b style="color:#18a07a">全部 clean → 可以 tapeout</b>'
        : 'DRC <b>0</b> · LVS <b>0</b> · ERC <b>3 warnings</b> · antenna <b>1 违例</b> · ' +
          'WNS <b style="color:#d9534f">-0.02 ns</b> · <b style="color:#d9534f">未签核</b>';
    },
    cam: {p:[11.4, 11.6, 15.6], t:[0, 0.4, 0]}
  };
}

/* ---------------- 场景 2：DRC 间距违例 ---------------- */
function buildDrc(){
  const g = new THREE.Group();
  g.add(bx(15.4, 0.24, 6.4, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // 6 条 M2 走线
  const bars = [];
  for(let i = 0; i < 6; i++){
    const z = -2.4 + i * 0.96;
    const m = bx(12.4, 0.3, 0.62, 0, 0.15, z, C_MET, {edge:0x2f5d86, eop:0.8});
    g.add(m); bars.push(m);
  }
  // 第 4 条要能左右不动、上下靠太近 → 用一根会移动的条
  const moving = bx(12.4, 0.3, 0.62, 0, 0.15, 0.46, C_MET, {edge:0x2f5d86, eop:0.8});
  g.add(moving);

  const mHi = matDyn(C_HOT, {tr:true, op:0.55});
  const hi = new THREE.Mesh(boxGeo, mHi);
  hi.scale.set(12.0, 0.34, 1.5);
  hi.position.set(0, 0.2, 1.0);
  g.add(hi);

  const st = {gap: 0.06};
  const LIMIT = 0.14;

  function apply(){
    const z = 0.46 + (st.gap - 0.06) * 6.2;
    moving.position.z = z;
    hi.scale.set(12.0, 0.34, Math.max(0.4, z - 0.15));
    hi.position.z = (z + 0.15) / 2 + 0.15;
    const bad = st.gap < LIMIT;
    mHi.opacity = bad ? 0.45 : 0.0;
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'range', label:'M2 间距', min:0.06, max:0.40, step:0.01, value:0.06,
      fmt:function(v){ return v.toFixed(2) + ' µm'; },
      on:function(v){ st.gap = v; apply(); }
    }],
    legend: '<div style="color:#4a7ba8">■ M2 走线</div>' +
            '<div style="color:#d9534f">■ spacing 违例区域</div>',
    stat: function(){
      const bad = st.gap < LIMIT;
      return '规则 <b>M2.S.1 ≥ ' + LIMIT.toFixed(2) + ' µm</b> · 实测 <b>' + st.gap.toFixed(2) +
             ' µm</b> · ' + (bad
               ? '<b style="color:#d9534f">违例 1 处</b> · 修法：缩线宽 / 换层 / 挪线'
               : '<b style="color:#18a07a">clean</b> · 可以把这条规则关掉了');
    },
    cam: {p:[10.4, 9.2, 14.2], t:[0, 0.3, 0]}
  };
}

/* ---------------- 场景 3：LVS 比对 ---------------- */
function buildLvs(){
  const g = new THREE.Group();
  g.add(bx(15.6, 0.24, 7.2, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // 左：版图提取；右：原理图网表
  const rows = 4;
  for(let i = 0; i < rows; i++){
    const z = -2.4 + i * 1.6;
    g.add(bx(2.6, 0.34, 1.1, -4.6, 0.17, z, C_LAYOUT, {edge:0x1c5a99, eop:0.8}));
    g.add(sWire(-6.4, z, -5.9, z, 0.5, 0x8fb6d8, 0.08, 0.85));
    g.add(bx(2.0, 0.34, 1.1, 3.9, 0.17, z, C_NET, {edge:0x57419b, eop:0.8}));
    g.add(sWire(-1.9, z, 2.9, z, 0.5, 0x8fb6d8, 0.06, 0.45));
  }

  // short 标记（第 2 行）
  const mBad = matDyn(C_HOT, {tr:true, op:0.85});
  const bad = new THREE.Mesh(boxGeo, mBad);
  bad.scale.set(3.0, 0.5, 1.4);
  bad.position.set(-1.9, 0.3, -0.8);
  g.add(bad);

  // 修正后的绿色短接线
  const mFix = matDyn(C_OK, {tr:true, op:0.0});
  const fix = new THREE.Mesh(boxGeo, mFix);
  fix.scale.set(1.4, 0.3, 0.5);
  fix.position.set(-1.9, 0.3, -0.8);
  g.add(fix);

  const st = {fixed: false};
  function apply(){
    mBad.opacity = st.fixed ? 0.0 : 0.8;
    mFix.opacity = st.fixed ? 0.95 : 0.0;
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'修正 short', value:false,
      on:function(v){ st.fixed = v; apply(); }
    }],
    legend: '<div style="color:#2f7fd0">■ 版图提取（extracted）</div>' +
            '<div style="color:#7a5cd6">■ 原理图网表</div>' +
            '<div style="color:#d9534f">■ short / mismatch</div>',
    stat: function(){
      return st.fixed
        ? 'LVS <b style="color:#18a07a">CORRECT</b> · 器件 4/4 匹配 · net 6/6 匹配 · 0 short / 0 open'
        : 'LVS <b style="color:#d9534f">INCORRECT</b> · short <b>1</b>（net A 与 net B 被 fill 短接）· ' +
          '器件 4/4 匹配 · 其余 net 正常';
    },
    cam: {p:[11.0, 10.4, 15.4], t:[0, 0.3, 0]}
  };
}

/* ---------------- 场景 4：天线效应 ---------------- */
function buildAntenna(){
  const g = new THREE.Group();
  g.add(bx(13.6, 0.24, 8.6, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // 栅极
  g.add(bx(2.0, 0.5, 1.4, 0, 0.25, 3.2, C_NET, {edge:0x57419b, eop:0.85}));
  // 阶梯状的金属：M1 → M2 → M3 → M4
  const steps = [
    {w: 1.0, d: 6.0, x: 0.0, z: 0.0, y: 0.3},
    {w: 6.6, d: 1.0, x: 1.0, z: -2.4, y: 0.9},
    {w: 1.0, d: 5.0, x: 4.0, z: -4.0, y: 1.5}
  ];
  steps.forEach(function(s){
    g.add(bx(s.w, 0.22, s.d, s.x, s.y, s.z, C_MET, {edge:0x2f5d86, eop:0.8}));
  });

  // 电荷点
  const charges = [];
  for(let i = 0; i < 9; i++){
    const c = new THREE.Mesh(boxGeo, matDyn(C_WARN, {tr:true, op:0.95}));
    c.scale.set(0.3, 0.3, 0.3);
    c.position.set(rnd(-0.4, 4.4), 1.75, rnd(-6.2, 3.0));
    g.add(c); charges.push(c);
  }

  // diode
  const mD = matDyn(C_OK, {tr:true, op:0.0});
  const dio = new THREE.Mesh(boxGeo, mD);
  dio.scale.set(1.0, 0.6, 1.0);
  dio.position.set(0, 0.35, 1.6);
  g.add(dio);

  const st = {diode: false};
  function apply(){
    mD.opacity = st.diode ? 0.95 : 0.0;
    charges.forEach(function(c, i){ c.visible = !st.diode || i > 2; });
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'插入 antenna diode', value:false,
      on:function(v){ st.diode = v; apply(); }
    }],
    legend: '<div style="color:#4a7ba8">■ 逐层堆叠的金属</div>' +
            '<div style="color:#d9901e">■ 刻蚀时积累的电荷</div>' +
            '<div style="color:#18a07a">■ antenna diode（泄放）</div>',
    stat: function(){
      return st.diode
        ? 'antenna ratio <b>820×</b> → 加 diode 后等效 <b>&lt;120×</b> · <b style="color:#18a07a">clean</b> · ' +
          '代价：面积 +1 个 diode、栅上多一点电容'
        : 'antenna ratio <b style="color:#d9534f">820×</b> &gt; 上限 <b>400×</b> · ' +
          'M3 段贡献最大 · 修法：插 diode / 跳层 / 断线重连';
    },
    cam: {p:[11.4, 10.6, 15.0], t:[1.0, 0.6, -1.0]}
  };
}

/* ---------------- 场景 5：Metal fill 与密度 ---------------- */
function buildFill(){
  const g = new THREE.Group();
  g.add(bx(14.6, 0.24, 9.0, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const cols = 12, rows = 8, tile = 1.0;
  const W = cols * tile, D = rows * tile;
  const cellG = new THREE.Group();
  g.add(cellG);

  // 稀疏区在右下，密集区在左上
  function dens(i, j){
    const u = i / (cols - 1), v = j / (rows - 1);
    return Math.max(0.06, Math.min(0.95, 0.82 - 0.75 * (u * 0.65 + v * 0.45) +
      Math.sin(i * 1.1 + j * 0.7) * 0.08));
  }

  const st = {fill: false};
  function apply(){
    while(cellG.children.length) cellG.remove(cellG.children[0]);
    for(let j = 0; j < rows; j++){
      for(let i = 0; i < cols; i++){
        const d = dens(i, j);
        const x = -W / 2 + tile / 2 + i * tile;
        const z = -D / 2 + tile / 2 + j * tile;
        // 真实金属
        const h = 0.1 + d * 0.5;
        cellG.add(bx(tile - 0.22, h, tile - 0.22, x, h / 2 - 0.08, z,
          C_MET, {edge:0x2f5d86, eop:0.4}));
        // fill：稀疏处补小块
        if(st.fill && d < 0.35){
          const hf = 0.1 + (0.42 - d) * 0.9;
          cellG.add(bx(tile - 0.5, hf, tile - 0.5, x, hf / 2 - 0.06, z,
            0xb9cbdb, {edge:0x93aec5, eop:0.7}));
        }
      }
    }
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'插入 metal fill', value:false,
      on:function(v){ st.fill = v; apply(); }
    }],
    legend: '<div style="color:#4a7ba8">■ 真实金属（柱高 = 局部密度）</div>' +
            '<div style="color:#93aec5">■ dummy fill（无连接）</div>',
    stat: function(){
      return st.fill
        ? '密度 <b>min 6% / max 82%</b> → 加 fill 后 <b>42% / 55%</b> · CMP 窗口达标 · ' +
          '代价：寄生电容 +8%，需重跑 extraction 与 STA'
        : '密度 <b style="color:#d9534f">min 6% / max 82%</b> · 超出 CMP 窗口（要求 35%~60%）· ' +
          '右下角会被过磨';
    },
    cam: {p:[12.0, 11.4, 15.4], t:[0, 0.4, 0]}
  };
}

/* ---------------- 场景 6：ECO 的代价 ---------------- */
function buildEco(){
  const g = new THREE.Group();
  g.add(bx(14.2, 0.24, 8.0, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const names = ['BASE（poly/diff）', 'M1~M3', 'M4~M6'];
  const ys = [0.6, 1.7, 2.8];
  const layers = [];

  for(let i = 0; i < 3; i++){
    const m = bx(9.0, 0.18, 5.6, 0, ys[i], 0, [0x9fb8cc, C_MET, 0x4a7ba8][i],
      {tr:true, op:0.85, edge:0x2f5d86, eop:0.7});
    g.add(m); layers.push(m);
  }

  // 改动点
  const patch = new THREE.Mesh(boxGeo, matDyn(C_WARN, {tr:true, op:0.95}));
  patch.scale.set(1.8, 0.5, 1.2);
  patch.position.set(2.6, 1.7, 1.2);
  g.add(patch);

  // 成本柱
  const costBars = new THREE.Group();
  g.add(costBars);
  const st = {metal: true};

  function apply(){
    while(costBars.children.length) costBars.remove(costBars.children[0]);
    patch.position.y = st.metal ? 1.7 : 0.6;
    if(!st.metal){ patch.scale.set(1.8, 0.7, 1.2); }
    else patch.scale.set(1.8, 0.42, 1.2);
    const cost = st.metal ? 1 : 4.2;
    const h = cost * 0.9;
    costBars.add(bx(0.9, h, 0.9, -6.2, h / 2 - 0.1, 0,
      st.metal ? C_OK : C_HOT, {tr:true, op:0.9, edge:0xffffff, eop:0.4}));
    costBars.add(bx(0.9, st.metal ? 0.9 : 0.9, 0.9, -4.9, 0.35, 0,
      0xdfe7ef, {edge:C_EDGE, eop:0.9}));
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'只改金属（metal-only）', value:true,
      on:function(v){ st.metal = v; apply(); }
    }],
    legend: '<div style="color:#9fb8cc">■ BASE 层（poly/diff）</div>' +
            '<div style="color:#4a7ba8">■ M1~M3</div>' +
            '<div style="color:#d9901e">■ 改动位置</div>' +
            '<div style="color:#18a07a">■ 掩模成本（相对）</div>',
    stat: function(){
      return st.metal
        ? 'metal-only ECO · 只重做 <b>3</b> 层掩模 · 成本 <b>≈1×</b> · ' +
          '需要 spare cell 或纯改线才做得到'
        : 'base-layer ECO · 要动 poly/diff · 全套 <b>20+</b> 层掩模重做 · 成本 <b>≈4×</b> · 周期 +3~4 周';
    },
    cam: {p:[11.4, 10.8, 15.2], t:[-1.4, 1.4, 0]}
  };
}

/* ---------------- 场景 7：GDS 层次结构 ---------------- */
function buildGds(){
  const g = new THREE.Group();
  g.add(bx(14.6, 0.24, 9.0, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const topG = new THREE.Group();
  g.add(topG);

  // top cell
  topG.add(bx(11.0, 0.3, 6.6, 0, 0.15, 0, 0xffffff, {edge:C_EDGE, eop:0.95}));
  const subs = [[-3.4, -1.6], [0.2, -1.6], [-3.4, 1.6], [0.2, 1.6]];
  subs.forEach(function(p){
    topG.add(bx(3.0, 0.3, 2.6, p[0] + 1.6, 0.45, p[1], 0xdbe7f2,
      {edge:0x9fb8cc, eop:0.9}));
    // 叶子
    for(let i = 0; i < 4; i++){
      topG.add(bx(1.2, 0.24, 1.0, p[0] + 0.9 + (i % 2) * 1.4, 0.75,
        p[1] - 0.6 + Math.floor(i / 2) * 1.2, C_MET, {edge:0x2f5d86, eop:0.75}));
    }
  });

  const flatG = new THREE.Group();
  g.add(flatG);
  function buildFlat(){
    while(flatG.children.length) flatG.remove(flatG.children[0]);
    for(let i = 0; i < 160; i++){
      const x = -6.0 + (i % 16) * 0.78;
      const z = -3.6 + Math.floor(i / 16) * 0.8;
      flatG.add(bx(0.6, 0.18, 0.6, x, 0.1, z, C_MET, {edge:0x2f5d86, eop:0.4}));
    }
  }
  buildFlat();

  const st = {flat: false};
  function apply(){ topG.visible = !st.flat; flatG.visible = st.flat; }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'打平（flatten）', value:false,
      on:function(v){ st.flat = v; apply(); }
    }],
    legend: '<div style="color:#ffffff">▢ top cell</div>' +
            '<div style="color:#9fb8cc">▢ 子 cell（引用）</div>' +
            '<div style="color:#4a7ba8">■ 叶子 cell 实例</div>',
    stat: function(){
      return st.flat
        ? '<b style="color:#d9534f">已打平</b> · 160 个实例各自一份几何 · 数据量 ×<b>12</b> · ' +
          '无法复用、无法局部重跑'
        : '层次结构 · top 1 + sub 4 + leaf 16 定义 · 160 个实例只引用不复制 · ' +
          'GDS 体积 ∝ <b>定义数</b>，不是实例数';
    },
    cam: {p:[11.0, 10.6, 15.0], t:[0, 0.4, 0]}
  };
}

/* ---------------- 场景 8：收敛漏斗 ---------------- */
function buildFunnel(){
  const g = new THREE.Group();
  g.add(bx(14.4, 0.24, 8.6, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const stages = [
    {x: -5.4, n: 42000, col: C_HOT, w: 2.0},
    {x: -2.7, n: 8600, col: 0xd97a4f, w: 1.9},
    {x: 0.0, n: 940, col: C_WARN, w: 1.8},
    {x: 2.7, n: 63, col: 0x4a9fb8, w: 1.7},
    {x: 5.4, n: 0, col: C_OK, w: 1.6}
  ];

  stages.forEach(function(s){
    const h = 0.4 + Math.log10(s.n + 1) * 1.1;
    g.add(bx(s.w, h, s.w, s.x, h / 2 - 0.08, 0, s.col,
      {tr:true, op:0.88, edge:0xffffff, eop:0.35}));
  });

  // 连接箭头
  for(let i = 0; i < stages.length - 1; i++){
    g.add(sWire(stages[i].x + 1.0, 0, stages[i + 1].x - 1.0, 0, 0.16, 0x9fb8cc, 0.1, 0.8));
  }

  return {
    group: g,
    controls: [],
    legend: '<div style="color:#d9534f">■ DRC 原始违例</div>' +
            '<div style="color:#d9901e">■ 真违例</div>' +
            '<div style="color:#18a07a">■ clean</div>',
    stat: function(){
      return 'DRC 原始 <b>42,000</b> → 去假错 <b>8,600</b> → 修完 <b>940</b> → ' +
             'waive 后 <b>63</b> → <b style="color:#18a07a">0</b>（共 6 轮迭代，约 3 周）';
    },
    cam: {p:[10.4, 9.6, 14.6], t:[0, 1.2, 0]}
  };
}

