// 复现「阶段三课程学完不显示 ✓ 已完成」。
// 用法：node tools/check_stage3_done.js <cdpPort> <token>
// 直接打线上站点，用临时会话 cookie 登录 user 1（该账号已有 03-32/03-33 的完成记录）。
const PORT = process.argv[2] || '9401';
const TOKEN = process.argv[3];
const BASE = process.argv[4] || 'https://ic.feice.net';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const t = l.find((x) => x.type === 'page');
  return t.webSocketDebuggerUrl;
}
class CDP {
  constructor(ws) { this.ws = ws; this.i = 0; this.w = new Map(); this.logs = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.w.has(m.id)) { const { r } = this.w.get(m.id); this.w.delete(m.id); r(m); }
      if (m.method === 'Runtime.consoleAPICalled') this.logs.push(['console.' + m.params.type, m.params.args.map(a => a.value ?? a.description).join(' ')]);
      if (m.method === 'Runtime.exceptionThrown') this.logs.push(['EXCEPTION', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text]);
      if (m.method === 'Network.responseReceived' && /\/api\/progress/.test(m.params.response.url)) this.logs.push(['NET ' + m.params.response.status, m.params.response.url]);
    };
  }
  send(method, params = {}) { const id = ++this.i; return new Promise((r) => { this.w.set(id, { r }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const r = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value; }
}
const ws = new WebSocket(await target());
await new Promise((r) => (ws.onopen = r));
const cdp = new CDP(ws);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });

// 先落到站点域，再种 cookie（domain 未建立时 setCookie 会被丢弃），最后重进首页
await cdp.send('Page.navigate', { url: BASE + '/login' });
await sleep(1500);
const ck = await cdp.send('Network.setCookie', {
  name: 'ic_session', value: TOKEN, url: BASE + '/', path: '/', secure: true, httpOnly: true
});
console.log('setCookie ->', JSON.stringify(ck.result));
await cdp.send('Page.navigate', { url: BASE + '/' });
await sleep(4500);

console.log('=== console / network ===');
cdp.logs.forEach((l) => console.log(' ', l[0], '|', String(l[1]).slice(0, 200)));

const info = await cdp.ev(`(function(){
  var out = {href: location.href};
  out.apiProgress = null;
  out.lsDone = localStorage.getItem('icl.done');
  out.rows = [].slice.call(document.querySelectorAll('.lrow[data-period]')).map(function(a){
    return { p: a.getAttribute('data-period'), href: a.getAttribute('href'),
             cls: a.className, done: !!a.querySelector('.ldone'),
             lno: (a.querySelector('.lno')||{}).textContent };
  });
  out.plainRows = [].slice.call(document.querySelectorAll('.lrow:not([data-period])')).slice(0,3).map(function(a){
    return { href: a.getAttribute('href'), cls: a.className, done: !!a.querySelector('.ldone') };
  });
  return out;
})()`);
console.log('\n=== home DOM ===');
console.log('href:', info.href);
console.log('localStorage icl.done:', info.lsDone);
console.log('period rows:'); (info.rows || []).forEach(r => console.log('  ', JSON.stringify(r)));
console.log('plain rows sample:'); (info.plainRows || []).forEach(r => console.log('  ', JSON.stringify(r)));

// 再看它到底认到多少进度
const r2 = await cdp.ev(`fetch('/api/progress',{credentials:'same-origin'}).then(r=>r.status+' '+r.headers.get('content-type'))`);
console.log('\n/api/progress status:', r2);
const r3 = await cdp.ev(`fetch('/api/progress',{credentials:'same-origin'}).then(r=>r.json()).then(d=>JSON.stringify((d.items||[]).filter(x=>x.lesson.indexOf('03-3')===0)))`);
console.log('/api/progress stage3 items:', r3);

const r4 = await cdp.ev(`fetch('/data/catalog.json',{credentials:'same-origin'}).then(r=>r.status)`);
console.log('/data/catalog.json status:', r4);