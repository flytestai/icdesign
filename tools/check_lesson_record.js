// 复现「重新看完一课，只有时长没有完成」。
// 关键：模拟真实用户 —— 打开、向下滚到底、停住阅读。
// 用法：node tools/check_lesson_record.js <port> <base> <lessonId> <token>
const PORT = process.argv[2] || '9401';
const BASE = process.argv[3] || 'http://127.0.0.1:8791';
const LESSON = process.argv[4];
const TOKEN = process.argv[5];
const WAIT = Number(process.argv[6] || 200);   // 最多等多少秒
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waits = new Map(); const posts = []; const exc = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
  if (m.method === 'Network.requestWillBeSent' && /\/api\/progress/.test(m.params.request.url))
    posts.push(m.params.request.method + ' ' + (m.params.request.postData || ''));
  if (m.method === 'Runtime.exceptionThrown') exc.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: BASE + '/login' }); await sleep(1300);
await send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', httpOnly: true, secure: BASE.startsWith('https') });

// 清本地完成缓存，模拟「重新学一遍」
await send('Page.navigate', { url: BASE + '/lesson/' + LESSON + '/' }); await sleep(2500);
await ev('localStorage.removeItem("icl.done")');
await send('Page.navigate', { url: BASE + '/lesson/' + LESSON + '/' }); await sleep(3000);

const meta = await ev(`(function(){var a=document.getElementById('article');
  return {est:a&&a.getAttribute('data-est-min'), secs:document.querySelectorAll('section.ch').length,
          time:(document.getElementById('lp-time')||{}).textContent};})()`);
const need = Math.max(10, Math.round(Number(meta.est) * 60 / 5));
console.log(`课程 est=${meta.est} 分, ${meta.secs} 章, 单章门槛=${need} 秒`);

// 真实滚到底
const H = await ev('document.documentElement.scrollHeight');
for (let y = 0; y < H; y += 300) { await ev(`window.scrollTo(0,${y})`); await sleep(100); }
await ev('window.scrollTo(0,document.documentElement.scrollHeight)');
await sleep(600);
console.log('已滚到底，之后只做鼠标移动（模拟人在读）');

let hit = null;
for (let i = 0; i < WAIT; i++) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 500 + (i % 8) * 12, y: 300 + (i % 4) * 9, buttons: 0 });
  await sleep(1000);
  if (i % 25 === 24) {
    const s = await ev(`(function(){var ls={};try{ls=JSON.parse(localStorage.getItem('icl.done')||'{}')}catch(e){}
      return {mine:Object.keys(ls).filter(function(k){return k.indexOf('${LESSON}/')===0;}).length,
              pct:(document.getElementById('lp-txt')||{}).textContent,
              time:(document.getElementById('lp-time')||{}).textContent};})()`);
    console.log(`  ${i + 1}s 完成${s.mine}章, 进度${s.pct}, ${s.time}`);
    if (s.mine > 0) { hit = i + 1; break; }
  }
}

const fin = await ev(`(function(){var ls={};try{ls=JSON.parse(localStorage.getItem('icl.done')||'{}')}catch(e){}
  return {chapters:Object.keys(ls).filter(function(k){return k.indexOf('${LESSON}/')===0;}),
          pct:(document.getElementById('lp-txt')||{}).textContent,
          time:(document.getElementById('lp-time')||{}).textContent};})()`);
console.log('\n最终本地:', JSON.stringify(fin));
console.log('progress POST:', posts.length);
posts.forEach(p => console.log('  >', p.slice(0, 130)));
if (exc.length) console.log('页面异常:\n ' + exc.join('\n '));
const srv = await ev(`fetch('/api/progress',{credentials:'same-origin'}).then(r=>r.json())
  .then(d=>JSON.stringify((d.items||[]).filter(x=>x.lesson==='${LESSON}')))`);
console.log('服务端:', srv);
console.log(hit ? `\n✅ 第 ${hit} 秒记录成功` : '\n❌ 未记录');