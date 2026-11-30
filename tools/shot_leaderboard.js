// 截图排行榜页与首页预览，确认前三名徽章。
import fs from 'node:fs';
const PORT = process.argv[2] || '9401';
const BASE = process.argv[3] || 'http://127.0.0.1:8791';
const TOKEN = process.argv[4];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waits = new Map(); const exc = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') exc.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: BASE + '/login' }); await sleep(1300);
await send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });

await send('Page.navigate', { url: BASE + '/leaderboard/' }); await sleep(4200);
const info = await ev(`[].slice.call(document.querySelectorAll('.lb-row')).slice(0,5).map(function(e){
  var svg=e.querySelector('svg');
  return e.className + ' | svg=' + (svg?svg.getAttribute('class'):'-') +
         ' | ' + (e.querySelector('.c-nm')||{}).textContent + ' | ' + (e.querySelector('.c-tm')||{}).textContent;
}).join('\\n')`);
console.log('=== 排行榜前 5 行 ===');
console.log(info || '(空)');
console.log('异常:', exc.length ? exc.join('\n') : '无');
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync('_lb.png', Buffer.from(shot.result.data, 'base64'));
console.log('saved _lb.png');

await send('Page.navigate', { url: BASE + '/' }); await sleep(4200);
const home = await ev(`[].slice.call(document.querySelectorAll('.hlb-row')).map(function(e){
  return e.className + ' | svg=' + (e.querySelector('svg')?'yes':'no') + ' | ' + e.innerText.replace(/\\s+/g,' ');
}).join('\\n')`);
console.log('\n=== 首页预览 ===');
console.log(home || '(空)');
await ev(`var el=document.querySelector('#hlb-list'); if(el) el.scrollIntoView({block:'center'})`);
await sleep(900);
const shot2 = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync('_lbhome.png', Buffer.from(shot2.result.data, 'base64'));
console.log('saved _lbhome.png');