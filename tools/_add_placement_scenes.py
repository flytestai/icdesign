# -*- coding: utf-8 -*-
"""为 placement 3D 课件补 buildTiming / buildSpecial 两个场景"""
import io, sys, re

P = "web/3d/placement/app.html"
s = io.open(P, encoding="utf-8").read()
orig = s

NEW = r'''
/* ---------------- 场景 8：时序驱动加权 ---------------- */
function buildTiming(){
  const g = new THREE.Group();
  const W = 14.6, D = 8.4;
  g.add(bx(W + 0.8, 0.07, D + 0.8, 0, -0.035, 0, 0x152537, {edge:0x2d4761, eop:0.6}));

  const WY = 0.46, WW = 0.085, KEY_N = 6;

  // 关键路径单元：无权重时散开、在 z 上绕行；加权后被拉拢成一条直线
  const keyP0 = [], keyP1 = [];
  const zig = [3.05, 1.15, 2.85, 1.20, 3.10, 1.30];
  for(let k = 0; k < KEY_N; k++){
    keyP0.push({x: -6.0 + k * 2.4, z: zig[k]});
    keyP1.push({x: -3.5 + k * 1.4, z: 2.0});
  }

  // 非关键单元：三排，加权后资源被关键 net 抢走，略微摊开
  const others = [];
  const orow = [-3.1, -1.6, -0.1];
  for(let r = 0; r < 3; r++){
    for(let c = 0; c < 8; c++){
      others.push({
        x: -6.3 + c * 1.8 + rnd(-0.1, 0.1),
        z: orow[r] + rnd(-0.12, 0.12),
        w: rnd(0.56, 0.72), d: rnd(0.40, 0.52), h: rnd(0.20, 0.28)
      });
    }
  }

  const otherMeshes = [];
  others.forEach(function(c){
    const m = bx(c.w, c.h, c.d, c.x, c.h / 2 + 0.02, c.z, 0x35608a,
      {edge:0x4a7ba8, eop:0.26, r:0.55});
    g.add(m); otherMeshes.push(m);
  });

  const keyMeshes = [];
  for(let k = 0; k < KEY_N; k++){
    const m = bx(0.70, 0.26, 0.46, keyP0[k].x, 0.13, keyP0[k].z, 0xd9534f,
      {edge:0xf0a8a4, eop:0.8, r:0.5, m:0.3});
    g.add(m); keyMeshes.push(m);
  }

  // 非关键连线（浅蓝，静态）
  const slackNets = new THREE.Group();
  for(let r = 0; r < 3; r++){
    for(let c = 0; c < 7; c++){
      const a = others[r * 8 + c], b = others[r * 8 + c + 1];
      if(Math.random() < 0.55){
        slackNets.add(bx(Math.abs(b.x - a.x), 0.06, 0.06, (a.x + b.x) / 2, WY, a.z,
          0x5aa9f7, {tr:true, op:0.55}));
        slackNets.add(bx(0.06, 0.06, Math.abs(b.z - a.z) + 0.02, b.x, WY, (a.z + b.z) / 2,
          0x5aa9f7, {tr:true, op:0.55}));
      }
    }
  }
  g.add(slackNets);

  // 关键路径连线：每段「横 + 竖」两个细条，位置随单元移动实时重设
  const links = [];
  for(let k = 0; k < KEY_N - 1; k++){
    const h = bx(1, WW, WW, 0, WY, 0, 0xff6b6b, {tr:true, op:0.95});
    const v = bx(WW, WW, 1, 0, WY, 0, 0xff6b6b, {tr:true, op:0.95});
    g.add(h); g.add(v);
    links.push({h: h, v: v, a: k, b: k + 1});
  }

  function keyPos(t){
    const out = [];
    for(let k = 0; k < KEY_N; k++){
      out.push({
        x: keyP0[k].x + (keyP1[k].x - keyP0[k].x) * t,
        z: keyP0[k].z + (keyP1[k].z - keyP0[k].z) * t
      });
    }
    return out;
  }
  function pathLen(t){
    const p = keyPos(t);
    let sum = 0;
    for(let k = 0; k < p.length - 1; k++){
      sum += Math.abs(p[k + 1].x - p[k].x) + Math.abs(p[k + 1].z - p[k].z);
    }
    return sum;
  }

  const st = {t: 0, target: 0, anim: false};

  function apply(){
    const t = st.t;
    const kp = keyPos(t);
    for(let k = 0; k < KEY_N; k++){
      keyMeshes[k].position.x = kp[k].x;
      keyMeshes[k].position.z = kp[k].z;
    }
    for(let i = 0; i < others.length; i++){
      otherMeshes[i].position.x = others[i].x * (1 + 0.05 * t);
    }
    for(let i = 0; i < links.length; i++){
      const L = links[i], A = kp[L.a], B = kp[L.b];
      L.h.scale.set(Math.max(Math.abs(B.x - A.x), 0.02), WW, WW);
      L.h.position.set((A.x + B.x) / 2, WY, A.z);
      L.v.scale.set(WW, WW, Math.max(Math.abs(B.z - A.z), 0.02));
      L.v.position.set(B.x, WY, (A.z + B.z) / 2);
    }
  }
  apply();

  return {
    group: g,
    cam: {p:[0.4, 14, 13.4], t:[0, 0.35, 0.9]},
    tick: function(t, dt){
      if(!st.anim) return;
      const d = st.target - st.t;
      const step = dt / 700;
      if(Math.abs(d) <= step){ st.t = st.target; st.anim = false; }
      else st.t += (d > 0 ? step : -step);
      apply();
    },
    stat: function(){
      const t = st.t;
      const slack = Math.round(-80 + 100 * t);
      return 'WNS <b>' + (slack > 0 ? '+' : '') + slack + ' ps</b> · 关键 net 权重 <b>' +
             (1 + 3 * t).toFixed(1) + '×</b> · 关键路径 <b>' + pathLen(t).toFixed(1) +
             ' µm</b> · 总 HPWL ' + (34.2 + 1.2 * t).toFixed(1) + ' µm';
    },
    controls: [
      {type:'toggle', label:'时序权重 ×4', value:false, on:function(v){
        st.target = v ? 1 : 0; st.anim = true;
      }},
      {type:'toggle', label:'非关键连线', value:true, on:function(v){ slackNets.visible = v; }}
    ],
    legend: '<div style="color:#ff8a8a">▬ 关键路径 net</div><div style="color:#5aa9f7">▬ 非关键 net</div>'
  };
}

/* ---------------- 场景 9：特殊单元 ---------------- */
function buildSpecial(){
  const g = new THREE.Group();
  const W = 14.8, D = 8.8;
  g.add(bx(W + 0.8, 0.07, D + 0.8, 0, -0.035, 0, 0x152537, {edge:0x2d4761, eop:0.6}));

  const slots = 22, sw = 0.58, nR = 4, rowH = 1.55;
  const x0 = -6.0, z0 = -2.9;

  const rowsG = new THREE.Group();
  const logic = new THREE.Group();
  const specials = new THREE.Group();
  g.add(rowsG); g.add(logic); g.add(specials);

  let nTap = 0, nEc = 0, nDecap = 0, nLogic = 0;

  for(let r = 0; r < nR; r++){
    const z = z0 + r * rowH;
    rowsG.add(bx(slots * sw, 0.02, 0.94, x0 + (slots - 1) * sw / 2, 0.012, z,
      0x1b3247, {tr:true, op:0.92}));

    for(let i = 0; i < slots; i++){
      const x = x0 + i * sw;
      const isEdge = (i === 0 || i === slots - 1);
      const isTap  = !isEdge && ((i - 3) % 6 === 0);
      const isBlank = !isEdge && (r === nR - 1) && (i >= 12);

      if(isEdge){
        nEc++;
        specials.add(bx(0.34, 0.36, 0.90, x, 0.18, z, 0xd9901e,
          {edge:0xf0c47a, eop:0.7, r:0.5}));
      } else if(isBlank){
        nDecap++;
        specials.add(bx(0.46, 0.22, 0.64, x, 0.11, z, 0x7a5cd6,
          {edge:0xa88fe8, eop:0.65, r:0.5}));
      } else if(isTap){
        nTap++;
        specials.add(bx(0.34, 0.32, 0.70, x, 0.16, z, 0x18a07a,
          {edge:0x7fd8bd, eop:0.72, r:0.5}));
      } else {
        nLogic++;
        const h = rnd(0.22, 0.30), d = rnd(0.46, 0.58);
        logic.add(bx(0.50, h, d, x, h / 2 + 0.02, z, 0x35608a,
          {edge:0x4a7ba8, eop:0.26, r:0.55}));
      }
    }
  }

  return {
    group: g,
    cam: {p:[1.2, 12.6, 13.2], t:[0, 0.3, 0]},
    tick: function(){},
    stat: function(){
      if(!specials.visible){
        return '逻辑单元 <b>' + nLogic + '</b> · 白空间 <b>' + nDecap +
               '</b> site 未填 · 缺 tap / endcap（DRC 必挂）';
      }
      return 'endcap <b>' + nEc + '</b> · well tap <b>' + nTap + '</b>（间距 6 site）· decap <b>' +
             nDecap + '</b> · 逻辑单元 <b>' + nLogic + '</b>';
    },
    controls: [
      {type:'toggle', label:'显示特殊单元', value:true, on:function(v){ specials.visible = v; }},
      {type:'toggle', label:'显示 row 底板', value:true, on:function(v){ rowsG.visible = v; }}
    ],
    legend: '<div style="color:#f0c47a">■ endcap / boundary</div>' +
            '<div style="color:#7fd8bd">■ well tap</div>' +
            '<div style="color:#a88fe8">■ decap（填白空间）</div>' +
            '<div style="color:#5aa9f7">■ 逻辑单元</div>'
  };
}

'''

