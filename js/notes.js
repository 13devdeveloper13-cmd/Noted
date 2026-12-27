/* ---------- notes ---------- */
const COLORS=[['','none'],['#4f7cff','blue'],['#12b76a','green'],['#f59f00','amber'],['#ff5a5f','coral'],['#8b5cf6','violet']];
const tagsOf=t=>[...new Set((t.match(/#[\p{L}\p{N}_-]+/gu)||[]).map(x=>x.toLowerCase()))];
let tagF='',query='';
const BELL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>';
function bellHTML(n,x){const t=x.t.trim();if(x.done||!t)return '';const a=Links.reminderFor(n,t);
  return '<button type="button" class="bell'+(a&&a.on?' on':'')+'" data-rem="'+x.i+'" aria-label="'+(a&&a.on?'Reminder at '+esc(fmtT(a.time)):'Remind me')+'">'+(a&&a.on?'<small>'+esc(fmtT(a.time))+'</small>':'')+BELL+'</button>'}
function noteHTML(n){const lines=n.body.split('\n'),items=[],rest=[];
  lines.forEach((ln,i)=>{const m=/^\s*\[( |x|X)\]\s?(.*)$/.exec(ln);if(m)items.push({i,done:m[1]!==' ',t:m[2]});else if(ln.trim())rest.push(ln)});
  const done=items.filter(x=>x.done).length;
  const chips=[];if(items.length)chips.push('<span class="chip'+(done===items.length?' acc':'')+'">'+done+'/'+items.length+' done</span>');
  if(n.audio)chips.push('<span class="chip acc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>Voice</span>');
  const al=Links.alarmsFor(n).filter(a=>a.on);if(al.length)chips.push('<span class="chip acc">'+(al.length>1?al.length+' alarms':'Alarm '+esc(fmtT(al[0].time)))+'</span>');
  const em=Links.emailsFor(n).filter(m=>m.status!=='sent');if(em.length)chips.push('<span class="chip acc">'+(em.length>1?em.length+' emails':'Email')+'</span>');
  if(Sync.shared('n',n))chips.unshift(shChip());if(Sync.reqFor(n.id)?.state==='ask')chips.push('<span class="chip">Deletion asked</span>');
  tagsOf(n.body).forEach(t=>chips.push('<span class="chip">'+esc(t)+'</span>'));
  return '<article class="card n" data-id="'+esc(n.id)+'" style="--c:'+esc(n.color||'transparent')+'">'+(n.pinned?'<svg class="pin" viewBox="0 0 24 24" fill="currentColor"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3z"/><path d="M11 15h2v6h-2z"/></svg>':'')+
   '<h3>'+esc(n.title||'Untitled')+'</h3>'+(rest.length?'<div class="body">'+esc(rest.join('\n'))+'</div>':'')+
   (items.length?'<ul class="cl">'+items.slice(0,6).map(x=>'<li><input type="checkbox" data-line="'+x.i+'"'+(x.done?' checked':'')+' aria-label="Toggle item"><span class="'+(x.done?'x':'')+'">'+esc(x.t)+'</span>'+bellHTML(n,x)+'</li>').join('')+(items.length>6?'<li class="hint">+'+(items.length-6)+' more</li>':'')+'</ul>':'')+
   '<div class="meta">'+chips.join('')+'<span style="margin-left:auto">'+esc(ago(n.updated))+'</span></div></article>'}

function renderNotes(){const q=query.trim().toLowerCase(),k=curF?kindF:'',hideN=['emails','docs'].includes(k);
  const base=hideN?[]:inF(curF).filter(n=>k==='checklists'?Links.checklist(n).length:k==='voice'?n.audio:true);
  $('fsearch').hidden=$('tags').hidden=hideN;
  const all=[...new Set(base.flatMap(n=>tagsOf(n.body)))].sort();
  if(tagF&&!all.includes(tagF))tagF='';
  $('tags').innerHTML=all.length?['<button data-t="" aria-pressed="'+(!tagF)+'">All</button>',...all.map(t=>'<button data-t="'+esc(t)+'" aria-pressed="'+(t===tagF)+'">'+esc(t)+'</button>')].join(''):'';
  const list=base.filter(n=>(!tagF||tagsOf(n.body).includes(tagF))&&(!q||(n.title+' '+n.body).toLowerCase().includes(q))).sort((a,b)=>(b.pinned-a.pinned)||(b.updated-a.updated));
  const pin=list.filter(n=>n.pinned),rest=list.filter(n=>!n.pinned);let h='';
  if(hideN)h='';else if(!base.length)h='<div class="card empty"><h2>'+(curF?'This folder is empty':'No drafts')+'</h2><p>'+(curF?'Tap + to add a note, document, reminder or email.':'Tap + to write a note here. Add #tags, checklists and voice notes.')+'</p></div>';
  else if(!list.length)h='<div class="card empty"><h2>Nothing found</h2><p>No notes match this search.</p></div>';
  if(pin.length)h+='<div class="sec"><h2>Pinned</h2></div>'+pin.map(noteHTML).join('');
  if(rest.length)h+=(pin.length?'<div class="sec"><h2>Notes</h2><span>'+rest.length+'</span></div>':'')+rest.map(noteHTML).join('');
  $('nlist').innerHTML=h;renderMo()}
$('q').addEventListener('input',e=>{query=e.target.value;renderNotes()});
$('tags').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){tagF=b.dataset.t;renderNotes()}});
function listClick(e,rer){const c=e.target.closest('[data-line]'),card=e.target.closest('[data-id]');if(!card)return;const n=S.notes.find(x=>x.id===card.dataset.id);if(!n)return;
  const bell=e.target.closest('[data-rem]');if(bell){const it=Links.checklist(n).find(x=>x.i===+bell.dataset.rem);if(it)remindItem(n,it.t);return}
  if(c){const ls=n.body.split('\n'),i=+c.dataset.line;ls[i]=ls[i].replace(/\[( |x|X)\]/,c.checked?'[x]':'[ ]');n.body=ls.join('\n');n.updated=Date.now();logTick(c.checked,c);save();rer();return}
  openNote(n)}
$('nlist').addEventListener('click',e=>listClick(e,renderNotes));
let curNote=null,nPinned=false,nColor='';
function wc(){const w=($('nb').value+' '+[...document.querySelectorAll('#ncl .cli')].map(x=>x.value).join(' ')).trim().split(/\s+/).filter(Boolean).length;$('nwc').textContent=w+' word'+(w===1?'':'s')}
function colorsUI(){$('ncolors').innerHTML=COLORS.map(([c,n])=>'<button type="button" data-c="'+c+'" aria-label="'+n+'" aria-pressed="'+(c===nColor)+'" style="--c:'+(c||'var(--card)')+'"></button>').join('')}
$('ncolors').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){nColor=b.dataset.c;colorsUI()}});
let backTo='folder';
function openNote(n){backTo=$('v-home').classList.contains('on')?'home':$('v-calendar').classList.contains('on')?'calendar':'folder';curNote=n||null;
  const fid=n?(S.folders.some(f=>f.id===n.folder)?n.folder:''):curF;$('nfolder').innerHTML='<option value="">Drafts</option>'+S.folders.map(f=>'<option value="'+esc(f.id)+'"'+(f.id===fid?' selected':'')+'>'+esc([...path(f.id),f.name].join(' › '))+'</option>').join('');$('nt').value=n?.title||'';{const sp=splitBody(n?.body);$('nb').value=sp.text;clSet(sp.items)}nPinned=!!n?.pinned;nColor=n?.color||'';
  $('npin').setAttribute('aria-pressed',nPinned);$('ndel').hidden=!n;colorsUI();wc();
  draft={blob:null,audio:n?.audio||null,box:'nrec',hint:'nrechint'};$('nrechint').textContent='';recUI();
  $('nmeta').textContent=n?'Created '+new Date(n.created).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})+' · edited '+ago(n.updated):'';
  shareNoteUI(!!n?.shared);noteLinksUI();show('note');if(!n)setTimeout(()=>$('nt').focus(),50)}
