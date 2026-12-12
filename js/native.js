/* ---------- Android app ----------
   Only runs inside the Android app (Capacitor). It hands every alarm to the phone's own alarm system,
   so alarms ring with the app closed and the phone locked. In a browser this file does nothing. */
(function(){
const Cap=window.Capacitor;
if(!Cap||!Cap.isNativePlatform||!Cap.isNativePlatform())return;
window.NATIVE=true;
const NA=Cap.registerPlugin?Cap.registerPlugin('NotedAlarm'):Cap.Plugins.NotedAlarm;
let ready=false,syncT=null;
document.querySelectorAll('.web-only').forEach(e=>e.hidden=true);
document.querySelectorAll('.native-only').forEach(e=>e.hidden=false);
$('armb').hidden=true;

/* what the phone needs to know about each alarm that is on. A reminder whose checklist item is done is left out. */
function payload(){return S.alarms.filter(a=>a.on&&!(a.item&&(Links.itemOf(a)||{}).done)).map(a=>{const n=Links.note(a.noteId);
  return{id:a.id,time:a.time,days:a.days||[],snoozeAt:a.snoozeAt||0,label:a.label||'Alarm',body:a.item?'☐ '+a.item:(n?n.title||'Note':''),snooze:a.snooze||9,vib:a.vib!==false,on:true}})}
function sync(){if(!ready)return;clearTimeout(syncT);syncT=setTimeout(()=>NA.sync({alarms:payload()}).catch(()=>{}),150)}
window.onSave=sync;

/* Stop, Snooze or a ring that happened while the app was closed */
async function takeEvents(){let ev=[];try{ev=(await NA.takeEvents()).events||[]}catch(e){}
  let changed=false;
  for(const e of ev){const a=S.alarms.find(x=>x.id===e.id);if(!a)continue;changed=true;
    if(e.type==='fired'){if(a.snoozeAt&&a.snoozeAt>e.at+60e3)continue;if(a.snoozeAt&&a.snoozeAt<=e.at+60e3)a.snoozeAt=null;else if(!a.days.length)a.on=false}
    else if(e.type==='snooze'){a.on=true;a.snoozeAt=e.at}
    else if(e.type==='stop'){a.snoozeAt=null;if(!a.days.length)a.on=false;if(a.quick)S.alarms=S.alarms.filter(x=>x!==a)}}
  if(changed){save();renderAlarms();renderHome()}}

/* the ringing screen for an alarm the phone is ringing. With the app on screen, play the alarm's own sound mix. */
const ownSound=a=>(a.ring&&a.ring.kind&&a.ring.kind!=='none')||Object.values(a.mix||{}).some(v=>v>0)||!!a.voice;
function showRing(id){if(!id||ringing)return;const a=S.alarms.find(x=>x.id===id);if(!a)return;
  fire(a,al=>{if(document.visibilityState!=='visible'||!ownSound(al))return;
    playAlarm(al);setTimeout(()=>{if(ringing===al&&ctx&&ctx.state==='running')NA.muteSound().catch(()=>{})},800)})}
window.nativeEndRing=()=>{NA.stopRinging().catch(()=>{})};

/* setup card: what the phone still has to allow */
async function setupCard(){let s;try{s=await NA.status()}catch(e){return}
  const miss=[];
  if(!s.notifications)miss.push(['notifications','Allow notifications so alarms can ring with the app closed.']);
  if(!s.fullScreen)miss.push(['fullScreen','Allow full-screen alarms so they show on the lock screen.']);
  if(!s.exact)miss.push(['exact','Allow "Alarms & reminders" so alarms ring on time.']);
  if(!s.battery)miss.push(['battery','Let Noted. run in the background so your phone does not delay alarms.']);
  $('phoneb').hidden=!miss.length;if(!miss.length)return;
  $('phonebt').textContent=miss[0][1];
  $('phonefix').onclick=async()=>{const w=miss[0][0];
    if(w==='notifications'){const r=await NA.requestNotifications().catch(()=>({}));if(!r.granted)await NA.openSettings({what:w});setupCard()}
    else NA.openSettings({what:w})}}

$('phonetest').onclick=e=>{e.preventDefault();NA.testIn({seconds:10}).then(()=>toast('Test alarm in 10 seconds. Close the app and lock the phone now.'))};

NA.addListener('ring',async e=>{await takeEvents();showRing(e.id)});
NA.addListener('quiet',async()=>{if(ringing)endRing();await takeEvents()});
async function onShow(){await takeEvents();setupCard();let r={};try{r=await NA.ringing()}catch(e){}
  if(r.id)showRing(r.id);else if(ringing)endRing()}
document.addEventListener('visibilitychange',()=>{if(ready&&document.visibilityState==='visible')onShow()});

/* called by app.js once the saved data is loaded */
window.nativeBoot=async()=>{
  try{const s=await NA.status();if(!s.notifications&&!localStorage.getItem('noted-asked')){localStorage.setItem('noted-asked','1');await NA.requestNotifications()}}catch(e){}
  await takeEvents();ready=true;sync();onShow()};
})();
