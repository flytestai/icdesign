// 检查首页阶段三区块：第 9 课时是否已出现、编号与链接是否正确。
import fs from 'node:fs';
const PORT = process.argv[2] || '9401';
const BASE = process.argv[3] || 'http://127.0.0.1:8791';
const TOKEN = process.argv[4];
const OUT = process.argv[5] || '_home9.png';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waits = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1.5, mobile: false });
await send('Page.navigate', { url: BASE + '/login' }); await sleep(1300);
await send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });
await send("Page.navigate", { url: BASE + "/" });
await sleep(4200);

const rows = await ev(`[].slice.call(document.querySelectorAll('#stage-3 .lrow')).map(function(a){
  return (a.getAttribute('data-period')||'-') + ' | ' + a.getAttribute('href') + ' | ' + (a.querySelector('.lt')||{}).textContent;
}).join('\\n')`);
console.log('阶段三行：');
console.log(rows);

await ev(`document.getElementById('stage-3').scrollIntoView({block:'start'})`);
await sleep(800);
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
console.log('saved', OUT);