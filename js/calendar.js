/* ---------- calendar ----------
   One month view that gathers everything with a date:
   - alarms: one-time alarms on the day they ring next, repeating alarms on each of their weekdays from today on
   - planned emails on the day they are planned for
   - notes and checklist lines that mention a date ("24/12", "Dec 24", "2026-12-24", "tomorrow"…).
     A line that also says deadline, due, by, before, until (or échéance, avant, limite) shows as a deadline.
   Anything shared with the partner has its own colour (a teal dot, edge and label) whatever its kind.
   It only reads S and Links, so it never changes how the other modules store things. */
const Cal={y:0,m:0,sel:'',kind:''};
const CAL_KINDS=[['','All'],['shared','Shared'],['alarm','Alarms'],['email','Emails'],['deadline','Deadlines'],['note','Notes']];
const MON_EN=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const MON_FR=['janv','févr','mars','avr','mai','juin','juil','août','sept','oct','nov','déc'];
const MON_SHORT=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
/* month word -> 0..11, accepts "dec", "december", "déc.", "décembre", "fevrier" */
function monIdx(w){w=w.toLowerCase().replace(/\.$/,'');const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  for(let i=0;i<12;i++){if(w.startsWith(MON_EN[i])||plain(w).startsWith(plain(MON_FR[i])))return i}return -1}
const MONW='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|janv(?:ier)?\\.?|f[ée]vr?(?:ier)?\\.?|mars|avr(?:il)?\\.?|mai|juin|juil(?:let)?\\.?|ao[uû]t|sept(?:embre)?\\.?|oct(?:obre)?\\.?|nov(?:embre)?\\.?|d[ée]c(?:embre)?\\.?)';
const DATE_RES=[
  [/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/,m=>[+m[1],m[2]-1,+m[3]]],
  [/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{2}|\d{4})\b/,m=>[m[3].length===2?2000+ +m[3]:+m[3],m[2]-1,+m[1]]],
  [/\b(\d{1,2})\/(\d{1,2})\b/,m=>[null,m[2]-1,+m[1]]],
  [new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th|er)?\\s+(?:of\\s+)?'+MONW+'(?![\\p{L}])(?:,?\\s+(\\d{4}))?','iu'),m=>[m[3]?+m[3]:null,monIdx(m[2]),+m[1]]],
  [new RegExp('(?<![\\p{L}])'+MONW+'\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?','iu'),m=>[m[3]?+m[3]:null,monIdx(m[1]),+m[2]]]
];
const DEADLINE_RE=/\b(deadline|due|by|before|until|till|échéance|echeance|avant|limite|pour le)\b/i;
/* first date in a line of text, as {d:Date at midnight, at:ms or null}. ref is the note's last edit, used for "tomorrow" and a missing year */
function findDate(line,ref){let y,mo,da,hit=null;
  for(const[re,f]of DATE_RES){const m=re.exec(line);if(m){[y,mo,da]=f(m);hit=m;break}}
  if(!hit){const r=/\b(tomorrow|demain)\b/i.exec(line);if(!r)return null;const d=new Date(ref);d.setHours(0,0,0,0);if(/tomorrow|demain/i.test(r[1]))d.setDate(d.getDate()+1);y=d.getFullYear();mo=d.getMonth();da=d.getDate()}
  if(mo<0||mo>11||da<1||da>31)return null;
  if(y==null){const r=new Date(ref);y=r.getFullYear();if(new Date(y,mo,da).getTime()<r.getTime()-60*864e5)y++}
  const d=new Date(y,mo,da);if(d.getMonth()!==mo||d.getDate()!==da)return null;
  const t=/\b(?:at\s+|à\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?)\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/i.exec(line.replace(hit?hit[0]:'',' '));let at=null;
  if(t){let h=+(t[1]??t[5]),mi=+(t[2]??t[3]??0);const ap=(t[4]||t[6]||'').toLowerCase();if(ap==='pm'&&h<12)h+=12;if(ap==='am'&&h===12)h=0;if(h<24&&mi<60){const x=new Date(d);x.setHours(h,mi,0,0);at=x.getTime()}}
  return{d,at}}

