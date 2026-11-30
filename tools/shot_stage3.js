// 截图 stage-3 区块，确认「✓ 已完成」在真实页面上的呈现。
const PORT = process.argv[2] || '9401';
const TOKEN = process.argv[3];
const BASE = 'https://ic.feice.net';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });
await cdp.send('Page.navigate', { url: BASE + '/login' }); await sleep(1200);
await cdp.send('Network.enable');
await cdp.send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', secure: true, httpOnly: true });
await cdp.send('Page.navigate', { url: BASE + '/' }); await sleep(4500);

await cdp.ev(`document.getElementById('stage-3').scrollIntoView({block:'start'})`);
await sleep(900);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync('C:/Users/Administrator/WorkBuddy/work/icdesign/icdesign/_stage3.png', Buffer.from(shot.result.data, 'base64'));
console.log('saved _stage3.png');
const rows = await cdp.ev(`[].slice.call(document.querySelectorAll('#stage-3 .lrow')).map(function(a){
  return a.className+' | '+(a.querySelector('.lno')||{}).textContent+' | '+(a.innerText||'').replace(/\\n/g,' / ');
}).join('\\n')`);
console.log(rows);