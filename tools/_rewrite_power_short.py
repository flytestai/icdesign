# -*- coding: utf-8 -*-
"""重写 buildShort（第 3 版）：实心器件 + 正面导通条纹 + 流动电流点"""
import io

P = "web/3d/power/app.html"
s = io.open(P, encoding="utf-8").read()

START = "/* ---------------- 场景 4：内部与短路功耗 ---------------- */"
END = "/* ---------------- 场景 5：漏电与 Vt ---------------- */"
i, j = s.index(START), s.index(END)

NEW = r'''/* ---------------- 场景 4：内部与短路功耗 ---------------- */
function buildShort(){
  const g = new THREE.Group();
  g.add(bx(10.2, 0.24, 6.8, 0.55, -0.32, 0.35, C_CORE, {edge:C_EDGE, eop:0.85}));

  // 电源轨
  g.add(bx(5.0, 0.26, 0.80, 0, 4.06, 0, C_VDD, {edge:0x0b604c, eop:0.7}));
  g.add(bx(5.0, 0.26, 0.80, 0, 0.13, 0, C_VSS, {edge:0x55677a, eop:0.7}));

  // PMOS / NMOS（实心，结构清晰）
  g.add(bx(1.9, 0.90, 1.30, 0, 3.35, 0, 0x2f7fd0, {edge:0x1c5a99, eop:0.75}));
  g.add(bx(1.9, 0.90, 1.30, 0, 1.05, 0, 0x7a5cd6, {edge:0x57419b, eop:0.75}));

  // 源极引线 + 中间漏极节点
  g.add(bx(0.50, 0.34, 0.50, 0, 3.89, 0, C_VDD, {edge:0x0b604c, eop:0.6}));
  g.add(bx(0.50, 0.30, 0.50, 0, 0.40, 0, C_VSS, {edge:0x55677a, eop:0.6}));
  g.add(bx(0.58, 1.44, 0.58, 0, 2.20, 0, 0x9fb8cc, {edge:0x6f8ea6, eop:0.85}));

  // 输出线
  g.add(bx(1.9, 0.18, 0.18, 1.25, 2.20, 0, 0x2f7fd0, {tr:true, op:0.75}));

  // 输入 gate（跨在两只管子的栅上）
  g.add(bx(0.28, 3.16, 1.50, -1.12, 2.20, 0, C_WARN, {edge:0xa06c10, eop:0.6}));
  g.add(bx(1.20, 0.14, 0.14, -1.85, 2.20, 0, C_WARN, {tr:true, op:0.85}));

  // 正面「导通条纹」：透明度 = 该管当前导电程度（贴在器件前脸）
  const mSlabP = matDyn(C_HOT, {tr: true, op: 0.2, r: 0.45});
  const mSlabN = matDyn(C_HOT, {tr: true, op: 0.2, r: 0.45});
  const slabP = new THREE.Mesh(boxGeo, mSlabP);
  slabP.scale.set(1.55, 0.58, 0.10); slabP.position.set(0, 3.35, 0.66); g.add(slabP);
  const slabN = new THREE.Mesh(boxGeo, mSlabN);
  slabN.scale.set(1.55, 0.58, 0.10); slabN.position.set(0, 1.05, 0.66); g.add(slabN);

  // 直通电流：一条淡红路径 + 一串向下流动的电流点
  const PATH_Z = 1.02;
  const mPath = matDyn(C_HOT, {tr: true, op: 0.16, r: 0.4});
  const path = new THREE.Mesh(boxGeo, mPath);
  path.position.set(0, 2.10, PATH_Z);
  g.add(path);

  const dashes = [];
  for(let i = 0; i < 7; i++){
    const d = new THREE.Mesh(boxGeo, matDyn(C_HOT, {tr: true, op: 0.95, r: 0.35}));
    d.position.set(0, 3.82 - i * 0.56, PATH_Z);
    g.add(d);
    dashes.push(d);
  }

  // 右侧电流表：浅色槽 + 红色水柱
  g.add(bx(1.00, 3.30, 0.90, 3.30, 1.75, 1.10, 0xe8eff6,
    {edge:C_EDGE, eop:0.95}));
  const meter = new THREE.Mesh(boxGeo, matDyn(C_HOT, {tr: true, op: 0.88, r: 0.5}));
  g.add(meter);

  const st = {vin: 0.5, tr: 80, isc: 0, phase: 0, showCh: true};

  function apply(){
    const vin = st.vin, tr = st.tr;
    const pOn = Math.max(0, 1 - vin);
    const nOn = Math.max(0, vin);
    const isc = 1.9 * 4 * vin * (1 - vin) * (0.25 + tr / 200);
    st.isc = isc;

    mSlabP.opacity = 0.04 + 0.72 * pOn;
    mSlabN.opacity = 0.04 + 0.72 * nOn;

    const w = 0.16 + isc * 0.18;
    path.scale.set(w, 3.76, w);
    path.visible = st.showCh;

    const ds = 0.17 + isc * 0.09;
    const live = Math.round(1 + isc * 2.4);
    dashes.forEach(function(d, idx){
      d.scale.set(ds, ds * 1.6, ds);
      d.visible = st.showCh && idx < live;
    });

    const h = Math.max(0.10, isc * 1.15);
    meter.scale.set(0.56, h, 0.56);
    meter.position.set(3.30, 0.14 + h / 2, 1.10);
  }
  apply();

  return {
    group: g,
    controls: [
      {type:'range', label:'输入电平 Vin', min:0, max:1, step:0.01, value:0.5,
       fmt:function(v){ return v.toFixed(2) + ' VDD'; },
       on:function(v){ st.vin = v; apply(); }},
      {type:'range', label:'transition', min:10, max:200, step:5, value:80,
       fmt:function(v){ return Math.round(v) + ' ps'; },
       on:function(v){ st.tr = v; apply(); }},
      {type:'toggle', label:'直通电流', value:true,
       on:function(v){ st.showCh = v; apply(); }}
    ],
    legend: '<div style="color:#d9534f">● VDD→VSS 直通电流</div>' +
            '<div style="color:#d9901e">▮ 输入 gate</div>' +
            '<div style="color:#2f7fd0">■ PMOS</div>' +
            '<div style="color:#7a5cd6">■ NMOS</div>',
    stat: function(){
      const vin = st.vin;
      return 'Vin <b>' + vin.toFixed(2) + ' VDD</b> · PMOS 导通 <b>' +
             Math.round(Math.max(0, 1 - vin) * 100) + '%</b> · NMOS 导通 <b>' +
             Math.round(vin * 100) + '%</b> · 短路电流 <b>' + st.isc.toFixed(2) +
             ' mA</b> · internal power <b>+' + Math.round(st.isc * 14) + '%</b>';
    },
    tick: function(t, dt){
      if(!st.showCh || st.isc <= 0.05) return;
      const span = 0.56 * dashes.length;
      st.phase = (st.phase + dt * 0.0016 * (0.5 + st.isc)) % span;
      dashes.forEach(function(d, idx){
        if(!d.visible) return;
        const y = 3.82 - ((idx * 0.56 + st.phase) % span);
        d.position.y = Math.max(0.44, Math.min(3.84, y));
      });
      mPath.opacity = 0.14 + 0.10 * Math.abs(Math.sin(t * 0.003));
    },
    cam: {p:[4.6, 6.4, 9.6], t:[0.55, 2.05, 0]}
  };
}

'''

s = s[:i] + NEW + s[j:]
io.open(P, "w", encoding="utf-8").write(s)
print("ok, size =", len(s))
