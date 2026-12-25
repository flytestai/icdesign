(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const course = document.currentScript.dataset.course;
  const {tasks, review} = courseLabs[course];
  const challenge = courseChallenges[course];
  const order = Object.keys(courseLabs);
  const next = order[order.indexOf(course) + 1];
  const sections = Array.from(document.querySelectorAll('section[id^="s-"]'));
  const doc = document.querySelector('.doc');
  const stage = $('stage');
  const bar = document.createElement('nav');
  bar.className = 'lab-nav';
  bar.setAttribute('aria-label', '课内导航');
  bar.innerHTML = `
    <select id="chapters" aria-label="跳转讲义"></select>
    <button id="returnLab">实验 0/3</button>
    <button id="goQuiz">测验</button>
    <button id="foldStage" aria-expanded="true">收起模型</button>`;
  doc.prepend(bar);
  $('chapters').add(new Option('讲义目录', ''));
  for (const [i, section] of sections.entries()) {
    const title = section.querySelector('h2')?.textContent.trim() || section.id;
    $('chapters').add(new Option((i + 1) + ' · ' + title, section.id));
  }
  $('chapters').onchange = e => {
    const target = $(e.target.value);
    jump(target || doc);
    e.target.selectedIndex = 0;
  };
  $('goQuiz').onclick = () => jump($('s-quiz'));
  $('foldStage').onclick = () => {
    const folded = document.body.classList.toggle('reading-only');
    $('foldStage').textContent = folded ? '展开模型' : '收起模型';
    $('foldStage').setAttribute('aria-expanded', String(!folded));
  };
  const panel = document.createElement('div');
  panel.className = 'lab-panel';
  panel.innerHTML = `
    <div id="labSteps" aria-label="选择实验"></div>
    <h2 id="question"></h2>
    <div id="answers"></div>
    <details id="hintLab" hidden><summary>看提示</summary><p></p></details>
    <div id="experiment">
      <p id="instruction"></p>
      <div class="lab-actions">
        <button id="startPoint">回到起点</button>
        <button id="tryPoint">试目标值</button>
        <button id="readMore">看原理</button>
      </div>
      <div class="readings"><div>起点</div><span id="baseline"></span>
        <div>当前</div><span id="reading"></span></div>
    </div>
    <div id="feedback" role="status"></div>
    <button id="continueLab" hidden>下一实验 →</button>`;
  doc.querySelector('.hero').after(panel);
  const tools = document.createElement('div');
  tools.className = 'lab-tools';
  tools.innerHTML = `
    <button id="sceneNotes">对应讲义</button>
    <button id="recenter">视角归位</button>
    <button id="saveStat">记下读数</button>
    <button id="showKey" aria-expanded="false">图例</button>`;
  stage.append(tools);
  const saved = document.createElement('div');
  saved.id = 'savedStat';
  saved.hidden = true;
  stage.append(saved);
  const reviewBlock = document.createElement('div');
  reviewBlock.className = 'lab-review';
  reviewBlock.innerHTML = '<strong>离开本课前，试着讲给同事听</strong><p></p><a target="_top"></a>';
  reviewBlock.querySelector('p').textContent = review;
  const link = reviewBlock.querySelector('a');
  link.href = next ? '/3d/' + next + '/' : '/flow-lab/';
  link.textContent = next ? '下一课 · ' + courseLabs[next].name + ' →' : '进入完整 Flow 实战 →';
  $('s-quiz').after(reviewBlock);

  let model, active, index = 0, prediction, baseline, manual = false;
  const complete = new Set();
  const snapshots = new Map();
  const chosen = () => tasks[index] || challenge;
  const note = key => sections.find(s => s.id === 's-' + key && s.dataset.scene === key)
    || sections.find(s => s.dataset.scene === key);
  function jump(node) {
    if (!node) return;
    manual = false;
    if (node.dataset.scene) show(node.dataset.scene);
    node.scrollIntoView({block: 'start', behavior: 'instant'});
  }
  function show(key) {
    if (model && model.keys[key] && active !== key) model.show(key);
  }
  function valueOf(control) {
    return control.type === 'range' ? Number($('ctrls').querySelector('input').value) : control.value;
  }
  function apply(value) {
    const el = $('ctrls').querySelector('input, button');
    if (el.tagName === 'INPUT') {
      el.value = value;
      el.dispatchEvent(new Event('input', {bubbles: true}));
    } else if (el.classList.contains('on') !== value) el.click();
  }
  function currentStat() {
    const text = document.createElement('div');
    text.innerHTML = (model.scene().stat?.() || '').replace(/<br\s*\/?>/gi, ' · ');
    return text.textContent.trim();
  }
  function label(c, v) {
    return c.type === 'toggle' ? (v ? '开启' : '关闭') : c.fmt ? c.fmt(v) : String(v);
  }
  function message(text, type = '') {
    if ($('feedback').textContent !== text) $('feedback').textContent = text;
    $('feedback').className = type;
  }
  function update() {
    if (!model || active !== chosen()[0] || baseline === undefined) return;
    const practice = chosen() === challenge;
    const target = practice ? challenge[2] : chosen()[3];
    const why = practice ? challenge[5] : chosen()[7];
    const stat = currentStat();
    if ($('reading').textContent !== stat) $('reading').textContent = stat;
    const busy = model.scene().busy?.();
    const hit = !busy && valueOf(model.scene().controls[0]) === target;
    if (practice && !hit) {
      message('自己调节滑杆，找到刚好满足条件的边界。可以展开提示。');
    } else if (prediction === undefined) {
      message('先选一个预测，再调模型验证。数值来自教学模型，仅用于理解变化方向。');
    } else if (!prediction) {
      message('再想想。' + why + ' 可以重新选择。', 'retry');
    } else if (busy) {
      message('观察单元移动，等读数稳定后再比较。');
    } else if (!hit) {
      message('预测正确。把控件调到目标值，对照两行读数。');
    } else {
      message('验证通过。' + why, 'pass');
      if (!complete.has(index)) {
        complete.add(index);
        $('labSteps').children[index].classList.add('done');
        $('returnLab').textContent = '实验 ' + tasks.filter((_,i) => complete.has(i)).length + '/3';
      }
    }
    $('continueLab').hidden = !(prediction && hit);
  }
  function begin(i) {
    index = i;
    const practice = chosen() === challenge;
    const [key,,from,to,question,correct,other,why] = chosen();
    Array.from($('labSteps').children).forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    $('question').textContent = practice ? challenge[3] : question;
    $('tryPoint').hidden = practice;
    $('hintLab').hidden = !practice;
    $('hintLab').open = false;
    $('hintLab').querySelector('p').textContent = challenge[4];
    $('answers').replaceChildren();
    prediction = baseline = undefined;
    $('continueLab').hidden = true;
    if (practice) prediction = true;
    const choices = (order.indexOf(course) + i) % 2 ? [correct,other] : [other,correct];
    for (const answer of practice ? [] : choices) {
      const b = document.createElement('button');
      b.textContent = answer;
      b.onclick = () => {
        prediction = answer === correct;
        for (const btn of $('answers').children) btn.setAttribute('aria-pressed', String(btn === b));
        if (!model) return message((prediction ? '预测正确。' : '再想想。') + why);
        show(key);
        update();
      };
      $('answers').append(b);
    }
    if (!model) return;
    manual = false;
    show(key);
    apply(practice ? challenge[1] : from);
    model.scene().settle?.();
    const c = model.scene().controls[0];
    baseline = currentStat();
    $('baseline').textContent = baseline;
    $('instruction').textContent = '操作「' + c.label + '」' + (practice ? '' : label(c, from) + ' → ' + label(c, to));
    $('continueLab').textContent = (practice ? '进入测验' : i === tasks.length - 1 ? '独立挑战' : '下一实验') + ' →';
    update();
  }
  [...tasks, challenge].forEach((task,i) => {
    const b = document.createElement('button');
    b.textContent = task === challenge ? '挑战' : (i + 1) + ' ' + task[1];
    b.onclick = () => { begin(i); jump(panel); };
    $('labSteps').append(b);
  });
  $('returnLab').onclick = () => { show(chosen()[0]); jump(panel); };
  $('continueLab').onclick = () => {
    if (index === tasks.length) return jump($('s-quiz'));
    begin(index + 1);
    jump(panel);
  };
  $('readMore').onclick = () => jump(note(chosen()[0]));
  $('startPoint').onclick = () => begin(index);
  $('tryPoint').onclick = () => {
    show(chosen()[0]);
    apply(chosen()[3]);
    update();
  };
  $('sceneNotes').onclick = () => jump(note(active));
  $('recenter').onclick = () => model.center();
  $('showKey').onclick = () => $('showKey').setAttribute('aria-expanded', String(stage.classList.toggle('key-open')));
  function paintSnapshot() {
    saved.hidden = !snapshots.has(active);
    saved.textContent = saved.hidden ? '' : '记录 · ' + snapshots.get(active);
    $('saveStat').textContent = saved.hidden ? '记下读数' : '清除记录';
  }
  $('saveStat').onclick = () => {
    if (snapshots.has(active)) snapshots.delete(active);
    else snapshots.set(active, currentStat());
    paintSnapshot();
  };
  function syncScene(key) {
    active = key;
    paintSnapshot();
    const picker = $('scenePick');
    const button = picker.querySelector('.on');
    if (button) picker.scrollLeft = button.offsetLeft - (picker.clientWidth - button.offsetWidth) / 2;
    $('sceneNotes').disabled = !note(key);
    if (key !== chosen()[0]) {
      $('reading').textContent = '切回本实验查看';
      $('continueLab').hidden = true;
      message('当前在探索其他场景。点「实验」返回，或点「对应讲义」阅读当前场景。');
    } else update();
  }

  // 使用实际可读区域选章节，避免窄屏上固定舞台遮住滚动定位点。
  let scheduled = false;
  function followReading() {
    scheduled = false;
    if (!model || document.body.classList.contains('reading-only')) return;
    const y = bar.getBoundingClientRect().bottom + Math.min(100, innerHeight * 0.12);
    const section = sections.find(s => s.getBoundingClientRect().bottom > y);
    const key = sections[0].getBoundingClientRect().top > y ? chosen()[0] : section?.dataset.scene;
    if (key && !manual) show(key);
  }
  window.addEventListener('scroll', () => {
    manual = false;
    if (!scheduled) requestAnimationFrame(followReading);
    scheduled = true;
  }, {passive:true});
  $('scenePick').addEventListener('click', () => { manual = true; });
  function unavailable() {
    if (model) return;
    document.body.classList.add('lab-offline');
    $('labSteps').lastElementChild.hidden = true;
    message('当前无法加载 3D。仍可预测、看解析和测验。请检查浏览器硬件加速后刷新。');
  }
  begin(0);
  const timeout = setTimeout(unavailable, 12000);
  $('cv').addEventListener('webglcontextcreationerror', unavailable);
  window.labGuide = {
    connect(api) {
      model = api;
      clearTimeout(timeout);
      document.body.classList.remove('lab-offline');
      document.body.classList.add('lab-ready');
      begin(0);
      followReading();
    },
    syncScene, update
  };
})();
