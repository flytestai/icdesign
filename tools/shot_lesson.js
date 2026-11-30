// 截图第 9 课，检查排版与配图是否正常。
// 用法：node tools/shot_lesson.js <port> <baseUrl> <lessonId> <token> <out.png> [scrollY]
import fs from 'node:fs';
const PORT = process.argv[2] || '9401';
const BASE = process.argv[3] || 'http://127.0.0.1:8791';
const LESSON = process.argv[4];
const TOKEN = process.argv[5];
const OUT = process.argv[6] || '_shot.png';
const SY = Number(process.argv[7] || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const wsUrl = list.find((x) => x.type === 'page').webSocketDebuggerUrl;
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waits = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1.5, mobile: false });
await send('Page.navigate', { url: BASE + '/login' }); await sleep(1300);
await send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });
await send('Page.navigate', { url: BASE + '/lesson/' + LESSON + '/' }); await sleep(3200);

const info = await ev(`(function(){
  var a=document.getElementById('article');
  var figs=[].slice.call(document.querySelectorAll('.fig-img img'));
  return { est: a&&a.getAttribute('data-est-min'),
           secs: document.querySelectorAll('section.ch').length,
           figs: figs.length,
           broken: figs.filter(function(i){return !i.complete||!i.naturalWidth;}).map(function(i){return i.getAttribute('src');}),
           rawBlock: (document.body.innerText.match(/:::[a-z]+/g)||[]).slice(0,5),
           h2: [].slice.call(document.querySelectorAll('section.ch h2')).map(function(h){return h.textContent;}),
           h3: [].slice.call(document.querySelectorAll('article h3')).map(function(h){return h.textContent;}).slice(0,15),
           caption: [].slice.call(document.querySelectorAll('.fig-img figcaption')).map(function(c){return c.textContent.slice(0,50);}),
           docH: document.documentElement.scrollHeight };
})()`);
console.log(JSON.stringify(info, null, 1));

if (SY) { await ev(`window.scrollTo(0, ${SY})`); await sleep(700); }
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
console.log('saved', OUT);