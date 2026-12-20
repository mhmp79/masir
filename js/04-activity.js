'use strict';

/* ============================================================
   ACTIVITY — ثبت فعالیت + تب‌های خوندم / میخوام بخونم
   نسخه ۰.۹.۱۰ — default timer + days descending + header toggle
   ============================================================ */

let actSubject=state.subjects[0]?state.subjects[0].name:'';
let actQuickMin=60;
let actSelectedJDN=TODAY_JDN;
let activityMode='timer'; // timer = در حال انجام • weekly = انجام شده
let actLiveTopic='';
let actLiveSid=null;
try{
  const savedFocus=JSON.parse(localStorage.getItem('focusActivityContext')||'null');
  if(savedFocus&&typeof savedFocus.subject==='string'&&allSubjectsForSelect().some(s=>s.name===savedFocus.subject)){
    actSubject=savedFocus.subject;
    actLiveTopic=typeof savedFocus.topic==='string'?savedFocus.topic:'';
    actLiveSid=typeof savedFocus.sid==='string'?savedFocus.sid:null;
  }
}catch(e){console.warn('[activity] Could not restore focus context:',e);}

/* ============ ACTIVITY TABS ============ */
function applyActivityTab(){
  const timerPane=document.getElementById('activityTimerPane');
  const weeklyPane=document.getElementById('activityWeeklyPane');
  const activityView=document.getElementById('view-activity');
  if(activityView) activityView.classList.toggle('activity-weekly-mode',activityMode==='weekly');
  if(timerPane) timerPane.classList.toggle('hidden',activityMode!=='timer');
  if(weeklyPane) weeklyPane.classList.toggle('hidden',activityMode!=='weekly');
  document.querySelectorAll('#activityModeSeg .seg-btn').forEach(b=>{
    b.classList.toggle('active',b.dataset.amode===activityMode);
  });
  if(activityMode==='timer'){
    renderTodayBoard();
    try{ if(typeof renderTracker==='function') renderTracker(); }catch(e){console.warn('[activity] renderTracker failed:', e);}
    try{ if(typeof updateTimerDisplay==='function') updateTimerDisplay(); }catch(e){console.warn('[activity] updateTimerDisplay failed:', e);}
  }else if(activityMode==='weekly'){
    try{ if(typeof renderWeeklyReport==='function') renderWeeklyReport(); }catch(e){console.warn('[activity] renderWeeklyReport failed:', e);}
  }
}
function setActivityMode(mode){
  if(mode!=='timer'&&mode!=='weekly')return;
  activityMode=mode;
  applyActivityTab();
}
const _activityModeSeg = document.getElementById('activityModeSeg');
if(_activityModeSeg){
  _activityModeSeg.addEventListener('click', (e)=>{
    const btn = e.target.closest('.seg-btn[data-amode]');
    if(!btn) return;
    setActivityMode(btn.dataset.amode);
  });
}

/* ============ FOCUS MODE + TODAY BOARD ============ */
const focusModeRoot=document.getElementById('focusMode');
if(focusModeRoot&&focusModeRoot.parentElement!==document.body) document.body.appendChild(focusModeRoot);

let focusPopWin=null;
let focusPopShowTests=false;
try{ focusPopShowTests=localState.getSync('focusPopShowTests')==='1'; }catch(e){}

