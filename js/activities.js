/* ---------- home + folders ---------- */
let curF='',hq='';
const FCOL=['#4f7cff','#12b76a','#f59f00','#ff5a5f','#8b5cf6','#00a8c6'];
const fName=id=>id?(S.folders.find(f=>f.id===id)?.name||'Drafts'):'Drafts';
const inF=id=>S.notes.filter(n=>(S.folders.some(f=>f.id===n.folder)?n.folder:'')===(id||''));
const ICF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
const ICD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const kids=id=>S.folders.filter(f=>(f.parent||'')===(id||'')&&id!==undefined);
const MI={n:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M8 13h8M8 17h5"/></svg>',
 d:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L14 5a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 8"/></svg>',
 k:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
 r:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/></svg>',
 e:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>'};
function stats(id){const all=[];if(id){const st=[id];while(st.length){const x=st.pop();all.push(x);kids(x).forEach(k=>st.push(k.id))}}else all.push('');
  const inAll=v=>all.includes(v||'');
  return{n:S.notes.filter(n=>inAll(S.folders.some(f=>f.id===n.folder)?n.folder:'')).length,d:S.docs.filter(x=>inAll(x.folder)).length,k:all.length-1,
    r:id?S.alarms.filter(a=>a.on&&inAll(a.folder)).length:0,e:id?S.emails.filter(m=>m.status!=='sent'&&inAll(m.folder)).length:0}}
const DOTS='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
const BURST='<svg class="burst" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1l4 8 8-4-1 9 9 2-7 6 6 7-9 1 1 9-8-4-3 8-4-8-8 4 1-9-9-1 6-7-7-6 9-2-1-9 8 4z"/></svg>';
function bubble(id,name,col,i,small){const fo=id?fObj(id):null,pic=fo&&fo.pic&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(fo.pic)?fo.pic:'',ico=!pic&&fo&&fo.icon&&icoFind(fo.icon)?fo.icon:'';
  const st=stats(id),tot=st.n+st.d+st.k+st.r+st.e,sz=small?Math.round(78+8*Math.sqrt(Math.min(tot,30))):Math.round(96+15*Math.sqrt(Math.min(tot,40)));
  const due=id?S.emails.some(m=>m.status==='due'||(m.status==='planned'&&m.at-Date.now()<864e5)&&[id,...kids(id).map(k=>k.id)].includes(m.folder)):false;
  const row=['n','d','r','e','k'].filter(k=>st[k]).slice(0,small?2:3).map(k=>'<i>'+MI[k]+st[k]+'</i>').join('');
  const dur=(5.5+(i*1.37)%3).toFixed(2);
  return '<div class="act"><button class="bub fl'+(pic?' pic':'')+(ico?' ico':'')+(tot?'':' empty')+'" data-f="'+esc(id)+'" aria-label="'+esc(name)+', '+tot+' items" style="--c:'+esc(col)+';--s:'+sz+'px;animation-duration:'+dur+'s;animation-delay:-'+(i*1.7).toFixed(1)+'s'+(pic?';--img:url('+pic+')':'')+(ico?';--ico:'+icoURL(ico).replace(/"/g,"'"):'')+'">'+
   (tot&&!small?'<span class="cnt2">'+BURST+'<em>'+tot+'</em></span>':'')+(due?'<span class="ping" title="Email due soon"></span>':'')+
   '<b>'+esc(name)+'</b>'+(row||fo&&Sync.shared('f',fo)?'<span class="row3">'+(fo&&Sync.shared('f',fo)?'<i class="shr" title="Shared">'+SHI+(small?'':'Shared')+'</i>':'')+row+'</span>':'<small>Empty</small>')+'</button>'+(fo?'<button class="dots" data-menu="'+esc(id)+'" aria-haspopup="dialog" aria-label="Options for '+esc(name)+'">'+DOTS+'</button>':'')+'</div>'}
function renderHome(){const q=hq.trim().toLowerCase();$('hfold').hidden=!!q;renderReqs();
  if(q){const r=S.notes.filter(n=>(n.title+' '+n.body).toLowerCase().includes(q)).sort((a,b)=>b.updated-a.updated);
    $('hres').innerHTML='<div class="sec"><h2>Results</h2><span>'+r.length+'</span></div>'+(r.length?r.map(noteHTML).join(''):'<div class="card empty"><h2>Nothing found</h2><p>No notes match this search.</p></div>')}
  else $('hres').innerHTML='';
  const acts=[{id:'',name:'Drafts',color:'#8b6cf6'},...S.folders.filter(f=>!f.parent)].map(f=>({f,t:Links.touched(f.id)})).sort((a,b)=>b.t-a.t);
  $('folders').innerHTML=acts.map(({f},i)=>bubble(f.id,f.name,f.color,i)).join('')+'<button class="bub add" data-f="+new" style="--s:84px" aria-label="New activity"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><small>Activity</small></button>';
  const h=new Date().getHours();$('greet').textContent=(h<5?'Good night':h<12?'Good morning':h<18?'Good afternoon':'Good evening')+(S.folders.length?'. Pick an activity.':'. Tap + to add your first activity.')}
$('hsearch').onclick=()=>{const b=$('hsbox');b.hidden=!b.hidden;if(!b.hidden)$('hq').focus();else{$('hq').value='';hq='';renderHome()}};
function skinUI(){document.querySelectorAll('#skin button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===document.documentElement.dataset.skin))}
$('skin').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){setSkin(b.dataset.k);skinUI()}});skinUI();
$('qopen').onclick=()=>{qaSetMins(QA.mins);$('qsheet').classList.add('on')};
$('qsheet').addEventListener('click',e=>{if(e.target.id==='qsheet'){stopRing();$('qsheet').classList.remove('on')}});
$('hq').addEventListener('input',e=>{hq=e.target.value;renderHome()});
$('folders').addEventListener('click',e=>{const m=e.target.closest('[data-menu]');if(m)return openMenu(m.dataset.menu);const b=e.target.closest('[data-f]');if(!b)return;if(b.dataset.f==='+new')return openSheet();openFolder(b.dataset.f)});
$('hres').addEventListener('click',e=>listClick(e,renderHome));
const fObj=id=>S.folders.find(f=>f.id===id);
function path(id){const out=[];let f=fObj(id),g=0;while(f&&f.parent&&g++<20){f=fObj(f.parent);if(f)out.unshift(f.name)}return out}
function openFolder(id){curF=id;kindF='';query='';tagF='';$('q').value='';show('folder');renderFolder()}
const fmtSize=b=>b<1024?b+' B':b<1048576?Math.round(b/1024)+' KB':(b/1048576).toFixed(1)+' MB';
const ICDOC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>';
const thumbs={};
async function thumb(d){if(thumbs[d.id]!==undefined)return;thumbs[d.id]='';if(!/^image\//.test(d.type))return;const b=await aGet(d.blob);if(b){thumbs[d.id]=URL.createObjectURL(b);const el=document.querySelector('[data-doc="'+d.id+'"] .ic2');if(el)el.innerHTML='<img alt="" src="'+thumbs[d.id]+'">'}}
function renderFolder(){const id=curF,f=fObj(id);const fv=$('fav'),fi=f&&!f.pic&&f.icon?icoSVG(f.icon):'';fv.classList.toggle('ico',!!fi);fv.innerHTML=fi;fv.style.setProperty('--c',f?.color||'');if(f&&f.pic){fv.hidden=false;fv.style.backgroundImage='url('+f.pic+')'}else{fv.style.backgroundImage='';fv.hidden=!fi}$('fname').textContent=fName(id);$('fedit').style.visibility=id?'visible':'hidden';$('fbar').hidden=!id;
  const p=id?path(id):[];$('fcrumb').textContent=['Home',...p].join(' › ')+(f&&Sync.shared('f',f)?' · Shared with '+S.partner.name:'');
  $('fsubs').innerHTML=id?kids(id).map((k,i)=>bubble(k.id,k.name,k.color,i,true)).join(''):'';
  const has=Links.itemsIn(id);kindsUI(has);const k=kindF,see=x=>!k||k===x;
  $('fsubs').hidden=!!k;
  const docs=see('docs')?has.docs.sort((a,b)=>b.added-a.added):[];
  $('fdocs').innerHTML=docs.length?'<div class="sec"><h2>Documents</h2><span>'+docs.length+'</span></div>'+docs.map(d=>'<div class="card rw" data-doc="'+esc(d.id)+'"><span class="ic2">'+(thumbs[d.id]?'<img alt="" src="'+thumbs[d.id]+'">':ICDOC)+'</span><span class="tx"><b>'+esc(d.name)+'</b><small>'+esc(Partner.waiting.has(d.blob)?'Waiting for the file from '+(S.partner?.name||'your partner'):fmtSize(d.size)+' · '+ago(d.added)+(Sync.reqFor(d.id)?.state==='ask'?' · Deletion asked':''))+'</small></span><button class="mini warn" data-ddel="'+esc(d.id)+'">Remove</button></div>').join(''):'';
  const ms=id&&see('emails')?has.emails.sort((a,b)=>(a.status==='sent')-(b.status==='sent')||a.at-b.at):[];
  $('fmails').innerHTML=ms.length?'<div class="sec"><h2>Planned emails</h2><span>'+ms.filter(m=>m.status!=='sent').length+' to send</span></div>'+ms.map(m=>{const ac=S.accounts.find(x=>x.id===m.account);
    return '<div class="card rw" data-mail="'+esc(m.id)+'"'+(m.status==='sent'?' style="opacity:.6"':'')+'><span class="ic2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg></span><span class="tx"><b>'+esc(m.subject||'(no subject)')+'</b><small>'+esc((m.status==='sent'?'Sent · ':'')+'To '+(m.to||'?')+' · '+new Date(m.at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+(ac?' · '+ac.provider:''))+'</small></span></div>'}).join(''):'';
  docs.forEach(thumb);renderNotes()}
/* filter an activity by kind: everything it holds, or only its notes, checklists, voice notes, alarms, emails or documents */
let kindF='';
const KINDS=[['notes','Notes'],['checklists','Checklists'],['voice','Voice'],['emails','Emails'],['docs','Documents']];
function kindsUI(has){const ks=KINDS.filter(([k])=>has[k].length);if(kindF&&!ks.some(([k])=>k===kindF))kindF='';
  $('fkinds').innerHTML=curF&&ks.length>1?['<button data-k="" aria-pressed="'+(!kindF)+'">All</button>',...ks.map(([k,n])=>'<button data-k="'+k+'" aria-pressed="'+(k===kindF)+'">'+n+' '+has[k].length+'</button>')].join(''):''}
$('fkinds').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){kindF=b.dataset.k;renderFolder()}});
$('fback').onclick=()=>{const f=fObj(curF);if(f&&f.parent&&fObj(f.parent))openFolder(f.parent);else{show('home');renderHome()}};
$('fsubs').addEventListener('click',e=>{const m=e.target.closest('[data-menu]');if(m)return openMenu(m.dataset.menu);const b=e.target.closest('[data-f]');if(b)openFolder(b.dataset.f)});
$('frem').onclick=()=>openAlarm(null,null,curF);
const docIn=document.createElement('input');docIn.type='file';docIn.multiple=true;docIn.hidden=true;document.body.appendChild(docIn);
$('fdoc').onclick=()=>docIn.click();
docIn.addEventListener('change',async()=>{const fs=[...docIn.files];docIn.value='';for(const f of fs){const bid='d'+uid();await aSet(bid,f);S.docs.push({id:'x'+uid(),folder:curF,name:f.name,type:f.type||'',size:f.size,blob:bid,added:Date.now()})}save();renderFolder();if(fs.length)toast(fs.length===1?'Document added':fs.length+' documents added')});
$('fdocs').addEventListener('click',async e=>{const del=e.target.closest('[data-ddel]');if(del){const d=S.docs.find(x=>x.id===del.dataset.ddel);if(!d||askDelete('d',d))return;const i=S.docs.indexOf(d);S.docs.splice(i,1);save();renderFolder();
    toast('Document removed',()=>{S.docs.splice(i,0,d);save();renderFolder()});setTimeout(()=>{if(!S.docs.includes(d))aDel(d.blob)},6000);return}
  const r=e.target.closest('[data-doc]');if(!r)return;const d=S.docs.find(x=>x.id===r.dataset.doc);if(!d)return;const b=await aGet(d.blob);if(!b){toast(Partner.waiting.has(d.blob)?'Not here yet. Keep Noted. open on both phones to receive it.':'File not found on this device');return}
  const url=URL.createObjectURL(b);$('pvname').textContent=d.name;$('pvopen').href=url;
  $('pvbody').innerHTML=/^image\//.test(d.type)?'<img alt="" src="'+url+'">':/^audio\//.test(d.type)?'<audio controls src="'+url+'" style="width:100%"></audio>':/^video\//.test(d.type)?'<video controls src="'+url+'" style="width:100%"></video>':'<p class="hint">No preview for this file type. Tap Open to view it.</p>';
  $('pview').classList.add('on')});
$('pvclose').onclick=()=>$('pview').classList.remove('on');$('pview').addEventListener('click',e=>{if(e.target.id==='pview')$('pview').classList.remove('on')});
let shF=null,shCol=FCOL[0];
function shColors(){$('shc').innerHTML=FCOL.map(c=>'<button type="button" data-c="'+c+'" aria-pressed="'+(c===shCol)+'" style="--c:'+c+'" aria-label="colour"></button>').join('')}
$('shc').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){shCol=b.dataset.c;shColors();shPicUI()}});
/* An activity shows either a library icon (shIco, a Lucide name from js/icons.js) or the user's own photo (shPic). Picking one clears the other. */
let shParent='',shPic='',shIco='',shTab='ico',shCat='All';
function shPicUI(){const p=$('shp');p.style.setProperty('--c',shCol);p.style.backgroundImage=shPic?'url('+shPic+')':'';p.classList.toggle('ico',!shPic&&!!shIco);p.innerHTML=!shPic&&shIco?icoSVG(shIco):'';
  $('shprm').hidden=!shPic&&!shIco;$('shpick').textContent=shPic?'Change picture':'Choose picture from phone';
  $('shtab').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===shTab));$('shico').hidden=shTab!=='ico';$('shpics').hidden=shTab!=='pic';
  $('shgrid').style.setProperty('--c',shCol);$('shgrid').querySelectorAll('[data-i]').forEach(b=>b.setAttribute('aria-selected',b.dataset.i===shIco))}
