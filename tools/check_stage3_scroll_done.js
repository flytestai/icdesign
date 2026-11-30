// 复现「滚到底但不再滚动 → 永远打不上卡」。
// 场景：阶段三课程只有 1 章，用户滚到底后停住阅读，等时长够了也不会有 scroll。
const PORT = process.argv[2] || '9401';
const TOKEN = process.argv[3];
const LESSON = process.argv[4] || '03-35-innovus-lesson4';
const BASE = 'https://ic.feice.net';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  return l.find((x) => x.type === 'page').webSocketDebuggerUrl;
}
class CDP {
  constructor(ws) { this.ws = ws; this.i = 0; this.w = new Map(); this.hits = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data);
      if (m.id && this.w.has(m.id)) { const { r } = this.w.get(m.id); this.w.delete(m.id); r(m); }
      if (m.method === 'Network.requestWillBeSent' && /\/api\/progress/.test(m.params.request.url))
        this.hits.push(m.params.request.postData || '(get)'); };
  }
  send(method, params = {}) { const id = ++this.i; return new Promise((r) => { this.w.set(id, { r }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const r = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value; }
}
const ws = new WebSocket(await target()); await new Promise((r) => (ws.onopen = r));
const cdp = new CDP(ws);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

await cdp.send('Page.navigate', { url: BASE + '/login' }); await sleep(1200);
await cdp.send('Network.setCookie', { name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', secure: true, httpOnly: true });

const url = BASE + '/lesson/' + LESSON + '/';
console.log('打开', url);
await cdp.send('Page.navigate', { url });
await sleep(3500);

const meta = await cdp.ev(`(function(){
  var a = document.getElementById('article');
  return { est: a && a.getAttribute('data-est-min'),
           secs: document.querySelectorAll('section.ch').length,
           chapters: [].slice.call(document.querySelectorAll('section.ch')).map(function(s){return s.getAttribute('data-ch');}),
           knownVisible: (document.getElementById('lp-time')||{}).textContent };
})()`);
console.log('课程元信息:', JSON.stringify(meta));

// 模拟真实阅读：在正文里滚动，停在底部
const H = await cdp.ev('document.documentElement.scrollHeight');
console.log('页面总高', H);
for (let y = 0; y < H - 800; y += 320) {
  await cdp.ev(`window.scrollTo(0, ${y})`);
  await sleep(140);
}
await cdp.ev(`window.scrollTo(0, document.documentElement.scrollHeight)`);
await sleep(400);
console.log('已滚到底部，停止滚动');

// 关键：停住不动，只做真实鼠标移动（模拟「人在读，但没滚」）
for (let i = 0; i < 24; i++) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 500 + (i % 7) * 9, y: 320, buttons: 0 });
  await sleep(1000);
}
const after = await cdp.ev(`(function(){
  var ls = {};
  try { ls = JSON.parse(localStorage.getItem('icl.done')||'{}'); } catch(e) {}
  var mine = Object.keys(ls).filter(function(k){ return k.indexOf('${LESSON}/')===0; });
  return { doneKeys: mine,
           timeTxt: (document.getElementById('lp-time')||{}).textContent,
           pct: (document.getElementById('lp-txt')||{}).textContent,
           scrollY: window.scrollY,
           maxY: document.documentElement.scrollHeight - window.innerHeight };
})()`);
console.log('\n停住 24 秒后：');
console.log('  localStorage 本课完成键:', JSON.stringify(after.doneKeys));
console.log('  页面进度:', after.pct, ' 时长条:', after.timeTxt, ' scrollY/max:', after.scrollY, '/', after.maxY);
console.log('  progress 请求次数:', cdp.hits.length);
cdp.hits.forEach(h => console.log('   >', String(h).slice(0, 160)));