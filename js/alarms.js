/* ---------- quick alarm ---------- */
const QA={ring:{kind:'tone',id:'classic'},mins:15};
function qaDial(m){$('qgo').textContent=m<60?'+'+m:'+'+(m/60)+' h'}
function qaSetMins(m){QA.mins=m;qaDial(m);const d=new Date(Date.now()+m*60e3);$('qat').value=pad(d.getHours())+':'+pad(d.getMinutes());
  document.querySelectorAll('#qaq button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===m));qaInfo()}
function qaWhen(){const[h,m]=($('qat').value||'00:00').split(':').map(Number);const d=new Date();d.setHours(h,m,0,0);if(d.getTime()<=Date.now())d.setDate(d.getDate()+1);return d.getTime()}
function qaInfo(){$('qain').textContent=inTxt(qaWhen())}
$('qaq').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b)qaSetMins(+b.dataset.m)});
$('qat').addEventListener('input',()=>{document.querySelectorAll('#qaq button').forEach(b=>b.setAttribute('aria-pressed','false'));qaInfo()});
bindRing('qas','qafile',()=>QA,false);
$('qago').onclick=()=>{ac();const at=qaWhen(),d=new Date(at);stopRing();
  const a={id:uid(),...defAlarm(),time:pad(d.getHours())+':'+pad(d.getMinutes()),days:[],label:'Quick alarm',mix:{},ring:JSON.parse(JSON.stringify(QA.ring)),fade:0,vrep:0,quick:true,on:true,snoozeAt:null,lastKey:''};
  S.alarms.push(a);save();renderAlarms();$('qsheet').classList.remove('on');toast('Quick alarm set for '+fmtT(a.time)+', '+inTxt(at));burst($('qopen'))};

/* ---------- alarms ---------- */
const DORDER=[1,2,3,4,5,6,0],DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const repText=d=>!d.length?'Once':d.length===7?'Every day':(d.length===5&&!d.includes(0)&&!d.includes(6))?'Weekdays':(d.length===2&&d.includes(0)&&d.includes(6))?'Weekends':DORDER.filter(x=>d.includes(x)).map(x=>DN[x]).join(', ');
function nextAt(a,from=Date.now()){const[h,m]=a.time.split(':').map(Number);if(a.snoozeAt&&a.snoozeAt>from)return a.snoozeAt;
  for(let i=0;i<8;i++){const d=new Date(from);d.setDate(d.getDate()+i);d.setHours(h,m,0,0);if(d.getTime()<=from)continue;if(!a.days.length||a.days.includes(d.getDay()))return d.getTime()}return null}
const inTxt=t=>{if(!t)return '';const mins=Math.round((t-Date.now())/60000);if(mins<1)return 'in less than a minute';const h=Math.floor(mins/60),m=mins%60;return ('in '+(h?h+' h ':'')+(m?m+' min':'')).trim()};
function alarmCard(a){const rg=a.ring&&a.ring.kind!=='none'?'<span class="chip">'+esc(a.ring.kind==='file'?(a.ring.name||'My song'):(TONES.find(t=>t.k===a.ring.id)||{n:'Tone'}).n)+'</span>':'';const nt=S.notes.find(n=>n.id===a.noteId),na=a.on?nextAt(a):null;
    return '<article class="card a'+(a.on?'':' off')+'" data-id="'+esc(a.id)+'"><div><div class="tm">'+esc(fmtT(a.time))+'</div><div class="lb">'+esc(a.label||'Alarm')+'</div>'+
    '<div class="rp">'+esc(repText(a.days))+(na?' · '+esc(inTxt(na)):'')+(a.snoozeAt&&a.snoozeAt>Date.now()?' · snoozed':'')+'</div>'+
    '<div class="meta" style="margin-top:6px">'+(Sync.reqFor(a.id)?.state==='ask'?'<span class="chip">Deletion asked</span>':'')+(Sync.shared('a',a)?shChip(Sync.theirs(a)?'From '+S.partner.name:''):'')+rg+(a.voice||(nt&&nt.audio)?'<span class="chip acc">Voice</span>':'')+(nt?'<span class="chip">'+esc(nt.title||'Note')+'</span>':'')+(a.item?'<span class="chip">☐ '+esc(a.item)+'</span>':'')+
    LAYERS.filter(l=>(a.mix||{})[l.k]>0).slice(0,3).map(l=>'<span class="chip">'+l.n+'</span>').join('')+'</div></div>'+
    '<label class="tg"><input type="checkbox" data-tg'+(a.on?' checked':'')+' aria-label="Alarm on"></label></article>'}