function shGrid(){const q=$('shq').value.trim().toLowerCase(),words=q.split(/\s+/).filter(Boolean);
  $('shcat').innerHTML=['All',...ICON_CATS].map(c=>'<button type="button" data-c="'+c+'" aria-pressed="'+(!q&&c===shCat)+'">'+c+'</button>').join('');
  const list=ICONS.filter(i=>words.length?words.every(w=>(i[0].replace(/-/g,' ')+' '+i[1]+' '+i[2]).toLowerCase().includes(w)):shCat==='All'||i[1]===shCat);
  $('shgrid').innerHTML=list.length?list.map(i=>'<button type="button" role="option" data-i="'+i[0]+'" aria-label="'+i[0].replace(/-/g,' ')+'" aria-selected="'+(i[0]===shIco)+'">'+icoSVG(i[0])+'</button>').join(''):'<p>No icon matches. Try another word, or use My photo.</p>'}
$('shtab').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){shTab=b.dataset.t;shPicUI()}});
$('shcat').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){shCat=b.dataset.c;$('shq').value='';shGrid();$('shgrid').scrollTop=0}});
$('shq').addEventListener('input',shGrid);
$('shgrid').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b){shIco=b.dataset.i;shPic='';shPicUI()}});
const picIn=document.createElement('input');picIn.type='file';picIn.accept='image/*';picIn.hidden=true;document.body.appendChild(picIn);
const camIn=document.createElement('input');camIn.type='file';camIn.accept='image/*';camIn.capture='environment';camIn.hidden=true;document.body.appendChild(camIn);
$('shpick').onclick=()=>picIn.click();$('shcam').onclick=()=>camIn.click();$('shprm').onclick=()=>{shPic='';shIco='';shPicUI()};
function onPic(inp){const f=inp.files[0];inp.value='';if(!f)return;const url=URL.createObjectURL(f),img=new Image();
  img.onload=()=>{const S2=360,c=document.createElement('canvas');c.width=c.height=S2;const k=Math.max(S2/img.width,S2/img.height),w=img.width*k,h=img.height*k;
    c.getContext('2d').drawImage(img,(S2-w)/2,(S2-h)/2,w,h);shPic=c.toDataURL('image/jpeg',.82);shIco='';URL.revokeObjectURL(url);shPicUI()};
  img.onerror=()=>toast('This picture could not be opened');img.src=url}
