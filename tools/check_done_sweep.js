// 端到端验证：读完一课（滚到底后停住不动）→ 时长攒够 → 自动补打卡。
// 关键回归点：以前打卡只挂在 scroll 事件上，滚到底没有后续 scroll 就永远打不上。
// 用法：node tools/check_done_sweep.js <cdpPort> <baseUrl> <lessonId> <sessionToken>
const PORT = process.argv[2] || '9401';
const BASE = process.argv[3] || 'http://127.0.0.1:8791';
const LESSON = process.argv[4];
const TOKEN = process.argv[5];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const ok = (n, c, d) => { c ? console.log('  ok   ' + n) : (fails.push(n), console.log('  FAIL ' + n + ' ' + (d || ''))); };

async function target() {
  const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  return l.find((x) => x.type === 'page').webSocketDebuggerUrl;
}
class CDP {
  constructor(ws) { this.ws = ws; this.i = 0; this.w = new Map(); this.posts = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data);
      if (m.id && this.w.has(m.id)) { const { r } = this.w.get(m.id); this.w.delete(m.id); r(m); }
      if (m.method === 'Network.requestWillBeSent' && /\/api\/progress$/.test(m.params.request.url) && m.params.request.method === 'POST')
        this.posts.push(m.params.request.postData || ''); }; }
  send(method, params = {}) { const id = ++this.i; return new Promise((r) => { this.w.set(id, { r }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const r = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value; }
}
const ws = new WebSocket(await target()); await new Promise((r) => (ws.onopen = r));
const cdp = new CDP(ws);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

await cdp.send('Page.navigate', { url: BASE + '/login' }); await sleep(1200);
const host = new URL(BASE).hostname;
await cdp.send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });

const url = BASE + '/lesson/' + LESSON + '/';
console.log('打开', url);
await cdp.send('Page.navigate', { url }); await sleep(3000);

const meta = await cdp.ev(`(function(){
  var a=document.getElementById('article');
  return { est:a&&a.getAttribute('data-est-min'), secs:document.querySelectorAll('section.ch').length,
           time:(document.getElementById('lp-time')||{}).textContent }; })()`);
console.log('元信息', JSON.stringify(meta), '→ 打卡门槛约', Math.max(10, Math.round(Number(meta.est) * 60 / 5)), '秒');

// 真实滚动到页面底部
const H = await cdp.ev('document.documentElement.scrollHeight');
for (let y = 0; y < H; y += 300) {
  await cdp.ev(`window.scrollTo(0, ${y})`);
  await sleep(110);
}
await cdp.ev(`window.scrollTo(0, document.documentElement.scrollHeight)`);
await sleep(500);
console.log('已滚到底，之后不再滚动，只做鼠标移动（模拟人在读）');

// 停住，只移动鼠标，读满 3 分钟（门槛 156 秒）
const NEED = Math.max(10, Math.round(Number(meta.est) * 60 / 5));
const waitSec = Math.min(200, NEED + 25);
let doneAt = null;
for (let i = 0; i < waitSec; i++) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 480 + (i % 9) * 11, y: 300 + (i % 5) * 7, buttons: 0 });
  await sleep(1000);
  const st = await cdp.ev(`(function(){
    var ls={}; try{ls=JSON.parse(localStorage.getItem('icl.done')||'{}')}catch(e){}
    return { mine:Object.keys(ls).filter(function(k){return k.indexOf('${LESSON}/')===0;}),
             pct:(document.getElementById('lp-txt')||{}).textContent,
             time:(document.getElementById('lp-time')||{}).textContent }; })()`);
  if (st.mine.length && !doneAt) {
    doneAt = i + 1;
    console.log(`  第 ${doneAt} 秒：已自动补记 ${JSON.stringify(st.mine)}（页面进度 ${st.pct}，${st.time}）`);
    break;
  }
  if (i % 20 === 19) console.log(`  ...${i + 1}s 仍未打卡，进度 ${st.pct}，${st.time}`);
}

const fin = await cdp.ev(`(function(){
  var ls={}; try{ls=JSON.parse(localStorage.getItem('icl.done')||'{}')}catch(e){}
  return { mine:Object.keys(ls).filter(function(k){return k.indexOf('${LESSON}/')===0;}),
           pct:(document.getElementById('lp-txt')||{}).textContent,
           time:(document.getElementById('lp-time')||{}).textContent }; })()`);
console.log('\n最终：', JSON.stringify(fin));
ok('滚到底停住后仍能自动打卡', fin.mine.length > 0, '仍为 0 章');
ok('页面进度显示 100%', fin.pct.indexOf('100') === 0, fin.pct);
console.log('progress POST 次数:', cdp.posts.length);
cdp.posts.slice(0, 6).forEach(p => console.log('  >', p));

// 服务端是否真的落库
const srv = await cdp.ev(`fetch('/api/progress',{credentials:'same-origin'}).then(r=>r.json()).then(d=>JSON.stringify((d.items||[]).filter(x=>x.lesson==='${LESSON}')))`);
console.log('服务端记录:', srv);
ok('服务端已落库', /"chapter"/.test(String(srv)), String(srv));

console.log(fails.length ? '\n未通过：' + fails.join(' / ') : '\n全部通过');
process.exit(fails.length ? 1 : 0);