/* alarms and reminders, grouped by the activity they belong to, each group in time order */
function renderAlarms(){const groups=new Map();
  [...S.alarms].sort((a,b)=>a.time.localeCompare(b.time)).forEach(a=>{const k=Links.activityOf(a);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)});
  const keys=[...groups.keys()].sort((x,y)=>(x==='')-(y==='')||groups.get(x)[0].time.localeCompare(groups.get(y)[0].time));
  $('alist').innerHTML=S.alarms.length?keys.map(k=>'<div class="sec"><h2>'+esc(k?[...path(k),fName(k)].join(' › '):'Other alarms')+'</h2><span>'+groups.get(k).length+'</span></div>'+groups.get(k).map(alarmCard).join('')).join('')
   :'<div class="card empty"><h2>No alarms</h2><p>Tap + to set one. Mix a background sound with your own voice note.</p></div>';
  const nx=S.alarms.filter(a=>a.on).map(a=>nextAt(a)).filter(Boolean).sort((a,b)=>a-b)[0];
  $('nextsub').textContent=nx?'Next alarm '+inTxt(nx):'No alarms on';$('qnext').textContent=nx?'Next: '+new Date(nx).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'Set one in seconds'}
$('alist').addEventListener('click',e=>{const card=e.target.closest('[data-id]');if(!card)return;const a=S.alarms.find(x=>x.id===card.dataset.id);if(!a)return;
  if(e.target.matches('[data-tg]')){a.on=e.target.checked;a.snoozeAt=null;save();renderAlarms();if(a.on)toast('Alarm set for '+inTxt(nextAt(a)));return}
  if(e.target.closest('.tg'))return;openAlarm(a)});
let curA=null,ed=null;
const defAlarm=()=>({item:'',ring:{kind:'none'},time:'07:00',days:[],label:'',noteId:'',read:true,mix:{...PRESETS.Gentle},vvol:1,vdel:3,vrep:30,fade:10,vol:.8,snooze:9,vib:true,voice:null});
let aBack='alarms';
/* note: link the new alarm to a note. item: a checklist line of that note to be reminded of */
function openAlarm(a,note,folderId,item){aBack=$('v-home').classList.contains('on')?'home':$('v-calendar').classList.contains('on')?'calendar':($('v-folder').classList.contains('on')||$('v-note').classList.contains('on'))&&curF?'folder':'alarms';stopAll();curA=a||null;ed=JSON.parse(JSON.stringify(a||defAlarm()));
  if(!a){const d=new Date(Date.now()+60*60e3);ed.time=pad(d.getHours())+':'+pad(d.getMinutes());if(note){ed.noteId=note.id;ed.label=note.title||''}if(note&&item){ed.item=item;ed.label=item}if(folderId){ed.folder=folderId;ed.label=fName(folderId)}}
  $('atitle').textContent=a?'Edit alarm':'New alarm';$('adel').style.visibility=a?'visible':'hidden';
  aItemUI();$('atime').value=ed.time;$('alabel').value=ed.label;$('aread').checked=ed.read;$('avib').checked=ed.vib;
  $('anote').innerHTML='<option value="">None</option>'+[...S.notes].sort((x,y)=>y.updated-x.updated).map(n=>'<option value="'+esc(n.id)+'"'+(n.id===ed.noteId?' selected':'')+'>'+esc((n.title||'Untitled').slice(0,50))+(n.audio?' (voice)':'')+'</option>').join('');
  if(!ed.ring)ed.ring={kind:'none'};ringChips('arng','arngf',ed,true);daysUI();layersUI();presetUI();
  [['vvol',ed.vvol*100],['vdel',ed.vdel],['vrep',ed.vrep],['afade',ed.fade],['amvol',ed.vol*100],['asnz',ed.snooze]].forEach(([k,v])=>{$(k).value=v;outp(k)});
  draft={blob:null,audio:ed.voice,box:'arec',hint:'arechint'};$('arechint').textContent='';recUI();$('aprev').textContent='Preview';show('alarm')}
