// 检查导读页课时表是否显示「✓ 已完成」，以及首页是否一致。
// 用法：node tools/check_guide_done.js <cdpPort> <baseUrl> <token> <outPng>
import fs from 'node:fs';
const PORT = process.argv[2] || '9401';
const BASE = process.argv[3] || 'http://127.0.0.1:8791';
const TOKEN = process.argv[4];
const OUT = process.argv[5] || '_guide.png';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waits = new Map(); const logs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1100, deviceScaleFactor: 1.5, mobile: false });
await send('Page.navigate', { url: BASE + '/login' }); await sleep(1300);
await send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });

// ---- 导读页课时表 ----
await send('Page.navigate', { url: BASE + '/lesson/03-01-innovus-plan/' });
await sleep(4000);
const guide = await ev(`[].slice.call(document.querySelectorAll('.stage3-period-table tbody tr')).map(function(tr){
  return tr.getAttribute('data-period') + ' | ' + tr.className + ' | ' + tr.innerText.replace(/\\s+/g,' ').trim();
}).join('\\n')`);
console.log('=== 导读页课时表 ===');
console.log(guide || '(未找到课时表)');
console.log('异常:', logs.length ? logs.join('\n') : '无');

await ev(`document.querySelector('.stage3-period-table').scrollIntoView({block:'center'})`);
await sleep(700);
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
console.log('saved', OUT);

// ---- 首页对照 ----
await send('Page.navigate', { url: BASE + '/' }); await sleep(4000);
const home = await ev(`[].slice.call(document.querySelectorAll('.lrow[data-period]')).map(function(a){
  return a.getAttribute('data-period') + ' | ' + a.className + ' | ' + (a.querySelector('.lt')||{}).textContent;
}).join('\\n')`);
console.log('\n=== 首页课时行 ===');
console.log(home);