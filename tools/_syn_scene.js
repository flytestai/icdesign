/* ---------------- Synthesis 通用：配色与时间轴 helper ---------------- */
const C_SLATE = 0xf2f6fa, C_EDGE2 = 0xcfd9e4;
const C_RTL = 0x2f7fd0, C_GEN = 0x7a5cd6, C_CELL = 0x18a07a,
      C_MET2 = 0x4a7ba8, C_HOT2 = 0xd9534f, C_WARN2 = 0xd9901e;

/* 时间轴：1 ps = 0.0072 场景单位，2000 ps 正好铺满 14.4 单位宽 */
const TX = 0.0072, TX0 = -7.2;
function tSeg(p0, p1, y, z, h, d, color, o){
  const w = Math.max(0.04, (p1 - p0) * TX);
  return bx(w, h, d, TX0 + ((p0 + p1) / 2) * TX, y, z, color, o || {});
}
/* 竖柱：把 ps 换成柱高，用于「级数/延迟」这类量 */
function tBar(ps, x, z, color, base, w, d, o){
  const h = Math.max(0.06, ps * 0.0035);
  return bx(w || 1.0, h, d || 1.0, x, (base || 0) + h / 2, z, color, o || {});
}

/* ---------------- 场景 1：综合在做什么 ---------------- */
function buildOverview(){
  const g = new THREE.Group();
  g.add(bx(18, 0.24, 7.4, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  /* 五段管线：RTL 只是文本，netlist 已经是具体的门 */
  const stages = [
    {x:-7.2, c:C_RTL,  h:1.0, op:0.55},
    {x:-3.6, c:C_GEN,  h:1.9, op:0.70},
    {x: 0.0, c:C_GEN,  h:2.8, op:0.85},
    {x: 3.6, c:C_CELL, h:3.4, op:0.95},
    {x: 7.2, c:C_CELL, h:2.2, op:0.80}
  ];
  stages.forEach(function(s){
    g.add(bx(2.3, s.h, 2.7, s.x, s.h / 2, 0, s.c,
      {tr:true, op:s.op, edge:0x8fb0c9, eop:0.4}));
  });
  /* 段间箭头：用细长条，1px 线在白底几乎看不见 */
  for(let i = 0; i < 4; i++){
    const x0 = -7.2 + i * 3.6;
    g.add(bx(1.0, 0.10, 0.20, x0 + 1.8, 0.62, 0, 0x9fb4c8, {}));
    g.add(bx(0.22, 0.44, 0.44, x0 + 2.3, 0.62, 0, 0x9fb4c8, {}));
  }
  /* 右侧网表上撒几个小方块，暗示「已经是具体的门」 */
  for(let i = 0; i < 7; i++){
    g.add(bx(0.36, 0.16, 0.36, 6.2 + (i % 3) * 0.8, 2.3 + Math.floor(i / 3) * 0.5,
       -0.7 + (i % 3) * 0.7, 0x0f7a5c, {tr:true, op:0.85}));
  }
  /* 左侧 RTL 只有一块平板：还没被翻译，没有面积也没有延迟 */
  g.add(bx(1.9, 0.10, 2.2, -7.2, 1.02, 0, 0x6f9ec8, {tr:true, op:0.9}));

  return {
    group: g,
    legend: '<div style="color:#2f7fd0">■ 行为描述（RTL，无面积无延迟）</div>' +
            '<div style="color:#7a5cd6">■ 中间表示（展开 / 通用门）</div>' +
            '<div style="color:#18a07a">■ 已映射的门级网表</div>',
    stat: function(){
      return '输入 <b>RTL + .lib + .sdc</b> · 输出 <b>netlist.v + .sdc + .sdf</b> · ' +
             '五段管线 · 综合定下<b>约 70% 的时序命运</b>';
    },
    cam: {p: [5.5, 9.0, 16.5], t: [0, 1.6, 0]}
  };
}

/* ---------------- 场景 2：elaborate → GTECH → map ---------------- */
function buildSteps(){
  const g = new THREE.Group();
  g.add(bx(18, 0.24, 8.4, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const G1 = new THREE.Group(); G1.position.x = -5.4; g.add(G1);
  const G2 = new THREE.Group(); G2.position.x = 0;    g.add(G2);
  const G3 = new THREE.Group(); G3.position.x = 5.4;  g.add(G3);

  /* 第一段：RTL 只有 3 个大的行为块，平铺成一排（不是阶梯，阶段之间才可比） */
  for(let i = 0; i < 3; i++){
    G1.add(bx(1.5, 1.5, 3.2, -1.9 + i * 1.9, 0.75, 0, C_RTL,
      {tr:true, op:0.9, edge:0x1f5f9e, eop:0.45}));
  }
  /* 第二段：展开成通用布尔网络（3×3 小门，每个都比 RTL 块小得多） */
  for(let i = 0; i < 9; i++){
    const c = i % 3, r = Math.floor(i / 3);
    G2.add(bx(1.35, 0.62, 1.5, -2.3 + c * 2.3, 0.31, -2.2 + r * 2.2, C_GEN,
      {tr:true, op:0.88, edge:0x5a3fb0, eop:0.45}));
  }
  /* 第三段：映射到库里具体的 cell，宽窄不一（驱动强度不同） */
  const sizes = [1.0, 1.5, 2.0, 0.8, 1.2, 1.8, 0.9, 1.4, 1.6, 1.1, 1.7, 1.3];
  for(let i = 0; i < 12; i++){
    const c = i % 4, r = Math.floor(i / 4);
    G3.add(bx(sizes[i], 0.50, 1.1, -2.7 + c * 1.85, 0.25, -2.0 + r * 2.0, C_CELL,
      {tr:true, op:0.9, edge:0x0f7a5c, eop:0.4}));
  }

  /* 两条地面分界带：让「三段」在视觉上真的是三段，而不是一堆块 */
  [-2.85, 2.85].forEach(function(x){
    g.add(bx(0.30, 0.05, 8.2, x, 0.02, 0, 0x8ba3bb, {tr:true, op:0.6}));
  });

  const st = {s: 2};
  function apply(){
    G2.visible = st.s >= 1;
    G3.visible = st.s >= 2;
  }
  apply();

  return {
    group: g,
    controls: [{
      type: 'range', label: '推进到第几段', min: 0, max: 2, step: 1, value: st.s,
      fmt: function(v){ return ['① elaborate', '② GTECH', '③ map'][v]; },
      on: function(v){ st.s = v; apply(); }
    }],
    legend: '<div style="color:#2f7fd0">■ RTL 行为块（3 个）</div>' +
            '<div style="color:#7a5cd6">■ 展开后的通用布尔网络（9 个通用门）</div>' +
            '<div style="color:#18a07a">■ 映射后的库单元（12 个，驱动大小不一）</div>',
    stat: function(){
      if(st.s === 0) return 'elaborate：展开 generate / parameter / function · ' +
        '此时<b>只查语法与结构</b> · latch 推断必须在这一段清零';
      if(st.s === 1) return 'GTECH：翻译成 AND/NAND/DFF/MUX 等<b>与工艺无关</b>的门 · ' +
        '唯一能看「逻辑级数」的窗口 · 面积时序数字还没有物理意义';
      return 'map：映射到库里<b>具体 cell</b>（同一个 AND 有 4 种驱动）· ' +
        '再做 upsize / buffer / 重构 · 这时才有真实的面积与延迟';
    },
    cam: {p: [2.5, 10.5, 17.5], t: [0, 0.8, 0]}
  };
}

/* ---------------- 场景 3：读库，延迟是一张表 ---------------- */
function buildLib(){
  const g = new THREE.Group();
  g.add(bx(15, 0.24, 9.4, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const VOLTS_K = [
    {n: 'LVT', k: 0.75, c: C_CELL,  z:  2.6},
    {n: 'SVT', k: 1.00, c: C_RTL,   z:  0.0},
    {n: 'HVT', k: 1.35, c: C_WARN2, z: -2.6}
  ];
  const LOADS = [1, 4, 10, 20];
  const SLEWS = [10, 40, 100, 200];      /* 输入转换时间 ps */

  /* NLDM 是二维查找表：延迟 ≈ 基准 × Vt系数 × 负载项 × 转换项。
     名义点（4 fF / 40 ps）约 26 ps；两维都拉到极值差约 16 倍，
     这就是讲义里「同一个门延迟能差十几倍」的来源。 */
  function delay(k, load, slew){
    return 35 * k * (0.45 + 0.085 * load) * (0.55 + 0.010 * slew);
  }
  const BAR_K = 0.052;    /* ps → 场景单位：192 ps → 9.98 单位，柱子够高才看得出差别 */

  /* 柱阵按 Vt 分三行（z），按负载分四列（x）；每行柱子都从同一块底板长出 */
  const X0 = -5.1, DX = 3.4;
  const bars = [];
  VOLTS_K.forEach(function(v){
    LOADS.forEach(function(ld, j){
      const d = delay(v.k, ld, SLEWS[1]);
      const b = tBar(d * BAR_K / 0.0035, X0 + j * DX, v.z, v.c);
      bars.push(b);
      g.add(b);
    });
  });

  /* 高亮：选中那一列的地面窄带（贴地，不往上长，避免挡住柱子与数据） */
  const slice = bx(2.4, 0.06, 10.0, X0 + DX, 0.02, 0, C_GEN, {tr:true, op:0.55});
  g.add(slice);

  const st = {j: 1, s: 1};
  function apply(){
    slice.position.x = X0 + st.j * DX;
    /* 转换时间变了要重算柱高——这也正好演示「同一负载下转换慢会怎样」 */
    let i = 0;
    VOLTS_K.forEach(function(v){
      LOADS.forEach(function(ld){
        const b = bars[i++];
        const h = Math.max(0.06, delay(v.k, ld, SLEWS[st.s]) * BAR_K);
        b.scale.y = h;
        b.position.y = h / 2;
      });
    });
  }
  apply();

  return {
    group: g,
    controls: [
      {
        type: 'range', label: '输出负载', min: 0, max: 3, step: 1, value: st.j,
        fmt: function(v){ return LOADS[v] + ' fF'; },
        on: function(v){ st.j = v; apply(); }
      },
      {
        type: 'range', label: '输入转换', min: 0, max: 3, step: 1, value: st.s,
        fmt: function(v){ return SLEWS[v] + ' ps'; },
        on: function(v){ st.s = v; apply(); }
      }
    ],
    legend: '<div style="color:#18a07a">■ LVT 低阈值（快，漏电 ×10）</div>' +
            '<div style="color:#2f7fd0">■ SVT 标准（默认）</div>' +
            '<div style="color:#d9901e">■ HVT 高阈值（慢 35%，漏电 ×0.1）</div>',
    stat: function(){
      const ld = LOADS[st.j], sw = SLEWS[st.s];
      const a = Math.round(delay(0.75, ld, sw)),
            b = Math.round(delay(1.00, ld, sw)),
            c = Math.round(delay(1.35, ld, sw));
      const lo = delay(1.0, 1, 10), hi = delay(1.0, 20, 200);
      return '负载 <b>' + ld + ' fF</b> · 转换 <b>' + sw + ' ps</b> · LVT <b>' + a +
             ' ps</b> · SVT <b>' + b + ' ps</b> · HVT <b>' + c + ' ps</b> · 两维都拉满 vs 都拉最小，延迟差 <b>' +
             Math.round(hi / lo) + '×</b>';
    },
    cam: {p: [10.5, 10.0, 15.0], t: [0, 1.8, 0]}
  };
}

/* ---------------- 场景 4：SDC，input_delay 吃掉多少 ---------------- */
function buildConstraint(){
  const g = new THREE.Group();
  g.add(bx(16.4, 0.24, 6.0, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const PERIOD = 2000, TCQ = 100, SETUP = 100, UNC = 50;
  const dyn = new THREE.Group(); g.add(dyn);

  let inpd = 400;
  function draw(){
    while(dyn.children.length) dyn.remove(dyn.children[0]);
    const logic = PERIOD - TCQ - inpd - SETUP - UNC;
    /* 一条 2000 ps 的横轴，按段染色。段块做成有厚度的方柱（不是扁片），
       浅色底下扁平的长条几乎看不出体积，也就不像一根「时间轴」。 */
    const Y = 1.15, H = 1.9, D = 2.0;
    dyn.add(tSeg(0, TCQ, Y, 0, H, D, C_MET2, {edge:0x2f5d86, eop:0.45}));
    dyn.add(tSeg(TCQ, TCQ + inpd, Y, 0, H, D, C_WARN2, {edge:0xb07010, eop:0.45}));
    dyn.add(tSeg(TCQ + inpd, TCQ + inpd + Math.max(logic, 0), Y, 0, H, D,
      logic > 600 ? C_CELL : C_HOT2, {edge:0x0f7a5c, eop:0.45}));
    dyn.add(tSeg(PERIOD - SETUP - UNC, PERIOD, Y, 0, H, D, 0x8b9cb0, {}));
    /* 周期终点：一条竖板，越过它就是这个周期装不下 */
    dyn.add(bx(0.16, H + 1.0, D + 1.0, TX0 + PERIOD * TX, Y + 0.5, 0, C_HOT2, {tr:true, op:0.85}));
    /* 底板：让这根轴「站在」某个东西上 */
    dyn.add(bx((PERIOD) * TX + 0.5, 0.08, D + 0.5, TX0 + PERIOD * TX / 2, 0.16, 0, 0xb9cbdb, {tr:true, op:0.8}));
  }
  draw();

  return {
    group: g,
    controls: [{
      type: 'range', label: 'input_delay', min: 0, max: 1000, step: 50, value: inpd,
      fmt: function(v){ return v + ' ps'; },
      on: function(v){ inpd = v; draw(); }
    }],
    legend: '<div style="color:#4a7ba8">■ Tcq 100 ps（工艺决定，动不了）</div>' +
            '<div style="color:#d9901e">■ input_delay（外部器件的延迟）</div>' +
            '<div style="color:#18a07a">■ 留给组合逻辑的预算</div>' +
            '<div style="color:#d9534f">— 2000 ps 周期终点</div>',
    stat: function(){
      const logic = PERIOD - TCQ - inpd - SETUP - UNC;
      const lv = Math.round(logic / 25);
      const risk = logic > 1200 ? '低' : (logic > 800 ? '中' : '高');
      const col = logic > 1200 ? '#18a07a' : (logic > 800 ? '#d9901e' : '#d9534f');
      return 'input_delay <b>' + inpd + ' ps</b> · 可用组合时间 <b>' + logic +
             ' ps</b>（≈ <b>' + lv + ' 级</b> FO4）· 风险 <b style="color:' + col + '">' + risk + '</b>';
    },
    cam: {p: [1.6, 7.4, 12.2], t: [0, 1.0, 0]}
  };
}

/* ---------------- 场景 5：逻辑级数决定频率 ---------------- */
function buildLogic(){
  const g = new THREE.Group();
  g.add(bx(16.4, 0.24, 7.2, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const dyn = new THREE.Group(); g.add(dyn);
  const TARGET = 1000;   /* 目标周期 1 GHz */
  let lv = 30;

  function draw(){
    while(dyn.children.length) dyn.remove(dyn.children[0]);
    const logicPs = lv * 25;
    const total = 100 + logicPs + 150;
    const ok = total <= TARGET;
    /* 时间轴：做成有体积的方柱（同 constraint 那根），三色分段 + 目标竖板 */
    const Y = 1.15, H = 1.9, D = 2.0;
    dyn.add(tSeg(0, 100, Y, 0, H, D, C_MET2, {edge:0x2f5d86, eop:0.45}));
    dyn.add(tSeg(100, 100 + logicPs, Y, 0, H, D,
      ok ? C_CELL : C_HOT2, {edge:0x0f7a5c, eop:0.45}));
    dyn.add(tSeg(100 + logicPs, total, Y, 0, H, D, 0x8b9cb0, {}));
    /* 底板 */
    dyn.add(bx(Math.max(total, TARGET) * TX + 0.6, 0.08, D + 0.5,
      TX0 + Math.max(total, TARGET) * TX / 2, 0.16, 0, 0xb9cbdb, {tr:true, op:0.8}));
    /* 目标周期竖板：比时间轴高出一截，才看得见「有没有越线」 */
    dyn.add(bx(0.18, H + 1.3, D + 1.2, TX0 + TARGET * TX, Y + 0.6, 0,
      C_WARN2, {tr:true, op:0.9}));

    /* 级数可视化：每级一个小方块，摆在时间轴的后方（z 负向），不挡轴 */
    const n = Math.min(lv, 60);
    const PER = 12;
    for(let i = 0; i < n; i++){
      const c = i % PER, r = Math.floor(i / PER);
      dyn.add(bx(1.00, 0.62, 1.00, -6.2 + c * 1.08, 0.31, -2.6 - r * 1.20,
        ok ? C_CELL : C_HOT2, {tr:true, op:0.85, edge:0x0f7a5c, eop:0.3}));
    }
  }
  draw();

  return {
    group: g,
    controls: [{
      type: 'range', label: '关键路径级数', min: 5, max: 60, step: 1, value: lv,
      fmt: function(v){ return v + ' 级'; },
      on: function(v){ lv = v; draw(); }
    }],
    legend: '<div style="color:#4a7ba8">■ Tcq 100 ps</div>' +
            '<div style="color:#18a07a">■ 组合逻辑（25 ps/级）</div>' +
            '<div style="color:#8b9cb0">■ setup + uncertainty 150 ps</div>' +
            '<div style="color:#d9901e">— 目标周期 1000 ps（1 GHz）</div>',
    stat: function(){
      const logicPs = lv * 25, total = 100 + logicPs + 150;
      const ghz = Math.round(1000 / total * 100) / 100;
      const ok = total <= 1000;
      return '逻辑 <b>' + lv + ' 级</b> · 组合延迟 <b>' + logicPs +
             ' ps</b> · 实际周期 <b>' + total + ' ps</b> · 频率 <b>' + ghz +
             ' GHz</b> · <b style="color:' + (ok ? '#18a07a' : '#d9534f') + '">' +
             (ok ? '达得到 1 GHz' : '达不到了，得切流水线') + '</b>';
    },
    cam: {p: [1.8, 7.6, 12.6], t: [0, 1.2, 0.6]}
  };
}

/* ---------------- 场景 6：五种优化手段的代价 ---------------- */
function buildOpt(){
  const g = new THREE.Group();
  g.add(bx(16, 0.24, 8.0, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  /* 每种手段各能砍掉多少 ps，以及它花的代价 */
  const OPS = [
    {k: 'restruct', n: '逻辑重构', save: 250, cost: '免费',         area: 0,    c: C_CELL},
    {k: 'lvt',      n: '降 Vt',    save: 150, cost: '漏电 ×10',     area: 0,    c: C_HOT2},
    {k: 'upsize',   n: 'upsize',  save: 120, cost: '面积 +18%',     area: 18,   c: C_RTL},
    {k: 'pinswap',  n: 'pin swap',save:  60, cost: '免费',          area: 0,    c: C_GEN},
    {k: 'buffer',   n: '插 buffer',save:  50, cost: '面积 +8%、多一级', area: 8, c: C_WARN2}
  ];
  const st = {restruct: true, lvt: false, upsize: false, pinswap: false, buffer: false};

  const bars = [];
  /* 满标 = 最大那一项（250 ps）对应 5.2 单位高，五根柱子才能拉开差距 */
  const OPT_K = 5.2 / 250;
  OPS.forEach(function(o, i){
    const x = -5.6 + i * 2.8;
    const h = Math.max(0.12, o.save * OPT_K);
    const b = bx(1.9, h, 1.7, x, h / 2, 0, o.c, {tr:true, op:0.9, edge:0x8fb0c9, eop:0.35});
    b.material = matDyn(o.c, {tr:true, op:0.9});
    g.add(b);
    g.add(edgeBox(2.0, 0.02, 1.6, x, 0, 0, 0x9fb4c8, 0.7));
    bars.push(b);
  });

  function apply(){
    OPS.forEach(function(o, i){
      const on = !!st[o.k];
      bars[i].material.opacity = on ? 0.95 : 0.22;
      bars[i].material.transparent = true;
    });
  }
  apply();

  return {
    group: g,
    controls: OPS.map(function(o){
      return {
        type: 'toggle', label: o.n, value: !!st[o.k],
        on: function(v){ st[o.k] = v; apply(); }
      };
    }),
    legend: '<div style="color:#18a07a">■ 逻辑重构（免费，首选）</div>' +
            '<div style="color:#d9534f">■ 降 Vt（漏电 ×10）</div>' +
            '<div style="color:#2f7fd0">■ upsize（面积 +18%，输入电容也涨）</div>' +
            '<div style="color:#7a5cd6">■ pin swap（免费）</div>' +
            '<div style="color:#d9901e">■ 插 buffer（有延迟成本）</div>',
    stat: function(){
      let save = 0, area = 0, lvt = false;
      OPS.forEach(function(o){
        if(!st[o.k]) return;
        save += o.save; area += o.area;
        if(o.k === 'lvt') lvt = true;
      });
      const delay = Math.max(200, 1000 - save);
      return '砍掉 <b>' + save + ' ps</b> · 延迟 <b>1000 → ' + delay +
             ' ps</b> · 面积 <b>+' + area + '%</b> · 漏电 <b>' +
             (lvt ? '×10' : '×1') + '</b> · 注意：各手段<b>收益会重叠</b>，实际小于相加';
    },
    cam: {p: [3.0, 9.4, 15.6], t: [0, 2.4, 0]}
  };
}

/* ---------------- 场景 7：面积 / 时序 / 功耗三角 ---------------- */
function buildTradeoff(){
  const g = new THREE.Group();
  g.add(bx(15, 0.24, 8.4, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  /* 三种策略下的三项得分（0~100，越高越好；面积/功耗的分数是「省得好」） */
  const MODES = [
    {n: '面积优先', s: [100, 78, 90], tip: '面积 −20%，余量被吃光，漏电低'},
    {n: '时序优先', s: [ 62, 100, 55], tip: '时序达标，面积 +30%，漏电 ×3'},
    {n: '功耗优先', s: [ 70, 72, 100], tip: '漏电 −60%，时序变紧，要降频'}
  ];
  const st = {m: 1};

  const dyn = new THREE.Group(); g.add(dyn);
  function draw(){
    while(dyn.children.length) dyn.remove(dyn.children[0]);
    const s = MODES[st.m].s;
    ['面积', '时序', '功耗'].forEach(function(nm, i){
      const x = -3.6 + i * 3.6;
      const h = s[i] * 0.048;                 /* 100 分 → 4.8 单位高 */
      /* 颜色看「得分」，不是看柱高——100 分和 55 分柱高只差不到一倍，容易全判成绿的 */
      const c = s[i] >= 85 ? C_CELL : (s[i] >= 70 ? C_WARN2 : C_HOT2);
      dyn.add(bx(2.0, h, 2.0, x, h / 2, 0, c,
        {tr:true, op:0.92, edge:0x8fb0c9, eop:0.4}));
      /* 地板方块：让每根柱子有「站在哪」的参照 */
      dyn.add(edgeBox(2.2, 0.02, 2.2, x, 0.02, 0, 0xb9cbdb, 0.75));
    });
    /* 85 分及格线：给每根柱子在同一高度套一个空心环（四条细边围起来）。
       柱顶低于环 → 环悬在柱子上方，一眼看出「这项没到 85 分」；
       柱顶高于环 → 环嵌在柱身里，表示达标。比一条横贯线直观得多。 */
    const Y85 = 85 * 0.048, RS = 1.13, RT = 0.085;
    [-3.6, 0, 3.6].forEach(function(x){
      dyn.add(bx(2 * RS, RT, RT, x, Y85, -RS, C_GEN, {tr:true, op:0.9}));   /* 后边 */
      dyn.add(bx(2 * RS, RT, RT, x, Y85,  RS, C_GEN, {tr:true, op:0.9}));   /* 前边 */
      dyn.add(bx(RT, RT, 2 * RS, x - RS, Y85, 0, C_GEN, {tr:true, op:0.9})); /* 左边 */
      dyn.add(bx(RT, RT, 2 * RS, x + RS, Y85, 0, C_GEN, {tr:true, op:0.9})); /* 右边 */
    });
  }
  draw();

  return {
    group: g,
    controls: [{
      type: 'range', label: '策略', min: 0, max: 2, step: 1, value: st.m,
      fmt: function(v){ return MODES[v].n; },
      on: function(v){ st.m = v; draw(); }
    }],
    legend: '<div style="color:#18a07a">■ 达标（≥85 分）</div>' +
            '<div style="color:#d9901e">■ 勉强（70~84）</div>' +
            '<div style="color:#d9534f">■ 被牺牲（&lt;70）</div>' +
            '<div style="color:#7a5cd6">— 85 分及格线</div>',
    stat: function(){
      const m = MODES[st.m];
      return '策略 <b>' + m.n + '</b> · 面积 <b>' + m.s[0] + '</b> / 时序 <b>' +
             m.s[1] + '</b> / 功耗 <b>' + m.s[2] + '</b> · ' + m.tip;
    },
    cam: {p: [4.5, 9.0, 14.0], t: [0, 2.0, 0]}
  };
}

/* ---------------- 场景 8：层次与 ungroup ---------------- */
function buildNaming(){
  const g = new THREE.Group();
  g.add(bx(15.6, 0.24, 7.6, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const frame = new THREE.Group(); g.add(frame);
  const cells = new THREE.Group(); g.add(cells);
  const bridge = new THREE.Group(); g.add(bridge);

  /* 两个模块边界，各装 4 个 cell */
  const BOX = [[-3.9, -1.6], [3.9, -1.6]];
  BOX.forEach(function(b){
    frame.add(edgeBox(5.6, 0.03, 5.0, b[0], 0.02, b[1] + 0.0, C_RTL, 0.85));
  });
  const pos = [];
  for(let m = 0; m < 2; m++){
    for(let i = 0; i < 4; i++){
      const x = BOX[m][0] - 1.8 + (i % 2) * 3.6;
      const z = BOX[m][1] - 1.6 + Math.floor(i / 2) * 3.2;
      cells.add(bx(1.5, 0.34, 1.5, x, 0.18, z, C_CELL, {tr:true, op:0.9, edge:0x0f7a5c, eop:0.4}));
      pos.push([x, z, m]);
    }
  }
  /* 跨模块那条「本该被优化掉的连线」：只有打平之后工具才看得到 */
  bridge.add(bx(3.4, 0.10, 0.10, 0, 0.55, 0.0, C_HOT2, {tr:true, op:0.9}));

  const st = {flat: false};
  function apply(){
    frame.visible = !st.flat;
    bridge.visible = st.flat;
    cells.children.forEach(function(c){
      c.position.y = st.flat ? 0.18 : 0.18;
    });
  }
  apply();

  return {
    group: g,
    controls: [{
      type: 'toggle', label: 'ungroup 打平层次', value: false,
      on: function(v){ st.flat = v; apply(); }
    }],
    legend: '<div style="color:#2f7fd0">— 模块边界（挡住跨模块优化）</div>' +
            '<div style="color:#18a07a">■ 标准单元</div>' +
            '<div style="color:#d9534f">■ 打平后才能合并的那条逻辑</div>',
    stat: function(){
      return st.flat
        ? 'ungroup <b>已打平</b> · 跨模块逻辑可合并 / 共享 / 互调驱动 · ' +
          '优化自由度 <b>高</b> · 代价：网表与 RTL <b>不再一一对应</b>，难调试'
        : '保留层次 <b>默认</b> · 边界冻结，两侧的门<b>不能合并</b> · ' +
          '优化自由度 <b>低</b> · 好处：网表能对回 RTL，好 debug';
    },
    cam: {p: [5.6, 10.4, 14.4], t: [0, 0.4, 0]}
  };
}

/* ---------------- 场景 9：综合后必查五项 ---------------- */
function buildQor(){
  const g = new THREE.Group();
  g.add(bx(14.4, 0.24, 7.2, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const ITEMS = ['unconstrained', 'QoR', 'DRV', 'area', 'check_design'];
  const tops = [];
  ITEMS.forEach(function(nm, i){
    const x = -5.2 + i * 2.6;
    g.add(bx(2.2, 0.36, 3.0, x, 0.18, 0, 0xffffff, {edge:C_EDGE2, eop:0.95}));
    const t = bx(1.9, 0.26, 2.7, x, 0.49, 0, C_HOT2, {tr:true, op:0.9});
    g.add(t); tops.push(t);
  });

  const st = {fixed: false};
  function apply(){
    tops.forEach(function(t, i){
      /* 只修「未约束路径」这一项，其余保持：红色 = 还没查清 */
      const ok = st.fixed ? true : (i === 1 || i === 3);
      t.material = mat(ok ? C_CELL : C_HOT2, {tr:true, op:0.9});
    });
  }
  apply();

  return {
    group: g,
    controls: [{
      type: 'toggle', label: '清完未约束路径 + DRV', value: false,
      on: function(v){ st.fixed = v; apply(); }
    }],
    legend: '<div style="color:#18a07a">■ 已确认（数对得上）</div>' +
            '<div style="color:#d9534f">■ 还没查 / 有问题，不能往下走</div>',
    stat: function(){
      return st.fixed
        ? 'unconstrained <b>0</b> · WNS <b>+12 ps</b> · TNS <b>0</b> · ' +
          'DRV <b>0</b> · latch <b>0</b> · <b style="color:#18a07a">可以交 PR 了</b>'
        : 'unconstrained <b style="color:#d9534f">312 条</b> · WNS <b>+12 ps</b>（假象）· ' +
          'DRV <b style="color:#d9534f">48 违例</b> · <b style="color:#d9534f">未验收</b>';
    },
    cam: {p: [5.0, 9.6, 13.6], t: [0, 0.4, 0]}
  };
}

/* ---------------- 场景 10：一次完整的综合 -------------------------------------------------- */
function buildFlow(){
  const g = new THREE.Group();
  g.add(bx(18, 0.24, 6.4, 0, -0.32, 0, C_SLATE, {edge:C_EDGE2, eop:0.9}));

  const STEPS = [
    {n: 'env',   c: C_MET2},
    {n: 'read',  c: C_RTL},
    {n: 'link',  c: C_GEN},
    {n: 'sdc',   c: C_WARN2},
    {n: 'compile', c: C_CELL},
    {n: 'report', c: C_CELL}
  ];
  const pads = [];
  STEPS.forEach(function(s, i){
    const x = -7.5 + i * 3.0;
    g.add(bx(2.4, 0.30, 2.6, x, 0.15, 0, 0xffffff, {edge:C_EDGE2, eop:0.9}));
    const p = bx(2.1, 0.20, 2.3, x, 0.40, 0, s.c, {tr:true, op:0.9});
    g.add(p); pads.push(p);
    if(i < 5){
      g.add(bx(0.5, 0.08, 0.16, x + 1.45, 0.35, 0, 0x9fb4c8, {}));
    }
  });
  /* 每一步产出的东西：越往后越具体 */
  const out = [];
  for(let i = 0; i < 6; i++){
    const x = -7.5 + i * 3.0;
    const o = bx(0.9 + i * 0.12, 0.24, 0.9, x, 1.0 + i * 0.10, 2.6,
      i >= 4 ? C_CELL : C_RTL, {tr:true, op:0.55 + i * 0.07});
    g.add(o); out.push(o);
  }

  const st = {i: 5};
  function apply(){
    pads.forEach(function(p, i){
      p.material.opacity = i <= st.i ? 0.95 : 0.20;
      p.material.transparent = true;
    });
    out.forEach(function(o, i){
      o.visible = i <= st.i;
    });
  }
  apply();

  return {
    group: g,
    controls: [{
      type: 'range', label: '推进到第几步', min: 0, max: 5, step: 1, value: st.i,
      fmt: function(v){
        return ['① 环境', '② 读设计', '③ link', '④ 约束', '⑤ compile', '⑥ 报告'][v];
      },
      on: function(v){ st.i = v; apply(); }
    }],
    legend: '<div style="color:#4a7ba8">■ 环境：target / link library</div>' +
            '<div style="color:#2f7fd0">■ 读设计 + check_design</div>' +
            '<div style="color:#7a5cd6">■ link（展开，查缺失模块）</div>' +
            '<div style="color:#d9901e">■ 约束（必须在 compile 之前）</div>' +
            '<div style="color:#18a07a">■ compile_ultra + 五项验收</div>',
    stat: function(){
      const txt = [
        'set target_library / link_library —— <b>选错库，后面全废</b>',
        'read_verilog + current_design + <b>check_design</b>：先查 latch / 多驱动',
        'link：把模块实例接上实现，<b>缺失文件在这一步暴露</b>',
        'source .sdc + check_timing：<b>未约束路径在这里现形</b>',
        'compile_ultra -gate_clock：GTECH → map，真正的优化在这里发生',
        'report_qor / timing / constraint / area：<b>五项验收缺一不可</b>'
      ];
      return 'step <b>' + (st.i + 1) + '/6</b> · ' + txt[st.i];
    },
    cam: {p: [1.0, 10.0, 15.6], t: [0, 0.8, 0]}
  };
}