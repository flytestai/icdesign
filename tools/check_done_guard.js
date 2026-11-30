// 反向用例：只滚到底但时长不足 → 不得打卡；只打开不滚动 → 更不能打卡。
// 用法：node tools/check_done_guard.js <cdpPort> <baseUrl> <lessonId> <sessionToken>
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
  constructor(ws) { this.ws = ws; this.i = 0; this.w = new Map();
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && this.w.has(m.id)) { const { r } = this.w.get(m.id); this.w.delete(m.id); r(m); } }; }
  send(method, params = {}) { const id = ++this.i; return new Promise((r) => { this.w.set(id, { r }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const r = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value; }
}
const ws = new WebSocket(await target()); await new Promise((r) => (ws.onopen = r));
const cdp = new CDP(ws);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp.send('Page.navigate', { url: BASE + '/login' }); await sleep(1200);
await cdp.send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });

async function state() {
  return cdp.ev(`(function(){
    var ls={}; try{ls=JSON.parse(localStorage.getItem('icl.done')||'{}')}catch(e){}
    return { mine:Object.keys(ls).filter(function(k){return k.indexOf('${LESSON}/')===0;}),
             pct:(document.getElementById('lp-txt')||{}).textContent }; })()`);
}
async function open() {
  await cdp.ev('localStorage.removeItem("icl.done")');
  await cdp.send('Page.navigate', { url: BASE + '/lesson/' + LESSON + '/' });
  await sleep(3000);
}

console.log('用例1：只打开页面，不滚动，停 25 秒 → 不得打卡');
await open();
for (let i = 0; i < 25; i++) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 400 + (i % 6) * 13, y: 300, buttons: 0 });
  await sleep(1000);
}
let st = await state();
ok('未滚动不得判定读完', st.mine.length === 0, '竟然打了 ' + JSON.stringify(st.mine));
console.log('   进度', st.pct, '完成键', JSON.stringify(st.mine));

console.log('\n用例2：滚到底但立刻停止（时长仍不足）→ 不得打卡');
await open();
const H = await cdp.ev('document.documentElement.scrollHeight');
for (let y = 0; y < H; y += 300) { await cdp.ev(`window.scrollTo(0, ${y})`); await sleep(90); }
await cdp.ev('window.scrollTo(0, document.documentElement.scrollHeight)');
await sleep(600);
for (let i = 0; i < 12; i++) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 450 + (i % 6) * 13, y: 320, buttons: 0 });
  await sleep(1000);
}
st = await state();
ok('时长不足不得打卡', st.mine.length === 0, '竟然打了 ' + JSON.stringify(st.mine));
console.log('   进度', st.pct, '完成键', JSON.stringify(st.mine));

console.log('\n用例3：服务端也不应有该课记录（若上一轮清空过）');
const srv = await cdp.ev(`fetch('/api/progress',{credentials:'same-origin'}).then(r=>r.json()).then(d=>JSON.stringify((d.items||[]).filter(x=>x.lesson==='${LESSON}')))`);
console.log('   服务端:', srv);

console.log(fails.length ? '\n未通过：' + fails.join(' / ') : '\n全部通过');
process.exit(fails.length ? 1 : 0);