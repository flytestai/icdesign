/* ---------------- DFT 通用：配色与连线 ---------------- */
const C_PLATE = 0xf2f6fa, C_EDGE = 0xcfd9e4;
const C_SCAN = 0x2f7fd0, C_FUNC = 0x9fb8cc, C_FF = 0x33475b;
const C_HOT = 0xd9534f, C_OK = 0x18a07a, C_WARN = 0xd9901e, C_MEM = 0x7a5cd6;

/* 平面 L 形连线（浅底上用细条画，1px 的线看不见） */
function dWire(ax, az, bx2, bz, y, color, t, op){
  const w = t || 0.08;
  const grp = new THREE.Group();
  grp.add(bx(Math.max(Math.abs(bx2 - ax), 0.02), w, w, (ax + bx2) / 2, y, az,
    color, {tr:true, op: (op === undefined ? 0.9 : op)}));
  grp.add(bx(w, w, Math.max(Math.abs(bz - az), 0.02), bx2, y, (az + bz) / 2,
    color, {tr:true, op: (op === undefined ? 0.9 : op)}));
  return grp;
}

/* ---------------- 场景 1：芯片上的 scan chain ---------------- */
function buildOverview(){
  const g = new THREE.Group();
  g.add(bx(18.4, 0.24, 16.4, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // IO 环
  g.add(bx(17.4, 0.12, 0.7, 0, -0.12, -7.7, 0xe6ecef, {edge:0xc3d0da, eop:0.8}));
  g.add(bx(17.4, 0.12, 0.7, 0, -0.12,  7.7, 0xe6ecef, {edge:0xc3d0da, eop:0.8}));
  g.add(bx(0.7, 0.12, 16.4, -8.4, -0.12, 0, 0xe6ecef, {edge:0xc3d0da, eop:0.8}));
  g.add(bx(0.7, 0.12, 16.4,  8.4, -0.12, 0, 0xe6ecef, {edge:0xc3d0da, eop:0.8}));

  // 逻辑填充（可关）
  const logic = new THREE.Group();
  for(let r = 0; r < 12; r++){
    for(let c = 0; c < 16; c++){
      const h = rnd(0.14, 0.26);
      logic.add(bx(0.62, h, 0.5, -7.2 + c * 0.96 + rnd(-0.05, 0.05), h / 2 - 0.1,
        -7.0 + r * 1.26, 0xdae4ee, {edge:0xbccddc, eop:0.35}));
    }
  }
  g.add(logic);

  // 6 条 scan chain
  const chains = 6, perChain = 9;
  const cols = [C_SCAN, C_OK, C_WARN, C_MEM, 0x18a0a0, 0xc4527a];
  for(let k = 0; k < chains; k++){
    const z = -6.4 + k * 2.56;
    let px = null, pz = null;
    for(let i = 0; i < perChain; i++){
      const x = -7.4 + i * 1.86;
      const zz = z + ((i % 2) ? 0.72 : -0.72);
      g.add(bx(0.86, 0.46, 0.86, x, 0.24, zz, cols[k],
        {edge:0xffffff, eop:0.9}));
      if(px !== null) g.add(dWire(px, pz, x, zz, 0.5, cols[k], 0.1, 0.8));
      px = x; pz = zz;
    }
  }

  return {
    group: g,
    controls: [{
      type:'toggle', label:'逻辑填充', value:true,
      on:function(v){ logic.visible = v; }
    }],
    legend: '<div style="color:#2f7fd0">■ 6 条 scan chain</div>' +
            '<div style="color:#bccddc">■ 普通逻辑（不可观测）</div>',
    stat: function(){
      return 'scan chain <b>6</b> 条 · 触发器 <b>9,600</b> 个 · 最长链 <b>1,600</b> · ' +
             '测试引脚 <b>6 in / 6 out</b> · shift 一次 1,600 拍';
    },
    cam: {p:[13, 12, 17], t:[0, 0.3, 0]}
  };
}

/* ---------------- 场景 2：故障模型 ---------------- */
function buildFault(){
  const g = new THREE.Group();
  g.add(bx(13.4, 0.24, 5.6, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const xs = [-5.4, -2.8, -0.2, 2.4, 5.0];
  const ffs = [];
  const cols = [0x33475b, 0x33475b, 0x33475b, 0x33475b, 0x33475b];

  // 一级一级的缓冲链：in → n1 → n2 → n3 → out
  for(let i = 0; i < 5; i++){
    const m = bx(1.5, 0.62, 1.5, xs[i], 0.31, 0, C_FF, {edge:0x22323f, eop:0.7});
    g.add(m);
    ffs.push(m);
  }
  for(let i = 0; i < 4; i++){
    g.add(dWire(xs[i] + 0.75, 0, xs[i + 1] - 0.75, 0, 0.5, C_SCAN, 0.1, 0.85));
  }

  // 故障标记（n2）
  const mFault = matDyn(C_HOT, {tr: true, op: 0.0});
  const faultMark = new THREE.Mesh(boxGeo, mFault);
  faultMark.scale.set(1.7, 0.9, 1.7);
  faultMark.position.set(xs[2], 0.35, 0);
  g.add(faultMark);

  // 输出判据
  const mOut = matDyn(C_FUNC, {tr: false});
  const outPad = new THREE.Mesh(boxGeo, mOut);
  outPad.scale.set(1.2, 0.5, 1.2);
  outPad.position.set(xs[4] + 1.9, 0.25, 0);
  g.add(outPad);

  const st = {fault: false};

  function apply(){
    mFault.opacity = st.fault ? 0.55 : 0.0;
    mOut.color.setHex(st.fault ? C_HOT : C_OK);
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'注入 stuck-at-0（n2）', value:false,
      on:function(v){ st.fault = v; apply(); }
    }],
    legend: '<div style="color:#33475b">■ 逻辑节点</div>' +
            '<div style="color:#d9534f">■ stuck-at 故障点</div>' +
            '<div style="color:#18a07a">■ 观测点（输出）</div>',
    stat: function(){
      if(!st.fault){
        return 'Pattern <b>1111</b> · 期望输出 <b>1</b> · 实测 <b style="color:#18a07a">1</b> · PASS';
      }
      return 'Pattern <b>1111</b> · 期望输出 <b>1</b> · 实测 <b style="color:#d9534f">0</b> · ' +
             'FAIL · 检出 1 条 stuck-at-0（覆盖率 +1）';
    },
    cam: {p:[7, 7.4, 13], t:[0, 0.3, 0]}
  };
}

/* ---------------- 场景 3：mux-D 扫描结构 ---------------- */
function buildChain(){
  const g = new THREE.Group();
  g.add(bx(15.2, 0.24, 5.8, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const N = 4, xs = [-5.0, -1.7, 1.6, 4.9];
  const muxes = [], flops = [];
  const funcPath = new THREE.Group();
  const scanPath = new THREE.Group();
  g.add(funcPath); g.add(scanPath);

  for(let i = 0; i < N; i++){
    const x = xs[i];
    // 2:1 mux（梯形不好画，用小方块 + 标注色）
    const mx = bx(0.7, 0.5, 1.9, x - 1.0, 0.26, 0.62, C_WARN, {edge:0xa06c10, eop:0.7});
    g.add(mx); muxes.push(mx);
    const ff = bx(1.1, 0.62, 1.5, x + 0.3, 0.31, 0, C_FF, {edge:0x22323f, eop:0.7});
    g.add(ff); flops.push(ff);
    g.add(dWire(x - 0.62, 0.62, x - 0.26, 0.62, 0.42, C_WARN, 0.08, 0.9));
    // 功能输入 D（从下方进）
    funcPath.add(dWire(x - 1.0, 1.9, x - 1.0, 0.78, 0.3, C_FUNC, 0.09, 0.9));
  }

  // scan 路径：上一级 Q → 下一级 SI
  for(let i = 0; i < N; i++){
    scanPath.add(dWire(xs[i] + 0.86, 0, xs[i] + 1.1, 1.6, 0.55, C_SCAN, 0.1, 0.9));
    if(i < N - 1){
      scanPath.add(dWire(xs[i] + 1.1, 1.6, xs[i + 1] - 1.0, 0.78, 0.55, C_SCAN, 0.1, 0.9));
    }
  }

  const st = {se: true};
  function apply(){
    funcPath.visible = !st.se;
    scanPath.visible = st.se;
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'SE = 1（扫描模式）', value:true,
      on:function(v){ st.se = v; apply(); }
    }],
    legend: '<div style="color:#2f7fd0">▬ scan 路径（SI）</div>' +
            '<div style="color:#9fb8cc">▬ 功能路径（D）</div>' +
            '<div style="color:#d9901e">■ 2:1 mux</div>',
    stat: function(){
      return st.se
        ? 'SE = <b>1</b> · 走扫描路径 · 所有 FF 串成移位寄存器 · 1 bit / 周期'
        : 'SE = <b>0</b> · 走功能路径 · 正常工作时 scan 结构完全旁路';
    },
    cam: {p:[10, 8.2, 13.5], t:[0, 0.3, 0.4]}
  };
}

/* ---------------- 场景 4：shift / capture ---------------- */
function buildShift(){
  const g = new THREE.Group();
  g.add(bx(16.2, 0.24, 5.4, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const N = 6, xs = [];
  for(let i = 0; i < N; i++) xs.push(-6.0 + i * 2.2);

  const cells = [];
  for(let i = 0; i < N; i++){
    const c = bx(1.3, 0.6, 1.3, xs[i], 0.3, 0, 0xdfe7ef, {edge:0xb9cbdb, eop:0.8});
    g.add(c); cells.push(c);
    if(i < N - 1) g.add(dWire(xs[i] + 0.65, 0, xs[i + 1] - 0.65, 0, 0.5, C_SCAN, 0.1, 0.85));
  }

  // 数据 token
  const tokens = [];
  for(let i = 0; i < N; i++){
    const t = new THREE.Mesh(boxGeo, matDyn(C_HOT, {tr:true, op:0.9}));
    t.scale.set(0.62, 0.3, 0.62);
    t.position.set(xs[i], 0.78, 0);
    t.visible = i === 0;
    g.add(t); tokens.push(t);
  }

  const st = {step: 0};
  function apply(){
    const p = st.step % (N + 1);
    tokens.forEach(function(t, i){ t.visible = (i === p) && p < N; });
    cells.forEach(function(c, i){
      const on = i < Math.min(p + 1, N);
      c.material = mat(on ? 0xc9dcf0 : 0xdfe7ef, {edge:0xb9cbdb, eop:0.8});
    });
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'button', label:'走一个 shift 周期',
      on:function(){ st.step = (st.step + 1) % (N + 1); apply(); }, cool: 260
    }, {
      type:'button', label:'清空',
      on:function(){ st.step = 0; apply(); }, cool: 200
    }],
    legend: '<div style="color:#d9534f">■ 正在移位的那个 bit</div>' +
            '<div style="color:#9fb8cc">■ 已被填过的 FF</div>',
    stat: function(){
      const p = st.step % (N + 1);
      return 'shift 第 <b>' + p + '</b> 拍 / 共 ' + N + ' FF · ' +
             (p >= N ? 'pattern 已全部推入 → 可以 capture' : '数据从 scan-in 逐级右移');
    },
    cam: {p:[9, 7.4, 12.6], t:[0, 0.3, 0]}
  };
}

/* ---------------- 场景 5：ATPG 覆盖率曲线 ---------------- */
function buildAtpg(){
  const g = new THREE.Group();
  g.add(bx(14.6, 0.24, 7.4, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const bars = 12, bx0 = -6.0, step = 1.05;
  const barG = new THREE.Group();
  g.add(barG);

  const st = {n: 12};

  function apply(){
    while(barG.children.length) barG.remove(barG.children[0]);
    for(let i = 0; i < bars; i++){
      const on = i < st.n;
      const cov = i < st.n ? (0.62 + 0.375 * (1 - Math.exp(-(i + 1) / 2.6))) : 0;
      const h = Math.max(0.05, cov * 7.4);
      const col = cov > 0.97 ? C_OK : (cov > 0.9 ? 0x2f7fd0 : C_FUNC);
      barG.add(bx(0.72, h, 1.5, bx0 + i * step, h / 2 - 0.1, 0,
        on ? col : 0xe8eff4, {tr: !on, op: on ? 1 : 0.5, edge: on ? 0xffffff : C_EDGE, eop: 0.6}));
    }
    // 99% 目标线
    barG.add(edgeBox(13.2, 0.03, 2.2, 0, 0.99 * 7.4 - 0.1, 0, C_WARN, 0.95));
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'range', label:'pattern 批次', min:0, max:12, step:1, value:12,
      fmt:function(v){ return Math.round(v * 16000 / 12) + ' 条'; },
      on:function(v){ st.n = v; apply(); }
    }],
    legend: '<div style="color:#18a07a">■ &gt;97% 达标</div>' +
            '<div style="color:#2f7fd0">■ 90~97%</div>' +
            '<div style="color:#d9901e">▬ 99% 门槛</div>',
    stat: function(){
      const cov = st.n === 0 ? 0 : (0.62 + 0.375 * (1 - Math.exp(-st.n / 2.6)));
      return 'pattern <b>' + Math.round(st.n * 16000 / 12) + '</b> 条 · 覆盖率 <b>' +
             (cov * 100).toFixed(1) + '%</b> · 剩余 fault <b>' +
             Math.round((1 - cov) * 3200000).toLocaleString() + '</b> · 长尾阶段靠 deterministic ATPG';
    },
    cam: {p:[11.6, 10.4, 15.4], t:[0, 2.6, 0]}
  };
}

/* ---------------- 场景 6：测试压缩 ---------------- */
function buildCompress(){
  const g = new THREE.Group();
  g.add(bx(16.4, 0.24, 8.4, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // 16 条内部链（4×4）
  const inner = new THREE.Group();
  const chains = [];
  for(let r = 0; r < 4; r++){
    for(let c = 0; c < 4; c++){
      const x = -6.2 + c * 1.5, z = -3.0 + r * 1.6;
      const m = bx(0.7, 0.4, 1.1, x, 0.2, z, 0x9fb8cc, {edge:0x7c93a8, eop:0.7});
      inner.add(m); chains.push([x, z]);
    }
  }
  g.add(inner);

  // 压缩器（XOR 树）
  const comp = bx(2.0, 0.7, 6.6, -1.2, 0.35, 0, C_WARN, {edge:0xa06c10, eop:0.7});
  g.add(comp);

  const links = new THREE.Group();
  chains.forEach(function(p, i){
    links.add(dWire(p[0] + 0.35, p[1], -2.2, p[1] * 0.86, 0.5, C_SCAN, 0.07, 0.55));
  });
  g.add(links);

  // 输出 4 根
  const outs = new THREE.Group();
  for(let i = 0; i < 4; i++){
    const z = -2.4 + i * 1.6;
    outs.add(bx(7.0, 0.12, 0.12, 3.3, 0.5, z, C_OK, {tr:true, op:0.9}));
    outs.add(bx(0.6, 0.3, 0.6, 6.9, 0.25, z, C_OK, {edge:0x0e7c63, eop:0.7}));
  }
  g.add(outs);

  const st = {on: true};
  function apply(){
    links.visible = st.on;
    outs.visible = st.on;
    comp.visible = st.on;
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'压缩器使能', value:true,
      on:function(v){ st.on = v; apply(); }
    }],
    legend: '<div style="color:#9fb8cc">■ 16 条内部 scan 链</div>' +
            '<div style="color:#d9901e">■ XOR 压缩网络</div>' +
            '<div style="color:#18a07a">▬ 4 根输出</div>',
    stat: function(){
      return st.on
        ? '内部 16 链 → 压缩到 <b>4</b> 根输出 · 压缩比 <b>×32</b> · 测试数据量 ↓<b>96%</b> · 代价：不能直接定位哪条链错'
        : '关闭压缩 · 16 链需 <b>16</b> 根输出 · pin 数 ×4 · 数据量 100%';
    },
    cam: {p:[12.6, 10.6, 15.6], t:[0.4, 0.4, 0]}
  };
}

/* ---------------- 场景 7：MBIST ---------------- */
function buildMbist(){
  const g = new THREE.Group();
  g.add(bx(16.0, 0.24, 9.0, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // 存储器阵列 8×6
  const cells = [];
  for(let r = 0; r < 6; r++){
    for(let c = 0; c < 8; c++){
      const m = bx(0.78, 0.3, 0.72, -5.6 + c * 0.94, 0.15, -2.0 + r * 0.82,
        0xdbe4ee, {edge:0xb9cbdb, eop:0.55});
      g.add(m); cells.push({m: m, r: r, c: c});
    }
  }

  // BIST 引擎
  g.add(bx(2.6, 1.0, 2.2, 4.4, 0.5, -2.2, C_MEM, {edge:0x57419b, eop:0.8}));
  g.add(bx(2.2, 0.7, 1.6, 4.4, 0.35, 0.9, C_WARN, {edge:0xa06c10, eop:0.75}));
  // fail 记录
  const mFail = matDyn(C_HOT, {tr:true, op:0.0});
  const failPad = new THREE.Mesh(boxGeo, mFail);
  failPad.scale.set(1.5, 0.5, 1.5);
  failPad.position.set(4.4, 0.25, 3.4);
  g.add(failPad);

  // 连线
  g.add(dWire(-1.0, -2.0, 3.1, -2.2, 0.5, C_SCAN, 0.08, 0.8));
  g.add(dWire(4.4, -1.1, 4.4, 0.9, 0.5, C_WARN, 0.08, 0.8));

  const st = {run: false, addr: 0, fail: false};

  function apply(){
    cells.forEach(function(c){
      const on = st.run && (c.r * 8 + c.c) <= st.addr;
      c.m.material = mat(on ? (st.fail && c.r === 2 && c.c === 5 ? C_HOT : 0x8fb6d8) : 0xdbe4ee,
        {edge:0xb9cbdb, eop:0.55});
    });
    mFail.opacity = st.fail ? 0.85 : 0.0;
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'button', label:'跑一遍 March C-',
      on:function(){
        st.run = true; st.addr = 0; st.fail = false; apply();
        let i = 0;
        const t = setInterval(function(){
          i += 3;
          if(i > 47){
            st.addr = 47; st.fail = true; apply();
            clearInterval(t);
          } else { st.addr = i; apply(); }
        }, 40);
      }, cool: 2200
    }, {
      type:'toggle', label:'注入坏单元（第 3 行 6 列）', value:false,
      on:function(v){ st.fail = v && st.addr >= 21; apply(); }
    }],
    legend: '<div style="color:#7a5cd6">■ BIST 引擎</div>' +
            '<div style="color:#8fb6d8">■ 已扫过的地址</div>' +
            '<div style="color:#d9534f">■ 检出的坏单元</div>',
    stat: function(){
      if(!st.run) return 'MBIST 待命 · 阵列 48 单元 · March C- 共 6 段 × 48 地址';
      return '扫描到地址 <b>0x' + st.addr.toString(16).toUpperCase() + '</b> · ' +
             (st.fail ? 'FAIL · 坏地址已记录 → 交给 repair 逻辑' : 'PASS（暂无失配）');
    },
    cam: {p:[12.4, 10.8, 15.2], t:[0, 0.4, 0]}
  };
}

/* ---------------- 场景 8：Boundary scan / JTAG ---------------- */
function buildJtag(){
  const g = new THREE.Group();
  g.add(bx(15.2, 0.24, 11.6, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  // 芯片本体
  g.add(bx(9.0, 0.5, 6.4, 0, 0.25, 0, 0xdde7f0, {edge:0xb9cbdb, eop:0.9}));

  // 四周 boundary cell
  const cells = [];
  for(let i = 0; i < 6; i++){
    cells.push([-3.75 + i * 1.5, -3.45]);
    cells.push([-3.75 + i * 1.5,  3.45]);
  }
  for(let i = 0; i < 4; i++){
    cells.push([-4.75, -2.1 + i * 1.4]);
    cells.push([ 4.75, -2.1 + i * 1.4]);
  }
  const cellMeshes = [];
  cells.forEach(function(p){
    const m = bx(0.7, 0.34, 0.7, p[0], 0.42, p[1], C_OK, {edge:0x0e7c63, eop:0.7});
    g.add(m); cellMeshes.push(m);
  });

  // 环绕的扫描链
  const ring = [];
  for(let i = 0; i < 6; i++) ring.push([-3.75 + i * 1.5, -3.45]);
  for(let i = 0; i < 4; i++) ring.push([4.75, -2.1 + i * 1.4]);
  for(let i = 5; i >= 0; i--) ring.push([-3.75 + i * 1.5, 3.45]);
  for(let i = 3; i >= 0; i--) ring.push([-4.75, -2.1 + i * 1.4]);
  for(let i = 0; i < ring.length; i++){
    const a = ring[i], b = ring[(i + 1) % ring.length];
    g.add(dWire(a[0], a[1], b[0], b[1], 0.62, C_SCAN, 0.07, 0.75));
  }

  // TAP 引脚
  const pins = [['TCK', -5.6], ['TMS', -6.6], ['TDI', -7.6], ['TDO', 7.6]];
  pins.forEach(function(p){
    g.add(bx(0.9, 0.5, 0.9, p[1] * 0.92, 0.25, -5.0, C_WARN, {edge:0xa06c10, eop:0.8}));
  });

  return {
    group: g,
    controls: [{
      type:'toggle', label:'高亮 boundary cell', value:true,
      on:function(v){ cellMeshes.forEach(function(m){ m.visible = v; }); }
    }],
    legend: '<div style="color:#18a07a">■ boundary scan cell</div>' +
            '<div style="color:#2f7fd0">▬ 环绕链（TCK 驱动）</div>' +
            '<div style="color:#d9901e">■ TAP 引脚 TCK/TMS/TDI/TDO</div>',
    stat: function(){
      return 'boundary cell <b>20</b> 个 · TAP 4 线 · 最长链 <b>20</b> bit · ' +
             'EXTEST 测板级互连 · INTEST 测芯片内部';
    },
    cam: {p:[12.4, 13.0, 16.6], t:[0, 0.4, 0]}
  };
}

/* ---------------- 场景 9：test mode 的代价 ---------------- */
function buildCost(){
  const g = new THREE.Group();
  g.add(bx(15.0, 0.24, 8.0, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const groups = [
    {x: -4.4, name: '功能模式'},
    {x: 0.2, name: 'scan shift'},
    {x: 4.8, name: 'at-speed capture'}
  ];

  const bars = new THREE.Group();
  g.add(bars);

  // 三组柱：翻转率 / 峰值电流 / IR drop
  const data = [
    [1.0, 1.0, 1.0],
    [2.6, 2.1, 1.9],
    [1.7, 1.6, 1.5]
  ];
  const labels = ['翻转率', '峰值电流', 'IR drop'];

  function apply(){
    while(bars.children.length) bars.remove(bars.children[0]);
    groups.forEach(function(grp, gi){
      data[gi].forEach(function(v, vi){
        const h = v * 1.9;
        const col = gi === 0 ? C_OK : (gi === 1 ? C_HOT : C_WARN);
        bars.add(bx(0.78, h, 0.86, grp.x - 1.05 + vi * 1.05, h / 2 - 0.1, 0, col,
          {tr: true, op: 0.85, edge: 0xffffff, eop: 0.5}));
      });
    });
    bars.add(edgeBox(13.4, 0.03, 2.6, 0, 1.9 * 1.05, 0, 0x7c93a8, 0.8));
  }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'标注基线（功能模式 = 1×）', value:true,
      on:function(v){ bars.children.forEach(function(c, i){ if(i >= 9) c.visible = v; }); }
    }],
    legend: '<div style="color:#18a07a">■ 功能模式</div>' +
            '<div style="color:#d9534f">■ scan shift（翻转率最高）</div>' +
            '<div style="color:#d9901e">■ at-speed capture</div>',
    stat: function(){
      return 'shift 时翻转率 ≈ <b>2.6×</b> 功能 · 峰值电流 <b>2.1×</b> · IR drop <b>1.9×</b> · ' +
             '对策：shift 降频 / 分区 shift / 加 decap';
    },
    cam: {p:[11.4, 9.6, 14.8], t:[0.2, 1.6, 0]}
  };
}

/* ---------------- 场景 10：DFT DRC ---------------- */
function buildDrc(){
  const g = new THREE.Group();
  g.add(bx(16.0, 0.24, 5.6, 0, -0.32, 0, C_PLATE, {edge:C_EDGE, eop:0.9}));

  const N = 6;
  const xs = [];
  for(let i = 0; i < N; i++) xs.push(-6.0 + i * 2.2);

  // 前 3 个 FF 用 clkA，后 3 个用 clkB
  for(let i = 0; i < N; i++){
    g.add(bx(1.2, 0.6, 1.2, xs[i], 0.3, 0, i < 3 ? 0x33475b : 0x5b6f86,
      {edge:0x22323f, eop:0.7}));
    if(i < N - 1){
      g.add(dWire(xs[i] + 0.6, 0, xs[i + 1] - 0.6, 0, 0.5,
        i === 2 ? C_HOT : C_SCAN, 0.1, 0.85));
    }
  }

  // 跨域处的 lockup latch
  const m = matDyn(C_OK, {tr:true, op:0.0});
  const latch = new THREE.Mesh(boxGeo, m);
  latch.scale.set(0.7, 0.5, 0.9);
  latch.position.set((xs[2] + xs[3]) / 2, 0.35, 0);
  g.add(latch);

  const st = {fix: false};
  function apply(){ m.opacity = st.fix ? 0.95 : 0.0; }
  apply();

  return {
    group: g,
    controls: [{
      type:'toggle', label:'插入 lockup latch', value:false,
      on:function(v){ st.fix = v; apply(); }
    }],
    legend: '<div style="color:#33475b">■ clkA 域 FF</div>' +
            '<div style="color:#5b6f86">■ clkB 域 FF</div>' +
            '<div style="color:#d9534f">▬ 跨域直连（hold 会挂）</div>' +
            '<div style="color:#18a07a">■ lockup latch</div>',
    stat: function(){
      return st.fix
        ? 'DRC <b style="color:#18a07a">PASS</b> · 跨域已加 lockup latch · 链可正常 shift'
        : 'DRC <b style="color:#d9534f">FAIL</b> · 链跨越 clkA / clkB 且无 lockup latch · shift 会错位';
    },
    cam: {p:[9.6, 7.8, 13.2], t:[0, 0.3, 0]}
  };
}