function aItemUI(){const it=ed.item&&Links.note(ed.noteId)?ed.item:'';$('aitem').hidden=!it;$('aitem').textContent=it?'Reminder for the checklist item “'+it+'”. Ticking it off stops this alarm.':''}
$('anote').addEventListener('change',()=>{if($('anote').value!==ed.noteId){ed.item='';aItemUI()}});
function daysUI(){$('adays').innerHTML=DORDER.map(d=>'<button type="button" data-d="'+d+'" aria-pressed="'+ed.days.includes(d)+'" aria-label="'+DN[d]+'">'+DN[d][0]+'</button>').join('');$('arep').textContent=repText(ed.days)}
$('adays').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const d=+b.dataset.d;ed.days=ed.days.includes(d)?ed.days.filter(x=>x!==d):[...ed.days,d];daysUI()});
function layersUI(){$('alayers').innerHTML=LAYERS.map(l=>{const v=Math.round((ed.mix[l.k]||0)*100);return '<div class="sl"><span>'+l.n+'</span><input type="range" min="0" max="100" value="'+v+'" data-k="'+l.k+'" aria-label="'+l.n+' level"><output>'+v+'%</output></div>'}).join('')}
function presetUI(){const cur=JSON.stringify(LAYERS.map(l=>+(ed.mix[l.k]||0).toFixed(2)));
  $('apre').innerHTML=Object.keys(PRESETS).map(p=>'<button type="button" data-p="'+p+'" aria-pressed="'+(JSON.stringify(LAYERS.map(l=>PRESETS[p][l.k]||0))===cur)+'">'+p+'</button>').join('')+'<button type="button" data-p="" aria-pressed="false">Silent</button>'}
$('apre').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;ed.mix=b.dataset.p?{...PRESETS[b.dataset.p]}:{};layersUI();presetUI();if(bgOn)LAYERS.forEach(l=>setLayer(l.k,ed.mix[l.k]||0))});
$('alayers').addEventListener('input',e=>{const i=e.target;if(!i.dataset.k)return;ed.mix[i.dataset.k]=i.value/100;i.nextElementSibling.textContent=i.value+'%';presetUI();if(bgOn)setLayer(i.dataset.k,i.value/100)});
const OUT={vvol:v=>v+'%',vdel:v=>v+' s',vrep:v=>+v?v+' s':'Off',afade:v=>+v?v+' s':'Off',amvol:v=>v+'%',asnz:v=>v+' min'};
function outp(k){$(k+'o').textContent=OUT[k]($(k).value)}
Object.keys(OUT).forEach(k=>$(k).addEventListener('input',()=>{outp(k);if(k==='amvol'&&out&&bgOn)out.gain.value=$(k).value/100;if(k==='vvol'&&L.voice)L.voice.gain.value=$(k).value/100}));
function readEd(){if($('anote').value!==ed.noteId)ed.item='';Object.assign(ed,{time:$('atime').value||'07:00',label:$('alabel').value.trim(),noteId:$('anote').value,read:$('aread').checked,vib:$('avib').checked,
  vvol:$('vvol').value/100,vdel:+$('vdel').value,vrep:+$('vrep').value,fade:+$('afade').value,vol:$('amvol').value/100,snooze:+$('asnz').value})}
$('aprev').onclick=async()=>{if(bgOn){stopAll();$('aprev').textContent='Preview';return}readEd();const tmp={...ed};
  if(draft.blob){const id='tmp_preview';await aSet(id,draft.blob);tmp.voice=id}else tmp.voice=draft.audio;
  playAlarm(tmp,{preview:true});$('aprev').textContent='Stop preview'};
const leaveAlarm=()=>{if(aBack==='home'){show('home');renderHome()}else if(aBack==='calendar'){show('calendar');renderCalendar()}else if(aBack==='folder'&&(curF===''||fObj(curF))){show('folder');renderFolder()}else{show('alarms');renderAlarms()}};
$('acancel').onclick=$('aback').onclick=()=>{stopAll();leaveAlarm()};
$('asave').onclick=async()=>{readEd();stopAll();ed.voice=await commitDraft(curA?.voice);
  const a=curA||{id:uid()};Object.assign(a,ed,{updated:Date.now(),on:true,snoozeAt:null,lastKey:a.lastKey||''});if(!curA)S.alarms.push(a);save();renderAlarms();leaveAlarm();toast('Alarm set for '+inTxt(nextAt(a)))};
$('adel').onclick=()=>{const a=curA;if(!a)return;stopAll();if(askDelete('a',a))return leaveAlarm();const i=S.alarms.indexOf(a);S.alarms.splice(i,1);save();leaveAlarm();
  toast('Alarm deleted',()=>{S.alarms.splice(i,0,a);save();refresh()});setTimeout(()=>{if(!S.alarms.includes(a)&&a.voice)aDel(a.voice)},6000)};

