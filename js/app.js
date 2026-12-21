/* ---------- navigation ---------- */
let tab='home';
const TABS=['home','calendar','alarms'];
function show(v){for(const k of['home','folder','note','calendar','alarms','alarm'])$('v-'+k).classList.toggle('on',k===v);
  if(TABS.includes(v)){tab=v;TABS.forEach(k=>$('t-'+k).setAttribute('aria-current',k===v))}
  const list=TABS.includes(v)||v==='folder';$('fab').hidden=!list;document.querySelector('nav').hidden=!list;$('fab').setAttribute('aria-label',v==='alarms'?'New alarm':v==='calendar'?'New note on this day':'New note');scrollTo(0,0)}
/* re-draw whatever is on screen after a change that may touch several modules */
function refresh(){if($('v-home').classList.contains('on'))renderHome();if($('v-folder').classList.contains('on'))renderFolder();if($('v-alarms').classList.contains('on'))renderAlarms();if($('v-calendar').classList.contains('on'))renderCalendar();if($('v-note').classList.contains('on'))noteLinksUI()}
$('t-home').onclick=()=>{show('home');renderHome()};$('t-alarms').onclick=()=>{show('alarms');renderAlarms()};$('t-calendar').onclick=()=>{show('calendar');renderCalendar()};
$('fab').onclick=()=>{if($('v-alarms').classList.contains('on'))return openAlarm();if($('v-calendar').classList.contains('on'))return calNewNote();if($('v-home').classList.contains('on'))curF='';openNote()};

/* ---------- boot ---------- */
(async()=>{document.title=APP_NAME;$('brand').innerHTML=esc(APP_NAME.replace(/\.$/,''))+(APP_NAME.endsWith('.')?'<span class="dot2">.</span>':'');
  idb=await openDB();const st=await kvGet('app2');
  if(st&&st.notes){S=Object.assign(S,st);S.folders=S.folders||[];S.docs=S.docs||[];S.emails=S.emails||[];S.accounts=S.accounts||[];S.emails.forEach(m=>{if(m.status==='due')m.status='planned'})}
  else{const t=Date.now();S.folders=[{id:'fwork',name:'Work',color:'#4f7cff',created:t},{id:'fpers',name:'Personal',color:'#12b76a',created:t},{id:'fclient',name:'Client A',color:'#f59f00',parent:'fwork',created:t}];S.notes=[
    {id:uid(),created:t,updated:t,title:'This week',body:'[x] Book dentist appointment\n[ ] Send invoice to client\n[ ] Renew gym membership\n#todo',pinned:true,color:'#4f7cff',audio:null,folder:'fwork'},
    {id:uid(),created:t-1,updated:t-60e3,title:'Morning routine',body:'Water, 10 min stretch, review today\'s top 3 tasks.\n#habits',pinned:false,color:'#12b76a',audio:null,folder:'fpers'},
    {id:uid(),created:t-2,updated:t-120e3,title:'App idea',body:'Floating home screen, quick alarm with my own song.',pinned:false,color:'',audio:null,folder:''}];
   S.alarms=[{id:uid(),...defAlarm(),time:'07:00',days:[1,2,3,4,5],label:'Wake up',noteId:S.notes[1].id,on:false,snoozeAt:null,lastKey:''}];save()}
  try{if(!window.NATIVE&&'serviceWorker' in navigator&&location.protocol==='https:'&&!location.hostname.endsWith('claude.ai'))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
  qaSetMins(15);ringChips('qas','qafile',QA,false);renderHome();renderAlarms();setInterval(check,1000);setInterval(checkMail,5000);setInterval(()=>{if($('qsheet').classList.contains('on'))qaInfo()},20000);setInterval(()=>{if($('v-alarms').classList.contains('on'))renderAlarms();},30000);check();if(window.nativeBoot)nativeBoot()})();
