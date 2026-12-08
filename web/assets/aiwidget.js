/* AI 浮窗助手：全站右下角 AI 机器人悬浮球，点开与自己的大模型对话。
 * - 课程页自动把当前课程内容作为上下文（服务端读取并注入 system）
 * - 每个用户在「AI 设置」里配置接口地址 / API Key / 模型（Key 只存服务器）
 *   支持输入 URL + Key 后一键获取模型列表，下拉选择；可随时编辑或删除配置
 * - 未配置时点开聊天 → 提示先去设置
 * 依赖站点登录态（全站本就有登录墙）；登录/注册/审核页不显示。 */
(function () {
  if (/(^\/(login|register|pending))/.test(location.pathname)) return;

  var ACCENT = "#5b6cff", ACCENT2 = "#9b5cff";
  var ROBOT = '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<circle cx="24" cy="6.5" r="3" fill="#fff"/>' +
    '<rect x="22.6" y="9" width="2.8" height="4.6" rx="1.4" fill="#fff"/>' +
    '<rect x="8" y="13.6" width="32" height="24" rx="9.5" fill="rgba(255,255,255,.2)" stroke="#fff" stroke-width="2.6"/>' +
    '<circle cx="17.2" cy="24.6" r="3.3" fill="#fff"/>' +
    '<circle cx="30.8" cy="24.6" r="3.3" fill="#fff"/>' +
    '<path d="M19.5 31.6q4.5 3.2 9 0" stroke="#fff" stroke-width="2.3" fill="none" stroke-linecap="round"/>' +
    '<rect x="2.2" y="21.6" width="4.2" height="8.6" rx="2.1" fill="#fff"/>' +
    '<rect x="41.6" y="21.6" width="4.2" height="8.6" rx="2.1" fill="#fff"/></svg>';

  var GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  var TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
  var SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>';
  var MINUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>';
  var ERASER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H8.5L3 14.5a2 2 0 0 1 0-2.8L11.7 3a2 2 0 0 1 2.8 0l6.5 6.5a2 2 0 0 1 0 2.8L14 19.3"/><path d="M8 11l5 5"/></svg>';
  var NOTEBOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9.5 7.5h6"/><path d="M9.5 11.5h6"/></svg>';
  var BOOKMARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>';
  var COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';

  // 触屏设备（手机/平板）：提示文案和交互方式要区别对待，
  // 因为那里没有 Shift 键，也没有 hover。
  var IS_TOUCH = (function () {
    try {
      return ("ontouchstart" in window) ||
             (navigator.maxTouchPoints > 0) ||
             window.matchMedia("(pointer: coarse)").matches;
    } catch (e) { return false; }
  })();

  var CSS = [
    /* ---- 悬浮球 ---- */
    ".aiw-ball{position:fixed;right:20px;bottom:20px;width:58px;height:58px;border-radius:50%;",
    "background:linear-gradient(135deg," + ACCENT + "," + ACCENT2 + ");border:none;cursor:pointer;padding:0;",
    "box-shadow:0 8px 24px rgba(91,108,255,.45),0 2px 6px rgba(91,108,255,.3);z-index:9000;",
    "display:flex;align-items:center;justify-content:center;transition:transform .18s,box-shadow .18s}",
    ".aiw-ball:hover{transform:scale(1.07) translateY(-2px);box-shadow:0 12px 30px rgba(91,108,255,.55)}",
    ".aiw-ball:active{transform:scale(.96)}",
    ".aiw-ball .rb{width:34px;height:34px;display:block}",
    ".aiw-ball::before{content:\"\";position:absolute;inset:-5px;border-radius:50%;",
    "border:2px solid rgba(91,108,255,.35);animation:aiwpulse 2.4s ease-out infinite;pointer-events:none}",
    "@keyframes aiwpulse{0%{transform:scale(.85);opacity:1}70%{transform:scale(1.35);opacity:0}100%{opacity:0}}",
    ".aiw-badge{position:absolute;right:-2px;bottom:-2px;width:20px;height:20px;border-radius:50%;",
    "background:linear-gradient(135deg,#22c1dc,#3b82f6);color:#fff;font-size:10.5px;font-weight:700;",
    "display:flex;align-items:center;justify-content:center;letter-spacing:.5px;",
    "border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.25);font-family:Arial,sans-serif}",
    /* ---- 面板 ---- */
    ".aiw-panel{position:fixed;right:20px;bottom:92px;width:400px;max-width:calc(100vw - 24px);",
    "height:580px;max-height:calc(100vh - 120px);background:#fff;border-radius:18px;",
    "box-shadow:0 24px 70px rgba(20,30,80,.32),0 4px 14px rgba(20,30,80,.14);z-index:9001;",
    "display:flex;flex-direction:column;overflow:hidden;font-size:14px;color:#243044;",
    "transform-origin:100% 100%;animation:aiwin .22s cubic-bezier(.2,.9,.3,1.2)}",
    "@keyframes aiwin{from{transform:scale(.86) translateY(14px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}",
    ".aiw-head{display:flex;align-items:center;gap:10px;padding:13px 14px;flex:0 0 auto;",
    "background:linear-gradient(135deg," + ACCENT + "," + ACCENT2 + ");color:#fff;position:relative}",
    ".aiw-head::after{content:\"\";position:absolute;left:0;right:0;bottom:0;height:3px;",
    "background:linear-gradient(90deg,#22c1dc,#8b5cf6,#5b6cff);opacity:.85}",
    ".aiw-ava{width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,.18);",
    "display:flex;align-items:center;justify-content:center;flex:0 0 auto}",
    ".aiw-ava svg{width:24px;height:24px}",
    ".aiw-tt{flex:1;min-width:0}",
    ".aiw-tt b{display:block;font-size:15px;letter-spacing:.3px}",
    ".aiw-tt i{display:block;font-style:normal;font-size:11px;opacity:.85;margin-top:1px;",
    "display:flex;align-items:center;gap:4px}",
    ".aiw-dot{width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 3px rgba(74,222,128,.25);flex:0 0 auto}",
    ".aiw-dot.off{background:#fbbf24;box-shadow:0 0 0 3px rgba(251,191,36,.25)}",
    ".aiw-hbtn{width:30px;height:30px;border-radius:8px;border:none;cursor:pointer;flex:0 0 auto;",
    "background:rgba(255,255,255,.16);color:#fff;display:flex;align-items:center;justify-content:center;",
    "transition:background .15s;position:relative}",
    ".aiw-nb{position:absolute;top:-4px;right:-5px;min-width:16px;height:16px;border-radius:8px;",
    "background:#ef4444;color:#fff;font-size:10px;font-weight:700;line-height:16px;text-align:center;",
    "padding:0 4px;display:none;box-shadow:0 1px 3px rgba(0,0,0,.3)}",
    ".aiw-nb.on{display:block}",
    ".aiw-link{color:" + ACCENT + ";cursor:pointer;text-decoration:underline}",
    ".aiw-hbtn:hover{background:rgba(255,255,255,.32)}",
    ".aiw-hbtn svg{width:16px;height:16px}",
    /* ---- 聊天 ---- */
    ".aiw-view{flex:1;display:flex;flex-direction:column;min-height:0}",
    ".aiw-body{flex:1;overflow-y:auto;padding:16px 14px;background:linear-gradient(180deg,#f7f8fd,#f2f4fb)}",
    ".aiw-body::-webkit-scrollbar{width:6px}",
    ".aiw-body::-webkit-scrollbar-thumb{background:#ccd3e8;border-radius:3px}",
    ".aiw-row{display:flex;gap:8px;margin:0 0 14px;align-items:flex-end}",
    ".aiw-row.u{flex-direction:row-reverse}",
    ".aiw-mava{width:26px;height:26px;border-radius:8px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;",
    "background:linear-gradient(135deg," + ACCENT + "," + ACCENT2 + ")}",
    ".aiw-mava svg{width:18px;height:18px}",
    ".aiw-msg{max-width:78%;padding:10px 13px;border-radius:14px;line-height:1.65;font-size:13.5px;",
    "word-break:break-word;white-space:pre-wrap}",
    ".aiw-row.b .aiw-msg{background:#fff;border:1px solid #e6eaf5;border-bottom-left-radius:4px;",
    "box-shadow:0 1px 4px rgba(30,50,120,.06)}",
    ".aiw-row.u .aiw-msg{background:linear-gradient(135deg," + ACCENT + "," + ACCENT2 + ");color:#fff;",
    "border-bottom-right-radius:4px;box-shadow:0 3px 10px rgba(91,108,255,.3)}",
    ".aiw-msg.err{background:#fef2f2!important;color:#c2453e;border:1px solid #f5cbc6!important}",
    ".aiw-acts{display:flex;gap:14px;margin:-9px 0 13px 34px}",
    ".aiw-acts button{background:none;border:none;color:#98a1b8;font-size:11.5px;cursor:pointer;",
    "padding:0;display:flex;align-items:center;gap:4px;font-family:inherit;transition:color .15s}",
    ".aiw-acts button:hover{color:" + ACCENT + "}",
    ".aiw-acts button:disabled{color:#22c55e;cursor:default}",
    ".aiw-acts button.fail{color:#c2453e}",
    ".aiw-acts svg{width:12px;height:12px}",
    /* ---- Markdown 渲染样式 ---- */
    ".aiw-msg .aiw-p{margin:0 0 6px;line-height:1.65}",
    ".aiw-msg .aiw-p:last-child{margin-bottom:0}",
    ".aiw-msg .aiw-h{font-weight:700;font-size:13.5px;margin:8px 0 4px;line-height:1.5}",
    ".aiw-msg ul,.aiw-msg ol{margin:4px 0 8px;padding-left:20px}",
    ".aiw-msg ul:last-child,.aiw-msg ol:last-child{margin-bottom:0}",
    ".aiw-msg li{margin:2px 0;line-height:1.6}",
    ".aiw-msg code{background:#eef1fa;border-radius:4px;padding:1px 5px;font-size:12px;",
    "font-family:Consolas,Menlo,monospace}",
    ".aiw-msg pre{background:#eef1fa;border:1px solid #e0e5f4;border-radius:8px;padding:8px 11px;",
    "overflow-x:auto;margin:6px 0}",
    ".aiw-msg pre:last-child{margin-bottom:0}",
    ".aiw-msg pre code{background:none;border:none;padding:0;font-size:12px;line-height:1.55}",
    ".aiw-msg a{color:inherit;text-decoration:underline}",
    ".aiw-math{white-space:nowrap}",
    ".aiw-msg sub,.aiw-msg sup{font-size:.72em}",
    /* AI 回复里的 markdown 表格 */
    ".aiw-msg .aiw-twrap{overflow-x:auto;margin:8px 0}",
    ".aiw-msg .aiw-tb{border-collapse:collapse;font-size:12.5px;min-width:100%}",
    ".aiw-msg .aiw-tb th,.aiw-msg .aiw-tb td{border:1px solid #dde3f0;padding:5px 9px;text-align:left;line-height:1.5}",
    ".aiw-msg .aiw-tb th{background:#f0f3fb;font-weight:700}",
    ".aiw-msg .aiw-tb tbody tr:nth-child(even){background:#fafbfe}",
    ".aiw-msg .aiw-twrap:last-child{margin-bottom:0}",
    /* 全站划词浮窗：选中文字后弹出简单/工作两个模式入口 */
    ".aiw-selbar{position:fixed;z-index:9002;display:none;align-items:center;gap:7px;padding:7px 10px;background:#fff;border:1px solid #dde3f0;border-radius:12px;box-shadow:0 6px 24px rgba(20,30,80,.18)}",
    ".aiw-selbar.show{display:flex;animation:aiwin .18s ease}",
    ".aiw-selb-t{font-size:12px;color:#8a93a8;font-weight:600;letter-spacing:.3px}",
    ".aiw-selbtn{display:inline-flex;align-items:center;gap:4px;border:1.5px solid #d4daea;background:#fff;border-radius:9px;padding:5px 11px;font-size:12.5px;font-weight:600;color:#3d4d5f;cursor:pointer;font-family:inherit;transition:border-color .12s,color .12s,background .12s,transform .1s}",
    ".aiw-selbtn:hover{border-color:" + ACCENT + ";color:" + ACCENT + ";background:#f5f8ff}",
    ".aiw-selbtn:active{transform:scale(.96)}",
    "@media (max-width:640px){.aiw-selbtn{padding:6px 13px;font-size:13px}}",
    ".aiw-hint{color:#8a94ad;font-size:12.5px;text-align:center;line-height:1.7;padding:10px 8px}",
    ".aiw-hint b{color:" + ACCENT + "}",
    ".aiw-typing{display:inline-flex;gap:4px;align-items:center;padding:10px 14px;background:#fff;",
    "border:1px solid #e6eaf5;border-radius:14px;border-bottom-left-radius:4px}",
    ".aiw-typing s{width:6px;height:6px;border-radius:50%;background:#a5b0d0;display:block;",
    "animation:aiwb 1.2s infinite}",
    ".aiw-typing s:nth-child(2){animation-delay:.15s}.aiw-typing s:nth-child(3){animation-delay:.3s}",
    /* 等待态：跳动点 + 一句文字，让用户确认「已经发出去了，正在生成」 */
    ".aiw-wait{display:flex;align-items:center;gap:9px}",
    ".aiw-wait-t{font-size:12.5px;color:#7a8798}",
    "@keyframes aiwb{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}",
    /* ---- 输入区 ---- */
    ".aiw-foot{flex:0 0 auto;display:flex;flex-wrap:wrap;gap:9px;align-items:flex-end;padding:11px 13px;",
    "border-top:1px solid #e8ebf5;background:#fff;position:relative}",
    /* 输入框上方的拖动把手：整行宽、居中一根短横线，向上拖 = 加高。
       flex-basis:100% 让它独占一行，不挤占文本域和发送按钮。 */
    ".aiw-inph{flex:0 0 100%;height:11px;cursor:ns-resize;display:flex;",
    "align-items:center;justify-content:center;margin:-5px 0 1px}",
    ".aiw-inph::before{content:'';width:38px;height:3px;border-radius:2px;",
    "background:#d4daea;transition:background .15s}",
    ".aiw-inph:hover::before{background:" + ACCENT + "}",
    /* max-height 必须给足：用 JS 设的 px 高度若超过 CSS 上限会被截断。
       之前这里写 60%，而百分比是相对 .aiw-foot 这个「内容高度自适应」
       的容器算的，实际只有 100 多 px，拖也拖不高。给个足够大的固定上限，
       真正的上限由 JS 的 inputMaxH()（面板 60%）控制。 */
    ".aiw-foot textarea{flex:1;resize:none;height:76px;min-height:76px;max-height:520px;overflow-y:auto;border:1.5px solid #d4daea;border-radius:12px;",
    "padding:11px 13px;font-size:13.5px;font-family:inherit;line-height:1.5;outline:none;",
    "transition:border-color .15s,box-shadow .15s;background:#f8f9fd}",
    ".aiw-foot textarea:focus{border-color:" + ACCENT + ";background:#fff;",
    "box-shadow:0 0 0 3px rgba(91,108,255,.14)}",
    /* 发送按钮固定在右下角，不随输入框高度拉伸（align-items:flex-end 已让它贴底） */
    ".aiw-send{flex:0 0 auto;width:46px;height:46px;border:none;border-radius:12px;cursor:pointer;margin-bottom:1px;",
    "background:linear-gradient(135deg," + ACCENT + "," + ACCENT2 + ");color:#fff;",
    "display:flex;align-items:center;justify-content:center;transition:opacity .15s,transform .15s}",
    ".aiw-send svg{width:19px;height:19px}",
    ".aiw-send:hover{transform:translateY(-1px)}",
    ".aiw-send:disabled{opacity:.45;cursor:default;transform:none}",
    /* ---- 设置页 ---- */
    ".aiw-cfg{flex:1;overflow-y:auto;background:#f7f8fd;display:none;flex-direction:column}",
    ".aiw-cfg.on{display:flex}",
    ".aiw-cfg-h{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:12px 14px;background:#fff;",
    "border-bottom:1px solid #e8ebf5;font-size:14.5px;font-weight:700}",
    ".aiw-cfg-h button{width:28px;height:28px;border:1px solid #dde2f0;background:#fff;border-radius:8px;",
    "cursor:pointer;display:flex;align-items:center;justify-content:center;color:#5a657a}",
    ".aiw-cfg-h button svg{width:15px;height:15px}",
    ".aiw-cfg-b{flex:1;overflow-y:auto;padding:14px}",
    ".aiw-tip{background:#fffbe8;border:1px solid #ecdf9e;color:#8a6a1a;border-radius:10px;",
    "padding:10px 13px;font-size:12.5px;margin-bottom:12px;line-height:1.65}",
    ".aiw-cfg label{display:block;font-size:12px;color:#5a657a;margin:13px 0 5px;font-weight:600;letter-spacing:.3px}",
    ".aiw-cfg input,.aiw-cfg select{width:100%;box-sizing:border-box;font-size:13.5px;padding:9px 12px;",
    "border:1.5px solid #d4daea;border-radius:10px;font-family:inherit;outline:none;background:#fff;",
    "transition:border-color .15s,box-shadow .15s}",
    ".aiw-cfg input:focus,.aiw-cfg select:focus{border-color:" + ACCENT + ";",
    "box-shadow:0 0 0 3px rgba(91,108,255,.14)}",
    ".aiw-cfg .note{font-size:11.5px;color:#98a1b8;margin-top:4px;line-height:1.5}",
    ".aiw-btn{width:100%;border:none;border-radius:11px;padding:11px;font-size:14px;cursor:pointer;",
    "font-weight:600;margin-top:14px;transition:opacity .15s,transform .15s;",
    "display:flex;align-items:center;justify-content:center;gap:7px}",
    ".aiw-btn svg{width:15px;height:15px;flex:0 0 auto}",
    ".aiw-btn:hover{transform:translateY(-1px)}",
    ".aiw-btn:disabled{opacity:.5;cursor:default;transform:none}",
    ".aiw-btn.pri{background:linear-gradient(135deg," + ACCENT + "," + ACCENT2 + ");color:#fff}",
    ".aiw-btn.ghost{background:#fff;color:" + ACCENT + ";border:1.5px solid #c8cef5}",
    ".aiw-btn.danger{background:#fff;color:#d9534f;border:1.5px solid #f0c4c2}",
    ".aiw-frow{display:flex;gap:8px;margin-top:16px}",
    ".aiw-frow .aiw-btn{margin-top:0}",
    ".aiw-cfg-err{color:#c2453e;font-size:12.5px;margin-top:10px;min-height:17px;line-height:1.5}",
    ".aiw-cfg-ok{color:#16a34a;font-size:12.5px;margin-top:10px;min-height:17px}",
    ".aiw-mrow{display:flex;gap:7px;align-items:center}",
    ".aiw-mrow select{flex:1;min-width:0}",
    ".aiw-mrow .mini{flex:0 0 auto;width:38px;height:38px;border:1.5px solid #c8cef5;background:#fff;",
    "border-radius:10px;color:" + ACCENT + ";cursor:pointer;display:flex;align-items:center;justify-content:center}",
    ".aiw-mrow .mini svg{width:16px;height:16px}",
    ".aiw-mrow .mini:disabled{opacity:.45;cursor:default}",
    /* ---- 问答笔记页 ---- */
    ".aiw-notes{flex:1;overflow-y:auto;background:#f7f8fd;display:none;flex-direction:column}",
    ".aiw-notes.on{display:flex}",
    ".aiw-notes-h{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:12px 14px;background:#fff;",
    "border-bottom:1px solid #e8ebf5;font-size:14.5px;font-weight:700}",
    ".aiw-notes-h button{width:28px;height:28px;border:1px solid #dde2f0;background:#fff;border-radius:8px;",
    "cursor:pointer;display:flex;align-items:center;justify-content:center;color:#5a657a}",
    ".aiw-notes-h button svg{width:15px;height:15px}",
    ".aiw-notes-h .cnt{font-size:12px;font-weight:400;color:#98a1b8}",
    ".aiw-notes-b{flex:1;overflow-y:auto;padding:12px}",
    ".aiw-ni{background:#fff;border:1px solid #e6eaf5;border-radius:12px;padding:10px 12px;margin-bottom:10px;",
    "box-shadow:0 1px 3px rgba(30,50,120,.05)}",
    ".aiw-ni-meta{display:flex;align-items:center;gap:8px;font-size:11px;color:#98a1b8;margin-bottom:6px}",
    ".aiw-ni-meta a{color:" + ACCENT + ";text-decoration:none;font-weight:600}",
    ".aiw-ni-meta .sp{flex:1}",
    ".aiw-ni-meta button{background:none;border:none;color:#b6bdcf;cursor:pointer;padding:0;display:flex}",
    ".aiw-ni-meta button:hover{color:#c2453e}",
    ".aiw-ni-meta button svg{width:13px;height:13px}",
    ".aiw-ni-q{font-size:13px;font-weight:600;line-height:1.55;word-break:break-word;color:#2a3650}",
    ".aiw-ni-a{font-size:12.5px;color:#5a657a;line-height:1.65;margin-top:6px;white-space:pre-wrap;",
    "word-break:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;",
    "overflow:hidden;cursor:pointer}",
    ".aiw-ni-a.open{-webkit-line-clamp:unset;display:block}",
    ".aiw-ni-hint{color:#98a1b8;font-size:12px;text-align:center;padding:16px 10px;line-height:1.8}",
    /* ---- 课程页内嵌「本课 AI 问答」展开块 ---- */
    ".aiw-lsec{margin:20px 0 0;border:1px solid #dfe4ff;border-radius:14px;background:#fff;overflow:hidden}",
    ".aiw-ln-h{display:flex;align-items:center;gap:10px;padding:13px 18px;cursor:pointer;user-select:none;",
    "background:linear-gradient(135deg,#eef1ff,#f6efff);font-size:14px;font-weight:600;color:#3a4668}",
    ".aiw-ln-h:hover{background:linear-gradient(135deg,#e6eaff,#f0e6ff)}",
    ".aiw-ln-h .cnt{font-size:11.5px;font-weight:600;color:" + ACCENT + ";background:#e4e7ff;",
    "border-radius:10px;padding:2px 9px}",
    ".aiw-ln-h .sub{font-size:11px;font-weight:400;color:#98a1b8}",
    ".aiw-ln-h .arr{margin-left:auto;color:#8a94ad;transition:transform .2s;font-size:12px}",
    ".aiw-ln-h.open .arr{transform:rotate(180deg)}",
    ".aiw-ln-b{border-top:1px solid #e6eaf5;background:#fbfcff;padding:6px 18px;display:none}",
    ".aiw-ln-b.open{display:block}",
    ".aiw-lni{padding:12px 0;border-bottom:1px dashed #e3e8f5}",
    ".aiw-lni:last-child{border-bottom:none}",
    ".aiw-lni .m{font-size:11px;color:#98a1b8;margin-bottom:5px}",
    ".aiw-lni .q{font-size:13.5px;font-weight:600;color:#2a3650;line-height:1.6;word-break:break-word}",
    ".aiw-lni .a{font-size:13px;color:#4a5470;line-height:1.7;margin-top:6px;word-break:break-word}",
    ".aiw-lni .a p{margin:0 0 6px}",
    ".aiw-ln-empty{color:#98a1b8;font-size:12.5px;text-align:center;padding:16px 0}",
    /* ---- 常驻快捷入口栏（对话视图底部） ---- */
    ".aiw-quickbar{flex:0 0 auto;display:flex;gap:18px;padding:8px 14px;background:#f2f4fb;",
    "border-top:1px solid #e8ebf5;font-size:12px}",
    ".aiw-qb{color:#5a657a;cursor:pointer;display:flex;align-items:center;gap:4px;",
    "font-family:inherit;background:none;border:none;padding:0;font-size:12px}",
    ".aiw-qb:hover{color:" + ACCENT + "}",
    ".aiw-qb b{color:" + ACCENT + "}",
    ".aiw-flash{outline:3px solid " + ACCENT + " !important;outline-offset:2px;border-radius:6px}",
    /* ---- 拖拽调尺寸把手 ---- */
    ".aiw-rz{position:absolute;z-index:30}",
    ".aiw-rz-c{left:0;top:0;width:20px;height:20px;cursor:nwse-resize}",
    ".aiw-rz-c::after{content:\"\";position:absolute;left:5px;top:5px;width:9px;height:9px;",
    "border-left:3px solid #c9d0e6;border-top:3px solid #c9d0e6;border-top-left-radius:4px;",
    "transition:border-color .15s}",
    ".aiw-rz-c:hover::after{border-color:" + ACCENT + "}",
    ".aiw-rz-l{left:-2px;top:10px;bottom:10px;width:7px;cursor:ew-resize}",
    ".aiw-rz-t{top:-2px;left:24px;right:10px;height:7px;cursor:ns-resize}",
    /* ---- 手机：点开即全屏 ----
     * 手机上没有拖拽/缩放的余地，半屏浮窗既挡内容又不好操作，
     * 所以直接铺满视口。用 dvh 而不是 vh：手机浏览器地址栏收起/展开时
     * vh 不会变，会导致底部输入框被藏到屏幕外。
     * 顶部/底部再加 env(safe-area-inset-*) 避开刘海和手势条。 */
    "@media (max-width:720px){",
    ".aiw-panel{left:0;right:0;top:0;bottom:0;width:auto;height:auto;max-width:none;max-height:none;",
    "border-radius:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);",
    "height:100dvh;max-height:100dvh;transform-origin:50% 100%}",
    /* 全屏时不需要圆角和阴影，边框也去掉，避免出现一条缝 */
    ".aiw-panel{box-shadow:none}",
    /* 拖拽/缩放手柄一律隐藏：手机上靠全屏，不靠拖 */
    ".aiw-rz{display:none}",
    /* 头部略微收紧，给对话区多留空间 */
    ".aiw-head{padding:11px 12px}",
    "}",
    "@media (prefers-reduced-motion:reduce){.aiw-panel{animation:none}.aiw-ball::before{animation:none}}"
  ].join("");
  var st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);

  var HISTORY = [];                      // [{role, content}]
  var DIGEST = "";                       // 早期对话压缩摘要（上下文超长后由服务端生成）
  var HISTORY_LOADED = false;            // 是否已尝试从服务端加载本课历史
  var HISTORY_PROMISE = null;            // 历史加载中的 Promise（等它完成再追加新消息）
  /* 对话按「用户 + 每节课」隔离：课程页用 lesson id，其它页面用空串（全局会话） */
  var LESSON = (document.body.dataset && document.body.dataset.lesson &&
    document.body.dataset.lesson !== "home") ? document.body.dataset.lesson : "";
  var configured = null;                 // null=未知 true/false
  var cfgCache = null;

  /* ---------------- 悬浮球 ---------------- */
  var ball = document.createElement("button");
  ball.className = "aiw-ball";
  ball.type = "button";
  ball.title = "AI 助手";
  ball.innerHTML = '<span class="rb">' + ROBOT + "</span>" +
    '<span class="aiw-badge">AI</span>';
  document.body.appendChild(ball);

  var panel = null, bodyEl = null, inputEl = null, sendEl = null;
  /* 输入框里按内容自动长高的函数。提到闭包作用域是因为
   * saveSize（面板拖动结束）也要调它重新算高度。 */
  var autoGrow = null;
  var cfgEl = null, noteEl = null, statusDot = null, statusTxt = null;

  function esc(t) {
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function refreshStatus() {
    if (!statusDot) return;
    statusDot.classList.toggle("off", configured !== true);
    statusTxt.textContent = configured === true ? "在线" : "未配置";
  }

  /* 笔记数量角标 */
  function refreshBadge() {
    if (!panel) return;
    fetch("/api/ai/notes", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var n = (j.notes || []).length;
        var nb = panel.querySelector("#aiw-nb");
        if (nb) {
          nb.textContent = n > 99 ? "99+" : String(n);
          nb.classList.toggle("on", n > 0);
        }
        var qb = panel.querySelector("#aiw-qb-n");
        if (qb) qb.textContent = String(n);
      })
      .catch(function () {});
  }

  /* 跳到页面底部的课程笔记框并高亮 */
  function scrollToNote() {
    var box = document.getElementById("note-box");
    if (!box) return;
    if (panel) closePanel();
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    box.classList.add("aiw-flash");
    setTimeout(function () { box.classList.remove("aiw-flash"); }, 2500);
  }

  /* ---------------- 课程页内嵌「本课 AI 问答」展开块 ---------------- */
  function initLessonQa() {
    var lesson = (document.body && document.body.dataset && document.body.dataset.lesson) || "";
    if (!lesson) return;
    var notes = document.getElementById("notes");
    if (!notes || document.getElementById("aiw-lsec")) return;
    var sec = document.createElement("section");
    sec.className = "aiw-lsec";
    sec.id = "aiw-lsec";
    sec.innerHTML =
      '<div class="aiw-ln-h" id="aiw-ln-h">' +
        '<span>🤖 本课 AI 问答</span>' +
        '<span class="cnt" id="aiw-ln-cnt">…</span>' +
        '<span class="sub">点「保存为笔记」后存入本课 · 点击展开查看</span>' +
        '<span class="arr" id="aiw-ln-arr">▾</span>' +
      "</div>" +
      '<div class="aiw-ln-b" id="aiw-ln-b"></div>';
    notes.parentNode.insertBefore(sec, notes);
    sec.querySelector("#aiw-ln-h").addEventListener("click", function () {
      var b = sec.querySelector("#aiw-ln-b");
      var h = sec.querySelector("#aiw-ln-h");
      var open = b.classList.toggle("open");
      h.classList.toggle("open", open);
      if (open) loadLessonQa();
    });
    refreshLessonQa();
  }

  function refreshLessonQa() {
    var cnt = document.getElementById("aiw-ln-cnt");
    if (!cnt) return;
    var lesson = document.body.dataset.lesson || "";
    fetch("/api/ai/notes", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var items = (j.notes || []).filter(function (n) { return n.lesson === lesson; });
        cnt.textContent = items.length + " 条";
        var qb = panel && panel.querySelector("#aiw-qb-n");
        if (qb) qb.textContent = String((j.notes || []).length);
        var b = document.getElementById("aiw-ln-b");
        if (b && b.classList.contains("open")) renderLessonQa(items, b);
      })
      .catch(function () {
        cnt.textContent = "";
      });
  }

  function loadLessonQa() {
    var b = document.getElementById("aiw-ln-b");
    if (!b) return;
    b.innerHTML = '<div class="aiw-ln-empty">加载中…</div>';
    var lesson = document.body.dataset.lesson || "";
    fetch("/api/ai/notes", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var items = (j.notes || []).filter(function (n) { return n.lesson === lesson; });
        renderLessonQa(items, b);
      })
      .catch(function () {
        b.innerHTML = '<div class="aiw-ln-empty">加载失败，请稍后重试。</div>';
      });
  }

  function renderLessonQa(items, b) {
    if (!items.length) {
      b.innerHTML = '<div class="aiw-ln-empty">本课还没有 AI 问答记录。<br>在对话里提问后，点回答下方的「保存为笔记」就会存到这里。</div>';
      return;
    }
    b.innerHTML = items.map(function (n) {
      return '<div class="aiw-lni">' +
        '<div class="m">' + fmtTs(n.ts) + "</div>" +
        '<div class="q">Q：' + esc(n.question) + "</div>" +
        '<div class="a">A：' + mdToHtml(n.answer) + "</div></div>";
    }).join("");
  }

  function scrollToQa() {
    var sec = document.getElementById("aiw-lsec");
    if (!sec) { openNotes(); return; }
    if (panel) closePanel();
    var b = sec.querySelector("#aiw-ln-b");
    var h = sec.querySelector("#aiw-ln-h");
    if (b && !b.classList.contains("open")) {
      b.classList.add("open");
      h.classList.add("open");
      loadLessonQa();
    }
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
    h.classList.add("aiw-flash");
    setTimeout(function () { h.classList.remove("aiw-flash"); }, 2500);
  }

  function showChat() {
    if (cfgEl) cfgEl.classList.remove("on");
    if (noteEl) noteEl.classList.remove("on");
    panel.querySelector(".aiw-view").style.display = "";
  }

  function showCfg() {
    if (noteEl) noteEl.classList.remove("on");
    panel.querySelector(".aiw-view").style.display = "none";
    if (!cfgEl) cfgEl = buildCfg();
    cfgEl.classList.add("on");
  }

  function showNotes() {
    if (cfgEl) cfgEl.classList.remove("on");
    panel.querySelector(".aiw-view").style.display = "none";
    if (!noteEl) noteEl = buildNotes();
    noteEl.classList.add("on");
    renderNotes();
  }

  function openNotes() {
    if (!panel) openPanel();
    showNotes();
  }

  /* ---------------- 问答笔记页 ---------------- */
  function buildNotes() {
    var nv = document.createElement("div");
    nv.className = "aiw-notes";
    nv.innerHTML =
      '<div class="aiw-notes-h">' +
        '<button type="button" id="aiw-notes-back" title="返回对话">' + BACK + "</button> AI 问答笔记" +
        '<span class="cnt" id="aiw-notes-cnt"></span>' +
      "</div>" +
      '<div class="aiw-notes-b" id="aiw-notes-list"></div>';
    panel.appendChild(nv);
    nv.querySelector("#aiw-notes-back").addEventListener("click", showChat);
    return nv;
  }

  function fmtTs(ts) {
    var d = new Date(ts * 1000);
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return (d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function renderNotes() {
    var list = noteEl.querySelector("#aiw-notes-list");
    var cnt = noteEl.querySelector("#aiw-notes-cnt");
    list.innerHTML = '<div class="aiw-ni-hint">加载中…</div>';
    fetch("/api/ai/notes", { credentials: "same-origin" })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) {
          list.innerHTML = '<div class="aiw-ni-hint">' + esc(res.j.detail || "加载失败") + "</div>";
          return;
        }
        var notes = res.j.notes || [];
        cnt.textContent = notes.length ? "共 " + notes.length + " 条" : "";
        var nb = panel && panel.querySelector("#aiw-nb");
        if (nb) {
          nb.textContent = notes.length > 99 ? "99+" : String(notes.length);
          nb.classList.toggle("on", notes.length > 0);
        }
        if (!notes.length) {
          list.innerHTML = '<div class="aiw-ni-hint">还没有 AI 问答记录。<br>在对话里点 AI 回答下的「保存为笔记」，<br>课程页会同时写入该课笔记，这里保留全部归档。</div>';
          return;
        }
        list.innerHTML = notes.map(function (n) {
          var src = n.lesson
            ? '<a href="/lesson/' + esc(n.lesson) + '/" target="_blank" rel="noopener">' + esc(n.lesson) + "</a>"
            : "站内提问";
          return '<div class="aiw-ni" data-id="' + n.id + '">' +
            '<div class="aiw-ni-meta"><span>' + src + "</span><span>" + fmtTs(n.ts) + '</span><span class="sp"></span>' +
            '<button type="button" data-del="' + n.id + '" title="删除">' + TRASH + "</button></div>" +
            '<div class="aiw-ni-q">Q：' + esc(n.question) + "</div>" +
            '<div class="aiw-ni-a">A：' + mdToHtml(n.answer) + "</div></div>";
        }).join("");
        list.querySelectorAll(".aiw-ni-a").forEach(function (el) {
          el.addEventListener("click", function () { el.classList.toggle("open"); });
        });
        list.querySelectorAll("[data-del]").forEach(function (el) {
          el.addEventListener("click", function () { delNote(el.getAttribute("data-del")); });
        });
      })
      .catch(function () {
        list.innerHTML = '<div class="aiw-ni-hint">加载失败，请稍后重试。</div>';
      });
  }

  function delNote(id) {
    if (!window.confirm("确定删除这条问答笔记吗？")) return;
    fetch("/api/ai/notes/" + id, { method: "DELETE", credentials: "same-origin" })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok) renderNotes();
      })
      .catch(function () {});
  }

  /* ---------------- 面板骨架 ---------------- */
  var SIZE_KEY = "aiw.size";           // 记住用户拖出来的窗口尺寸
  var INPUT_KEY = "aiw.inph";          // 记住用户拖出来的输入框高度（像素）

  function clampW(w) { return Math.min(Math.max(320, w), window.innerWidth - 24); }
  function clampH(h) { return Math.min(Math.max(380, h), window.innerHeight - 110); }

  /* 输入框高度：默认值 = 面板高度 × 35%，再夹在 [76, 面板×60%] 之间。
   * 早期写死 46px，提问长一点就只能看到一两行。现在跟随面板尺寸按比例放大，
   * 用户把窗口拉高，输入框也跟着变高；用户单独拖过把手就以手拖值为准。 */
  var INPUT_RATIO = 0.35, INPUT_MIN = 76;
  function inputDefaultH() {
    var ph = panel ? (panel.offsetHeight || 0) : 0;
    if (!ph) return INPUT_MIN;
    return Math.max(INPUT_MIN, Math.round(ph * INPUT_RATIO));
  }
  function inputMaxH() {
    var ph = panel ? (panel.offsetHeight || 0) : 0;
    // 上限给到面板 60%，再大就把对话区压没了
    return ph ? Math.round(ph * 0.6) : 260;
  }
  function savedInputH() {
    try {
      var v = parseInt(localStorage.getItem(INPUT_KEY) || "", 10);
      return isNaN(v) ? 0 : v;
    } catch (e) { return 0; }
  }
  /* 把输入框高度应用上去。auto=true 时同时复位内联 height，
   * 交回 CSS 的 autoGrow（内容多时还能继续长）。 */
  function applyInputH(h) {
    if (!inputEl) return;
    var v = Math.min(Math.max(INPUT_MIN, h), inputMaxH());
    inputEl.style.height = v + "px";
  }

  function applySize() {
    try {
      var s = JSON.parse(localStorage.getItem(SIZE_KEY) || "null");
      if (s && s.w && s.h) {
        panel.style.width = clampW(s.w) + "px";
        panel.style.height = clampH(s.h) + "px";
      }
    } catch (e) {}
  }

  function saveSize() {
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify({ w: panel.offsetWidth, h: panel.offsetHeight }));
    } catch (e) {}
    /* 面板尺寸变了，用户没单独拖过输入框的话，输入框按新比例重算 */
    if (inputEl && !savedInputH()) {
      applyInputH(inputDefaultH());
      if (typeof autoGrow === "function") autoGrow();
    }
  }

  /* 左边缘 / 上边缘 / 左上角把手：向左上拖 = 放大（面板锚定右下角） */
  function addResize(p) {
    ["c", "l", "t"].forEach(function (k) {
      var h = document.createElement("div");
      h.className = "aiw-rz aiw-rz-" + k;
      if (k === "c") h.title = "拖拽调整窗口大小，双击恢复默认";
      p.appendChild(h);
      var startDrag = function (sx, sy) {
        var sw = p.offsetWidth, sh = p.offsetHeight, mode = k;
        document.body.style.userSelect = "none";
        p.style.transition = "none";
        function move(dx, dy) {
          if (mode !== "t") p.style.width = clampW(sw - dx) + "px";
          if (mode !== "l") p.style.height = clampH(sh - dy) + "px";
        }
        function end() {
          document.removeEventListener("mousemove", mm);
          document.removeEventListener("mouseup", me);
          document.removeEventListener("touchmove", tm);
          document.removeEventListener("touchend", te);
          document.body.style.userSelect = "";
          p.style.transition = "";
          saveSize();
        }
        function mm(e) { move(e.clientX - sx, e.clientY - sy); }
        function me() { end(); }
        function tm(e) {
          var t = e.touches[0];
          move(t.clientX - sx, t.clientY - sy);
          e.preventDefault();
        }
        function te() { end(); }
        document.addEventListener("mousemove", mm);
        document.addEventListener("mouseup", me);
        document.addEventListener("touchmove", tm, { passive: false });
        document.addEventListener("touchend", te);
      };
      h.addEventListener("mousedown", function (e) {
        if (e.button !== 0) return;
        e.preventDefault();
        startDrag(e.clientX, e.clientY);
      });
      h.addEventListener("touchstart", function (e) {
        var t = e.touches[0];
        startDrag(t.clientX, t.clientY);
      });
      if (k === "c") {
        h.addEventListener("dblclick", function () {
          p.style.width = "";
          p.style.height = "";
          try { localStorage.removeItem(SIZE_KEY); } catch (e) {}
        });
      }
    });
  }

  function openPanel() {
    if (panel) return;
    panel = document.createElement("div");
    panel.className = "aiw-panel";
    panel.innerHTML =
      '<div class="aiw-head">' +
        '<div class="aiw-ava">' + ROBOT + "</div>" +
        '<div class="aiw-tt"><b>AI 助手</b><i><span class="aiw-dot" id="aiw-dot"></span><span id="aiw-dot-t">…</span></i></div>' +
        '<button class="aiw-hbtn" type="button" data-act="cfg" title="AI 设置">' + GEAR + "</button>" +
        '<button class="aiw-hbtn" type="button" data-act="notes" title="问答笔记">' + NOTEBOOK +
        '<span class="aiw-nb" id="aiw-nb">0</span></button>' +
        '<button class="aiw-hbtn" type="button" data-act="clear" title="清空会话">' + ERASER + "</button>" +
        '<button class="aiw-hbtn" type="button" data-act="close" title="收起">' + MINUS + "</button>" +
      "</div>" +
      '<div class="aiw-view">' +
        '<div class="aiw-body" id="aiw-body"></div>' +
        '<div class="aiw-quickbar">' +
          '<button class="aiw-qb" type="button" data-qb="notes">📒 问答笔记 <b id="aiw-qb-n">0</b> 条</button>' +
          (document.body.dataset && document.body.dataset.lesson
            ? '<button class="aiw-qb" type="button" data-qb="qa">🤖 本课 AI 问答</button>' +
              '<button class="aiw-qb" type="button" data-qb="note">📝 课程笔记</button>' : "") +
        "</div>" +
        '<div class="aiw-foot"><div class="aiw-inph" id="aiw-inph" title="拖拽调整输入框高度，双击恢复默认"></div><textarea id="aiw-input" placeholder="' +
          (IS_TOUCH ? "输入问题，点右侧按钮发送"
                    : "输入问题，Enter 发送；Shift+Enter 换行") + '"></textarea>' +
        '<button class="aiw-send" id="aiw-send" type="button" title="发送">' + SEND + "</button></div>" +
      "</div>";
    document.body.appendChild(panel);
    applySize();
    addResize(panel);
    bodyEl = panel.querySelector("#aiw-body");
    inputEl = panel.querySelector("#aiw-input");
    sendEl = panel.querySelector("#aiw-send");
    /* 手机全屏后输入框贴在底部，软键盘弹出会把它盖住。
     * 聚焦时主动滚一下，并跟随 visualViewport 的变化（键盘高度会改变它），
     * 保证输入框和最后一条回复始终可见。桌面端不受影响：那里没有软键盘，
     * visualViewport 高度等于窗口高度，这段逻辑等于空转。 */
    if (inputEl) {
      inputEl.addEventListener("focus", function () {
        setTimeout(function () {
          try { inputEl.scrollIntoView({ block: "nearest" }); } catch (e) {}
          if (bodyEl) bodyEl.scrollTop = bodyEl.scrollHeight;
        }, 260);                       // 等键盘动画结束再定位
      });
    }
    if (window.visualViewport) {
      var vvFix = function () {
        // 键盘弹起时可视高度变小；用差值把面板底部垫起来
        var gap = Math.max(0, window.innerHeight - window.visualViewport.height
                              - window.visualViewport.offsetTop);
        panel.style.paddingBottom = gap ? gap + "px" : "";
        if (bodyEl) bodyEl.scrollTop = bodyEl.scrollHeight;
      };
      window.visualViewport.addEventListener("resize", vvFix);
      window.visualViewport.addEventListener("scroll", vvFix);
    }
    statusDot = panel.querySelector("#aiw-dot");
    statusTxt = panel.querySelector("#aiw-dot-t");
    refreshStatus();
    panel.querySelector('[data-act="close"]').addEventListener("click", closePanel);
    panel.querySelector('[data-act="cfg"]').addEventListener("click", function () { openConfig(); });
    panel.querySelector('[data-act="notes"]').addEventListener("click", function () { openNotes(); });
    panel.querySelectorAll("[data-qb]").forEach(function (el) {
      el.addEventListener("click", function () {
        var k = el.getAttribute("data-qb");
        if (k === "notes") openNotes();
        else if (k === "qa") scrollToQa();
        else scrollToNote();
      });
    });
    panel.querySelector('[data-act="clear"]').addEventListener("click", function () {
      if (!window.confirm(LESSON ? "清空本节课的对话记录？\n（问答笔记里已保存的内容不受影响）" : "清空当前对话？")) return;
      HISTORY = [];
      DIGEST = "";
      bodyEl.innerHTML = '<div class="aiw-hint">会话已清空。</div>';
      fetch("/api/ai/chat/history?lesson=" + encodeURIComponent(LESSON), {
        method: "DELETE", credentials: "same-origin",
      }).catch(function () {});
    });
    sendEl.addEventListener("click", send);
    /* 输入快捷键：Enter 直接发送，Shift+Enter 换行（多行提问），
     * Ctrl/⌘+Enter 同样发送。改回通用聊天习惯（2026-12-08 用户要求）。 */
    inputEl.addEventListener("keydown", function (e) {
      /* Enter 直接发送；Shift+Enter 保留原生换行（多行提问用）。
       * Ctrl/⌘+Enter 也走发送，与 Enter 行为一致。 */
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });
    /* 输入框随内容长高（上限见 inputMaxH，超过后内部滚动）。
     * 换行不再触发发送，用户会连着敲好几行；固定高度会把前几行顶到
     * 看不见的地方，边写边回看很别扭。
     * 用 scrollHeight 反推：先复位成 auto，否则删字时高度收不回去。 */
    autoGrow = function () {
      inputEl.style.height = "auto";
      var need = inputEl.scrollHeight;
      var h = Math.max(need, savedInputH() || inputDefaultH());
      inputEl.style.height = Math.min(h, inputMaxH()) + "px";
    };
    inputEl.addEventListener("input", autoGrow);
    /* 打开面板时按比例给个初始高度（用户手拖过就用记住的值） */
    applyInputH(savedInputH() || inputDefaultH());

    /* 拖动输入框上方把手调整高度：向上拖 = 加高。
     * 拖到值会存进 localStorage，下次打开沿用；双击恢复默认比例。 */
    var grip = panel.querySelector("#aiw-inph");
    if (grip) {
      var dragInput = function (startY) {
        var h0 = inputEl.offsetHeight;
        document.body.style.userSelect = "none";
        var move = function (dy) {
          var v = Math.min(Math.max(INPUT_MIN, h0 - dy), inputMaxH());
          inputEl.style.height = v + "px";
        };
        var mm = function (e) { move(e.clientY - startY); };
        var tm = function (e) {
          move(e.touches[0].clientY - startY);
          e.preventDefault();
        };
        var end = function () {
          document.removeEventListener("mousemove", mm);
          document.removeEventListener("mouseup", me);
          document.removeEventListener("touchmove", tm);
          document.removeEventListener("touchend", te);
          document.body.style.userSelect = "";
          try {
            localStorage.setItem(INPUT_KEY, String(inputEl.offsetHeight));
          } catch (e) {}
          if (bodyEl) bodyEl.scrollTop = bodyEl.scrollHeight;
        };
        var me = end, te = end;
        document.addEventListener("mousemove", mm);
        document.addEventListener("mouseup", me);
        document.addEventListener("touchmove", tm, { passive: false });
        document.addEventListener("touchend", te);
      };
      grip.addEventListener("mousedown", function (e) {
        if (e.button !== 0) return;
        e.preventDefault();
        dragInput(e.clientY);
      });
      grip.addEventListener("touchstart", function (e) {
        dragInput(e.touches[0].clientY);
      }, { passive: false });
      grip.addEventListener("dblclick", function () {
        try { localStorage.removeItem(INPUT_KEY); } catch (e) {}
        applyInputH(inputDefaultH());
      });
    }
    /* 浏览器窗口缩放时，面板高度可能被 clampH 压小，输入框的
     * 「按比例」基准跟着变，这里同步重算一次（手拖过的保持不动）。 */
    if (!window.__aiwInpResize) {
      window.__aiwInpResize = function () {
        if (!inputEl || !panel || !panel.offsetHeight) return;
        if (savedInputH()) return;
        applyInputH(inputDefaultH());
      };
      window.addEventListener("resize", window.__aiwInpResize);
    }
    if (!HISTORY.length && !HISTORY_LOADED) {
      bodyEl.innerHTML = '<div class="aiw-hint">正在加载本课对话记录…</div>';
      // 存下这个 Promise：外部（如「AI 讲解」）要等历史渲染完再追加消息，
      // 否则刚插入的提问气泡会被 renderHistory() 的 innerHTML="" 清掉。
      HISTORY_PROMISE = loadHistory();
    } else if (!HISTORY.length) {
      showWelcome();
    } else {
      renderHistory();
    }
    inputEl.focus();
  }

  function showWelcome() {
    bodyEl.innerHTML = '<div class="aiw-hint">你好，我是 <b>AI 助手</b> 🤖<br>' +
      (LESSON
        ? "我会结合<b>本页课程内容</b>回答你的问题，对话会自动记住（下次进来还能接着聊）。"
        : "有任何 IC 后端的问题都可以问我。") +
      '<br>右上角 ⚙ 可随时配置你的大模型。</div>' +
      '<div class="aiw-hint"><span class="aiw-link" id="aiw-open-notes">📖 查看我的问答笔记</span></div>';
    var n = bodyEl.querySelector("#aiw-open-notes");
    if (n) n.addEventListener("click", openNotes);
    refreshBadge();
  }

  function renderHistory() {
    bodyEl.innerHTML = "";
    if (DIGEST) {
      var d = document.createElement("div");
      d.className = "aiw-hint";
      d.textContent = "（更早的对话已自动压缩为摘要，上下文仍然保留）";
      bodyEl.appendChild(d);
    }
    var lastQ = "";
    HISTORY.forEach(function (m) {
      if (m.role === "user") {
        lastQ = m.content;
        bubble("u", m.label || m.content);
      }
      else bubble("b", m.content, false, lastQ);
    });
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  /* 读取该用户在本课的对话历史 */
  function loadHistory() {
    HISTORY_LOADED = true;
    return fetch("/api/ai/chat/history?lesson=" + encodeURIComponent(LESSON), { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        HISTORY = (j && j.messages) || [];
        DIGEST = (j && j.digest) || "";
        if (!HISTORY.length) showWelcome(); else renderHistory();
      })
      .catch(function () {
        showWelcome();
      });
  }

  /* 保存对话到服务端（按用户 + 课程隔离；超长由服务端自动压缩） */
  function saveHistory() {
    if (!HISTORY.length) return;
    fetch("/api/ai/chat/history", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson: LESSON, messages: HISTORY }),
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.digest) DIGEST = j.digest;
      })
      .catch(function () {});
  }

  function closePanel() {
    if (panel) { panel.remove(); panel = null; cfgEl = null; noteEl = null; }
    statusDot = statusTxt = null;
  }

  ball.addEventListener("click", function () {
    if (panel) closePanel(); else openPanel();
  });

  /* ---------------- 点浮窗外部自动收起 ----------------
   * 行为与点「缩小」按钮一致（都是 closePanel），区别只是触发方式。
   *
   * 为什么用 pointerdown 而不是 click：
   *   click 在「按下在面板内、松开在面板外」时也会触发 —— 用户只是在
   *   面板里拖选一段文字，松手到外面就会把面板关掉，体验很差。
   *   pointerdown 只在真正按下时判断，拖选不会误关。
   *
   * 排除范围：
   *   - 面板自身及其内部（panel.contains）
   *   - 悬浮球（点它是「关/开」切换，已有自己的处理）
   *   - 触屏键盘弹出时可能产生的空白点击（用 isTrusted 过滤合成事件）
   */
  document.addEventListener("pointerdown", function (e) {
    if (!panel) return;
    if (!e.isTrusted) return;
    var t = e.target;
    if (panel.contains(t) || ball.contains(t)) return;
    // 「AI 讲解」按钮要排除：它是 pointerdown 之后才在 click 里开面板。
    // 不排除的话会先收起再打开，出现「闪一下」。
    if (t.closest && t.closest(".ch-ai-btn")) return;
    closePanel();
  }, true);

  /* ---------------- 气泡与发送 ---------------- */
  /* 把 AI 问答追加写入当前课程的「课程笔记」（笔记按登录账号存储） */
  function appendLessonNote(lesson, q, a) {
    return fetch("/api/notes/" + encodeURIComponent(lesson), { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (d) { return (d && d.body) || ""; })
      .catch(function () { return ""; })
      .then(function (body) {
        var d = new Date();
        var p = function (n) { return (n < 10 ? "0" : "") + n; };
        var stamp = (d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
        var nb = (body ? body.replace(/\s+$/, "") : "") +
          "\n\n—— AI 问答 · " + stamp + "\n【问】" + q + "\n【答】" + a + "\n";
        return fetch("/api/notes", {
          method: "PUT",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lesson: lesson, body: nb })
        }).then(function (r) {
          if (!r.ok) return false;
          try { localStorage.setItem("icl.note." + lesson, nb); } catch (e) {}
          /* 页面底部笔记框若是打开状态，实时同步 */
          var box = document.getElementById("note-box");
          if (box) box.value = nb;
          var st = document.getElementById("note-state");
          if (st) st.textContent = "AI 问答已写入课程笔记";
          return true;
        }).catch(function () { return false; });
      });
  }

  /* AI 回答下方的小操作条：复制 / 保存为笔记 */
  function addActs(row, q, a) {
    var lesson = (document.body.dataset && document.body.dataset.lesson) || "";
    var acts = document.createElement("div");
    acts.className = "aiw-acts";
    acts.innerHTML =
      '<button type="button" data-act="copy">' + COPY + " 复制</button>" +
      '<button type="button" data-act="save">' + BOOKMARK + " 保存为笔记</button>";
    row.parentNode.insertBefore(acts, row.nextSibling);
    var copyBtn = acts.querySelector('[data-act="copy"]');
    var saveBtn = acts.querySelector('[data-act="save"]');
    copyBtn.addEventListener("click", function () {
      var text = "问：" + q + "\n\n答：" + a + "\n\n—— 来自 ic.feice.net AI 助手";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          copyBtn.innerHTML = COPY + " 已复制";
          setTimeout(function () { copyBtn.innerHTML = COPY + " 复制"; }, 1800);
        }).catch(function () {});
      }
    });
    saveBtn.addEventListener("click", function () {
      saveBtn.disabled = true;
      saveBtn.innerHTML = BOOKMARK + " 保存中…";
      /* 归档（跨课程可查）+ 课程页同时写入本课「课程笔记」 */
      var archP = fetch("/api/ai/notes", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, answer: a, lesson: lesson }),
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
      var noteP = lesson ? appendLessonNote(lesson, q, a) : Promise.resolve(null);
      Promise.all([archP, noteP])
        .then(function (rs) {
          var archOk = rs[0] === true;
          var noteOk = rs[1] === null || rs[1] === true;
          if (archOk && noteOk) {
            saveBtn.innerHTML = BOOKMARK + (lesson ? " 已存入课程笔记" : " 已保存");
            var hint = document.createElement("div");
            hint.className = "aiw-hint";
            hint.innerHTML = lesson
              ? '✅ 已保存到本课「笔记」——<span class="aiw-link" data-goto-note>点这里查看</span>（页面底部），顶部 📖 可看全部归档'
              : '✅ 已保存到问答笔记（顶部 📖 查看）；在课程页保存会同时写入该课笔记';
            bodyEl.appendChild(hint);
            bodyEl.scrollTop = bodyEl.scrollHeight;
            var g = hint.querySelector("[data-goto-note]");
            if (g) g.addEventListener("click", scrollToNote);
            refreshBadge();
            refreshLessonQa();
          } else {
            failSave();
          }
        })
        .catch(failSave);
      function failSave() {
        saveBtn.disabled = false;
        saveBtn.classList.add("fail");
        saveBtn.innerHTML = BOOKMARK + " 保存失败";
        setTimeout(function () {
          saveBtn.classList.remove("fail");
          saveBtn.disabled = false;
          saveBtn.innerHTML = BOOKMARK + " 保存为笔记";
        }, 2200);
      }
    });
  }

  /* ---------------- 轻量 Markdown 渲染（安全：先转义再生成标签） ---------------- */
  /* LaTeX 命令 → 符号/文本 对照表（覆盖常见数学符号、箭头、希腊字母、函数名） */
  var LATEX_SYM = {
    /* 箭头 */
    rightarrow: "→", longrightarrow: "→", to: "→", leftarrow: "←", longleftarrow: "←",
    leftrightarrow: "↔", longleftrightarrow: "↔", Rightarrow: "⇒", longRightarrow: "⇒",
    Leftarrow: "⇐", Longleftarrow: "⇐", Leftrightarrow: "⇔", Longleftrightarrow: "⇔",
    mapsto: "↦", uparrow: "↑", downarrow: "↓", nearrow: "↗", searrow: "↘",
    /* 二元运算与关系 */
    div: "÷", times: "×", cdot: "·", ast: "∗", star: "★", circ: "∘", bullet: "•",
    pm: "±", mp: "∓", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠",
    approx: "≈", sim: "∼", simeq: "≃", equiv: "≡", propto: "∝", cong: "≅",
    ll: "≪", gg: "≫", asymp: "≍",
    /* 集合与逻辑 */
    in: "∈", notin: "∉", ni: "∋", subset: "⊂", subseteq: "⊆", supset: "⊃", supseteq: "⊇",
    cup: "∪", cap: "∩", emptyset: "∅", varnothing: "∅", forall: "∀", exists: "∃",
    nexists: "∄", neg: "¬", lnot: "¬", land: "∧", lor: "∨",
    /* 其它数学符号 */
    infty: "∞", partial: "∂", nabla: "∇", sum: "Σ", prod: "∏", coprod: "∐", int: "∫",
    oint: "∮", surd: "√", perp: "⊥", parallel: "∥", angle: "∠", triangle: "△",
    square: "□", langle: "⟨", rangle: "⟩", lbrace: "{", rbrace: "}", lbrack: "[", rbrack: "]",
    cdots: "⋯", ldots: "…", dots: "…", vdots: "⋮", ddots: "⋱", dotsb: "…", dotsc: "…",
    prime: "′", degree: "°", ell: "ℓ", hbar: "ℏ", aleph: "ℵ", wp: "℘", Re: "ℜ", Im: "ℑ",
    quad: " ", qquad: "  ", displaystyle: "", limits: "", nolimits: "",
    /* 希腊字母 */
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε",
    zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ",
    lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ",
    varsigma: "ς", tau: "τ", upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ",
    psi: "ψ", omega: "ω", digamma: "ϝ",
    Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π",
    Sigma: "Σ", Upsilon: "Υ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
    /* 函数名（去反斜杠即为正体写法） */
    log: "log", ln: "ln", lg: "lg", exp: "exp", sin: "sin", cos: "cos", tan: "tan",
    cot: "cot", sec: "sec", csc: "csc", arcsin: "arcsin", arccos: "arccos",
    arctan: "arctan", sinh: "sinh", cosh: "cosh", tanh: "tanh", max: "max",
    min: "min", sup: "sup", inf: "inf", lim: "lim", det: "det", gcd: "gcd",
    dim: "dim", ker: "ker", deg: "deg", hom: "Hom"
  };

  /* LaTeX → 可读文本：带参数命令 → 括注/加粗，裸命令查表，未知命令去反斜杠 */
  function latexCmds(t) {
    var rep = [
      /* 字体/强调命令 */
      [/\\mathbf\s*\{([^{}]*)\}/g, "<b>$1</b>"],
      [/\\boldsymbol\s*\{([^{}]*)\}/g, "<b>$1</b>"],
      [/\\bm\s*\{([^{}]*)\}/g, "<b>$1</b>"],
      [/\\mathbb\s*\{([^{}]*)\}/g, "$1"],
      [/\\mathcal\s*\{([^{}]*)\}/g, "$1"],
      [/\\mathfrak\s*\{([^{}]*)\}/g, "$1"],
      [/\\mathit\s*\{([^{}]*)\}/g, "$1"],
      [/\\mathsf\s*\{([^{}]*)\}/g, "$1"],
      [/\\mathtt\s*\{([^{}]*)\}/g, "$1"],
      [/\\text\s*\{([^{}]*)\}/g, "$1"],
      [/\\textrm\s*\{([^{}]*)\}/g, "$1"],
      [/\\textbf\s*\{([^{}]*)\}/g, "<b>$1</b>"],
      [/\\texttt\s*\{([^{}]*)\}/g, "$1"],
      [/\\mathrm\s*\{([^{}]*)\}/g, "$1"],
      /* 装饰符号（组合字符） */
      [/\\overline\s*\{([^{}]*)\}/g, "$1\u0305"],
      [/\\bar\s*\{([^{}]*)\}/g, "$1\u0304"],
      [/\\hat\s*\{([^{}]*)\}/g, "$1\u0302"],
      [/\\tilde\s*\{([^{}]*)\}/g, "$1\u0303"],
      [/\\widehat\s*\{([^{}]*)\}/g, "$1\u0302"],
      [/\\widetilde\s*\{([^{}]*)\}/g, "$1\u0303"],
      [/\\vec\s*\{([^{}]*)\}/g, "$1\u20D7"],
      [/\\dot\s*\{([^{}]*)\}/g, "$1\u0307"],
      [/\\ddot\s*\{([^{}]*)\}/g, "$1\u0308"],
      /* 根号与分式 */
      [/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, "√$1($2)"],
      [/\\sqrt\s*\{([^{}]*)\}/g, "√($1)"],
      [/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)"],
      [/\\dfrac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)"],
      [/\\tfrac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)"],
      [/\\tfrac|\\dfrac/g, ""],
      /* 上下标里的 °（度） */
      [/\^\{\\circ\}/g, "°"],
      [/\^\\circ\b/g, "°"],
      /* 定界符命令与空隙（负向断言防止吞掉 \rightarrow 等长命令的前缀） */
      [/\\left(?![A-Za-z])\s*/g, ""],
      [/\\right(?![A-Za-z])\s*/g, ""],
      [/\\[,;!]/g, " "],
      [/\\\{/g, "{"],
      [/\\\}/g, "}"],
      [/\\%/g, "%"], [/\\\$/g, "$"], [/\\#/g, "#"], [/\\_/g, "_"]
    ];
    rep.forEach(function (r) { t = t.replace(r[0], r[1]); });
    /* 裸命令查表；未知命令去掉反斜杠原样保留 */
    t = t.replace(/\\([A-Za-z]+)/g, function (m, name) {
      return LATEX_SYM.hasOwnProperty(name) ? LATEX_SYM[name] : name;
    });
    return t;
  }

  /* 符号与文本类 LaTeX 命令（可用于全局兜底） */
  function mdSym(t) {
    return latexCmds(t);
  }

  /* 数学片段：符号 + 上下标 + 残余花括号清理 */
  function mdTex(t) {
    /* 先把 _\text{xx} / ^\text{xx} 合并成 _{xx} / ^{xx}，避免括号丢失 */
    t = t.replace(/(_|\^)\s*(?:\\text|\\mathrm|\\mathbf)\{([^{}]+)\}/g, "$1{$2}");
    t = latexCmds(t);
    var rep = [
      [/_\{([^{}]+)\}/g, "<sub>$1</sub>"],
      [/_([A-Za-z0-9])\b/g, "<sub>$1</sub>"],
      [/\^\{([^{}]+)\}/g, "<sup>$1</sup>"],
      [/\^(-?[A-Za-z0-9]+)\b/g, "<sup>$1</sup>"]
    ];
    rep.forEach(function (r) { t = t.replace(r[0], r[1]); });
    /* 数学片段内残余的花括号清理 */
    t = t.replace(/[{}]/g, "");
    return t;
  }

  function mdInline(s) {
    return s
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }

  function mdToHtml(src) {
    var s = String(src).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    var codes = [], inls = [];
    s = s.replace(/```[a-zA-Z0-9_+-]*\r?\n?([\s\S]*?)```/g, function (m, c) {
      codes.push(c.replace(/\n$/, ""));
      return "\u0000C" + (codes.length - 1) + "\u0000";
    });
    s = s.replace(/`([^`\n]+)`/g, function (m, c) {
      inls.push(c);
      return "\u0000I" + (inls.length - 1) + "\u0000";
    });
    /* 数学：$...$ 与 \( ... \) 先按行内公式转换 */
    s = s.replace(/\$\$([^$]+)\$\$/g, "\u0000M$1\u0000M");   // 块级公式先按行内处理
    s = s.replace(/\u0000M([^M]+)\u0000M/g, function (m, t) { return mdTex(t); });
    s = s.replace(/\$([^$\n]+)\$/g, function (m, t) { return mdTex(t); });
    s = s.replace(/\\\((.+?)\\\)/g, function (m, t) { return mdTex(t); });
    /* 兜底：未包 $ 的裸 LaTeX 命令也转换（不含上下标，避免误伤正文下划线） */
    s = mdSym(s);
    /* 行内语法 */
    s = mdInline(s);
    /* 块级结构 */
    var out = [], list = null, buf = [];
    var tbl = null;   // 表格缓冲：{head:[...], rows:[[...],...]}
    function closeList() { if (list) { out.push("</" + list + ">"); list = null; } }
    function closeTable() {
      if (tbl) {
        if (tbl.rows.length) {
          var h = '<div class="aiw-twrap"><table class="aiw-tb"><thead><tr>' +
            tbl.head.map(function (c) { return "<th>" + c + "</th>"; }).join("") +
            "</tr></thead><tbody>" +
            tbl.rows.map(function (r) {
              return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
            }).join("") +
            "</tbody></table></div>";
          out.push(h);
        } else {
          /* 收集到的行不构成表格（没有后续数据行），按原文退回段落 */
          flushBuf();
          out.push('<div class="aiw-p">' + tbl.head.join("<br>") + "</div>");
        }
        tbl = null;
      }
    }
    function flushBuf() {
      if (buf.length) { out.push('<div class="aiw-p">' + buf.join("<br>") + "</div>"); buf = []; }
    }
    s.split(/\r?\n/).forEach(function (line) {
      var m;
      /* markdown 表格：| 开头的行，收集到缓冲；分隔行（---）确认表头 */
      var tline = line.trim();
      if (/^\|.*\|?$/.test(tline)) {
        flushBuf(); closeList();
        if (/^\|?[\s:|-]+$/.test(tline)) { return; }   // 表头分隔行，丢弃
        var cells = tline.replace(/^\|/, "").replace(/\|\s*$/, "")
          .split("|").map(function (c) { return mdInline(c.trim()); });
        if (!tbl) tbl = { head: cells, rows: [] };
        else tbl.rows.push(cells);
        return;
      }
      closeTable();
      if (/^\s*$/.test(line)) { flushBuf(); closeList(); return; }
      if ((m = line.match(/^\u0000C(\d+)\u0000\s*$/))) {
        flushBuf(); closeList();
        out.push("<pre><code>" + codes[+m[1]] + "</code></pre>");
        return;
      }
      if ((m = line.match(/^\s{0,3}#{1,4}\s+(.+?)\s*#*\s*$/))) {
        flushBuf(); closeList();
        out.push('<div class="aiw-h">' + m[1] + "</div>");
        return;
      }
      if ((m = line.match(/^\s*[-*•]\s+(.+)$/))) {
        flushBuf();
        if (list !== "ul") { closeList(); out.push("<ul>"); list = "ul"; }
        out.push("<li>" + m[1] + "</li>");
        return;
      }
      if ((m = line.match(/^\s*\d+[.)]\s+(.+)$/))) {
        flushBuf();
        if (list !== "ol") { closeList(); out.push("<ol>"); list = "ol"; }
        out.push("<li>" + m[1] + "</li>");
        return;
      }
      closeList();
      buf.push(line);
    });
    flushBuf(); closeList(); closeTable();
    var html = out.join("");
    /* 恢复代码占位 */
    html = html.replace(/\u0000I(\d+)\u0000/g, function (m, i) {
      return "<code>" + inls[+i] + "</code>";
    });
    html = html.replace(/\u0000C(\d+)\u0000/g, function (m, i) {
      return "<pre><code>" + codes[+i] + "</code></pre>";
    });
    return html;
  }

  function bubble(kind, text, isErr, q) {
    var row = document.createElement("div");
    row.className = "aiw-row " + kind;
    if (kind === "b") row.innerHTML = '<div class="aiw-mava">' + ROBOT + "</div>";
    var d = document.createElement("div");
    d.className = "aiw-msg" + (isErr ? " err" : "");
    if (kind === "b" && !isErr) d.innerHTML = mdToHtml(text);   // AI 回答渲染 Markdown
    else d.textContent = text;
    row.appendChild(d);
    bodyEl.appendChild(row);
    if (kind === "b" && !isErr && q) addActs(row, q, text);
    bodyEl.scrollTop = bodyEl.scrollHeight;
    return d;
  }

  function send() {
    var q = (inputEl.value || "").trim();
    if (!q) return;
    inputEl.value = "";
    /* 发完把高度收回基准值（手拖过就用记住的值，否则按面板比例算）。
       不能简单 height="" —— 那样会掉回 CSS 的 76px，把用户拖出来的
       高度也一并丢掉。 */
    applyInputH(savedInputH() || inputDefaultH());
    askText(q);
  }

  /* 把一条消息发出去（供输入框和「AI 讲解」按钮共用）。
   * silent=true 时不把这条 user 气泡显示出来——AI 讲解的提示词很长，
   * 直接铺满对话框会把讲解本身挤下去，只显示一个摘要更清爽。 */
  function askText(q, opts) {
    opts = opts || {};
    if (!q) return;
    if (configured === false) { openConfig("请先配置你自己的大模型接口，配置好就能提问了。"); return; }
    // label 是给界面看的短标题，content 才是真正发给模型的内容。
    // 两者分开存，否则历史重绘时会把几百字提示词铺满屏幕。
    var userLabel = opts.label || q;
    bubble("u", userLabel);
    HISTORY.push({ role: "user", content: q, label: userLabel });
    saveHistory();                     // 先落盘，刷新也不丢这次提问
    var tip = document.createElement("div");
    tip.className = "aiw-row b";
    // 只有三个跳动的点，用户不知道在等什么；补一句明确的进度说明。
    var waitTxt = opts.waiting || "正在生成回答";
    tip.innerHTML = '<div class="aiw-mava">' + ROBOT + "</div>" +
      '<div class="aiw-wait"><div class="aiw-typing"><s></s><s></s><s></s></div>' +
      '<span class="aiw-wait-t">' + esc(waitTxt) + '…</span></div>';
    bodyEl.appendChild(tip);
    bodyEl.scrollTop = bodyEl.scrollHeight;
    sendEl.disabled = true;
    fetch("/api/ai/chat/reply", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: HISTORY,
        lesson: LESSON || null,
        digest: DIGEST || null,
      }),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        tip.remove();
        sendEl.disabled = false;
        if (!res.ok) {
          var detail = res.j.detail || "请求失败";
          if (detail === "NO_AI_CONFIG") { configured = false; refreshStatus(); openConfig("请先配置你自己的大模型接口，配置好就能提问了。"); return; }
          bubble("b", "✗ " + detail, true);
          HISTORY.pop();               // 失败的这轮不进上下文
          return;
        }
        configured = true; refreshStatus();
        HISTORY.push({ role: "assistant", content: res.j.reply });
        bubble("b", res.j.reply, false, q);
        saveHistory();                 // 持久化（按用户 + 课程隔离，超长自动压缩）
      })
      .catch(function (ex) {
        tip.remove();
        sendEl.disabled = false;
        bubble("b", "✗ 网络异常：" + String(ex.message || ex).slice(0, 60), true);
      });
  }

  /* ---------------- 设置页 ---------------- */
  function openConfig(tipText) {
    if (!panel) openPanel();
    showCfg();
    var tipEl = cfgEl.querySelector("#aiw-cfg-tip");
    tipEl.textContent = tipText || "";
    tipEl.style.display = tipText ? "" : "none";
    var errEl = cfgEl.querySelector("#aiw-cfg-err");
    errEl.textContent = "";
    loadCfg();
  }

  function buildCfg() {
    var cfg = document.createElement("div");
    cfg.className = "aiw-cfg";
    cfg.innerHTML =
      '<div class="aiw-cfg-h">' +
        '<button type="button" id="aiw-cfg-back" title="返回对话">' + BACK + "</button> AI 设置" +
      "</div>" +
      '<div class="aiw-cfg-b">' +
        '<div class="aiw-tip" id="aiw-cfg-tip" style="display:none"></div>' +
        "<label>接口类型</label>" +
        '<select id="aiw-p">' +
          '<option value="openai">OpenAI 兼容（OpenAI / DeepSeek / 智谱 / 通义 / Kimi / 中转站等）</option>' +
          '<option value="anthropic">Anthropic Claude 官方接口</option>' +
        "</select>" +
        '<div class="note">主流厂商和自定义大模型都支持：填好地址和 Key 后点「获取模型列表」即可下拉选择。</div>' +
        "<label>接口地址 Base URL</label>" +
        '<input id="aiw-url" type="text" placeholder="例如 https://api.deepseek.com/v1" autocomplete="off" spellcheck="false">' +
        "<label>API Key</label>" +
        '<input id="aiw-key" type="password" placeholder="sk-..." autocomplete="new-password">' +
        '<div class="note">Key 只保存在本站服务器，不会暴露给浏览器之外的任何页面。</div>' +
        '<button class="aiw-btn ghost" id="aiw-fetch" type="button">↻ 获取模型列表</button>' +
        "<label>模型名称</label>" +
        '<div class="aiw-mrow">' +
          '<select id="aiw-model" disabled><option value="">请先获取模型列表</option></select>' +
          '<button class="mini" type="button" id="aiw-refetch" title="重新获取">' + REFRESH + "</button>" +
        "</div>" +
        '<div class="note">列表为空或接口不提供 /models？<a href="javascript:void(0)" id="aiw-manual">点此手动输入模型名</a></div>' +
        '<div class="aiw-cfg-err" id="aiw-cfg-err"></div>' +
        '<div class="aiw-frow">' +
          '<button class="aiw-btn pri" id="aiw-cfg-save" type="button">保存配置</button>' +
          '<button class="aiw-btn danger" id="aiw-cfg-del" type="button" style="display:none">' + TRASH + " 删除配置</button>" +
        "</div>" +
      "</div>";
    panel.appendChild(cfg);

    cfg.querySelector("#aiw-cfg-back").addEventListener("click", showChat);
    cfg.querySelector("#aiw-fetch").addEventListener("click", function () { fetchModels(cfg, false); });
    cfg.querySelector("#aiw-refetch").addEventListener("click", function () { fetchModels(cfg, false); });
    cfg.querySelector("#aiw-manual").addEventListener("click", function () { manualModel(cfg); });
    cfg.querySelector("#aiw-cfg-save").addEventListener("click", function () { saveCfg(cfg); });
    cfg.querySelector("#aiw-cfg-del").addEventListener("click", function () { delCfg(cfg); });
    cfg.querySelector("#aiw-p").addEventListener("change", function () {
      var p = cfgCache && cfgCache.providers && cfgCache.providers[cfg.querySelector("#aiw-p").value];
      if (p) {
        cfg.querySelector("#aiw-url").value = p.base;
        resetModels(cfg);
      }
    });
    return cfg;
  }

  function resetModels(cfg) {
    var sel = cfg.querySelector("#aiw-model");
    sel.innerHTML = '<option value="">请先获取模型列表</option>';
    sel.disabled = true;
  }

  /* 获取失败时降级为手动输入（select → input） */
  function manualModel(cfg) {
    var wrap = cfg.querySelector(".aiw-mrow");
    var sel = cfg.querySelector("#aiw-model");
    if (sel.tagName === "INPUT") return;
    var inp = document.createElement("input");
    inp.id = "aiw-model";
    inp.type = "text";
    inp.placeholder = "手动输入模型名，例如 deepseek-chat / gpt-4o-mini";
    inp.autocomplete = "off";
    inp.spellcheck = false;
    if (sel.value) inp.value = sel.value;
    sel.replaceWith(inp);
    var note = cfg.querySelector("#aiw-manual").parentNode;
    note.innerHTML = "已切换为手动输入模式。";
  }

  function fetchModels(cfg, silent) {
    var errEl = cfg.querySelector("#aiw-cfg-err");
    var btn = cfg.querySelector("#aiw-fetch");
    var sel = cfg.querySelector("#aiw-model");
    var url = cfg.querySelector("#aiw-url").value.trim();
    var key = cfg.querySelector("#aiw-key").value;
    if (!url) { errEl.textContent = "请先填写接口地址 Base URL"; return; }
    var cur = sel.value;
    btn.disabled = true;
    if (sel.tagName === "SELECT") sel.disabled = true;
    errEl.textContent = "正在获取模型列表…";
    fetch("/api/ai/models", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: cfg.querySelector("#aiw-p").value, base_url: url, api_key: key }),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) {
          errEl.textContent = res.j.detail || "获取失败";
          if (sel.tagName === "SELECT" && cur) sel.disabled = false;
          return;
        }
        errEl.textContent = "";
        var ids = res.j.models || [];
        if (sel.tagName !== "SELECT") {   // 之前手动输入过，换回下拉
          var ns = document.createElement("select");
          ns.id = "aiw-model";
          sel.replaceWith(ns);
          sel = ns;
          cfg.querySelector("#aiw-manual").parentNode.innerHTML =
            '列表为空或接口不提供 /models？<a href="javascript:void(0)" id="aiw-manual">点此手动输入模型名</a>';
          cfg.querySelector("#aiw-manual").addEventListener("click", function () { manualModel(cfg); });
        }
        sel.innerHTML = ids.map(function (m) {
          return '<option value="' + esc(m) + '">' + esc(m) + "</option>";
        }).join("");
        sel.disabled = false;
        if (cur && ids.indexOf(cur) >= 0) sel.value = cur;
        else if (cfgCache && cfgCache.model && ids.indexOf(cfgCache.model) >= 0) sel.value = cfgCache.model;
        errEl.textContent = "✓ 已获取 " + ids.length + " 个模型，请在下方选择";
      })
      .catch(function (ex) {
        btn.disabled = false;
        errEl.textContent = "获取失败：" + String(ex.message || ex).slice(0, 60);
      });
  }

  function loadCfg() {
    var cfg = cfgEl;
    if (!cfg) return;
    fetch("/api/ai/settings", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        cfgCache = s;
        if (s.provider) cfg.querySelector("#aiw-p").value = s.provider;
        if (s.base_url) cfg.querySelector("#aiw-url").value = s.base_url;
        if (s.api_key_masked) cfg.querySelector("#aiw-key").placeholder = "已保存（" + s.api_key_masked + "），留空表示不修改";
        var delBtn = cfg.querySelector("#aiw-cfg-del");
        delBtn.style.display = s.configured ? "" : "none";
        if (s.model) {
          var sel = cfg.querySelector("#aiw-model");
          if (sel.tagName === "SELECT") {
            sel.innerHTML = '<option value="' + esc(s.model) + '">' + esc(s.model) + "（当前）</option>";
            sel.disabled = false;
          } else if (!sel.value) {
            sel.value = s.model;
          }
        }
      })
      .catch(function () {});
  }

  function saveCfg(cfg) {
    var errEl = cfg.querySelector("#aiw-cfg-err");
    var modelEl = cfg.querySelector("#aiw-model");
    errEl.textContent = "";
    var payload = {
      provider: cfg.querySelector("#aiw-p").value,
      base_url: cfg.querySelector("#aiw-url").value.trim(),
      model: (modelEl.value || "").trim(),
      api_key: cfg.querySelector("#aiw-key").value,
    };
    if (!payload.model) { errEl.textContent = "请先获取模型列表并选择模型（或点下方手动输入）"; return; }
    fetch("/api/ai/settings", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { errEl.textContent = res.j.detail || "保存失败"; return; }
        configured = true; refreshStatus();
        cfgCache = null;
        showChat();
        bodyEl.innerHTML = '<div class="aiw-hint">✅ AI 配置已保存，现在可以提问了。</div>';
        inputEl.focus();
      })
      .catch(function (ex) { errEl.textContent = "保存失败：" + String(ex.message || ex).slice(0, 60); });
  }

  function delCfg(cfg) {
    var errEl = cfg.querySelector("#aiw-cfg-err");
    if (!window.confirm("确定删除当前 AI 配置吗？删除后需要重新配置才能提问。")) return;
    fetch("/api/ai/settings", { method: "DELETE", credentials: "same-origin" })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { errEl.textContent = res.j.detail || "删除失败"; return; }
        configured = false; refreshStatus();
        cfgCache = null;
        var url = cfg.querySelector("#aiw-url"), key = cfg.querySelector("#aiw-key");
        url.value = ""; key.value = "";
        key.placeholder = "sk-...";
        cfg.querySelector("#aiw-cfg-del").style.display = "none";
        resetModels(cfg);
        errEl.textContent = "✓ 配置已删除";
      })
      .catch(function (ex) { errEl.textContent = "删除失败：" + String(ex.message || ex).slice(0, 60); });
  }

  /* ---------------- 对外接口：AI 讲解 ----------------
   * 课程页每个小节的「AI 讲解」按钮会调用这里。
   * 两种模式：
   *   simple —— 小学生也能懂：把术语换成日常说法，多用比喻，避免缩写
   *   work   —— 工作场景：把这个知识点放回真实项目里，讲清什么时候用、
   *             用错了会怎样、同事会怎么问你
   * 直接把整理好的提示词发出去，用户不用自己再组织语言。 */
  // 提示词结构：一句主指令定调 + 一句最小约束防跑偏。
  //
  // 不再堆「要求 1/2/3/4/5/6」，那样模型会逐条对着填空，讲解读起来像表格；
  // 但完全不给约束也不行——只说「让小学生听懂」，模型常常只把术语换成
  // 大白话，仍然没有类比、没有例子。所以每条模式只保留两个约束：
  // 一个管「怎么讲」（讲法），一个管「别做什么」（边界）。
  var MODES = {
    simple: {
      label: "🧒 简单模式讲解",
      brief: "让小学生也能听懂",
      head: "简单模式讲解：",
      tail: " 让小学生也能听懂：多用生活里的类比，不要堆专业名词；" +
            "英文缩写第一次出现请先给中文全称。"
    },
    work: {
      label: "💼 工作模式讲解",
      brief: "按工作中的实际场景讲解",
      head: "工作模式讲解：",
      tail: " 按照工作中的实际场景进行讲解：说清这一步在流程里的位置、" +
            "实际要看哪份报告或哪个指标、新人容易踩什么坑；" +
            "不要只复述概念。"
    }
  };

  window.ICL_AI = {
    modes: MODES,
    // 打开对话框并直接生成讲解
    explain: function (mode, ctx) {
      ctx = ctx || {};
      var m = MODES[mode] || MODES.simple;
      if (!panel) openPanel();
      showChat();
      var title = (ctx.title || "").trim() || "这一小节";
      var body = (ctx.text || "").trim();
      // 正文很长时截断，避免超出模型上下文；标题始终保留
      if (body.length > 4000) body = body.slice(0, 4000) + "\n……（后文略）";
      // 拼成一句干净的指令：
      //   简单模式讲解：<小节标题> <正文> 让小学生也能听懂。
      // 正文单独成段，是为了让模型分得清「标题」和「内容」。
      // 三段之间留空行：标题 / 正文 / 讲解要求。
      // 要求单独成段，模型才不会把它当成正文的一部分继续往下写。
      var q = m.head + title + "\n\n"
            + (body || "（本节暂无正文，请按标题讲解）")
            + "\n\n" + m.tail.replace(/^\s+/, "");
      // 暴露最近一次实际发出的提示词，方便核对「界面看到的短标签」
      // 和「真正发给模型的内容」是否一致（气泡只显示 label，容易误判）
      window.ICL_AI.lastPrompt = q;
      window.ICL_AI.lastMode = mode;
      var opts = {
        /* 气泡显示文案可由调用方覆盖（划词讲解直接显示选中原文全文），
           默认仍用「模式标签：标题」 */
        label: ctx.label || (m.label + "：" + title),
        waiting: m.label.replace(/^[^\u4e00-\u9fa5]*/, "") + "生成中"
      };
      // 关键：必须等历史渲染完再发。
      // openPanel() 会异步 loadHistory()，回来后 renderHistory() 执行
      // bodyEl.innerHTML="" 重绘，会把刚插入的提问气泡和加载动画一起清掉
      // —— 这就是「点了没反应、过一会直接蹦出答案」的原因。
      if (HISTORY_PROMISE) {
        // 先给个即时反馈，让人知道点击已生效（历史通常很快，来不及看到）
        var pend = HISTORY_PROMISE;
        HISTORY_PROMISE = null;
        pend.then(function () { askText(q, opts); })
            .catch(function () { askText(q, opts); });
      } else {
        askText(q, opts);
      }
    }
  };

  /* ---------------- 初始化：课程页注入问答块 + 探测是否已配置 ---------------- */
  initLessonQa();

  fetch("/api/ai/settings", { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (s) { configured = !!s.configured; refreshStatus(); })
    .catch(function () { configured = false; });
})();

/* ============================================================
   全站划词讲解：任意页面选中一段文字（≥2 字），松开鼠标/手指后
   在选区旁弹出「🧒 简单」「💼 工作」两个入口，点击即以对应模式
   调 ICL_AI.explain 解释这段原文 —— 与课程页 AI 按钮、面试题
   AI 按钮共用同一套讲解接口。

   行为细节：
   - 选区结算延迟 30ms（等浏览器完成选择再定位）
   - 点击浮窗自身不触发重新定位/隐藏（mousedown preventDefault
     还能防止点击瞬间选区被浏览器清掉）
   - 点浮窗外、滚动、清空选区 → 浮窗隐藏
   - 输入框/textarea 内的选区不弹（那里是编辑场景）
   ============================================================ */
(function () {
  var bar = null;

  function selText() {
    var s = window.getSelection && window.getSelection();
    if (!s || s.rangeCount === 0 || s.isCollapsed) return "";
    var n = s.anchorNode;
    /* 输入控件内的选区交给原生编辑行为，不弹浮窗 */
    if (n && n.parentNode) {
      var tag = n.parentNode.nodeName;
      if (tag === "TEXTAREA" || tag === "INPUT") return "";
    }
    var t = String(s);
    return t.trim().length >= 2 ? t.trim() : "";
  }

  function hide() {
    if (bar) bar.classList.remove("show");
  }

  function positionBar(cx, top) {
    var w = bar.offsetWidth, h = bar.offsetHeight;
    var px = Math.min(cx - w / 2, window.innerWidth - w - 10);
    px = Math.max(8, px);
    var py = top - h - 10;
    if (py < 8) py = top + 22;         /* 顶部放不下 → 弹到选区下方 */
    bar.style.left = px + "px";
    bar.style.top = py + "px";
  }

  function onUp(e) {
    /* 点浮窗自身不重新定位 */
    if (bar && e.target && bar.contains(e.target)) return;
    setTimeout(function () {
      var t = selText();
      if (!t || !window.ICL_AI || !window.ICL_AI.explain) { hide(); return; }
      var s = window.getSelection();
      var r = s.getRangeAt(0).getBoundingClientRect();
      bar.setAttribute("data-sel", t);
      positionBar(r.left + r.width / 2, r.top);
      bar.classList.add("show");
    }, 30);
  }

  function build() {
    bar = document.createElement("div");
    bar.className = "aiw-selbar";
    bar.innerHTML =
      '<span class="aiw-selb-t">AI 讲解</span>' +
      '<button type="button" class="aiw-selbtn" data-mode="simple"><span>🧒</span>简单</button>' +
      '<button type="button" class="aiw-selbtn" data-mode="work"><span>💼</span>工作</button>';
    document.body.appendChild(bar);
    /* 阻止按下浮窗时浏览器清空选区（否则点击瞬间选区没了） */
    bar.addEventListener("mousedown", function (e) { e.preventDefault(); });
    bar.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".aiw-selbtn") : null;
      if (!btn) return;
      var text = bar.getAttribute("data-sel") || "";
      var mode = btn.getAttribute("data-mode") || "simple";
      hide();
      if (text && window.ICL_AI && window.ICL_AI.explain) {
        /* 气泡里直接显示选中的原文全文（最多 800 字），不再加「划词讲解：」前缀——
           模式（🧒/💼）保留在气泡开头；发给模型的提示词走 title+text 标准结构 */
        var short = mode === "work" ? "💼 工作讲解：" : "🧒 简单讲解：";
        window.ICL_AI.explain(mode, {
          title: "用户划词选中的内容",
          text: "用户在页面中选中并希望按你讲的内容解释的原文：\n" + text,
          label: short + text.slice(0, 800) + (text.length > 800 ? "…（后文略）" : "")
        });
      }
    });
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
    /* 点浮窗之外、滚动、清空选区 → 收起 */
    document.addEventListener("mousedown", function (e) {
      if (bar && bar.classList.contains("show") && e.target && !bar.contains(e.target)) hide();
    });
    window.addEventListener("scroll", hide, true);
    document.addEventListener("selectionchange", function () {
      if (bar && bar.classList.contains("show") && !selText()) hide();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