/* ---------- ringing ---------- */
let ringing=null,clockT=null,vibT=null,wake=null;
function ringNoteUI(a){const n=Links.note(a.noteId),cl=Links.checklist(n),box=$('onote');$('oopen').hidden=!n;
  if(!n){box.textContent='';return}$('oopen').textContent=cl.length?'Open checklist':'Open note';
  if(!cl.length){box.textContent=(n.title?n.title+'\n':'')+n.body;return}
  box.innerHTML=(n.title?'<b>'+esc(n.title)+'</b>':'')+'<ul class="cl">'+cl.map(x=>'<li><input type="checkbox" data-oline="'+x.i+'"'+(x.done?' checked':'')+' aria-label="Toggle item"><span class="'+(x.done?'x':'')+'">'+(a.item===x.t?'<b>'+esc(x.t)+'</b>':esc(x.t))+'</span></li>').join('')+'</ul>'}
function fire(a,nat){ringing=a;
  $('olbl').textContent=a.label||'Alarm';ringNoteUI(a);$('osnz').textContent='Snooze '+a.snooze+' min';
  const tick=()=>{$('onow').textContent=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})};tick();clockT=setInterval(tick,1000);
  $('ov').classList.add('on');if(nat){nat(a);return}playAlarm(a);
  if(a.vib&&navigator.vibrate){const v=()=>{try{navigator.vibrate([400,200,400])}catch(e){}};v();vibT=setInterval(v,2000)}
  try{if(window.Notification&&Notification.permission==='granted')new Notification(a.label||'Alarm',{body:fmtT(a.time)})}catch(e){}}
function endRing(){if(window.nativeEndRing)nativeEndRing();stopAll();clearInterval(clockT);clearInterval(vibT);try{navigator.vibrate&&navigator.vibrate(0)}catch(e){}$('ov').classList.remove('on');const a=ringing;ringing=null;return a}
function stopAlarm(){const a=endRing();if(a){a.snoozeAt=null;if(!a.days.length)a.on=false;if(a.quick)S.alarms=S.alarms.filter(x=>x!==a);save();renderAlarms();renderHome()}return a}
$('ostop').onclick=stopAlarm;
/* open the linked note from the ringing screen (stops the alarm) */
$('oopen').onclick=()=>{const a=stopAlarm(),n=a&&Links.note(a.noteId);if(n){if(!$('v-home').classList.contains('on')){curF=Links.activityOf(n);show('folder');renderFolder()}openNote(n)}};
/* tick items off while it rings; ticking the reminded item counts as done and stops the alarm */
$('onote').addEventListener('change',e=>{const c=e.target.closest('[data-oline]'),a=ringing,n=a&&Links.note(a.noteId);if(!c||!n)return;
  const it=Links.checklist(n).find(x=>x.i===+c.dataset.oline);Links.setItem(n,+c.dataset.oline,c.checked);logTick(c.checked,c);save();
  if(it&&c.checked&&a.item===it.t){stopAlarm();toast('Done. Alarm stopped.');return}ringNoteUI(a)});
$('osnz').onclick=()=>{const a=endRing();if(a){a.on=true;a.snoozeAt=Date.now()+a.snooze*60e3;save();renderAlarms();toast('Snoozed for '+a.snooze+' min')}};
function check(){if(ringing||window.NATIVE)return;const now=new Date(),t=now.getTime(),key=dayKey(now)+' '+pad(now.getHours())+':'+pad(now.getMinutes());
  for(const a of S.alarms){if(!a.on)continue;
    const it=a.item?Links.itemOf(a):null;
    if(it&&it.done&&(a.time===key.slice(11)||a.snoozeAt&&a.snoozeAt<=t)){a.lastKey=key;a.snoozeAt=null;if(!a.days.length)a.on=false;save();continue}
    if(a.snoozeAt&&a.snoozeAt<=t&&t-a.snoozeAt<5*60e3){a.snoozeAt=null;save();return fire(a)}
    if(a.time===key.slice(11)&&a.lastKey!==key&&(!a.days.length||a.days.includes(now.getDay()))&&!(a.snoozeAt>t)){a.lastKey=key;save();return fire(a)}}}
$('arm').onclick=async()=>{ac();if(ctx){const t=ctx.currentTime;tone(ctx.destination,880,t,.15,'sine',.2,6000)}$('armb').hidden=true;
  try{wake=await navigator.wakeLock?.request('screen')}catch(e){}
  try{if(window.Notification&&Notification.permission==='default')Notification.requestPermission().catch(()=>{})}catch(e){}toast('Sound on. Keep the app open for alarms.')};
document.addEventListener('pointerdown',()=>{if(ctx&&ctx.state==='suspended')ctx.resume()},{passive:true});
document.addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'){check();renderAlarms();renderHome();if(wake)try{wake=await navigator.wakeLock.request('screen')}catch(e){}}});