picIn.addEventListener('change',()=>onPic(picIn));camIn.addEventListener('change',()=>onPic(camIn));
function openSheet(f,parent){shF=f||null;shParent=parent||'';shPic=f?.pic||'';shIco=f?.icon||'';shTab=shPic?'pic':'ico';shCat='All';$('shq').value='';shCol=f?.color||FCOL[S.folders.length%FCOL.length];shGrid();shPicUI();$('sht').textContent=f?'Edit folder':shParent?'New folder in '+fName(shParent):'New activity folder';$('shn').value=f?.name||'';$('shd').hidden=!f;shareFolderUI(f,shParent);shColors();$('sheet').classList.add('on');setTimeout(()=>$('shn').focus(),50)}
const closeSheet=()=>$('sheet').classList.remove('on');
$('shx').onclick=closeSheet;$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
$('shs').onclick=()=>{const name=$('shn').value.trim();if(!name){$('shn').focus();return}
  if(shF){shF.updated=Date.now();shF.name=name;shF.color=shCol;shF.pic=shPic;shF.icon=shIco;shF.shared=folderShared();$('fname').textContent=name}else{const f={id:'f'+uid(),name,color:shCol,pic:shPic,icon:shIco,parent:shParent,shared:folderShared(),created:Date.now()};S.folders.push(f)}save();closeSheet();renderHome();if($('v-folder').classList.contains('on'))renderFolder();toast(shF?'Folder updated':'Folder "'+name+'" created')};