function focusPopIsMobile(){
  try{ return window.matchMedia && window.matchMedia('(max-width: 768px), (pointer: coarse)').matches; }catch(e){ return false; }
}
function focusPopSafeColor(c){
  const v=String(c||'').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(v)||/^rgb(a)?\(/.test(v)||/^hsl(a)?\(/.test(v) ? v : '#7c5cff';
}
function focusPopState(){
  const total = (typeof trkCounts!=='undefined'&&trkCounts) ? ((+trkCounts.correct||0)+(+trkCounts.wrong||0)+(+trkCounts.blank||0)) : 0;
  return {
    subject: String(actSubject||'—'),
    topic: String(actLiveTopic||'در حال مطالعه'),
    time: document.getElementById('timerDisplay')?.textContent || '00:00:00',
    running: !!(typeof timerState!=='undefined' && timerState && timerState.isRunning),
    hasTime: (typeof getTotalStudyMs==='function' ? getTotalStudyMs()>0 : false),
    color: (typeof subjColor==='function' ? subjColor(actSubject) : '#7c5cff'),
    counts: {
      correct: (typeof trkCounts!=='undefined'&&trkCounts)?(+trkCounts.correct||0):0,
      wrong: (typeof trkCounts!=='undefined'&&trkCounts)?(+trkCounts.wrong||0):0,
      blank: (typeof trkCounts!=='undefined'&&trkCounts)?(+trkCounts.blank||0):0,
      total
    },
    showTests: !!focusPopShowTests
  };
}
function focusPopBuildHTML(){
  const s=focusPopState();
  const esc=(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const color=focusPopSafeColor(s.color);
  const faN=(n)=>{ try{ return typeof fa==='function'?fa(String(n)):String(n); }catch(e){ return String(n); } };
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>مسیر - تمرکز</title>
<style>
  :root{--bg:#0b1020;--card:#141a2e;--txt:#e8ecf7;--muted:#8b94ad;--stroke:rgba(255,255,255,.1);--acc:${color};}
  *{box-sizing:border-box} html,body{height:100%}
  body{margin:0;font-family:Tahoma,Vazirmatn,system-ui,sans-serif;background:radial-gradient(90% 90% at 20% 10%,rgba(124,92,255,.16),transparent 60%),var(--bg);color:var(--txt);display:flex;align-items:center;justify-content:center;padding:10px}
  .card{width:100%;max-width:420px;background:rgba(20,26,46,.96);border:1px solid var(--stroke);border-radius:16px;padding:14px;box-shadow:0 16px 50px rgba(0,0,0,.35)}
  .head{display:flex;align-items:center;gap:10px;min-width:0;margin-bottom:10px}
  .dot{width:10px;height:10px;border-radius:50%;background:var(--acc);flex:0 0 auto;box-shadow:0 0 0 4px rgba(124,92,255,.14)}
  .meta{min-width:0;flex:1}
  .subj{font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .topic{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
  .time{font-size:40px;font-weight:900;text-align:center;letter-spacing:1px;margin:8px 0 12px;font-variant-numeric:tabular-nums;direction:ltr}
  .time.run{color:#c4b5fd}
  .row{display:flex;gap:8px}
  button{flex:1;border:1px solid var(--stroke);background:rgba(255,255,255,.05);color:var(--txt);padding:9px 10px;border-radius:10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
  button.primary{background:rgba(124,92,255,.2);border-color:rgba(124,92,255,.35);color:#ddd6fe}
  button.stop{background:rgba(251,113,133,.12);border-color:rgba(251,113,133,.35);color:#fecaca}
  .tests{margin-top:12px;display:${s.showTests?'grid':'none'};grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .trk{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:8px;text-align:center}
  .trk .n{font-size:11px;color:var(--muted);margin-bottom:6px;font-weight:700}
  .trk .n.ok{color:#6ee7b7}.trk .n.bad{color:#fda4af}.trk .n.neu{color:#cbd3e8}
  .ctrl{display:flex;align-items:center;justify-content:center;gap:8px}
  .ctrl b{min-width:18px;font-size:16px;font-variant-numeric:tabular-nums}
  .ctrl button{flex:0 0 auto;width:28px;height:28px;padding:0;border-radius:8px;font-size:16px;line-height:1}
  .foot{margin-top:10px;font-size:10px;color:var(--muted);text-align:center}
</style></head>
<body>
  <div class="card">
    <div class="head"><span class="dot" id="dot"></span><div class="meta"><div class="subj" id="subj">${esc(s.subject)}</div><div class="topic" id="topic">${esc(s.topic)}</div></div></div>
    <div class="time ${s.running?'run':''}" id="time">${esc(s.time)}</div>
    <div class="row">
      <button id="toggleBtn" class="${s.running?'stop':'primary'}">${s.running?'توقف':'شروع'}</button>
      <button id="testsBtn">${s.showTests?'پنهان کردن شمارنده':'نمایش شمارنده تست'}</button>
    </div>
    <div class="tests" id="tests">
      <div class="trk"><div class="n ok">درست</div><div class="ctrl"><button data-k="correct" data-d="-1">−</button><b id="cC">${esc(faN(s.counts.correct))}</b><button data-k="correct" data-d="1">+</button></div></div>
      <div class="trk"><div class="n bad">غلط</div><div class="ctrl"><button data-k="wrong" data-d="-1">−</button><b id="cW">${esc(faN(s.counts.wrong))}</b><button data-k="wrong" data-d="1">+</button></div></div>
      <div class="trk"><div class="n neu">نزده</div><div class="ctrl"><button data-k="blank" data-d="-1">−</button><b id="cB">${esc(faN(s.counts.blank))}</b><button data-k="blank" data-d="1">+</button></div></div>
    </div>
    <div class="foot" id="foot">مجموع تست: ${esc(faN(s.counts.total))}</div>
  </div>
<script>
  function send(type,payload){ try{ if(window.opener && !window.opener.closed) window.opener.postMessage(Object.assign({__masirFocusPop:1,type:type}, payload||{}), '*'); }catch(e){} }
  document.getElementById('toggleBtn').onclick=function(){ send('toggle'); };
  document.getElementById('testsBtn').onclick=function(){
    var t=document.getElementById('tests'); var show=t.style.display==='none';
    t.style.display=show?'grid':'none'; this.textContent=show?'پنهان کردن شمارنده':'نمایش شمارنده تست'; send('setTests',{show:show});
  };
  document.getElementById('tests').onclick=function(e){
    var btn=e.target.closest('[data-k]'); if(!btn) return;
    send('adjust',{field:btn.getAttribute('data-k'), delta:+btn.getAttribute('data-d')||0});
  };
  window.addEventListener('message', function(e){
    var d=e.data||{}; if(d.__masirFocusPopState!==1) return;
    var s=d.state||{};
    document.getElementById('subj').textContent=s.subject||'—';
    document.getElementById('topic').textContent=s.topic||'';
    var time=document.getElementById('time'); time.textContent=s.time||'00:00:00'; time.className='time'+(s.running?' run':'');
    var t=document.getElementById('toggleBtn'); t.textContent=s.running?'توقف':'شروع'; t.className=s.running?'stop':'primary';
    var dot=document.getElementById('dot'); if(s.color) dot.style.background=s.color;
    var show=!!s.showTests; var tests=document.getElementById('tests'); tests.style.display=show?'grid':'none';
    document.getElementById('testsBtn').textContent=show?'پنهان کردن شمارنده':'نمایش شمارنده تست';
    var c=s.counts||{};
    document.getElementById('cC').textContent=c.correctFa||'0';
    document.getElementById('cW').textContent=c.wrongFa||'0';
    document.getElementById('cB').textContent=c.blankFa||'0';
    document.getElementById('foot').textContent='مجموع تست: '+(c.totalFa||'0');
  });
  window.addEventListener('beforeunload', function(){ send('closed'); });
  send('ready');
<' + '/script></body></html>`;
}
function syncFocusPopWindow(force){
  if(!focusPopWin || focusPopWin.closed){ focusPopWin=null; return; }
  const s=focusPopState();
  const payload={
    __masirFocusPopState:1,
    state:{
      subject:s.subject, topic:s.topic, time:s.time, running:s.running, color:focusPopSafeColor(s.color), showTests:s.showTests,
      counts:{
        correct:s.counts.correct, wrong:s.counts.wrong, blank:s.counts.blank, total:s.counts.total,
        correctFa:(typeof fa==='function'?fa(String(s.counts.correct)):String(s.counts.correct)),
        wrongFa:(typeof fa==='function'?fa(String(s.counts.wrong)):String(s.counts.wrong)),
        blankFa:(typeof fa==='function'?fa(String(s.counts.blank)):String(s.counts.blank)),
        totalFa:(typeof fa==='function'?fa(String(s.counts.total)):String(s.counts.total))
      }
    }
  };
  try{ focusPopWin.postMessage(payload,'*'); }catch(e){}
}
function closeFocusPopWindow(){
  if(focusPopWin && !focusPopWin.closed){ try{ focusPopWin.close(); }catch(e){} }
  focusPopWin=null;
}
function openFocusPopWindow(){
  if(focusPopIsMobile()){ toast('پنجره کوچک شناور فقط در دسکتاپ در دسترس است.'); return; }
  if(!actIsLive() && !(typeof getTotalStudyMs==='function' && getTotalStudyMs()>0)){
    toast('اول یک فعالیت یا تایمر را شروع کن.');
    return;
  }
  if(focusPopWin && !focusPopWin.closed){
    try{ focusPopWin.focus(); }catch(e){}
    syncFocusPopWindow(true);
    return;
  }

  // Important: browsers do NOT expose a JS API to "request popup permission".
  // Popups are allowed only when window.open is called directly from a user gesture.
  // This function is called from a click handler, so the first window.open below is the real attempt.
  const features='width=420,height=460,left=' + Math.max(40,((window.screen&&screen.availWidth)||window.innerWidth||900)-460) + ',top=80,resizable=yes,scrollbars=yes';
  const html=focusPopBuildHTML();

  // 1) Most reliable: synchronous window.open in the same user-gesture turn.
  let w=null;
  try{
    w = window.open('', 'masirFocusPop', features);
  }catch(e){
    console.warn('[focus-pop] window.open threw:', e);
    w=null;
  }

  if(w){
    focusPopWin=w;
    try{
      w.document.open();
      w.document.write(html);
      w.document.close();
    }catch(e){
      console.warn('[focus-pop] document.write failed after window.open:', e);
      // Window exists; try navigating it to a blob URL as recovery.
      try{
        const blob = new Blob([html], {type:'text/html;charset=utf-8'});
        const url = URL.createObjectURL(blob);
        w.location.href = url;
        setTimeout(()=>{ try{ URL.revokeObjectURL(url); }catch(_){} }, 120000);
      }catch(e2){
        console.warn('[focus-pop] blob recovery failed:', e2);
      }
    }
    setTimeout(()=>syncFocusPopWindow(true), 150);
    return;
  }

  // 2) Fallback: blob URL (still direct user gesture).
  let url='';
  try{
    const blob = new Blob([html], {type:'text/html;charset=utf-8'});
    url = URL.createObjectURL(blob);
    w = window.open(url, 'masirFocusPop', features);
    if(w){
      focusPopWin=w;
      setTimeout(()=>{ try{ URL.revokeObjectURL(url); }catch(_){} url=''; }, 120000);
      setTimeout(()=>syncFocusPopWindow(true), 200);
      return;
    }
    try{ URL.revokeObjectURL(url); }catch(_){}
    url='';
  }catch(e){
    console.warn('[focus-pop] blob popup failed:', e);
    try{ if(url) URL.revokeObjectURL(url); }catch(_){}
    url='';
  }

  // 3) Last fallback: normal tab (if popup windows specifically are blocked).
  try{
    const blob = new Blob([html], {type:'text/html;charset=utf-8'});
    url = URL.createObjectURL(blob);
    w = window.open(url, '_blank');
    if(w){
      focusPopWin=w;
      setTimeout(()=>{ try{ URL.revokeObjectURL(url); }catch(_){} }, 120000);
      setTimeout(()=>syncFocusPopWindow(true), 300);
      toast('پنجره پاپ‌آپ باز نشد؛ به‌جای آن در یک تب جدید باز شد.');
      return;
    }
    try{ URL.revokeObjectURL(url); }catch(_){}
  }catch(e){ console.warn('[focus-pop] tab fallback failed:', e); }

  // Blocked: show manual button (another direct user click) and explain.
  focusPopWin=null;
  try{ minimizeFocusMode(); }catch(e){}
  try{
    const blob = new Blob([html], {type:'text/html;charset=utf-8'});
    const manualUrl = URL.createObjectURL(blob);
    if(typeof openModal==='function'){
      openModal(`
        <div class="modal-head">
          <div class="card-title">باز کردن پنجره کوچک تمرکز</div>
          <button class="icon-btn" data-close type="button" aria-label="بستن">✕</button>
        </div>
        <div class="muted fs-12 mb-10">مرورگر این پنجره را مسدود کرد. روی دکمهٔ زیر بزن (کلیک مستقیم).<br><br>اگر هنوز باز نشد: در Chrome روی آیکن سمت چپ/کنار آدرس سایت بزن → <b>Site settings</b> → <b>Pop-ups and redirects</b> را <b>Allow</b> کن. سپس صفحه را رفرش کن و دوباره امتحان کن.</div>
        <div class="d-flex gap-8">
          <button class="btn primary flex-1" type="button" id="focusPopManualOpen">باز کردن پنجره</button>
          <button class="btn ghost" type="button" data-close>بستن</button>
        </div>
      `);
      setTimeout(()=>{
        const btn=document.getElementById('focusPopManualOpen');
        if(btn) btn.onclick=()=>{
          try{
            const mw=window.open(manualUrl,'masirFocusPop','width=420,height=460,left='+Math.max(40,((window.screen&&screen.availWidth)||window.innerWidth||900)-460)+',top=80,resizable=yes,scrollbars=yes');
            if(mw){
              focusPopWin=mw;
              setTimeout(()=>{ try{ URL.revokeObjectURL(manualUrl); }catch(_){} }, 120000);
              setTimeout(()=>syncFocusPopWindow(true), 250);
              try{ closeModal(); }catch(_){}
              return;
            }
          }catch(e){ console.warn('[focus-pop] manual open failed:', e); }
          toast('هنوز مسدود است. از تنظیمات سایت در Chrome بخش Pop-ups and redirects را Allow کن.');
        };
      },0);
      return;
    }
  }catch(e){ console.warn('[focus-pop] manual fallback failed:', e); }
  toast('مرورگر پنجره را مسدود کرد. در Chrome: آیکن کنار آدرس سایت → Site settings → Pop-ups and redirects = Allow.');
}

window.addEventListener('message', (e)=>{
  const d=e.data||{};
  if(d.__masirFocusPop!==1) return;
  if(!focusPopWin || e.source!==focusPopWin) return;
  if(d.type==='ready'){ syncFocusPopWindow(true); return; }
  if(d.type==='closed'){ focusPopWin=null; return; }
  if(d.type==='toggle'){
    if(typeof timerToggle==='function') timerToggle();
    renderFocusMiniBar(); syncFocusPopWindow(true); return;
  }
  if(d.type==='setTests'){
    focusPopShowTests=!!d.show;
    try{ localState.setSync('focusPopShowTests', focusPopShowTests?'1':'0'); }catch(err){}
    syncFocusPopWindow(true); return;
  }
  if(d.type==='adjust'){
    const field=['correct','wrong','blank'].includes(d.field)?d.field:null;
    const delta = (+d.delta||0) > 0 ? 1 : ((+d.delta||0) < 0 ? -1 : 0);
    if(field && delta) adjustTrack(field, delta);
    syncFocusPopWindow(true); return;
  }
});

function actIsLive(){
  try{
    if(typeof timerState!=='undefined' && timerState && timerState.isRunning) return true;
    if(typeof getTotalStudyMs==='function' && getTotalStudyMs()>0) return true;
  }catch(e){}
  return false;
}
function renderFocusTask(){
  const subjEl=document.getElementById('fmSubject');
  const topicEl=document.getElementById('fmTopic');
  const dot=document.getElementById('fmDot');
  const chip=document.getElementById('fmBlockChip');
  if(subjEl) subjEl.textContent=actSubject||'—';
  if(topicEl) topicEl.textContent=actLiveTopic||'';
  if(dot) dot.style.background=subjColor(actSubject);
  if(chip) chip.textContent=actLiveSid?'برنامهٔ امروز':'فعالیت مستقل از برنامه';
}
function renderFocusMiniBar(){
  const bar=document.getElementById('focusMiniBar');
  if(!bar) return;
  const activeView=document.querySelector('.view.active');
  const sectionSelector=activeView?.querySelector('.plan-nav-row, .seg');
  const selectorRect=sectionSelector?.getBoundingClientRect();
  const aboveSelector=!!selectorRect&&selectorRect.height>0&&selectorRect.top>window.innerHeight*.55;
  document.body.classList.toggle('focus-mini-above-selector',aboveSelector);
  if(aboveSelector){
    const bottom=Math.max(84,window.innerHeight-selectorRect.top+6);
    document.body.style.setProperty('--focus-mini-selector-bottom',`calc(${bottom}px + env(safe-area-inset-bottom))`);
  }else{
    document.body.style.removeProperty('--focus-mini-selector-bottom');
  }
  const focusOpen=document.getElementById('focusMode')?.classList.contains('open');
  const visible=actIsLive()&&!focusOpen;
  bar.classList.toggle('visible',visible);
  bar.setAttribute('aria-hidden',String(!visible));
  if(!visible) return;
  const subject=document.getElementById('focusMiniSubject');
  const topic=document.getElementById('focusMiniTopic');
  const time=document.getElementById('focusMiniTime');
  const dot=document.getElementById('focusMiniDot');
  if(subject) subject.textContent=actSubject||'—';
  if(topic) topic.textContent=actLiveTopic||'در حال مطالعه';
  if(time) time.textContent=document.getElementById('timerDisplay')?.textContent||'00:00:00';
  if(dot) dot.style.background=subjColor(actSubject);
  const stopBtn=document.getElementById('focusMiniStop');
  if(stopBtn){
    const running = typeof timerState!=='undefined' && !!timerState.isRunning;
    const hasTime = typeof getTotalStudyMs==='function' ? getTotalStudyMs()>0 : false;
    stopBtn.textContent = running ? 'توقف' : 'شروع';
    stopBtn.style.display = (running || hasTime) ? '' : 'none';
  }
  try{ if(typeof syncFocusPopWindow==='function') syncFocusPopWindow(false); }catch(e){}
}
function openFocusMode(){
  const fm=document.getElementById('focusMode');
  if(!fm) return;
  fm.classList.add('open');
  fm.setAttribute('aria-hidden','false');
  document.body.classList.add('focus-open');
  renderFocusTask();
  renderFocusMiniBar();
  try{ if(typeof renderTracker==='function') renderTracker(); }catch(e){}
  try{ if(typeof updateTimerDisplay==='function') updateTimerDisplay(); }catch(e){}
  try{ if(typeof updateUnifiedSaveState==='function') updateUnifiedSaveState(); }catch(e){}
}
function minimizeFocusMode(){
  const fm=document.getElementById('focusMode');
  if(fm){ fm.classList.remove('open'); fm.setAttribute('aria-hidden','true'); }
  document.body.classList.remove('focus-open');
  renderFocusMiniBar();
  renderTodayBoard();
  try{ if(typeof syncFocusPopWindow==='function') syncFocusPopWindow(false); }catch(e){}
}
function closeFocusMode(){
  minimizeFocusMode();
  if(!actIsLive()){
    actLiveTopic='';
    actLiveSid=null;
    try{localStorage.removeItem('focusActivityContext');}catch(e){console.warn('[activity] Could not clear focus context:',e);}
  }
  renderFocusMiniBar();
  try{ if(typeof closeFocusPopWindow==='function') closeFocusPopWindow(); }catch(e){}
}
function confirmDiscardFocusActivity(){
  openModal(`
    <div class="modal-head">
      <div class="card-title">لغو فعالیت جاری</div>
      <button class="icon-btn" data-close type="button" aria-label="بستن">✕</button>
    </div>
    <p class="muted mt-8">زمان مطالعه و شمارندهٔ تست این فعالیت ثبت نمی‌شوند و حذف خواهند شد. مطمئنی؟</p>
    <div class="row mt-16">
      <button class="btn ghost" data-close type="button">ادامهٔ فعالیت</button>
      <button class="btn danger" id="fmCancelConfirm" type="button">لغو و حذف</button>
    </div>
  `);
  const confirmBtn=document.getElementById('fmCancelConfirm');
  if(!confirmBtn) return;
  confirmBtn.onclick=()=>{
    if(typeof timerReset==='function') timerReset(true);
    if(typeof trkCounts!=='undefined'){
      trkCounts={correct:0,wrong:0,blank:0};
      if(typeof saveTracker==='function') saveTracker();
      if(typeof renderTracker==='function') renderTracker();
    }
    closeModal();
    closeFocusMode();
    renderTodayBoard();
    toast('فعالیت بدون ثبت لغو شد');
  };
}
function actStart(subject,opts){
  opts=opts||{};
  if(actIsLive()){
    if(subject && subject!==actSubject) toast('یک فعالیت باز است؛ اول آن را ثبت کن');
    openFocusMode();
    return;
  }
  if(subject) actSubject=subject;
  actLiveTopic=opts.topic||'';
  actLiveSid=opts.sid||null;
  try{localStorage.setItem('focusActivityContext',JSON.stringify({subject:actSubject,topic:actLiveTopic,sid:actLiveSid}));}
  catch(e){console.warn('[activity] Could not save focus context:',e);}
  if(typeof timerState!=='undefined' && !timerState.isRunning){
    try{ if(typeof timerReset==='function') timerReset(true); }catch(e){}
    try{ if(typeof timerToggle==='function') timerToggle(); }catch(e){}
  }
  openFocusMode();
  renderTodayBoard();
}
function actTodaySessions(){
  try{
    return sessionsOfDay(TODAY_KEY).filter(s=>!s.done)
      .sort((a,b)=>{
        if(a.startMin==null&&b.startMin!=null)return -1;
        if(a.startMin!=null&&b.startMin==null)return 1;
        return (+a.startMin||0)-(+b.startMin||0);
      });
  }catch(e){ return []; }
}
function renderTodayBoard(){
  const box=document.getElementById('actTodayBoard');
  if(!box) return;
  // Exam time is part of today's activity (countedActivities also adds exams).
  const dayActs=countedActivities([TODAY_KEY]);
  const studyMin=sumMinutes(dayActs.filter(a=>a.subject!==OTHER_SUBJECT));
  const tb=testsBreakdown(dayActs);
  const sessions=actTodaySessions();
  const planned=sessions.reduce((n,s)=>n+(+s.durMin||0),0);
  const now=new Date();
  const nowMin=now.getHours()*60+now.getMinutes();
  const live=actIsLive();

  const renderAgendaGroup=(items,untimed)=>items.length?`
    <div class="act-timeline-group${untimed?' untimed':''}">
      <div class="atl-group-title">${untimed?'بدون ساعت':'زمان‌بندی‌شده'}</div>
      ${items.map(s=>{
        const isNow=s.startMin!=null && s.startMin<=nowMin && nowMin<s.startMin+(+s.durMin||0);
        const isLive=!!actLiveSid && actLiveSid===s.id && live;
        const cls='act-tl-row'+(untimed?' untimed':'')+(isLive?' live':'')+(isNow?' now':'');
        const topic=[s.topic||'',s.durMin?hmTotalStr(s.durMin):''].filter(Boolean).join(' • ');
        const action=`<button class="atl-play" type="button" data-act-start="${esc(s.subject)}" data-sid="${s.id}" data-topic="${esc(s.topic||'')}" title="${isLive?'ادامه':'شروع'}">${isLive?'↗':'▶'}</button>`;
        const timeLabel=untimed?'بدون ساعت':minToStr(s.startMin);
        return `<div class="${cls}"><div class="atl-time">${timeLabel}</div><div class="atl-rail"><span class="atl-dot" style="--atl-color:${subjColor(s.subject)}"></span></div><div class="atl-main"><div class="atl-subj">${esc(s.subject)}</div>${topic?`<div class="atl-topic">${esc(topic)}</div>`:''}</div>${action}</div>`;
      }).join('')}
    </div>`:'';
  const untimedSessions=sessions.filter(s=>s.startMin==null);
  const timedSessions=sessions.filter(s=>s.startMin!=null);
  const rows=sessions.length
    ?renderAgendaGroup(untimedSessions,true)+renderAgendaGroup(timedSessions,false)
    :'<div class="act-empty-board">برای اضافه کردن برنامه برای امروز به <button type="button" class="act-plan-link" data-go-today-plan>بخش برنامه‌ریزی</button> برو.</div>';

  const examActs=dayActs.filter(a=>a.isExamActivity&&!a.isExamAnalysisActivity);
  const analysisActs=dayActs.filter(a=>a.isExamAnalysisActivity);
  const examId=examActs[0]?.examId||analysisActs[0]?.examId||'';
  const analysisMin=sumMinutes(analysisActs);
  const examCount=examActs.length;
  const examTile=(examActs.length||analysisActs.length)?`<div class="act-subj-tile" style="--c:${subjColor(EXAM_SUBJECT)}"><span class="ast-dot"></span><div class="ast-main"><b>${esc(EXAM_SUBJECT)}</b><small>امروز ${hmTotalStr(sumMinutes(examActs)+analysisMin)}${analysisMin>0?' • تحلیل '+hmTotalStr(analysisMin):''}${examCount>1?' • '+fa(examCount)+' آزمون':''}</small></div><div class="ast-actions"><button class="ast-play" type="button" data-exam-time="${esc(examId)}" title="ویرایش زمان آزمون">⏱</button><button class="ast-play ast-analysis" type="button" data-exam-analysis="${esc(examId)}" title="ثبت زمان تحلیل آزمون">📝</button></div></div>`:'';
  const tiles=examTile+allSubjectsForSelect().filter(s=>s.name!==EXAM_SUBJECT).map(s=>{
    const isLive=live && s.name===actSubject;
    const mins=sumMinutes(dayActs.filter(a=>a.subject===s.name));
    const liveMins=isLive&&typeof getTotalStudyMs==='function'?Math.floor(getTotalStudyMs()/60000):0;
    const total=mins+liveMins;
    return `<div class="act-subj-tile${isLive?' live':''}" style="--c:${s.color}"><span class="ast-dot"></span><div class="ast-main"><b>${esc(s.name)}</b><small>${total>0?'امروز '+hmTotalStr(total):'امروز —'}</small></div>${isLive?'<button class="ast-play ast-open" type="button" data-act-open title="ادامهٔ تمرکز">↗</button>':`<button class="ast-play" type="button" data-act-start="${esc(s.name)}" title="شروع">▶</button>`}</div>`;
  }).join('');

  const nextSession=sessions.find(s=>!s.done && s.startMin>=nowMin)||sessions.find(s=>!s.done);
  const nowLabel=live?'ادامهٔ تمرکز':nextSession?'شروع '+esc(nextSession.subject):'شروع سریع';

  box.innerHTML=`
    <section class="act-board">
      <div class="act-board-hero">
        <div class="abh-top">
          <div>
            <div class="abh-eyebrow">در حال انجام</div>
            <div class="abh-title">برنامهٔ امروز</div>
            <div class="abh-date">${DOW[dowIndex(TODAY_JDN)]} ${fa(TODAY_J.jd)} ${MONTHS[TODAY_J.jm-1]}</div>
          </div>
          <button class="act-now-btn" type="button" data-act-now>▶ ${nowLabel}</button>
        </div>
        <div class="act-stats">
          <div><b>${hmTotalStr(studyMin)}</b><span>مطالعهٔ امروز</span></div>
          <div><b>${fa(tb.t)}</b><span>تست امروز</span></div>
          <div><b>${fa(sessions.length)}</b><span>بازهٔ باقی‌مانده</span></div>
        </div>
      </div>

      <div class="act-board-grid">
        <div class="card act-panel act-plan-panel">
          <div class="act-sec-head"><span>برنامهٔ امروز</span><span class="muted">${planned?hmTotalStr(planned)+' برنامه':'—'}</span></div>
          <div class="act-timeline">${rows}</div>
        </div>
        <div class="card act-panel act-subjects-panel">
          <div class="act-sec-head"><span>همه دروس</span><span class="muted">شروع سریع</span></div>
          <div class="act-subject-grid">${tiles}</div>
        </div>
      </div>
    </section>`;
}
const _actBoard=document.getElementById('actTodayBoard');
if(_actBoard){
  _actBoard.addEventListener('click',(e)=>{
    const examTime=e.target.closest('[data-exam-time]');
    if(examTime){
      if(typeof openExamTimeModal==='function')openExamTimeModal(examTime.dataset.examTime,()=>renderTodayBoard());
      return;
    }
    const examAnalysis=e.target.closest('[data-exam-analysis]');
    if(examAnalysis){
      if(typeof openExamAnalysisTimeModal==='function')openExamAnalysisTimeModal(examAnalysis.dataset.examAnalysis,()=>renderTodayBoard());
      return;
    }
    const open=e.target.closest('[data-act-open]');
    if(open){ openFocusMode(); return; }
    const start=e.target.closest('[data-act-start]');
    if(start){ actStart(start.dataset.actStart,{sid:start.dataset.sid||null,topic:start.dataset.topic||''}); return; }
    const nowBtn=e.target.closest('[data-act-now]');
    if(nowBtn){
      if(actIsLive()){ openFocusMode(); return; }
      const sessions=actTodaySessions();
      const now=new Date();const nowMin=now.getHours()*60+now.getMinutes();
      const target=sessions.find(s=>!s.done && s.startMin!=null && s.startMin>=nowMin)||sessions.find(s=>!s.done);
      if(target) actStart(target.subject,{sid:target.id,topic:target.topic||''});
      else openQuickStartChooser();
      return;
    }
    const planLink=e.target.closest('[data-go-today-plan]');
    if(planLink){
      switchView('plan');
      selectPlanView('timeline');
      gotoToday();
    }
  });
}
const _fmClose=document.getElementById('fmClose');
if(_fmClose) _fmClose.onclick=minimizeFocusMode;
const _fmPopoutBtn=document.getElementById('fmPopoutBtn');
if(_fmPopoutBtn) _fmPopoutBtn.onclick=(e)=>{ e.preventDefault(); openFocusPopWindow(); };
const _fmBackdrop=document.getElementById('fmBackdrop');
if(_fmBackdrop) _fmBackdrop.onclick=minimizeFocusMode;
const _fmCancel=document.getElementById('fmCancel');
if(_fmCancel) _fmCancel.onclick=confirmDiscardFocusActivity;
const _actWeeklyAdd=document.getElementById('actWeeklyAdd');
if(_actWeeklyAdd){
  _actWeeklyAdd.onclick=()=>{
    const now=new Date();
    const nowMin=Math.floor((now.getHours()*60+now.getMinutes())/15)*15;
    const startMin=Math.max(START_MIN,Math.min(END_MIN-60,nowMin));
    const subject=actSubject||((allSubjectsForSelect()[0]||{}).name||OTHER_SUBJECT);
    const activity={
      id:uid(),date:TODAY_KEY,subject,topic:'',
      startMin,endMin:Math.min(END_MIN,startMin+60),minutes:Math.min(60,END_MIN-startMin),
      tests:null,ts:Date.now()
    };
    openEditActivityModal(activity,()=>{
      renderActivityList();renderDashboard();renderPlanCalendar();renderTodayBoard();
    });
  };
}
const _focusMiniResume=document.getElementById('focusMiniResume');
if(_focusMiniResume) _focusMiniResume.onclick=()=>{
  if(!document.getElementById('view-activity')?.classList.contains('active')) switchView('activity');
  openFocusMode();
};
const _focusMiniStop=document.getElementById('focusMiniStop');
if(_focusMiniStop) _focusMiniStop.onclick=(e)=>{
  e.preventDefault();
  e.stopPropagation();
  if(typeof timerToggle==='function') timerToggle();
  renderFocusMiniBar();
};
renderFocusMiniBar();
setInterval(renderFocusMiniBar,1000);
setInterval(()=>{ try{ if(focusPopWin && !focusPopWin.closed) syncFocusPopWindow(false); }catch(e){} },1000);

function openQuickStartChooser(){
  const subjects=allSubjectsForSelect().filter(s=>s.name!==EXAM_SUBJECT);
  if(!subjects.length){toast('اول یک درس اضافه کن');return;}
  const selected=subjects.some(s=>s.name===actSubject)?actSubject:subjects[0].name;
  openModal(`
    <div class="modal-head">
      <div class="card-title">شروع سریع</div>
      <button class="icon-btn" data-close type="button" aria-label="بستن">✕</button>
    </div>
    <label class="lbl mt-0" for="quickStartSubject">درس</label>
    <select class="input" id="quickStartSubject">${subjectSelectOptions(subjects,selected,false)}</select>
    <label class="lbl" for="quickStartTopic">مبحث (اختیاری)</label>
    <input class="input" id="quickStartTopic" placeholder="مثلاً فصل یا گفتار">
    <div class="row mt-16">
      <button class="btn ghost" data-close type="button">انصراف</button>
      <button class="btn primary" id="quickStartConfirm" type="button">▶ شروع</button>
    </div>
  `);
  document.getElementById('quickStartConfirm').onclick=()=>{
    const subject=document.getElementById('quickStartSubject').value;
    const topic=document.getElementById('quickStartTopic').value.trim();
    closeModal();
    actStart(subject,{topic});
  };
}

/* ============ SUBJECT CHIPS ============ */
function updateActTestsVisibility(){
  const toggle=document.getElementById('actTestsToggle');const card=document.getElementById('actTestsToggleCard');const fields=document.getElementById('actTestFields');if(!toggle||!card||!fields)return;
  const can=subjectCanHaveTests(actSubject);
  if(!can){toggle.checked=false;card.classList.remove('on');fields.classList.add('hidden');}
}
function renderActivityHeader(){
  const j=d2j(actSelectedJDN);const dow=DOW[dowIndex(actSelectedJDN)];
  const titleEl=document.getElementById('actDateTitle');if(titleEl)titleEl.textContent=`${dow} ${fa(j.jd)} ${MONTHS[j.jm-1]}`;
  const nextBtn=document.getElementById('actNextDay');if(nextBtn)nextBtn.disabled=actSelectedJDN>=TODAY_JDN;
}

/* ============ INIT FORM ============ */
function initActivityForm(){
  renderActSubjects();
  const startHost=document.getElementById('actStartTime');
  const endHost=document.getElementById('actEndTime');
  let startTp=getTimePair('actStart');
  let endTp=getTimePair('actEnd');
  if(startHost && !startTp){
    startTp=mountTimePair('actStart',startHost,{
      onChange:()=>updateActDuration()
    });
    const now=new Date();let nowM=now.getHours()*60+now.getMinutes();
    nowM=Math.max(START_MIN,Math.min(END_MIN-60,Math.floor(nowM/SNAP)*SNAP));
    startTp.set(nowM);
  }
  if(endHost && !endTp){
    endTp=mountTimePair('actEnd',endHost,{
      onChange:()=>updateActDuration()
    });
    const s=startTp?startTp.get():null;const base=s!=null?s:16*60;
    endTp.set(Math.min(END_MIN,base+actQuickMin));
  }
  const quickBox=document.getElementById('actQuickChips');
  if(quickBox){
    quickBox.querySelectorAll('.quick-chip').forEach(chip=>{
      chip.onclick=()=>{
        quickBox.querySelectorAll('.quick-chip').forEach(c=>c.classList.remove('active'));
        chip.classList.add('active');
        actQuickMin=+chip.dataset.min;
        const s=getTimePairValue('actStart');
        if(s!=null)setTimePairValue('actEnd',Math.min(END_MIN,s+actQuickMin));
        updateActDuration();
      };
    });
  }
  renderActivityHeader();updateActDuration();updateActTestsVisibility();
  renderTodayBoard();
  applyActivityTab();
}
const _actPrevDay=document.getElementById('actPrevDay');
if(_actPrevDay)_actPrevDay.onclick=()=>{actSelectedJDN--;renderActivityHeader();};
const _actNextDay=document.getElementById('actNextDay');
if(_actNextDay)_actNextDay.onclick=()=>{if(actSelectedJDN>=TODAY_JDN)return;actSelectedJDN++;renderActivityHeader();};
const _actTodayBtn=document.getElementById('actTodayBtn');
if(_actTodayBtn)_actTodayBtn.onclick=()=>{actSelectedJDN=TODAY_JDN;renderActivityHeader();};
function renderActSubjects(){
  const list=allSubjectsForSelect();
  if(!list.find(s=>s.name===actSubject))actSubject=list[0]?list[0].name:'';
  const box=document.getElementById('actSubjects');
  if(!box) return;
  box.innerHTML=list.map(s=>`<div class="chip chip-subj ${s.name===actSubject?'active':''}" data-subj="${esc(s.name)}" style="--c:${s.color};border-color:${s.color}55;background:${s.color}1a">${esc(s.name)}</div>`).join('');
  updateActTestsVisibility();
}
const _actSubjectsBox=document.getElementById('actSubjects');
if(_actSubjectsBox)_actSubjectsBox.addEventListener('click',(e)=>{const c=e.target.closest('.chip[data-subj]');if(!c)return;actSubject=c.dataset.subj;renderActSubjects();});
const _actTestsToggle=document.getElementById('actTestsToggle');
if(_actTestsToggle)_actTestsToggle.addEventListener('change',(e)=>{document.getElementById('actTestsToggleCard').classList.toggle('on',e.target.checked);document.getElementById('actTestFields').classList.toggle('hidden',!e.target.checked);updateActPercent();});
['actCorrect','actWrong','actBlank'].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('input',updateActPercent);});

function updateActPercent(){
  const cEl=document.getElementById('actCorrect'),wEl=document.getElementById('actWrong'),bEl=document.getElementById('actBlank');
  const c=cEl?readInt(cEl.value,0):0,w=wEl?readInt(wEl.value,0):0,b=bEl?readInt(bEl.value,0):0;
  const t=c+w+b;const p=t?Math.max(0,Math.round((3*c-w)/(3*t)*100)):0;
  const out=document.getElementById('actPercentLive');
  if(out) out.textContent=fa(p)+'٪';
}
function updateActDuration(){
  const d=document.getElementById('actDuration');
  if(!d) return;
  const s=getTimePairValue('actStart');
  const e=getTimePairValue('actEnd');
  if(s==null||e==null){d.textContent='مدت: —';d.style.color='#8b94ad';d.classList.remove('is-ok','is-bad');return;}
  if(e>s){d.textContent='مدت: '+hmString(e-s);d.style.color='#22d3ee';d.classList.add('is-ok');d.classList.remove('is-bad');}
  else if(e===s){d.textContent='شروع و پایان برابرند';d.style.color='#f43f5e';d.classList.add('is-bad');d.classList.remove('is-ok');}
  else{d.textContent='پایان باید بعد از شروع باشد';d.style.color='#f43f5e';d.classList.add('is-bad');d.classList.remove('is-ok');}
}

/* ============ SAVE ACTIVITY (legacy manual form, kept if markup exists) ============ */
const _actSaveBtn=document.getElementById('actSave');
if(_actSaveBtn)_actSaveBtn.onclick=()=>{
  if(!actSubject){toast('اول یک درس اضافه کن');return;}
  const dateKey=jKey(d2j(actSelectedJDN));
  const sMin=getTimePairValue('actStart');
  const eMin=getTimePairValue('actEnd');
  if(sMin==null||eMin==null){toast('ساعت‌ها را درست وارد کن');return;}
  if(eMin<=sMin){toast('پایان باید بعد از شروع باشد');return;}
  const topic=document.getElementById('actTopic').value.trim();
  const hasTests=document.getElementById('actTestsToggle').checked&&subjectCanHaveTests(actSubject);
  const tests=hasTests?{correct:readInt(document.getElementById('actCorrect').value,0),wrong:readInt(document.getElementById('actWrong').value,0),blank:readInt(document.getElementById('actBlank').value,0)}:null;
  state.activities.push({id:uid(),date:dateKey,subject:actSubject,topic,startMin:sMin,endMin:eMin,minutes:eMin-sMin,tests,ts:Date.now()});
  save();
  document.getElementById('actTopic').value='';
  document.getElementById('actCorrect').value='';document.getElementById('actWrong').value='';document.getElementById('actBlank').value='';
  document.getElementById('actPercentLive').textContent='۰٪';
  document.getElementById('actTestsToggle').checked=false;
  document.getElementById('actTestsToggleCard').classList.remove('on');
  document.getElementById('actTestFields').classList.add('hidden');
  renderActivityList();renderDashboard();renderPlanCalendar();renderTodayBoard();
  if(typeof renderWeeklyReport==='function') renderWeeklyReport();
  toast('ثبت شد ✓');
};

/* ============ ACTIVITY LIST ============ */
/* ترتیب: روزها نزولی (جدیدترین بالا) • فعالیت‌های داخل هر روز صعودی */
let activityExpanded=false;

function ensureActivityRecentHeader(){
  const card=document.querySelector('.activity-recent-card');
  if(!card) return null;
  let header=card.querySelector('.activity-recent-header');
  if(header) return header;
  const title=card.querySelector('.card-title');
  if(!title) return null;
  header=document.createElement('div');
  header.className='activity-recent-header';
  card.insertBefore(header,title);
  header.appendChild(title);
  title.style.margin='0';
  return header;
}
function ensureActivityToggleBtn(){
  let btn=document.getElementById('actToggleMore');
  if(btn) return btn;
  const header=ensureActivityRecentHeader();
  if(!header) return null;
  btn=document.createElement('button');
  btn.id='actToggleMore';
  btn.className='act-toggle act-toggle--sm';
  btn.type='button';
  btn.style.display='none';
  header.appendChild(btn);
  return btn;
}
function updateActivityToggleButton(dayCount){
  const btn=ensureActivityToggleBtn();
  if(!btn) return;
  if(dayCount<=1){
    btn.style.display='none';
    return;
  }
  btn.style.display='';
  if(activityExpanded){
    btn.textContent='▲ بستن';
    btn.title='فقط جدیدترین روز';
  }else{
    btn.textContent=`▼ همه (${fa(dayCount)})`;
    btn.title='نمایش همه روزها';
  }
  btn.onclick=()=>{ activityExpanded=!activityExpanded; renderActivityList(); };
}

function renderActivityList(){
  // ⭐ Sort: date descending (newest first) + startMin ascending
  // Exam time is shown as an activity here too, using the same source as stats.
  const allKeys=[...new Set([...state.activities.map(a=>a.date),...state.exams.map(e=>e.date).filter(Boolean)])];
  const all=countedActivities(allKeys).sort((a,b)=>{
    if(a.date!==b.date) return a.date>b.date?-1:1;
    return (a.startMin||0)-(b.startMin||0);
  });
  const now=new Date();
  const currentJdn=g2d(now.getFullYear(),now.getMonth()+1,now.getDate());
  const box=document.getElementById('actList');
  if(!box)return;
  if(!all.length){
    box.innerHTML='<div class="muted text-center act-empty-note">هنوز فعالیتی ثبت نشده.</div>';
    updateActivityToggleButton(0);
    return;
  }
  const groups={};const order=[];
  all.forEach(a=>{
    if(!groups[a.date]){groups[a.date]=[];order.push(a.date);}
    groups[a.date].push(a);
  });
  updateActivityToggleButton(order.length);
  // ⭐ Closed = only newest day (order[0])
  const groupsToShow=activityExpanded?order:order.slice(0,1);

  let html='';
  groupsToShow.forEach(k=>{
    const jdn=jdnFromKey(k);const j=parseKey(k);const diff=currentJdn-jdn;let dayTag='';
    if(diff===0)dayTag='امروز';
    else if(diff===1)dayTag='دیروز';
    else if(diff===2)dayTag='پریروز';
    else if(diff>0)dayTag=fa(diff)+' روز پیش';
    const dateLabel=`${DOW[dowIndex(jdn)]} ${fa(j.jd)} ${MONTHS[j.jm-1]}`;
    const actsInDay=groups[k];const totalDayMin=sumMinutes(actsInDay);
    html+=`<div class="agenda-group"><div class="agenda-group-head"><span>${dateLabel}</span>${dayTag?`<span class="agh-date">• ${dayTag}</span>`:''}<span class="agh-line"></span><span class="agh-date">${fa(actsInDay.length)} فعالیت • ${hmTotalStr(totalDayMin)}</span></div><ul class="act-agenda-list">`;
    // ⭐ Virtualization (BUG #8): render only first 50 items per day, with "show more" chip
    const acts=actsInDay.slice(0,50);
    acts.forEach(a=>{
      const c=subjColor(a.subject);
      const isOther=a.subject===OTHER_SUBJECT;
      const isExamAnalysis=!!a.isExamAnalysisActivity;
      const hasTopic=a.topic&&a.topic.trim();
      const displayName=isExamAnalysis?'تحلیل آزمون':(isOther&&hasTopic?a.topic.trim():a.subject);
      const showTopicLine=!isOther||!hasTopic;
      let timeStr='';
      if(a.startMin!=null&&a.endMin!=null)timeStr=`${minToStr(a.startMin)} — ${minToStr(a.endMin)}`;
      let sub=timeStr?timeStr+' • ':'';sub+=fa(a.minutes)+' دقیقه';
      if(isExamAnalysis)sub+=` • ${esc(a.examName||'آزمون')}`;
      if(a.tests){
        const t=a.tests.correct+a.tests.wrong+a.tests.blank;
        const p=t?Math.max(0,Math.round((3*a.tests.correct-a.tests.wrong)/(3*t)*100)):0;
        sub+=` • ${fa(t)} تست • ${fa(p)}٪`;
      }
      const topicLineHtml=isExamAnalysis
        ? `<div class="act-agenda-topic">${esc(a.examName||a.topic||'آزمون')}</div>`
        : (showTopicLine
          ? (hasTopic?`<div class="act-agenda-topic">${esc(a.topic)}</div>`:`<div class="act-agenda-topic no-topic">بدون مبحث</div>`)
          : (isOther?`<div class="act-agenda-topic other-note">📌 سایر فعالیت</div>`:''));
      const examId=a.examId||String(a.id).replace(/^(exam-|analysis-)/,'');
      const examAttrs=isExamAnalysis?` data-exam-analysis-activity="${esc(examId)}"`:(a.isExamActivity?` data-exam-activity="${esc(examId)}"`:'');
      const actions=a.isExamActivity
        ? `<button class="li-edit" data-edit="${esc(a.id)}" title="${isExamAnalysis?'ویرایش زمان تحلیل':'ویرایش زمان آزمون'}">✎</button>`
        : `<button class="li-edit" data-edit="${esc(a.id)}">✎</button><button class="li-del" data-del="${esc(a.id)}">×</button>`;
      html+=`<li class="act-agenda-item${a.isExamActivity?' exam-agenda-item':''}${isExamAnalysis?' exam-analysis-item':''}"${examAttrs}><span class="act-agenda-dot" style="--c:${c}"></span><div class="act-agenda-card"><div class="act-agenda-top"><div class="min-w-0 flex-1"><div class="act-agenda-title">${a.isExamActivity?'📝 ':''}${esc(displayName)}</div>${topicLineHtml}</div><div class="act-agenda-actions">${actions}</div></div><div class="act-agenda-sub">${sub}</div></div></li>`;
    });
    if(actsInDay.length>50){
      html+=`<div class="act-more-chip" data-more-day="${k}">×${actsInDay.length-50} فعالیت دیگر + نمایش بیشتر</div>`;
    }
    html+='</ul></div>';
  });
  box.innerHTML=html;
}
function refreshActivityViews(){
  renderActivityList();renderDashboard();renderPlanCalendar();renderTodayBoard();
  if(typeof renderWeeklyReport==='function')renderWeeklyReport();
}
document.getElementById('actList').addEventListener('click',(e)=>{
  const analysisItem=e.target.closest('[data-exam-analysis-activity]');
  if(analysisItem){
    if(typeof openExamAnalysisTimeModal==='function')openExamAnalysisTimeModal(analysisItem.dataset.examAnalysisActivity,refreshActivityViews);
    return;
  }
  const examItem=e.target.closest('[data-exam-activity]');
  if(examItem){
    if(typeof openExamTimeModal==='function')openExamTimeModal(examItem.dataset.examActivity,refreshActivityViews);
    return;
  }
  const ed=e.target.closest('[data-edit]');
  if(ed){
    if(ed.dataset.edit.startsWith('analysis-')){
      if(typeof openExamAnalysisTimeModal==='function')openExamAnalysisTimeModal(ed.dataset.edit.slice(9),refreshActivityViews);
      return;
    }
    if(ed.dataset.edit.startsWith('exam-')){
      if(typeof openExamTimeModal==='function')openExamTimeModal(ed.dataset.edit.slice(5),refreshActivityViews);
      return;
    }
    const a=state.activities.find(x=>x.id===ed.dataset.edit);
    if(a)openEditActivityModal(a,refreshActivityViews);
    return;
  }
  const del=e.target.closest('[data-del]');if(del){state.activities=state.activities.filter(a=>a.id!==del.dataset.del);save();refreshActivityViews();toast('حذف شد');}
});

/* ============ EDIT ACTIVITY ============ */
function openEditActivityModal(a,onDone,draft){
  const isNew=!state.activities.includes(a);
  const dateKey=draft?.date||a.date||TODAY_KEY;
  const subject=draft?.subject||a.subject||actSubject;
  const list=allSubjectsForSelect();const subjOpts=subjectSelectOptions(list,subject,true);
  const canTests=subjectCanHaveTests(subject);
  const testsEnabled=draft?draft.testsEnabled:!!a.tests;
  const startValue=draft?draft.startMin:a.startMin;
  const endValue=draft?draft.endMin:a.endMin;
  const topic=draft?draft.topic:(a.topic||'');
  const testCounts=draft?draft.testCounts:(a.tests||{});
  openModal(`
    <div class="modal-head">
      <div class="card-title">${isNew?'ثبت فعالیت':'ویرایش فعالیت'}</div>
      <button class="icon-btn" data-close>✕</button>
    </div>
    <label class="lbl mt-0">تاریخ</label>
    <button class="input text-right cursor-pointer" id="eaDatePicker" type="button">${esc(keyLabel(dateKey))}　📅</button>
    <label class="lbl">درس</label>
    <select class="input" id="eaSubject">${subjOpts}</select>
    <label class="lbl">مبحث</label>
    <input class="input" id="eaTopic" value="${esc(topic)}">
    <div class="grid2 mt-12">
      <div><label class="lbl">شروع</label><div class="time-pair" id="eaStartWrap"></div></div>
      <div><label class="lbl">پایان</label><div class="time-pair" id="eaEndWrap"></div></div>
    </div>
    <div class="toggle-card ${testsEnabled&&canTests?'on':''} mt-16 ${canTests?'':'hidden'}" id="eaTestsCard">
      <div><div class="fw-700 fs-13">تست زدم</div></div>
      <label class="switch"><input type="checkbox" id="eaTestsToggle" ${testsEnabled&&canTests?'checked':''}><span></span></label>
    </div>
    <div id="eaTestFields" class="mt-12 ${testsEnabled&&canTests?'':'hidden'}">
      <div class="grid3">
        <input dir="ltr" inputmode="numeric" class="input num-input" id="eaCorrect" type="text" value="${(testCounts.correct===0||testCounts.correct)?fa(testCounts.correct):''}" placeholder="درست">
        <input dir="ltr" inputmode="numeric" class="input num-input" id="eaWrong" type="text" value="${(testCounts.wrong===0||testCounts.wrong)?fa(testCounts.wrong):''}" placeholder="غلط">
        <input dir="ltr" inputmode="numeric" class="input num-input" id="eaBlank" type="text" value="${(testCounts.blank===0||testCounts.blank)?fa(testCounts.blank):''}" placeholder="نزده">
      </div>
    </div>
    <div class="row mt-16">
      ${isNew?'':'<button class="btn danger" id="eaDel">حذف</button>'}
      <button class="btn primary" id="eaSave">ذخیره</button>
    </div>
    ${isNew?'':'<button class="btn session-convert mt-8" id="eaConvertToSession">🔄 تبدیل به تایم‌بلاک</button>'}
  `);
  const startTp=mountTimePair('eaStart',document.getElementById('eaStartWrap'),{value:startValue!=null?startValue:null});
  const endTp=mountTimePair('eaEnd',document.getElementById('eaEndWrap'),{value:endValue!=null?endValue:null});
  const tgl=document.getElementById('eaTestsToggle');
  document.getElementById('eaDatePicker').onclick=()=>{
    const savedDraft={
      date:dateKey,
      subject:document.getElementById('eaSubject').value,
      topic:document.getElementById('eaTopic').value,
      startMin:startTp.get(),
      endMin:endTp.get(),
      testsEnabled:tgl.checked,
      testCounts:{
        correct:document.getElementById('eaCorrect').value,
        wrong:document.getElementById('eaWrong').value,
        blank:document.getElementById('eaBlank').value
      }
    };
    openJalaliDatePicker({
      title:'تاریخ فعالیت',
      initialKey:dateKey,
      onPick:key=>openEditActivityModal(a,onDone,{...savedDraft,date:key})
    });
  };
  tgl.onchange=()=>{document.getElementById('eaTestsCard').classList.toggle('on',tgl.checked);document.getElementById('eaTestFields').classList.toggle('hidden',!tgl.checked);};
  document.getElementById('eaSubject').onchange=(e)=>{const can=subjectCanHaveTests(e.target.value);const card=document.getElementById('eaTestsCard');card.classList.toggle('hidden',!can);if(!can){tgl.checked=false;card.classList.remove('on');document.getElementById('eaTestFields').classList.add('hidden');}};
  document.getElementById('eaSave').onclick=()=>{
    const s=startTp.get();const e=endTp.get();
    if(s==null||e==null||e<=s){toast('ساعت‌ها معتبر نیستند');return;}
    a.date=dateKey;
    a.subject=document.getElementById('eaSubject').value;
    a.topic=document.getElementById('eaTopic').value.trim();
    a.startMin=s;a.endMin=e;a.minutes=e-s;
    if(subjectCanHaveTests(a.subject)&&tgl.checked){a.tests={correct:readInt(document.getElementById('eaCorrect').value,0),wrong:readInt(document.getElementById('eaWrong').value,0),blank:readInt(document.getElementById('eaBlank').value,0)};}else a.tests=null;
    if(isNew){
      state.activities.push(a);
      actSubject=a.subject;
    }
    save();closeModal();if(onDone)onDone();if(typeof renderWeeklyReport==='function') renderWeeklyReport();toast('ذخیره شد');
  };
  const deleteBtn=document.getElementById('eaDel');
  if(deleteBtn) deleteBtn.onclick=()=>{state.activities=state.activities.filter(x=>x.id!==a.id);save();closeModal();if(onDone)onDone();if(typeof renderWeeklyReport==='function') renderWeeklyReport();toast('حذف شد');};
    const convBtn=document.getElementById('eaConvertToSession');
  if(convBtn)convBtn.onclick=async()=>{
    const ok = await openConfirmModal({
      title: 'تبدیل به جلسه برنامه',
      message: 'این فعالیت به جلسه/بلاک برنامه تبدیل شود؟',
      confirmText: 'تبدیل کن',
      cancelText: 'انصراف'
    });
    if(!ok) return;
    if(typeof window.convertActivityToSession==='function'){
      window.convertActivityToSession(a.id);
      closeModal();
      if(onDone)onDone();
      if(typeof renderPlan==='function')renderPlan();
      if(typeof renderActivityList==='function')renderActivityList();
      if(typeof renderDashboard==='function')renderDashboard();
      if(typeof renderWeeklyReport==='function')renderWeeklyReport();
      toast('به جلسه برنامه تبدیل شد ✓');
    }else{
      toast('تابع تبدیل در دسترس نیست');
    }
  };
}
function openActivityInfo(id){
  if(id&&id.startsWith('analysis-')){
    if(typeof openExamAnalysisTimeModal==='function')openExamAnalysisTimeModal(id.slice(9),refreshActivityViews);
    return;
  }
  if(id&&id.startsWith('exam-')){
    if(typeof openExamTimeModal==='function')openExamTimeModal(id.slice(5),refreshActivityViews);
    return;
  }
  const a=state.activities.find(x=>x.id===id);if(!a)return;
  openEditActivityModal(a,()=>{renderActivityList();renderDashboard();renderPlanCalendar();if(typeof renderWeeklyReport==='function') renderWeeklyReport();if(document.getElementById('view-plan').classList.contains('active'))renderBlocks();});
}

/* ============================================================
   SLEEP
   ============================================================ */
const _openSleepBtn=document.getElementById('openSleepBtn');
if(_openSleepBtn)_openSleepBtn.onclick=()=>openSleepModal();
let sleepSelectedJDN=TODAY_JDN;

function sleepDateLabel(key){const j=parseKey(key);return`${fa(j.jd)} ${MONTHS[j.jm-1]} ${fa(j.jy)}`;}
function refreshSleepViews(){save();renderSleepEntryList();renderDashboard();renderPlanCalendar();if(typeof renderWeeklyReport==='function') renderWeeklyReport();if(document.getElementById('view-plan')?.classList.contains('active'))renderBlocks();}

function calcSleepDuration(startMin,endMin){
  if(startMin==null||endMin==null)return null;
  if(endMin>startMin)return{dur:endMin-startMin,overnight:false};
  if(endMin<startMin)return{dur:(1440-startMin)+endMin,overnight:true};
  return{dur:0,overnight:false};
}

function openSleepModal(initialJdn,editId){
  const editing=editId?state.sleeps.find(x=>x.id===editId):null;
  sleepSelectedJDN=initialJdn!=null?initialJdn:TODAY_JDN;
  const isEditing=!!editing;
  let ranges=[];
  let loadedDayIds=new Set();
  const loadDayRanges=()=>{
    if(editing){
      ranges=[{id:editing.id,startMin:editing.startMin,endMin:editing.endMin}];
      loadedDayIds=new Set();
      return;
    }
    const dayKey=jKey(d2j(sleepSelectedJDN));
    const daySleeps=state.sleeps.filter(s=>s.date===dayKey||(s.endDate||s.date)===dayKey).sort((a,b)=>(a.startMin??0)-(b.startMin??0));
    loadedDayIds=new Set(daySleeps.map(s=>s.id));
    ranges=daySleeps.length ? daySleeps.map(s=>({id:s.id,startMin:s.startMin,endMin:s.endMin})) : [{id:uid(),startMin:23*60,endMin:7*60}];
  };
  loadDayRanges();
  openModal(`
    <div class="modal-head">
      <div class="card-title">${editing?'✏️ ویرایش خواب':'ثبت خواب'}</div>
      <button class="icon-btn" data-close>✕</button>
    </div>
    <div class="day-nav-mini">
      <button class="day-arrow-sm" id="slPrevDay">‹</button>
      <div class="title" id="slDayTitle">—</div>
      <button class="day-arrow-sm" id="slNextDay">›</button>
    </div>
    <div class="muted sleep-hint">
      💡 تاریخ بالا = روزی که بیدار شدی<br>
      اگر خواب از نیمه‌شب رد بشه، خودکار «شبانه» تشخیص داده می‌شه.
    </div>
    <div id="slRanges"></div>
    ${!isEditing?`<button type="button" class="btn indigo mt-6" id="slAddRange">+ افزودن بازه دیگر (مثلاً چرت)</button>`:''}
    <div class="sleep-preview" id="slPreview"></div>
    <div class="row mt-14">
      <button class="btn ghost" data-close>انصراف</button>
      <button class="btn primary" id="slSave">${editing?'ذخیره':'ثبت'}</button>
    </div>
    <div class="card-title mt-22">خواب‌های این روز</div>
    <div class="entry-list" id="slList"></div>
  `);
  const clearSlPairs=()=>{
    for(const key of Array.from(window._timePairs.keys())){
      if(key.startsWith('slStart')||key.startsWith('slEnd'))window._timePairs.delete(key);
    }
  };
  const updateDayLabel=()=>{
    const j=d2j(sleepSelectedJDN);
    document.getElementById('slDayTitle').innerHTML=`${DOW[dowIndex(sleepSelectedJDN)]} ${fa(j.jd)} ${MONTHS[j.jm-1]}`;
    document.getElementById('slNextDay').disabled=sleepSelectedJDN>=TODAY_JDN;
  };
  const updateInfo=()=>{
    ranges.forEach((r,i)=>{
      const infoEl=document.getElementById('slInfo'+i);
      if(!infoEl)return;
      const startTp=getTimePair('slStart'+i);
      const endTp=getTimePair('slEnd'+i);
      const s=startTp?startTp.get():r.startMin;
      const e=endTp?endTp.get():r.endMin;
      r.startMin=s;r.endMin=e;
      if(s==null||e==null){
        infoEl.className='sleep-range-info warn';
        infoEl.innerHTML='⚠️ ساعت شروع و پایان را وارد کن';
        return;
      }
      const calc=calcSleepDuration(s,e);
      if(!calc||calc.dur<=0||calc.dur>14*60){
        infoEl.className='sleep-range-info warn';
        infoEl.innerHTML=`⚠️ مدت نامعتبر (${calc?hmString(calc.dur):'—'})`;
        return;
      }
      infoEl.className='sleep-range-info ok';
      const typeBadge=calc.overnight
        ?`<span class="chip-mini night">شبانه</span>`
        :`<span class="chip-mini day">☀️ چرت روزانه</span>`;
      infoEl.innerHTML=`${typeBadge} مدت: <b class="text-white">${hmString(calc.dur)}</b>`;
    });
    updateTotalPreview();
  };
  const updateTotalPreview=()=>{
    const preview=document.getElementById('slPreview');
    if(!preview)return;
    let total=0;let count=0;
    ranges.forEach((r,i)=>{
      const startTp=getTimePair('slStart'+i);
      const endTp=getTimePair('slEnd'+i);
      const s=startTp?startTp.get():r.startMin;
      const e=endTp?endTp.get():r.endMin;
      if(s==null||e==null)return;
      const calc=calcSleepDuration(s,e);
      if(!calc||calc.dur<=0||calc.dur>14*60)return;
      total+=calc.dur;count++;
    });
    if(count>0&&total>0){
      preview.className='sleep-preview show';
      preview.innerHTML=`مجموع: <b>${hmString(total)}</b> در ${fa(count)} بازه`;
    }else{
      preview.className='sleep-preview';
    }
  };
  const renderRanges=()=>{
    clearSlPairs();
    const box=document.getElementById('slRanges');
    box.innerHTML=ranges.map((r,i)=>`
      <div class="sleep-range" data-rid="${r.id}" data-idx="${i}">
        <div class="sleep-range-head">
          <span class="sleep-range-title">بازه ${fa(i+1)}</span>
          ${ranges.length>1?`<button type="button" class="sleep-range-del" data-del-idx="${i}">✕ حذف</button>`:''}
        </div>
        <div class="grid2 gap-6">
          <div>
            <label class="lbl mt-0 fs-10h">شروع</label>
            <div class="time-pair" id="slStartWrap${i}"></div>
          </div>
          <div>
            <label class="lbl mt-0 fs-10h">پایان</label>
            <div class="time-pair" id="slEndWrap${i}"></div>
          </div>
        </div>
        <div class="sleep-range-info" id="slInfo${i}">—</div>
      </div>
    `).join('');
    ranges.forEach((r,i)=>{
      mountTimePair('slStart'+i,document.getElementById('slStartWrap'+i),{
        value:r.startMin,
        onChange:()=>updateInfo()
      });
      mountTimePair('slEnd'+i,document.getElementById('slEndWrap'+i),{
        value:r.endMin,
        onChange:()=>updateInfo()
      });
    });
    box.querySelectorAll('[data-del-idx]').forEach(btn=>{
      btn.onclick=()=>{
        ranges.splice(+btn.dataset.delIdx,1);
        renderRanges();
      };
    });
    updateInfo();
  };
  const reloadForSelectedDay=()=>{
    if(editing) return;
    loadDayRanges();
    renderRanges();
  };
  updateDayLabel();
  renderRanges();
  renderSleepEntryList();
  document.getElementById('slPrevDay').onclick=()=>{sleepSelectedJDN--;updateDayLabel();reloadForSelectedDay();renderSleepEntryList();};
  document.getElementById('slNextDay').onclick=()=>{if(sleepSelectedJDN<TODAY_JDN){sleepSelectedJDN++;updateDayLabel();reloadForSelectedDay();renderSleepEntryList();}};
  const addRangeBtn=document.getElementById('slAddRange');
  if(addRangeBtn)addRangeBtn.onclick=()=>{
    ranges.push({id:uid(),startMin:14*60,endMin:15*60});
    renderRanges();
  };
  document.getElementById('slSave').onclick=()=>{
    const validRanges=[];
    ranges.forEach((r,i)=>{
      const startTp=getTimePair('slStart'+i);
      const endTp=getTimePair('slEnd'+i);
      const s=startTp?startTp.get():r.startMin;
      const e=endTp?endTp.get():r.endMin;
      if(s==null||e==null)return;
      const calc=calcSleepDuration(s,e);
      if(!calc||calc.dur<=0||calc.dur>14*60)return;
      validRanges.push({id:r.id,startMin:s,endMin:e,calc});
    });
    if(!validRanges.length){toast('حداقل یک بازه معتبر وارد کن');return;}
    if(editing){
      state.sleeps=state.sleeps.filter(x=>x.id!==editing.id);
      validRanges.forEach((vr,idx)=>{
        const calc=vr.calc;
        const startKey=calc.overnight?jKey(d2j(sleepSelectedJDN-1)):jKey(d2j(sleepSelectedJDN));
        const endKey=jKey(d2j(sleepSelectedJDN));
        const isNap=!calc.overnight;
        state.sleeps.push({
          id:idx===0?editing.id:uid(),
          date:startKey,
          endDate:endKey,
          startMin:vr.startMin,
          endMin:vr.endMin,
          minutes:calc.dur,
          nap:isNap,
          ts:Date.now()
        });
      });
    }else{
      state.sleeps=state.sleeps.filter(x=>!loadedDayIds.has(x.id));
      validRanges.forEach((vr)=>{
        const calc=vr.calc;
        const startKey=calc.overnight?jKey(d2j(sleepSelectedJDN-1)):jKey(d2j(sleepSelectedJDN));
        const endKey=jKey(d2j(sleepSelectedJDN));
        const isNap=!calc.overnight;
        state.sleeps.push({
          id:loadedDayIds.has(vr.id)?vr.id:uid(),
          date:startKey,
          endDate:endKey,
          startMin:vr.startMin,
          endMin:vr.endMin,
          minutes:calc.dur,
          nap:isNap,
          ts:Date.now()
        });
      });
    }
    refreshSleepViews();
    closeModal();
    toast('ثبت شد ✓');
  };
}

function renderSleepEntryList(){
  const box=document.getElementById('slList');if(!box)return;
  const dayKey=jKey(d2j(sleepSelectedJDN));
  const list=state.sleeps.filter(s=>s.date===dayKey||(s.endDate||s.date)===dayKey).sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(!list.length){box.innerHTML='<div class="muted text-center act-list-empty">خوابی ثبت نشده</div>';return;}
  box.innerHTML=list.map(s=>{
    const ov=s.date!==(s.endDate||s.date);
    const tag=ov?'شبانه':'چرت';
    return`<div class="entry-row"><div class="er-main cursor-pointer" data-edit-sleep="${s.id}"><div class="er-title">${sleepDateLabel(s.date)}${ov?' → '+sleepDateLabel(s.endDate):''} <span class="sleep-tag">${tag}</span></div><div class="er-sub">${minToStr(s.startMin)} تا ${minToStr(s.endMin)} (${hmString(s.minutes)})</div></div><button class="li-edit" data-edit-sleep="${s.id}">✎</button><button class="er-del" data-sid="${s.id}">×</button></div>`;
  }).join('');
  box.querySelectorAll('[data-edit-sleep]').forEach(el=>el.onclick=()=>openSleepInfo(el.dataset.editSleep));
  box.querySelectorAll('[data-sid]').forEach(b=>b.onclick=()=>{state.sleeps=state.sleeps.filter(x=>x.id!==b.dataset.sid);refreshSleepViews();toast('حذف شد');});
}
function openSleepInfo(id){const s=state.sleeps.find(x=>x.id===id);if(!s)return;openSleepModal(jdnFromKey(s.endDate||s.date),s.id);}

/* ============ PHONE ============ */
const _openPhoneBtn=document.getElementById('openPhoneBtn');
if(_openPhoneBtn)_openPhoneBtn.onclick=()=>openPhoneModal();
let phoneSelectedJDN=TODAY_JDN;
function openPhoneModal(initialJdn){
  phoneSelectedJDN=initialJdn!=null?initialJdn:TODAY_JDN;
  openModal(`<div class="modal-head"><div class="card-title">ثبت کار با گوشی</div><button class="icon-btn" data-close>✕</button></div><div class="day-nav-mini"><button class="day-arrow-sm" id="phPrevDay">‹</button><div class="title" id="phDayTitle">—</div><button class="day-arrow-sm" id="phNextDay">›</button></div><label class="lbl mt-0">مدت استفاده</label><div class="time-pair" id="phTimeWrap"></div><button class="btn primary phone-save mt-16" id="phSave">ثبت</button><div class="card-title mt-22">رکوردهای این روز</div><div class="entry-list" id="phList"></div>`);
  const phTp=mountTimePair('phTime',document.getElementById('phTimeWrap'),{});
  const updateDay=()=>{const j=d2j(phoneSelectedJDN);const dow=DOW[dowIndex(phoneSelectedJDN)];document.getElementById('phDayTitle').innerHTML=`${dow} ${fa(j.jd)} ${MONTHS[j.jm-1]}`;document.getElementById('phNextDay').disabled=phoneSelectedJDN>=TODAY_JDN;};
  updateDay();
  document.getElementById('phPrevDay').onclick=()=>{phoneSelectedJDN--;updateDay();renderPhoneEntryList();};
  document.getElementById('phNextDay').onclick=()=>{if(phoneSelectedJDN>=TODAY_JDN)return;phoneSelectedJDN++;updateDay();renderPhoneEntryList();};
  renderPhoneEntryList();
  document.getElementById('phSave').onclick=()=>{
    const dateKey=jKey(d2j(phoneSelectedJDN));
    const minutes=phTp.get()||0;
    if(minutes<=0){toast('مقدار معتبر وارد کن');return;}
    state.phones.push({id:uid(),date:dateKey,minutes,ts:Date.now()});
    save();toast('ثبت شد');renderPhoneEntryList();renderDashboard();
    if(typeof renderWeeklyReport==='function') renderWeeklyReport();
    phTp.set(null);
  };
}
function renderPhoneEntryList(){
  const box=document.getElementById('phList');if(!box)return;
  const dayKey=jKey(d2j(phoneSelectedJDN));
  const list=state.phones.filter(p=>p.date===dayKey).sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(!list.length){box.innerHTML='<div class="muted text-center act-list-empty">ثبت نشده</div>';return;}
  box.innerHTML=list.map(p=>`<div class="entry-row"><div class="er-main"><div class="er-title text-red">${hmString(p.minutes)}</div></div><button class="er-del" data-pid="${p.id}">×</button></div>`).join('');
  box.querySelectorAll('[data-pid]').forEach(b=>b.onclick=()=>{state.phones=state.phones.filter(x=>x.id!==b.dataset.pid);save();renderPhoneEntryList();renderDashboard();if(typeof renderWeeklyReport==='function') renderWeeklyReport();});
}


/* ============================================================
   TEST COUNTER (activity tab)
   ============================================================ */
/* ============================================================
   TRACKER — شمارنده تست (split from 05-class-tools.js)
   ============================================================ */

let trkCounts={correct:0,wrong:0,blank:0};
const TRK_COEF=1/3;
let trkCoef=TRK_COEF;
const TRK_STATE_KEY='tracker';

function loadTracker(){
  try{
    const d=JSON.parse(localState.getSync(TRK_STATE_KEY)||'null');
    if(d){
      trkCounts={correct:Math.max(0,+d.correct||0),wrong:Math.max(0,+d.wrong||0),blank:Math.max(0,+d.blank||0)};
    }
  }catch(e){}
  trkCoef=TRK_COEF;
}
function saveTracker(){
  try{localState.setSync(TRK_STATE_KEY,JSON.stringify({...trkCounts,coef:TRK_COEF}));}catch(e){}
  try{ if(typeof window._trackerSaveHook==='function') window._trackerSaveHook(); }catch(e){}
}

function renderTracker(){
  document.querySelectorAll('.trk-input[data-input]').forEach(inp=>{
    const k=inp.dataset.input;
    inp.value=trkCounts[k]>0?fa(String(trkCounts[k])):'';
  });
  const total=trkCounts.correct+trkCounts.wrong+trkCounts.blank;
  const totalEl=document.getElementById('trkTotal');
  if(totalEl)totalEl.textContent=fa(total);
  const score=trkCounts.correct-trkCounts.wrong*trkCoef;
  const pct=total>0?(score/total*100):0;
  const pctEl=document.getElementById('trkPct');
  if(pctEl){
    pctEl.textContent=fa(pct.toFixed(1))+'٪';
    pctEl.classList.remove('negative','positive');
    if(total>0){if(pct<0)pctEl.classList.add('negative');else if(pct>0)pctEl.classList.add('positive');}
  }
  if(typeof updateUnifiedSaveState === 'function'){try{ updateUnifiedSaveState(); }catch(e){}}
  try{ if(typeof syncFocusPopWindow==='function') syncFocusPopWindow(false); }catch(e){}
}
function adjustTrack(field,delta){
  trkCounts[field]=Math.max(0,(trkCounts[field]||0)+delta);
  saveTracker();renderTracker();
}

document.querySelectorAll('.trk-btn').forEach(btn=>{
  const field=btn.closest('.trk-field').dataset.field;
  const delta=+btn.dataset.delta;
  btn.onclick=()=>adjustTrack(field,delta);
});
document.querySelectorAll('.trk-input[data-input]').forEach(inp=>{
  inp.oninput=()=>{
    const k=inp.dataset.input;
    const clean=toEnDigits(inp.value).replace(/[^0-9]/g,'').slice(0,4);
    const display=clean?fa(clean):'';
    if(inp.value!==display) inp.value=display;
    trkCounts[k]=clean?parseInt(clean,10):0;
    saveTracker();renderTracker();
  };
});
const _trkClearEl=document.getElementById('trkClear');
if(_trkClearEl)_trkClearEl.onclick=()=>{trkCounts={correct:0,wrong:0,blank:0};saveTracker();renderTracker();toast('پاک شد');};

/* Keyboard shortcuts only in timer tab */
document.addEventListener('keydown',(e)=>{
  const activityView=document.getElementById('view-activity');
  const focusMode=document.getElementById('focusMode');
  if(!activityView||!focusMode)return;
  if(!activityView.classList.contains('active'))return;
  if(!focusMode.classList.contains('open'))return;
  const examOverlay=document.getElementById('examOverlay');
  if(examOverlay&&examOverlay.style.display==='block')return;
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  const t=e.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'))return;
  if(document.getElementById('modalBackdrop').classList.contains('show'))return;
  if(e.key==='Escape'){ closeFocusMode(); return; }
  const map={KeyQ:['correct',1],KeyA:['correct',-1],KeyW:['wrong',1],KeyS:['wrong',-1],KeyE:['blank',1],KeyD:['blank',-1]};
  const hit=map[e.code];if(!hit)return;
  e.preventDefault();adjustTrack(hit[0],hit[1]);
});