$('nb').addEventListener('input',wc);
$('npin').onclick=()=>{nPinned=!nPinned;$('npin').setAttribute('aria-pressed',nPinned)};
function insert(txt){const ta=$('nb'),s=ta.selectionStart??ta.value.length;const pre=ta.value.slice(0,s),need=pre&&!pre.endsWith('\n')?'\n':'';ta.value=pre+need+txt+ta.value.slice(s);const p=(pre+need+txt).length;ta.focus();ta.setSelectionRange(p,p);wc()}
/* checklist editor: real tickable rows, one tap to start; saved as [ ] / [x] lines like before */
const CLRE=/^\s*(?:[-*]\s*)?\[( |x|X)\]\s?(.*)$/;
function splitBody(b){const text=[],items=[];(b||'').split('\n').forEach(ln=>{const m=CLRE.exec(ln);if(m)items.push({t:m[2],done:m[1]!==' '});else text.push(ln)});return {text:text.join('\n').replace(/\s+$/,''),items}}
function clRow(t,done){const li=document.createElement('li');li.className=done?'done':'';
  li.innerHTML='<input type="checkbox" aria-label="Done"'+(done?' checked':'')+'><input type="text" class="cli" placeholder="List item" enterkeyhint="next" autocomplete="off" aria-label="Checklist item"><button type="button" class="clx" aria-label="Remove item">×</button>';
  li.querySelector('.cli').value=t||'';return li}