/* every dated thing between from and to (ms, to exclusive) */
function calEvents(from,to){const ev=[],today=new Date();today.setHours(0,0,0,0);
  const add=(day,e)=>{if(day>=from&&day<to)ev.push(Object.assign({day:dayKey(new Date(day))},e))};
  const actName=x=>{const k=Links.activityOf(x);return k?fName(k):''};
  S.alarms.forEach(a=>{const sh=Sync.shared('a',a),th=sh&&Sync.theirs(a);if(!a.on&&!(th&&a.oon))return;const[h,mi]=a.time.split(':').map(Number),base={kind:'alarm',shared:sh,title:a.label||'Alarm',sub:[repText(a.days),actName(a)].filter(Boolean).join(' · '),ref:{alarm:a.id}};
    if(a.days.length){for(let d=new Date(Math.max(from,today.getTime()));d.getTime()<to;d.setDate(d.getDate()+1)){if(a.days.includes(d.getDay())){const x=new Date(d);x.setHours(h,mi,0,0);add(new Date(d).setHours(0,0,0,0),{...base,at:x.getTime()})}}}
    else{const at=!a.on&&a.at?a.at:nextAt(a);if(at)add(new Date(at).setHours(0,0,0,0),{...base,at})}});
  S.emails.forEach(m=>{if(!m.at)return;const acc=S.accounts.find(x=>x.id===m.account);
    add(new Date(m.at).setHours(0,0,0,0),{kind:'email',at:m.at,title:m.subject||'(no subject)',sub:['To '+(m.to||'?'),acc&&acc.provider,actName(m)].filter(Boolean).join(' · '),done:m.status==='sent',ref:{mail:m.id}})});
  S.notes.forEach(n=>{const ref=n.updated||n.created||Date.now();
    [n.title||'',...(n.body||'').split('\n')].forEach((ln,i)=>{if(!ln.trim())return;const f=findDate(ln,ref);if(!f)return;
      const cl=/^\s*\[( |x|X)\]\s?(.*)$/.exec(ln),text=(cl?cl[2]:ln).replace(/#[\p{L}\p{N}_-]+/gu,'').trim();
      add(f.d.getTime(),{kind:DEADLINE_RE.test(ln)?'deadline':'note',at:f.at,shared:Sync.shared('n',n),title:i===0?(n.title||'Untitled'):text.slice(0,90),sub:[i===0?'':(n.title||'Untitled'),actName(n)].filter(Boolean).join(' · ')||'Note',done:!!(cl&&cl[1]!==' '),ref:{note:n.id}})})});
  return ev.sort((a,b)=>a.day.localeCompare(b.day)||(a.at??-1)-(b.at??-1))}

function renderCalendar(){const now=new Date();if(!Cal.sel){Cal.y=now.getFullYear();Cal.m=now.getMonth();Cal.sel=dayKey(now)}
  const first=new Date(Cal.y,Cal.m,1),start=new Date(first);start.setDate(1-((first.getDay()+6)%7));const end=new Date(start);end.setDate(start.getDate()+42);
  const all=calEvents(start.getTime(),end.getTime()),evs=Cal.kind?all.filter(e=>Cal.kind==='shared'?e.shared:e.kind===Cal.kind):all,byDay={};evs.forEach(e=>(byDay[e.day]=byDay[e.day]||[]).push(e));
  const mn=first.toLocaleDateString([], {month:'long'});$('cmonth').textContent=mn.charAt(0).toUpperCase()+mn.slice(1);
  const inMonth=all.filter(e=>+e.day.slice(5,7)===Cal.m+1);$('csub').textContent=Cal.y+' · '+(inMonth.length?inMonth.length+' item'+(inMonth.length===1?'':'s'):'nothing planned');
  if(Cal.kind==='shared'&&!Sync.on())Cal.kind='';
  $('ckinds').innerHTML=CAL_KINDS.filter(([k])=>k!=='shared'||Sync.on()).map(([k,n])=>'<button data-k="'+k+'" aria-pressed="'+(Cal.kind===k)+'">'+(k?'<i class="cdot k-'+k+'"></i>':'')+n+'</button>').join('');
  const wd=[];for(let i=0;i<7;i++){const d=new Date(2024,0,1+i);wd.push('<b>'+esc(d.toLocaleDateString([], {weekday:'narrow'}))+'</b>')}
  let g='';const tk=dayKey(now);
  for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const k=dayKey(d),list=byDay[k]||[],kinds=[...new Set(list.map(e=>e.shared?'shared':e.kind))].sort((a,b)=>(b==='shared')-(a==='shared'));
    g+='<button class="cday'+(d.getMonth()!==Cal.m?' out':'')+(k===tk?' now':'')+'" data-day="'+k+'" aria-pressed="'+(k===Cal.sel)+'" aria-label="'+esc(d.toLocaleDateString([], {weekday:'long',day:'numeric',month:'long'}))+(list.length?', '+list.length+' item'+(list.length===1?'':'s'):'')+'"><span>'+d.getDate()+'</span>'+
      '<em>'+kinds.slice(0,3).map(x=>'<i class="cdot k-'+x+'"></i>').join('')+'</em>'+'</button>'}
  $('cgrid').innerHTML='<div class="cwd">'+wd.join('')+'</div><div class="cdays">'+g+'</div>';
  const sd=new Date(Cal.sel+'T00:00'),list=byDay[Cal.sel]||[];
  $('cdayh').innerHTML='<h2>'+esc(Cal.sel===tk?'Today':sd.toLocaleDateString([], {weekday:'long',day:'numeric',month:'long'}))+'</h2><span>'+(list.length||'')+'</span>';
  $('cagenda').innerHTML=list.length?list.map(e=>'<button class="card cev k-'+(e.shared?'shared':e.kind)+(e.done?' done':'')+'" data-ref="'+esc(JSON.stringify(e.ref))+'"><span class="ct">'+(e.at?esc(new Date(e.at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})):'All day')+'</span>'+
      '<span class="cb"><b>'+esc(e.title)+'</b><small>'+esc(e.sub)+'</small>'+(e.shared?'<span class="shr">'+SHI+'With '+esc(S.partner.name)+'</span>':'')+'</span><span class="chip">'+({alarm:'Alarm',email:e.done?'Sent':'Email',deadline:'Deadline',note:'Note'})[e.kind]+'</span></button>').join('')
    :'<div class="card empty"><h2>Free day</h2><p>Tap + to write a note for this day. Notes, checklist lines and deadlines with a date show up here, with your alarms and planned emails.</p></div>'}
