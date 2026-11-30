// 多章课程：滚到底且时长充足 → 每一章都应补记上。
// 用法：node tools/check_done_multich.js <cdpPort> <baseUrl> <lessonId> <sessionToken>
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

await cdp.ev('localStorage.removeItem("icl.done")');
await cdp.send('Page.navigate', { url: BASE + '/lesson/' + LESSON + '/' });
await sleep(3000);

const meta = await cdp.ev(`(function(){
  return { secs: document.querySelectorAll('section.ch').length,
           chs: [].slice.call(document.querySelectorAll('section.ch')).map(function(s){return s.getAttribute('data-ch');}) }; })()`);
console.log('本课章数', meta.secs, JSON.stringify(meta.chs));

const H = await cdp.ev('document.documentElement.scrollHeight');
for (let y = 0; y < H; y += 280) { await cdp.ev(`window.scrollTo(0, ${y})`); await sleep(95); }
await cdp.ev('window.scrollTo(0, document.documentElement.scrollHeight)');
await sleep(2500);

const st = await cdp.ev(`(function(){
  var ls={}; try{ls=JSON.parse(localStorage.getItem('icl.done')||'{}')}catch(e){}
  return { mine:Object.keys(ls).filter(function(k){return k.indexOf('${LESSON}/')===0;}),
           pct:(document.getElementById('lp-txt')||{}).textContent }; })()`);
console.log('完成键:', JSON.stringify(st.mine), ' 页面进度:', st.pct);
ok('时长充足时每一章都被记上', st.mine.length === meta.secs, `${st.mine.length}/${meta.secs}`);
ok('进度显示 100%', String(st.pct).indexOf('100') === 0, String(st.pct));

const srv = await cdp.ev(`fetch('/api/progress',{credentials:'same-origin'}).then(r=>r.json()).then(d=>JSON.stringify((d.items||[]).filter(x=>x.lesson==='${LESSON}').map(x=>x.chapter)))`);
console.log('服务端章节:', srv);
ok('服务端章节数一致', (JSON.parse(srv || '[]') || []).length === meta.secs, srv);

console.log(fails.length ? '\n未通过：' + fails.join(' / ') : '\n全部通过');
process.exit(fails.length ? 1 : 0);