/* the three dots on an activity: edit its name, share it with the partner, or delete it */
let menuId='';
const word=f=>f.parent&&fObj(f.parent)?'folder':'activity';
const closeMenu=()=>$('actsheet').classList.remove('on');
/* one sheet with three faces: the options, the name, and sharing */
function menuPart(p){for(const k of['mopts','mname','mshare'])$(k).hidden=k!==p}
function openMenu(id){const f=fObj(id);if(!f)return;menuId=id;$('mt').textContent=f.name;$('mdelt').textContent='Delete '+word(f);
  $('msht').textContent=Sync.shared('f',f)?'Shared with '+S.partner.name:'Share';menuPart('mopts');$('actsheet').classList.add('on')}
/* the menu works on an id, because the partner can remove the activity while the menu is open */
const menuDo=fn=>()=>{const f=fObj(menuId);if(f)fn(f);else{closeMenu();toast('This activity is no longer here')}};
$('mrename').onclick=menuDo(f=>{$('mt').textContent='Edit name';$('mn').value=f.name;menuPart('mname');$('mn').focus();$('mn').select()});
const saveName=menuDo(f=>{const name=$('mn').value.trim();if(!name){$('mn').focus();return}closeMenu();if(name===f.name)return;f.name=name;f.updated=Date.now();save();refresh();toast('Name changed')});
$('mns').onclick=saveName;$('mn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)saveName()});
$('mmore').onclick=menuDo(f=>{closeMenu();openSheet(f)});
$('mshareb').onclick=menuDo(f=>{if(!S.partner){closeMenu();return openPair(f.id)}
  const up=Sync.folderRoot(f.parent),who=S.partner.name;$('mt').textContent=up||f.shared?'Shared with '+who:'Share "'+f.name+'"?';
  $('mshi').textContent=up?'It is inside "'+fName(up)+'", which is shared. To stop, turn off sharing for "'+fName(up)+'".':f.shared?'If you stop sharing, '+who+' keeps a copy and later changes stay private.':who+' will see and can edit its notes, documents, images and reminders. Planned emails stay private.';
  $('mshgo').hidden=!!up;$('mshgo').textContent=f.shared?'Stop sharing':'Share with '+who;$('mshgo').classList.toggle('pri',!f.shared);menuPart('mshare')});
$('mshgo').onclick=menuDo(f=>{closeMenu();if(S.partner)shareActivity(f,!f.shared)});
$('actdel').onclick=menuDo(f=>{closeMenu();openDelete(f)});
document.querySelectorAll('#actsheet [data-close]').forEach(b=>b.onclick=closeMenu);$('actsheet').addEventListener('click',e=>{if(e.target.id==='actsheet')closeMenu()});
/* delete a folder: either with everything in it, or keep its content by moving it one level up (or to Drafts) */
let delF=null;
const closeDel=()=>$('delsheet').classList.remove('on');
$('shd').onclick=()=>{if(shF)openDelete(shF)};
function openDelete(f){delF=f;const w=word(f);const h=Links.itemsIn(f.id,true),subs=Links.family(f.id).length-1;
  const parts=[[h.notes.length,'note'],[subs,'subfolder'],[h.docs.length,'document'],[h.alarms.length,'reminder'],[h.emails.length,'planned email']].filter(([n])=>n).map(([n,w])=>n+' '+w+(n===1?'':'s'));
  $('dst').textContent='Delete "'+f.name+'"?';
  $('dsi').textContent=parts.length?'It holds '+parts.join(', ')+'. You can undo for a few seconds.':'This '+w+' is empty.';const sh=Sync.shared('f',f),up=sh&&Sync.folderRoot(f.parent);
  $('dskeep').hidden=!parts.length;$('dskeep').textContent='Delete '+w+', move its content to '+(f.parent&&fObj(f.parent)?fName(f.parent):'Drafts');
  $('dsall').textContent='Delete '+w+(parts.length?' and everything in it':'');
  if(sh){$('dsi').textContent=(parts.length?'It holds '+parts.join(', ')+'. ':'')+'It is shared, so it is deleted for both of you once '+S.partner.name+' agrees.';
    $('dsall').textContent='Ask '+S.partner.name+' to delete it';if(up)$('dskeep').hidden=true;else $('dskeep').textContent='Stop sharing and move my copy to Drafts'}
  closeSheet();$('delsheet').classList.add('on')}
$('dsx').onclick=closeDel;$('delsheet').addEventListener('click',e=>{if(e.target.id==='delsheet')closeDel()});
function afterDel(up){closeDel();if($('v-folder').classList.contains('on')&&!fObj(curF)){if(up&&fObj(up))openFolder(up);else{show('home');renderHome()}}else refresh()}
$('dskeep').onclick=()=>{const f=delF;if(!f)return;const up=f.parent&&fObj(f.parent)?f.parent:'';const mn=S.notes.filter(n=>n.folder===f.id),md=S.docs.filter(d=>d.folder===f.id),mk=S.folders.filter(k=>k.parent===f.id),ma=S.alarms.filter(a=>a.folder===f.id),me=S.emails.filter(m=>m.folder===f.id);
  mn.forEach(n=>n.folder=up);md.forEach(d=>d.folder=up);mk.forEach(k=>k.parent=up);ma.forEach(a=>a.folder=up);me.forEach(m=>m.folder=up);const i=S.folders.indexOf(f);S.folders.splice(i,1);save();afterDel(up);
  toast((word(f)==='folder'?'Folder':'Activity')+' deleted. Its content moved to '+(up?fName(up):'Drafts'),()=>{S.folders.splice(i,0,f);mn.forEach(n=>n.folder=f.id);md.forEach(d=>d.folder=f.id);mk.forEach(k=>k.parent=f.id);ma.forEach(a=>a.folder=f.id);me.forEach(m=>m.folder=f.id);save();refresh()})};
$('dsall').onclick=()=>{const f=delF;if(!f)return;if(askDelete('f',f)){closeDel();return refresh()}const up=f.parent;const fam=Links.family(f.id),inFam=x=>fam.includes(Links.activityOf(x));
  const before={folders:S.folders,notes:S.notes,docs:S.docs,alarms:S.alarms,emails:S.emails};
  const gone={notes:S.notes.filter(inFam),docs:S.docs.filter(d=>fam.includes(d.folder||'')),alarms:S.alarms.filter(inFam),emails:S.emails.filter(inFam)};
  const goneN=new Set(gone.notes.map(n=>n.id));gone.alarms.push(...S.alarms.filter(a=>goneN.has(a.noteId)&&!gone.alarms.includes(a)));gone.emails.push(...S.emails.filter(m=>goneN.has(m.noteId)&&!gone.emails.includes(m)));
  S.folders=S.folders.filter(x=>!fam.includes(x.id));for(const k of['notes','docs','alarms','emails'])S[k]=S[k].filter(x=>!gone[k].includes(x));
  save();afterDel(up);let undone=false;
  toast((up?'Folder':'Activity')+' and its content deleted',()=>{undone=true;Object.assign(S,before);save();refresh()});
  setTimeout(()=>{if(undone)return;gone.docs.forEach(d=>aDel(d.blob));gone.notes.forEach(n=>n.audio&&aDel(n.audio));gone.alarms.forEach(a=>a.voice&&aDel(a.voice))},6000)};
/* press and hold a folder bubble to edit or delete it */
function holdToEdit(box){let t=null,held=false;
  box.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-f]');held=false;if(!b||!fObj(b.dataset.f))return;t=setTimeout(()=>{held=true;if(navigator.vibrate)navigator.vibrate(15);openSheet(fObj(b.dataset.f))},550)});
  ['pointerup','pointerleave','pointercancel','pointermove'].forEach(ev=>box.addEventListener(ev,e=>{if(ev==='pointermove'&&Math.abs(e.movementX)+Math.abs(e.movementY)<6)return;clearTimeout(t)}));
  box.addEventListener('click',e=>{if(held){held=false;e.stopImmediatePropagation();e.preventDefault()}},true);
  box.addEventListener('contextmenu',e=>{if(e.target.closest('[data-f]'))e.preventDefault()})}
holdToEdit($('folders'));holdToEdit($('fsubs'));
/* the + button inside a folder: choose what to add */
const closeAdd=()=>$('addsheet').classList.remove('on');
function openAdd(){$('adt').textContent='Add to '+fName(curF);$('addsheet').classList.add('on')}
$('adx').onclick=closeAdd;$('addsheet').addEventListener('click',e=>{if(e.target.id==='addsheet')return closeAdd();const b=e.target.closest('[data-add]');if(!b)return;closeAdd();
  ({note:()=>openNote(),doc:()=>docIn.click(),rem:()=>openAlarm(null,null,curF),mail:()=>openMail()})[b.dataset.add]()});
$('fedit').onclick=()=>openMenu(curF);
