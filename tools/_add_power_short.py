# -*- coding: utf-8 -*-
"""为 power 3D 课件补 buildShort（短路电流 / internal power）场景"""
import io

P = "web/3d/power/app.html"
s = io.open(P, encoding="utf-8").read()
orig = s

NEW = r'''
/* ---------------- 场景 4：内部与短路功耗 ---------------- */
function buildShort(){
  const g = new THREE.Group();
  g.add(bx(12.2, 0.24, 7.8, 0.5, -0.32, 0.2, C_CORE, {edge:C_EDGE, eop:0.85}));

  // 半透明器件本体（要能看见里面的导电沟道）
  function body(w, h, d, x, y, z, color){
    const m = new THREE.Mesh(boxGeo, matDyn(color, {tr: true, op: 0.30, r: 0.5, m: 0.3}));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.add(new THREE.LineSegments(boxEdges, matLine(color, 0.9)));
    return m;
  }

  // 电源轨
  g.add(bx(5.6, 0.26, 0.80, 0, 4.05, 0, C_VDD, {edge:0x0e7c63, eop:0.6}));
  g.add(bx(5.6, 0.26, 0.80, 0, 0.13, 0, C_VSS, {edge:0x5a6c80, eop:0.6}));

  // PMOS / NMOS
  g.add(body(2.0, 0.92, 1.34, 0, 3.35, 0, 0x2f7fd0));
  g.add(body(2.0, 0.92, 1.34, 0, 1.06, 0, 0x7a5cd6));

  // 源极引线 + 中间漏极节点
  g.add(bx(0.52, 0.34, 0.52, 0, 3.89, 0, C_VDD, {tr:true, op:0.85}));
  g.add(bx(0.52, 0.30, 0.52, 0, 0.41, 0, C_VSS, {tr:true, op:0.85}));
  g.add(bx(0.64, 1.44, 0.64, 0, 2.20, 0, 0x9fb8cc, {edge:0x6f8ea6, eop:0.7}));

  // 输出线 + 负载电容（switching power 的来源，和 internal 对比）
  g.add(bx(2.05, 0.20, 0.20, 1.36, 2.20, 0, 0x2f7fd0, {tr:true, op:0.8}));
  g.add(bx(0.16, 1.00, 1.00, 2.52, 2.20, 0, C_HOT, {tr:true, op:0.8}));
  g.add(bx(0.16, 1.00, 1.00, 2.92, 2.20, 0, 0x9fb8cc, {tr:true, op:0.9}));
  g.add(bx(0.16, 2.00, 0.16, 2.92, 1.13, 0, C_VSS, {tr:true, op:0.8}));

  // 输入 gate（跨在两只管子的栅上）
  g.add(bx(0.30, 3.20, 1.56, -1.18, 2.20, 0, C_WARN, {edge:0xa06c10, eop:0.55}));
  g.add(bx(1.40, 0.16, 0.16, -2.00, 2.20, 0, C_WARN, {tr:true, op:0.85}));

  // 内部导电沟道：两只管各一片，透明度 = 导通程度
  const mSlabP = matDyn(C_HOT, {tr: true, op: 0.3, r: 0.45});
  const mSlabN = matDyn(C_HOT, {tr: true, op: 0.3, r: 0.45});
  const slabP = new THREE.Mesh(boxGeo, mSlabP);
  slabP.scale.set(1.5, 0.54, 0.92); slabP.position.set(0, 3.35, 0); g.add(slabP);
  const slabN = new THREE.Mesh(boxGeo, mSlabN);
  slabN.scale.set(1.5, 0.54, 0.92); slabN.position.set(0, 1.06, 0); g.add(slabN);

  // 短路电流通道：贴在器件正面，从 VDD 一路穿到 VSS
  const mChan = matDyn(C_HOT, {tr: true, op: 0.85, r: 0.4});
  const chan = new THREE.Mesh(boxGeo, mChan);
  g.add(chan);

  // 右侧电流表
  g.add(bx(1.02, 3.90, 1.02, 3.60, 2.10, 2.40, 0xffffff,
    {tr:true, op:0.75, edge:C_EDGE, eop:0.95}));
  const mBar = matDyn(C_HOT, {tr: true, op: 0.85, r: 0.55});
  const meter = new THREE.Mesh(boxGeo, mBar);
  g.add(meter);

  const st = {vin: 0.5, tr: 80, isc: 0};

  function apply(){
    const vin = st.vin, tr = st.tr;
    const pOn = Math.max(0, 1 - vin);
    const nOn = Math.max(0, vin);
    const isc = 1.9 * 4 * vin * (1 - vin) * (0.25 + tr / 200);
    st.isc = isc;

    mSlabP.opacity = 0.05 + 0.55 * pOn;
    mSlabN.opacity = 0.05 + 0.55 * nOn;

    const w = 0.08 + isc * 0.22;
    chan.scale.set(w, 3.76, w);
    chan.position.set(0, 2.14, 0.92);
    chan.visible = isc > 0.05;

    const h = Math.max(0.10, isc * 1.34);
    meter.scale.set(0.62, h, 0.62);
    meter.position.set(3.60, 0.30 + h / 2, 2.40);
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
      {type:'toggle', label:'短路通道', value:true,
       on:function(v){ chan.visible = v && st.isc > 0.05; }}
    ],
    legend: '<div style="color:#d9534f">■ VDD→VSS 直通电流</div>' +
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
    tick: function(t){
      if(chan.visible) mChan.opacity = 0.58 + 0.28 * Math.abs(Math.sin(t * 0.0026));
    },
    cam: {p:[5.2, 6.2, 11.2], t:[0.45, 2.05, 0]}
  };
}

'''

ANCHOR = "/* ---------------- 场景 4：漏电与 Vt ---------------- */"
assert ANCHOR in s, "找不到场景 4 锚点"
s = s.replace(ANCHOR, NEW.lstrip("\n") + ANCHOR, 1)

# 后续场景注释顺延一位
for a, b in [("场景 4：漏电", "场景 5：漏电"), ("场景 5：功耗密度", "场景 6：功耗密度"),
             ("场景 6：Clock Gating", "场景 7：Clock Gating"),
             ("场景 7：峰值 vs 平均", "场景 8：峰值 vs 平均"),
             ("场景 8：DVFS 档位", "场景 9：DVFS 档位")]:
    s = s.replace("/* ---------------- " + a, "/* ---------------- " + b, 1)

old = "build:buildAlpha},\n  leak:"
assert old in s, "SCENES alpha->leak 未匹配"
s = s.replace(old,
  "build:buildAlpha},\n"
  "  short:    {label:'内部与短路', title:'Internal Power · 直通电流',          "
  "cap:'拖动 Vin 从 0 到 1：两只管子会在中间电平同时半开，VDD 到 VSS 直接通一条路。这就是短路功耗——它已经被算进 lib 的 internal_power 里，不要再单独加一次。', "
  "build:buildShort},\n  leak:", 1)

s = s.replace('<section id="s-short" data-scene="overview">', '<section id="s-short" data-scene="short">', 1)

assert s != orig
io.open(P, "w", encoding="utf-8").write(s)
print("ok, size =", len(s))