function clShow(){$('nclbox').hidden=!$('ncl').children.length}
function clSet(items){$('ncl').replaceChildren(...items.map(x=>clRow(x.t,x.done)));clShow()}
function clAdd(after,t){const li=clRow(t,false);if(after)after.after(li);else $('ncl').append(li);clShow();const i=li.querySelector('.cli');i.focus();return li}
function clRemove(li,focusPrev){const prev=li.previousElementSibling,next=li.nextElementSibling;li.remove();clShow();wc();
  const to=(focusPrev?prev||next:next||prev);if(to){const i=to.querySelector('.cli');i.focus();i.setSelectionRange(i.value.length,i.value.length)}else $('nb').focus()}
function clItems(){return [...$('ncl').children].map(li=>({t:li.querySelector('.cli').value.trim(),done:li.querySelector('[type=checkbox]').checked})).filter(x=>x.t)}
function noteBody(){const sp=splitBody($('nb').value),items=[...clItems(),...sp.items.filter(x=>x.t.trim())],c=items.map(x=>(x.done?'[x] ':'[ ] ')+x.t.trim()).join('\n');return sp.text&&c?sp.text+'\n'+c:sp.text||c}
$('ncheck').onclick=()=>{const last=$('ncl').lastElementChild,li=last&&!last.querySelector('.cli').value.trim()?last:null;if(li)li.querySelector('.cli').focus();else clAdd(last)};
$('ncladd').onclick=$('ncheck').onclick;
$('ncl').addEventListener('change',e=>{if(e.target.type==='checkbox'){e.target.closest('li').classList.toggle('done',e.target.checked)}});
$('ncl').addEventListener('click',e=>{const x=e.target.closest('.clx');if(x)clRemove(x.closest('li'),true)});
$('ncl').addEventListener('input',wc);
$('ncl').addEventListener('keydown',e=>{const i=e.target.closest('.cli');if(!i||e.isComposing)return;const li=i.closest('li');
  if(e.key==='Enter'){e.preventDefault();if(!i.value.trim()){li.remove();clShow();$('nb').focus();return}
    const a=i.selectionStart,rest=i.value.slice(a);i.value=i.value.slice(0,a);const n=clAdd(li,rest).querySelector('.cli');n.setSelectionRange(0,0)}
  else if(e.key==='Backspace'&&!i.value){e.preventDefault();clRemove(li,true)}});
$('ncl').addEventListener('paste',e=>{const i=e.target.closest('.cli'),t=(e.clipboardData||window.clipboardData)?.getData('text')||'';if(!i||!t.includes('\n'))return;e.preventDefault();
  const ls=t.split(/\r?\n/).map(l=>l.replace(/^\s*(?:[-*•]\s*)?(?:\[( |x|X)\]\s?)?/,'').trim()).filter(Boolean);if(!ls.length)return;
  i.value=(i.value+' '+ls[0]).trim();let li=i.closest('li');ls.slice(1).forEach(l=>{li=clAdd(li,l)});wc()});
let lastEd=null;$('v-note').addEventListener('focusin',e=>{if(e.target.id==='nb'||e.target.classList.contains('cli'))lastEd=e.target});
/* typing "[ ] " or "- [ ] " at the start of a line in the text also starts a checklist item */
$('nb').addEventListener('input',()=>{const ta=$('nb'),m=/(^|\n)\s*(?:[-*]\s*)?\[( |x|X)?\]\s$/.exec(ta.value.slice(0,ta.selectionStart));if(!m)return;
  const s=ta.selectionStart,start=m.index+m[1].length;ta.value=(ta.value.slice(0,start)+ta.value.slice(s)).replace(/\n+$/,'');clAdd($('ncl').lastElementChild);wc()});
