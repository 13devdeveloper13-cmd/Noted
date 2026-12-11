/* ---------- notes ---------- */
const COLORS=[['','none'],['#4f7cff','blue'],['#12b76a','green'],['#f59f00','amber'],['#ff5a5f','coral'],['#8b5cf6','violet']];
const tagsOf=t=>[...new Set((t.match(/#[\p{L}\p{N}_-]+/gu)||[]).map(x=>x.toLowerCase()))];
let tagF='',query='';
function noteHTML(n){const lines=n.body.split('\n'),items=[],rest=[];
  lines.forEach((ln,i)=>{const m=/^\s*\[( |x|X)\]\s?(.*)$/.exec(ln);if(m)items.push({i,done:m[1]!==' ',t:m[2]});else if(ln.trim())rest.push(ln)});
  const done=items.filter(x=>x.done).length;
  const chips=[];if(items.length)chips.push('<span class="chip'+(done===items.length?' acc':'')+'">'+done+'/'+items.length+' done</span>');
  if(n.audio)chips.push('<span class="chip acc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>Voice</span>');
  if(S.alarms.some(a=>a.noteId===n.id&&a.on))chips.push('<span class="chip acc">Alarm</span>');
  tagsOf(n.body).forEach(t=>chips.push('<span class="chip">'+esc(t)+'</span>'));
  return '<article class="card n" data-id="'+esc(n.id)+'" style="--c:'+esc(n.color||'transparent')+'">'+(n.pinned?'<svg class="pin" viewBox="0 0 24 24" fill="currentColor"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3z"/><path d="M11 15h2v6h-2z"/></svg>':'')+
   '<h3>'+esc(n.title||'Untitled')+'</h3>'+(rest.length?'<div class="body">'+esc(rest.join('\n'))+'</div>':'')+
   (items.length?'<ul class="cl">'+items.slice(0,6).map(x=>'<li><input type="checkbox" data-line="'+x.i+'"'+(x.done?' checked':'')+' aria-label="Toggle item"><span class="'+(x.done?'x':'')+'">'+esc(x.t)+'</span></li>').join('')+(items.length>6?'<li class="hint">+'+(items.length-6)+' more</li>':'')+'</ul>':'')+
   '<div class="meta">'+chips.join('')+'<span style="margin-left:auto">'+esc(ago(n.updated))+'</span></div></article>'}

function renderNotes(){const q=query.trim().toLowerCase(),base=inF(curF);
  const all=[...new Set(base.flatMap(n=>tagsOf(n.body)))].sort();
  if(tagF&&!all.includes(tagF))tagF='';
  $('tags').innerHTML=all.length?['<button data-t="" aria-pressed="'+(!tagF)+'">All</button>',...all.map(t=>'<button data-t="'+esc(t)+'" aria-pressed="'+(t===tagF)+'">'+esc(t)+'</button>')].join(''):'';
  const list=base.filter(n=>(!tagF||tagsOf(n.body).includes(tagF))&&(!q||(n.title+' '+n.body).toLowerCase().includes(q))).sort((a,b)=>(b.pinned-a.pinned)||(b.updated-a.updated));
  const pin=list.filter(n=>n.pinned),rest=list.filter(n=>!n.pinned);let h='';
  if(!base.length)h='<div class="card empty"><h2>'+(curF?'This folder is empty':'No drafts')+'</h2><p>Tap + to write a note here. Add #tags, checklists and voice notes.</p></div>';
  else if(!list.length)h='<div class="card empty"><h2>Nothing found</h2><p>No notes match this search.</p></div>';
  if(pin.length)h+='<div class="sec"><h2>Pinned</h2></div>'+pin.map(noteHTML).join('');
  if(rest.length)h+=(pin.length?'<div class="sec"><h2>Notes</h2><span>'+rest.length+'</span></div>':'')+rest.map(noteHTML).join('');
  $('nlist').innerHTML=h;renderMo()}
$('q').addEventListener('input',e=>{query=e.target.value;renderNotes()});
$('tags').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){tagF=b.dataset.t;renderNotes()}});
function listClick(e,rer){const c=e.target.closest('[data-line]'),card=e.target.closest('[data-id]');if(!card)return;const n=S.notes.find(x=>x.id===card.dataset.id);if(!n)return;
  if(c){const ls=n.body.split('\n'),i=+c.dataset.line;ls[i]=ls[i].replace(/\[( |x|X)\]/,c.checked?'[x]':'[ ]');n.body=ls.join('\n');n.updated=Date.now();logTick(c.checked,c);save();rer();return}
  openNote(n)}
$('nlist').addEventListener('click',e=>listClick(e,renderNotes));
let curNote=null,nPinned=false,nColor='';
function wc(){const w=$('nb').value.trim().split(/\s+/).filter(Boolean).length;$('nwc').textContent=w+' word'+(w===1?'':'s')}
function colorsUI(){$('ncolors').innerHTML=COLORS.map(([c,n])=>'<button type="button" data-c="'+c+'" aria-label="'+n+'" aria-pressed="'+(c===nColor)+'" style="--c:'+(c||'var(--card)')+'"></button>').join('')}
$('ncolors').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){nColor=b.dataset.c;colorsUI()}});
let backTo='folder';
function openNote(n){backTo=$('v-home').classList.contains('on')?'home':'folder';curNote=n||null;
  const fid=n?(S.folders.some(f=>f.id===n.folder)?n.folder:''):curF;$('nfolder').innerHTML='<option value="">Drafts</option>'+S.folders.map(f=>'<option value="'+esc(f.id)+'"'+(f.id===fid?' selected':'')+'>'+esc([...path(f.id),f.name].join(' › '))+'</option>').join('');$('nt').value=n?.title||'';$('nb').value=n?.body||'';nPinned=!!n?.pinned;nColor=n?.color||'';
  $('npin').setAttribute('aria-pressed',nPinned);$('ndel').hidden=!n;colorsUI();wc();
  draft={blob:null,audio:n?.audio||null,box:'nrec',hint:'nrechint'};$('nrechint').textContent='';recUI();
  $('nmeta').textContent=n?'Created '+new Date(n.created).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})+' · edited '+ago(n.updated):'';
  show('note');if(!n)setTimeout(()=>$('nt').focus(),50)}
