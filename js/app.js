/* ---------- navigation ---------- */
let tab='home';
const TABS=['home','calendar','alarms'];
function show(v){for(const k of['home','folder','note','calendar','alarms','alarm'])$('v-'+k).classList.toggle('on',k===v);
  if(TABS.includes(v)){tab=v;TABS.forEach(k=>$('t-'+k).setAttribute('aria-current',k===v))}
  const list=TABS.includes(v)||v==='folder';$('fab').hidden=!list;document.querySelector('nav').hidden=!list;$('fab').setAttribute('aria-label',v==='alarms'?'New alarm':v==='calendar'?'New note on this day':v==='folder'&&curF?'Add to this folder':'New note');scrollTo(0,0)}
/* re-draw whatever is on screen after a change that may touch several modules */
function refresh(){if($('v-home').classList.contains('on'))renderHome();if($('v-folder').classList.contains('on'))renderFolder();if($('v-alarms').classList.contains('on'))renderAlarms();if($('v-calendar').classList.contains('on'))renderCalendar();if($('v-note').classList.contains('on'))noteLinksUI()}
$('t-home').onclick=()=>{show('home');renderHome()};$('t-alarms').onclick=()=>{show('alarms');renderAlarms()};$('t-calendar').onclick=()=>{show('calendar');renderCalendar()};
$('fab').onclick=()=>{if($('v-alarms').classList.contains('on'))return openAlarm();if($('v-calendar').classList.contains('on'))return calNewNote();if($('v-home').classList.contains('on'))curF='';else if($('v-folder').classList.contains('on')&&curF)return openAdd();openNote()};

/* ---------- remove the sample data older versions added on first run, but only what the user never touched ---------- */
const SEED_NOTES={'This week':'[x] Book dentist appointment\n[ ] Send invoice to client\n[ ] Renew gym membership\n#todo',
  'Morning routine':'Water, 10 min stretch, review today\'s top 3 tasks.\n#habits','App idea':'Floating home screen, quick alarm with my own song.'};
const SEED_FOLDERS={fclient:'Client A',fwork:'Work',fpers:'Personal'};
function clearSeed(){const seedN=S.notes.filter(n=>SEED_NOTES[n.title]===n.body&&!n.audio&&n.updated-n.created<=120e3);
  const ids=new Set(seedN.map(n=>n.id));
  S.alarms=S.alarms.filter(a=>!(a.label==='Wake up'&&a.time==='07:00'&&!a.on&&ids.has(a.noteId)));
  S.notes=S.notes.filter(n=>!ids.has(n.id));
  for(const id in SEED_FOLDERS){const f=S.folders.find(x=>x.id===id);if(!f||f.name!==SEED_FOLDERS[id]||f.pic)continue;
    const used=S.notes.some(n=>n.folder===id)||S.docs.some(d=>d.folder===id)||S.alarms.some(a=>a.folder===id)||S.emails.some(m=>m.folder===id)||S.folders.some(k=>k.parent===id);
    if(!used)S.folders=S.folders.filter(x=>x!==f)}}

/* ---------- boot ---------- */
(async()=>{document.title=APP_NAME;$('brand').innerHTML=esc(APP_NAME.replace(/\.$/,''))+(APP_NAME.endsWith('.')?'<span class="dot2">.</span>':'');
  idb=await openDB();const st=await kvGet('app2');
  if(st&&st.notes){S=Object.assign(S,st);S.folders=S.folders||[];S.docs=S.docs||[];S.emails=S.emails||[];S.accounts=S.accounts||[];S.emails.forEach(m=>{if(m.status==='due')m.status='planned'})}
  else save();
  if(!S.seedCleared){clearSeed();S.seedCleared=true;save()}
  try{if(!window.NATIVE&&'serviceWorker' in navigator&&location.protocol==='https:'&&!location.hostname.endsWith('claude.ai'))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
  qaSetMins(15);ringChips('qas','qafile',QA,false);renderHome();renderAlarms();setInterval(check,1000);setInterval(checkMail,5000);setInterval(()=>{if($('qsheet').classList.contains('on'))qaInfo()},20000);setInterval(()=>{if($('v-alarms').classList.contains('on'))renderAlarms();},30000);check();if(window.nativeBoot)nativeBoot();partnerBoot()})();