$('nstamp').onclick=()=>insert(new Date().toLocaleString([], {dateStyle:'medium',timeStyle:'short'})+' ');
$('ncopy').onclick=()=>{const t=($('nt').value+'\n\n'+noteBody()).trim();try{navigator.clipboard.writeText(t).then(()=>toast('Copied'),()=>toast('Copy is not allowed here'))}catch(e){toast('Copy is not allowed here')}};
async function saveNote(){const title=$('nt').value.trim(),body=noteBody();
  if(!title&&!body.trim()&&!draft.blob&&!draft.audio)return curNote||null;
  const n=curNote||{id:uid(),created:Date.now()};n.audio=await commitDraft(curNote?.audio);draft.blob=null;draft.audio=n.audio;
  Object.assign(n,{title,body,pinned:nPinned,color:nColor,folder:$('nfolder').value,shared:noteShared(),updated:Date.now()});if(!curNote)S.notes.push(n);curNote=n;save();return n}
const leaveNote=()=>{if(backTo==='home'){show('home');renderHome()}else if(backTo==='calendar'){show('calendar');renderCalendar()}else{show('folder');renderFolder()}};
$('nsave').onclick=async()=>{stopVoice();await saveNote();leaveNote()};
$('nback').onclick=$('nsave').onclick;
$('ndel').onclick=()=>{const n=curNote;if(!n)return;stopVoice();if(askDelete('n',n))return leaveNote();const i=S.notes.indexOf(n);S.notes.splice(i,1);save();leaveNote();
  toast('Note deleted',()=>{S.notes.splice(i,0,n);save();renderNotes();renderHome()});setTimeout(()=>{if(!S.notes.includes(n)&&n.audio)aDel(n.audio)},6000)};
$('nalarm').onclick=async()=>{const n=await saveNote();if(!n){toast('Write something first');return}openAlarm(null,n)};


/* ---------- connections + one-tap conversions ---------- */
/* checklist item -> reminder: opens that item's reminder, or a new one ready to save */
function remindItem(n,text){const a=Links.reminderFor(n,text);if(a)openAlarm(a);else openAlarm(null,n,null,text)}
/* note -> planned email, in the same activity, linked back to the note */
function emailFromNote(n){openMail(null,{subject:n.title||'',body:n.body.replace(/^\s*\[( |x|X)\]\s?/gm,'- ').replace(/(^|\s)#today\b/gi,'$1').trim(),noteId:n.id,folder:Links.activityOf(n)})}
function noteLinksUI(){const n=curNote,al=Links.alarmsFor(n),em=Links.emailsFor(n);
  $('nlinks').innerHTML=al.map(a=>'<button type="button" class="chip acc" data-la="'+esc(a.id)+'">'+esc(fmtT(a.time)+' · '+(a.item||a.label||'Alarm'))+(a.on?'':' (off)')+'</button>').join('')+
    em.map(m=>'<button type="button" class="chip" data-lm="'+esc(m.id)+'">'+esc((m.status==='sent'?'Sent: ':'Email: ')+(m.subject||'(no subject)'))+'</button>').join('')+
    '<button type="button" class="mini" data-lnew="mail">Plan an email from this note</button>'}
$('nlinks').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;stopVoice();
  if(b.dataset.la){const a=S.alarms.find(x=>x.id===b.dataset.la);await saveNote();if(a)openAlarm(a)}
  else if(b.dataset.lm){const m=S.emails.find(x=>x.id===b.dataset.lm);await saveNote();if(m)openMail(m)}
  else{const n=await saveNote();if(!n){toast('Write something first');return}emailFromNote(n)}});

/* voice -> text: dictate into the note where the browser supports speech recognition */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let dict=null;
$('ndict').hidden=!SR;
$('ndict').onclick=()=>{if(dict){dict.stop();return}try{dict=new SR()}catch(e){dict=null;toast('Dictation is not available here');return}
  dict.lang=navigator.language||'en-US';dict.interimResults=false;dict.continuous=true;
  dict.onresult=ev=>{for(let i=ev.resultIndex;i<ev.results.length;i++)if(ev.results[i].isFinal){const ta=lastEd&&lastEd.isConnected?lastEd:$('nb'),t=ev.results[i][0].transcript.trim();if(t){ta.value+=(ta.value&&!/\s$/.test(ta.value)?' ':'')+t;wc()}}};
  dict.onend=()=>{dict=null;$('ndict').textContent='Dictate'};dict.onerror=ev=>{if(ev.error==='not-allowed')toast('Microphone is blocked for dictation')};
  dict.start();$('ndict').textContent='Stop dictating'};