$('nb').addEventListener('input',wc);
$('npin').onclick=()=>{nPinned=!nPinned;$('npin').setAttribute('aria-pressed',nPinned)};
function insert(txt){const ta=$('nb'),s=ta.selectionStart??ta.value.length;const pre=ta.value.slice(0,s),need=pre&&!pre.endsWith('\n')?'\n':'';ta.value=pre+need+txt+ta.value.slice(s);const p=(pre+need+txt).length;ta.focus();ta.setSelectionRange(p,p);wc()}
$('ncheck').onclick=()=>insert('[ ] ');
$('nstamp').onclick=()=>insert(new Date().toLocaleString([], {dateStyle:'medium',timeStyle:'short'})+' ');
$('ncopy').onclick=()=>{const t=($('nt').value+'\n\n'+$('nb').value).trim();try{navigator.clipboard.writeText(t).then(()=>toast('Copied'),()=>toast('Copy is not allowed here'))}catch(e){toast('Copy is not allowed here')}};
async function saveNote(){const title=$('nt').value.trim(),body=$('nb').value;
  if(!title&&!body.trim()&&!draft.blob&&!draft.audio)return curNote||null;
  const n=curNote||{id:uid(),created:Date.now()};n.audio=await commitDraft(curNote?.audio);draft.blob=null;draft.audio=n.audio;
  Object.assign(n,{title,body,pinned:nPinned,color:nColor,folder:$('nfolder').value,updated:Date.now()});if(!curNote)S.notes.push(n);curNote=n;save();return n}
const leaveNote=()=>{if(backTo==='home'){show('home');renderHome()}else{show('folder');renderFolder()}};
$('nsave').onclick=async()=>{stopVoice();await saveNote();leaveNote()};
$('nback').onclick=$('nsave').onclick;
$('ndel').onclick=()=>{const n=curNote;if(!n)return;stopVoice();const i=S.notes.indexOf(n);S.notes.splice(i,1);save();leaveNote();
  toast('Note deleted',()=>{S.notes.splice(i,0,n);save();renderNotes();renderHome()});setTimeout(()=>{if(!S.notes.includes(n)&&n.audio)aDel(n.audio)},6000)};
$('nalarm').onclick=async()=>{const n=await saveNote();if(!n){toast('Write something first');return}openAlarm(null,n)};