ANCHOR = "/* ---------------- 场景注册 ---------------- */"
assert ANCHOR in s, "找不到场景注册锚点"
s = s.replace(ANCHOR, NEW.lstrip("\n") + ANCHOR, 1)

# SCENES：timing 插在 cong 之前，special 追加在 macro 之后
old = "build:buildWire},\n  cong:"
assert old in s, "SCENES wire->cong 未匹配"
s = s.replace(old,
  "build:buildWire},\n"
  "  timing:   {label:'时序驱动',      title:'Timing-Driven · Net Weighting',     "
  "cap:'关掉权重时，关键路径的单元散落在远处、连线在 z 上绕行；打开权重后优化器把它们拉近并拉直，同时非关键单元被挤开一点——代价就是这个。', "
  "build:buildTiming},\n  cong:", 1)

old2 = "build:buildMacro}\n};"
assert old2 in s, "SCENES macro 结尾未匹配"
s = s.replace(old2,
  "build:buildMacro},\n"
  "  special:  {label:'特殊单元',      title:'Endcap · Well Tap · Decap',          "
  "cap:'逻辑单元之外的基础设施：每条 row 两端各一个 endcap，well tap 按最大间距规则均匀撒，白空间用 decap 填上——缺任何一个，DRC 都过不了。', "
  "build:buildSpecial}\n};", 1)

s = s.replace('<section id="s-timing" data-scene="global">', '<section id="s-timing" data-scene="timing">', 1)
s = s.replace('<section id="s-special" data-scene="macro">', '<section id="s-special" data-scene="special">', 1)

assert s != orig
io.open(P, "w", encoding="utf-8").write(s)
print("ok, size =", len(s))