function calGo(dm){Cal.m+=dm;if(Cal.m<0){Cal.m=11;Cal.y--}if(Cal.m>11){Cal.m=0;Cal.y++}const now=new Date();
  Cal.sel=Cal.y===now.getFullYear()&&Cal.m===now.getMonth()?dayKey(now):dayKey(new Date(Cal.y,Cal.m,1));renderCalendar()}
$('cprev').onclick=()=>calGo(-1);$('cnext').onclick=()=>calGo(1);
$('ctoday').onclick=()=>{Cal.sel='';renderCalendar()};
$('ckinds').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){Cal.kind=b.dataset.k;renderCalendar()}});
$('cgrid').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;Cal.sel=b.dataset.day;const[y,m]=Cal.sel.split('-').map(Number);if(m-1!==Cal.m){Cal.y=y;Cal.m=m-1}renderCalendar()});
/* swipe the month left or right */
let cx=null;$('cgrid').addEventListener('touchstart',e=>{cx=e.touches[0].clientX},{passive:true});
$('cgrid').addEventListener('touchend',e=>{if(cx==null)return;const dx=e.changedTouches[0].clientX-cx;cx=null;if(Math.abs(dx)>60)calGo(dx<0?1:-1)});
$('cagenda').addEventListener('click',e=>{const b=e.target.closest('[data-ref]');if(!b)return;const r=JSON.parse(b.dataset.ref);
  if(r.note){const n=Links.note(r.note);if(n)openNote(n)}
  else if(r.alarm){const a=S.alarms.find(x=>x.id===r.alarm);if(a)openAlarm(a)}
  else if(r.mail){const m=S.emails.find(x=>x.id===r.mail);if(m){if(m.status==='sent')dueMail(m,true);else openMail(m)}}});
/* + on the calendar: a new note already dated for the selected day */
function calNewNote(){const d=new Date(Cal.sel+'T00:00');curF='';openNote();$('nb').value='Due '+d.getDate()+' '+MON_SHORT[d.getMonth()]+' '+d.getFullYear()+'\n';wc()}
