/* ---------- sharing with a partner: pairing and connection ----------
   Pairing: one phone shows a code (also as a QR code), the other scans or types it. The code finds the other phone
   and proves both sides know it; the phones then agree on a long random key and forget the code.
   After that they look for each other whenever Noted. is open on both, and talk directly (WebRTC, encrypted).
   A small public matchmaking server (PeerJS) only introduces the phones; notes and files are not stored there. When a
   network blocks direct traffic, the still encrypted data passes through a PeerJS relay.
   Both sides sign the connection's own certificates with the shared key, so the matchmaker cannot sit in between.
   What is shared, and how changes merge, is in sync.js. */
const SHI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/></svg>';
const shChip=t=>'<span class="chip shr">'+SHI+esc(t||'Shared')+'</span>';
const Partner={waiting:new Set(),online:false};

(function(){
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',CODE_LEN=8,CODE_MIN=10,CHUNK=48*1024,MAX_FILE=200*1024*1024;
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>new Uint8Array((s.match(/../g)||[]).map(x=>parseInt(x,16))),rnd=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* another matchmaking server can be set in localStorage 'noted-peer', e.g. {"host":"example.org","port":443,"secure":true} */
function serverOpts(){try{return JSON.parse(localStorage.getItem('noted-peer'))||{}}catch(e){return{}}}
const loaded={};
const need=f=>loaded[f]=loaded[f]||new Promise((ok,no)=>{const s=document.createElement('script');s.src='js/vendor/'+f;s.onload=ok;s.onerror=()=>{delete loaded[f];s.remove();no(new Error('load'))};document.head.appendChild(s)});

/* ---- codes ---- */
function newCode(){let s='';while(s.length<CODE_LEN){for(const b of crypto.getRandomValues(new Uint8Array(16)))if(b<ABC.length*8&&s.length<CODE_LEN)s+=ABC[b%ABC.length]}return s}
const showCode=c=>c.slice(0,4)+'-'+c.slice(4);
/* accepts the bare code, "ABCD-2345", or the link inside the QR code */
function readCode(t){t=String(t||'').trim();const m=/pair[=:\/]([A-Za-z0-9-]+)/.exec(t);const c=(m?m[1]:t).toUpperCase().replace(/[\s-]/g,'');return c.length===CODE_LEN&&[...c].every(x=>ABC.includes(x))?c:''}
async function codeKeys(code){const k=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
  const b=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('noted-pair-v1'),iterations:200000},k,384));return{room:'noted-p'+hex(b.slice(0,16)),key:hex(b.slice(16))}}

/* ---- one checked connection: both sides prove they know the key before anything else is accepted ---- */
function secure(conn,key,role,on){
  const mine=rnd(16);let theirs='',authed=false,dead=false,q=Promise.resolve(),last=Date.now();
  const fp=d=>{const m=/a=fingerprint:(\S+ \S+)/i.exec(d&&d.sdp||'');return m?m[1].toLowerCase():''};
  async function proof(who){const pc=conn.peerConnection,a=fp(pc.localDescription),b=fp(pc.remoteDescription);if(!a||!b)throw new Error('no certificate');
    const parts=role==='i'?[mine,theirs,a,b]:[theirs,mine,b,a];
    const k=await crypto.subtle.importKey('raw',unhex(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode([who,...parts].join('|'))))}
  const link={get authed(){return authed},
    send(o){if(!dead)try{conn.send(o)}catch(e){link.close()}},
    async drain(){while(!dead&&(conn.dataChannel?.bufferedAmount>1e6||conn.bufferSize>0))await wait(15)},
    close(why){if(dead)return;dead=true;clearInterval(beat);clearTimeout(tooLong);try{conn.close()}catch(e){}on.close(why||'',link)}};
  const tooLong=setTimeout(()=>{if(!authed)link.close('timeout')},20000);
  const beat=setInterval(()=>{if(!authed)return;if(Date.now()-last>30000)link.close('silent');else link.send({q:'ping'})},8000);
  const hello=()=>link.send({q:'hi',n:mine});
  if(conn.open)hello();else conn.on('open',hello);
  conn.on('data',m=>{last=Date.now();q=q.then(async()=>{if(dead||!m||typeof m!=='object')return;
    if(m.q==='hi'){if(theirs||typeof m.n!=='string'||!/^[0-9a-f]{32}$/.test(m.n)||m.n===mine)return link.close('bad');theirs=m.n;link.send({q:'ok',m:await proof(role)});return}
    if(m.q==='ok'){if(authed||!theirs||m.m!==await proof(role==='i'?'r':'i'))return link.close('bad');authed=true;clearTimeout(tooLong);on.open(link);return}
    if(!authed)return link.close('bad');
    if(m.q!=='ping')await on.data(m,link)}).catch(e=>{console.warn('partner',e);link.close('error')})});
  conn.on('close',()=>link.close('closed'));conn.on('error',()=>link.close('error'));
  return link}

/* ---- pairing ---- */
let pairing=null,wantShare=''; /* wantShare: the activity whose Share was tapped before there was a partner */
function endPairing(){const p=pairing;pairing=null;if(p){clearTimeout(p.t);if(p.link)p.link.close();if(p.peer)p.peer.destroy()}}
const myName=()=>{const n=$('pname').value.trim().slice(0,30);S.me=S.me||{id:rnd(8)};if(n&&n!==S.me.name){S.me.name=n;save()}return n};
function stat(t,bad){$('pstat').textContent=t||'';$('pstat').classList.toggle('bad',!!bad)}
const NET='Could not reach the pairing service. Check that both phones are online, then try again.';
/* exchange names and addresses; the phone showing the code makes the long-term key */
function swap(p,host,key){const me={q:'me',name:S.me.name,dev:S.me.id,peer:p.addr};if(host)me.key=p.long=rnd(32);
  return secure(p.conn,key,host?'r':'i',{
    open:l=>{l.send(me)},
    data:async(m,l)=>{if(m.q!=='me'||pairing!==p)return;const k=host?p.long:m.key;
      if(!/^[0-9a-f]{64}$/.test(k)||!/^noted-[0-9a-f]{32}$/.test(m.peer)||!/^[0-9a-f]{16}$/.test(m.dev)||m.dev===S.me.id)return l.close('bad');
      S.partner={name:String(m.name||'Partner').slice(0,30),dev:m.dev,peer:m.peer,addr:p.addr,token:rnd(8),key:k,since:Date.now()};S.sync=Sync.newState();
      const f=Links.activity(wantShare);wantShare='';if(f)f.shared=true;save();
      await wait(700);if(pairing===p)endPairing();stat('');pairUI();refresh();toast('Paired with '+S.partner.name+'. '+(f?'"'+f.name+'" is now shared.':'Now choose what to share.'));go()},
    close:why=>{if(pairing!==p||S.partner)return;
      if(host){p.link=null}else{endPairing();stat(why==='bad'?'That code did not match. Ask for a new one.':'The connection dropped. Try again.',true)}}})}
async function startPairing(code,host){endPairing();const p=pairing={addr:'noted-'+rnd(16)};
  stat(host?'Preparing your code…':'Looking for your partner’s phone…');
  try{await need('peerjs.min.js');const{room,key}=await codeKeys(code);if(pairing!==p)return;
    const peer=p.peer=host?new Peer(room,serverOpts()):new Peer(serverOpts());
    peer.on('error',e=>{if(pairing!==p)return;const gone=e.type==='peer-unavailable';
      if(host&&gone)return;endPairing();if(host)$('pqr').textContent='No code yet';stat(gone?'No phone is showing this code right now. Check the code, and keep it open on the other phone.':NET,true)});
    peer.on('open',()=>{if(pairing!==p)return;
      if(host){drawCode(code);stat('Waiting for your partner. The code works once, for '+CODE_MIN+' minutes.');p.t=setTimeout(()=>{if(pairing===p){endPairing();host&&setMode('');stat('The code expired. Show a new one.',true)}},CODE_MIN*6e4)}
      else{p.conn=peer.connect(room,{reliable:true});p.link=swap(p,false,key)}});
    if(host)peer.on('connection',c=>{if(pairing!==p||p.link){c.close();return}p.conn=c;p.link=swap(p,true,key)})}
  catch(e){if(pairing===p){endPairing();stat(NET,true)}}}
const pairLink=code=>(window.NATIVE||!/^https?:$/.test(location.protocol)?'noted:':location.origin+location.pathname+'#')+'pair='+code;
async function drawCode(code){$('pcode').textContent=showCode(code);await need('qrcode.js');const q=qrcode(0,'M');q.addData(pairLink(code));q.make();$('pqr').innerHTML=q.createSvgTag({scalable:true,margin:0})}

/* ---- camera ---- */
let cam=null;
function stopCam(){if(cam){cam.getTracks().forEach(t=>t.stop());cam=null}$('pcam').hidden=true;$('pscan').textContent='Scan QR code'}
async function scan(){if(cam)return stopCam();stat('');
  let st;try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});await need('jsQR.js')}catch(e){if(st)st.getTracks().forEach(t=>t.stop());stat('The camera is not available. Type the code instead.',true);return}
  if(mode!=='join'||!$('psheet').classList.contains('on')){st.getTracks().forEach(t=>t.stop());return}
  cam=st;$('pcam').hidden=false;$('pscan').textContent='Stop camera';const v=$('pvid'),c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});v.srcObject=st;v.play().catch(()=>{});
  while(cam===st){if(v.videoWidth){const s=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));c.width=v.videoWidth*s;c.height=v.videoHeight*s;x.drawImage(v,0,0,c.width,c.height);
      const r=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height),code=r&&readCode(r.data);
      if(code){stopCam();try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}$('pin').value=showCode(code);join();return}
      if(r)stat('That is not a Noted. pairing code.',true)}
    await wait(150)}}

/* ---- staying connected ---- */
let peer=null,peerAt=0,link=null,trying=null,fails=0;
const first=()=>S.partner.addr<S.partner.peer;
function setOnline(v){if(Partner.online===v)return;Partner.online=v;pairUI()}
function drop(){const l=link,t=trying,p=peer;link=trying=peer=null;incoming=null;if(l)l.close();if(t)t.close();if(p)p.destroy();setOnline(false)}
/* called on start, when the app comes back on screen, and every few seconds */
async function go(){if(!S.partner||link||document.visibilityState!=='visible'||navigator.onLine===false)return;
  if(!peer){if(Date.now()-peerAt<Math.min(60e3,4e3*2**fails)-4e3)return;peerAt=Date.now();
    try{await need('peerjs.min.js')}catch(e){fails++;return}if(peer||!S.partner)return;
    const p=peer=new Peer(S.partner.addr,{...serverOpts(),token:S.partner.token});
    p.on('open',()=>{fails=0;reach()});
    p.on('connection',c=>{if(peer!==p||!S.partner||c.peer!==S.partner.peer){c.close();return}secure(c,S.partner.key,'r',hooks)});
    p.on('error',e=>{if(peer!==p)return;if(e.type==='peer-unavailable'){if(trying){const t=trying;trying=null;t.close()}return}
      if(!link){fails=Math.min(fails+1,5);peer=null;p.destroy()}});
    p.on('disconnected',()=>{if(peer===p&&!link){peer=null;p.destroy()}});return}
  reach()}
/* one side calls, the other waits, so there is only ever one connection */
function reach(){if(!peer||!peer.open||link||trying||!S.partner||!first())return;trying=secure(peer.connect(S.partner.peer,{reliable:true}),S.partner.key,'i',hooks)}
const hooks={
  open(l){const old=link;link=l;if(trying===l)trying=null;if(old&&old!==l)old.close();setOnline(true);Sync.scan();l.send({q:'man',j:JSON.stringify(Sync.manifest())});l.send({q:'name',name:S.me.name})},
  close(why,l){if(trying===l)trying=null;
    if(link===l){link=null;incoming=null;setOnline(false);if(peer){const p=peer;peer=null;p.destroy()}setTimeout(go,1500)}},
  async data(m,l){if(l!==link)return;
    if(m.q==='man'){Sync.scan();Sync.compare(JSON.parse(m.j));keep();push();pull();return}
    if(m.q==='put'){const before=openNoteState(),r=Sync.apply(JSON.parse(m.j));l.send({q:'ack',j:JSON.stringify(r.ack)});
      if(r.news){afterMerge(before);keep(true);redraw();pull()}push();return}
    if(m.q==='ack'){Sync.acked(JSON.parse(m.j));keep();return}
    if(m.q==='want')return sendFile(m.b,l);
    if(m.q==='file')return gotPart(m);
    if(m.q==='nofile'){if(incoming&&incoming.b===m.b)nextFile(true);return}
    if(m.q==='name'){const n=String(m.name||'').slice(0,30);if(n&&n!==S.partner.name){S.partner.name=n;keep();pairUI();redraw()}return}
    if(m.q==='bye'){const n=S.partner.name;forget();toast(n+' ended the pairing. You keep everything that was shared.')}}};
/* save without reporting our own merge as a new change. alarms: also tell the phone's alarm system */
function keep(alarms){if(alarms&&window.onSave)onSave();return kvSet('app2',S)}
function push(){if(!link)return;const p=Sync.pending();if(p)link.send({q:'put',j:JSON.stringify(p)})}
let shT=null;
window.onShare=()=>{if(!S.partner)return;clearTimeout(shT);shT=setTimeout(()=>{if(!S.partner)return;if(Sync.scan())keep();push()},120)};

/* ---- files, one at a time ---- */
let incoming=null;
async function pull(){const l=link;if(!l)return;const miss=await Sync.missing();if(l!==link)return;Partner.waiting=new Set(miss);if(incoming)return;nextFile()}
function nextFile(skip){const l=link;if(!l)return;if(skip&&incoming)Partner.waiting.delete(incoming.b);incoming=null;const b=[...Partner.waiting][0];if(!b)return;incoming={b,parts:[],size:0,i:0};l.send({q:'want',b})}
async function sendFile(b,l){const f=typeof b==='string'&&Sync.isSharedBlob(b)?await aGet(b):null;if(!f||f.size>MAX_FILE)return l.send({q:'nofile',b:String(b)});
  const n=Math.max(1,Math.ceil(f.size/CHUNK));
  /* runs beside the message queue, so edits still get through during a long transfer */
  (async()=>{for(let i=0;i<n&&l===link;i++){l.send({q:'file',b,i,n,type:f.type||'',d:await f.slice(i*CHUNK,(i+1)*CHUNK).arrayBuffer()});await l.drain()}})().catch(()=>l.close())}
async function gotPart(m){const f=incoming;if(!f||m.b!==f.b||m.i!==f.i)return;
  const d=m.d instanceof ArrayBuffer?new Uint8Array(m.d):ArrayBuffer.isView(m.d)?new Uint8Array(m.d.buffer,m.d.byteOffset,m.d.byteLength):null;if(!d||(f.size+=d.byteLength)>MAX_FILE)return nextFile(true);
  f.parts.push(d.slice());f.i++;if(f.i<m.n)return;
  if(Sync.isSharedBlob(f.b))await aSet(f.b,new Blob(f.parts,{type:Sync.safeType(m.type)}));
  for(const d of S.docs)if(d.blob===f.b)delete thumbs[d.id];
  nextFile(true);redraw()}

/* ---- what is on screen while changes arrive ---- */
function openNoteState(){if(!$('v-note').classList.contains('on')||!curNote)return null;
  const norm=b=>{const s=splitBody(b);return s.text+'\n'+s.items.map(x=>(x.done?'x':'o')+x.t.trim()).join('\n')};
  return{n:curNote,title:curNote.title,body:curNote.body,dirty:$('nt').value.trim()!==(curNote.title||'')||norm(noteBody())!==norm(curNote.body)||!!draft.blob||!!rec}}
function afterMerge(o){if(!o)return;const n=o.n,who=S.partner.name;
  if(!S.notes.includes(n)){curNote=null;if(o.dirty)toast(who+' deleted this note. Saving keeps your copy.');else{leaveNote();toast(who+' deleted this note')}return}
  if(!draft.blob&&!rec){draft.audio=n.audio;recUI()}
  nColor=n.color||'';colorsUI();shareNoteUI(n.shared);
  if(n.title===o.title&&n.body===o.body)return;
  if(!o.dirty){$('nt').value=n.title;const s=splitBody(n.body);$('nb').value=s.text;clSet(s.items);wc();return}
  /* both are writing: ours stays in the editor, theirs is kept beside it */
  const id=n.id+'-t';let c=S.notes.find(x=>x.id===id);if(!c)S.notes.push(c={id,created:Date.now(),pinned:false,color:n.color,audio:null,folder:n.folder,shared:false});
  Object.assign(c,{title:(n.title||'Untitled')+' ('+who+'’s version)',body:n.body,updated:Date.now()});toast(who+' also changed this note. Their version is saved as a second note.')}
let rdT=null;
/* hold still while a finger is down, so a tap never lands on something that just moved */
function redraw(){clearTimeout(rdT);rdT=setTimeout(()=>{if(ringing)ringNoteUI(ringing);refresh();if($('psheet').classList.contains('on'))pairUI()},60)}

/* ---- deleting something shared: ask first ---- */
const KN={f:'activity',n:'note',d:'document',a:'reminder'};
const reqName=q=>{const x=Sync.find(q.k,q.target);return KN[q.k]+' "'+(x&&(x.title||x.name||x.label)||'Untitled')+'"'};
window.askDelete=(k,x)=>{const both=S.partner&&Sync.reqFor(x.id)?.by===S.partner.dev&&Sync.reqFor(x.id).state==='ask',name=KN[k];if(!Sync.askDelete(k,x))return false;save();
  setTimeout(()=>{refresh();toast(both?'You both agreed. The '+name+' is deleted.':'Asked '+S.partner.name+'. The '+name+' stays until they agree.')});return true};
window.renderReqs=()=>{const box=$('hreq');if(!S.partner||!S.reqs.length){box.innerHTML='';return}const who=esc(S.partner.name);
  box.innerHTML=S.reqs.filter(q=>Sync.find(q.k,q.target)).map(q=>{const mine=q.by===S.me.id,no=q.state==='no',b=(a,t,c)=>'<button type="button" class="btn'+(c||'')+'" data-rq="'+a+'" data-id="'+esc(q.id)+'">'+t+'</button>';if(no&&!mine)return '';
    return '<div class="card rq"><p>'+(no?who+' wants to keep the '+esc(reqName(q))+'.':mine?'Waiting for '+who+' to agree to delete the '+esc(reqName(q))+'.':'<b>'+who+'</b> wants to delete the '+esc(reqName(q))+(q.k==='f'?' and everything in it':'')+'.')+'</p>'+
      (no?b('drop','OK'):mine?b('drop','Cancel request'):'<div class="row2">'+b('keep','Keep')+b('yes','Delete',' pri')+'</div>')+'</div>'}).join('')};
$('hreq').addEventListener('click',e=>{const b=e.target.closest('[data-rq]'),q=b&&S.reqs.find(r=>r.id===b.dataset.id);if(!q)return;const n=reqName(q);
  if(b.dataset.rq==='yes'){Sync.remove(q);toast('Deleted the '+n)}else if(b.dataset.rq==='keep'){q.state='no';save();toast('Kept. '+S.partner.name+' will see that.')}else{S.reqs=S.reqs.filter(r=>r!==q);save()}
  refresh()});
/* tell the person about a new request, whatever screen they are on */
Sync.onPut=(k,x)=>{if(k!=='r')return;const mine=x.by===S.me.id;if(mine&&x.state==='no')toast(S.partner.name+' wants to keep the '+reqName(x));else if(!mine&&x.state==='ask')toast(S.partner.name+' asks to delete the '+reqName(x)+'. Answer on Home.')};

/* ---- unpair ---- */
function forget(){drop();S.partner=null;S.reqs=[];S.sync=Sync.newState();S.folders.forEach(f=>f.shared=false);S.notes.forEach(n=>n.shared=false);S.alarms.forEach(a=>{delete a.by;delete a.oon});Partner.waiting=new Set();save();pairUI();refresh()}
let sure=0;
$('punpair').onclick=async()=>{if(Date.now()-sure>4000){sure=Date.now();$('punpair').textContent='Tap again to unpair. Both keep a copy.';setTimeout(pairUI,4100);return}
  sure=0;if(link){link.send({q:'bye'});await link.drain();await wait(200)}forget();toast('Unpaired')};

/* ---- the partner sheet ---- */
let mode='';
function setMode(m){mode=m;stopCam();$('pshow').hidden=m!=='show';$('pjoin').hidden=m!=='join';document.querySelectorAll('#pmode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m))}
function pairUI(){const p=S.partner,dot=$('hpdot');dot.hidden=!p;dot.classList.toggle('on',Partner.online);$('hpair').setAttribute('aria-label',p?'Partner: '+p.name+(Partner.online?', connected':''):'Pair with a partner');
  $('pnew').hidden=!!p;$('phave').hidden=$('punpair').hidden=!p;if(!sure||Date.now()-sure>4000)$('punpair').textContent='Unpair';
  if(!p){const f=Links.activity(wantShare);$('pst').textContent=f?'Pair to share "'+f.name+'"':'Pair with a partner';return}
  $('pst').textContent='Paired with '+p.name;stat(Partner.online?(Partner.waiting.size?'Connected. Receiving files…':'Connected. Changes appear right away.'):'Not connected right now. Changes are sent the next time Noted. is open on both phones.');
  const fs=S.folders.filter(f=>!f.parent);$('plist').innerHTML=fs.length?fs.map(f=>'<label class="sw"><span>'+esc(f.name)+'</span><input type="checkbox" data-sf="'+esc(f.id)+'"'+(f.shared?' checked':'')+'></label>').join(''):'<p class="hint" style="margin:0">Create an activity first, then share it here.</p>'}
$('plist').addEventListener('change',e=>{const f=Links.activity(e.target.dataset.sf);if(f)shareActivity(f,e.target.checked)});
window.shareActivity=(f,on)=>{f.shared=on;save();refresh();toast(on?'"'+f.name+'" is shared with '+S.partner.name:'"'+f.name+'" is private again. '+S.partner.name+' keeps a copy.')};
window.openPair=id=>{sure=0;wantShare=id||'';if(!S.partner){setMode('');stat('')}$('pname').value=S.me?.name||'';pairUI();$('psheet').classList.add('on');go()};
function closePair(){wantShare='';$('psheet').classList.remove('on');stopCam();if(!S.partner)endPairing()}
$('hpair').onclick=()=>openPair();$('pclose').onclick=closePair;$('psheet').addEventListener('click',e=>{if(e.target.id==='psheet')closePair()});
const named=()=>{if(myName())return true;$('pname').focus();stat('Add your name first, so your partner sees who it is.',true);return false};
function noCrypto(){if(window.crypto&&crypto.subtle&&window.RTCPeerConnection)return false;stat('Pairing needs the Android app or a secure (https) address.',true);return true}
$('pmode').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b||noCrypto()||!named())return;endPairing();setMode(b.dataset.m);stat('');
  if(mode==='show'){$('pqr').textContent='Preparing…';$('pcode').textContent='';startPairing(newCode(),true)}});
function join(){if(noCrypto()||!named())return;const c=readCode($('pin').value);if(!c){stat('The code has 8 letters and numbers, like ABCD-2345.',true);return}stopCam();startPairing(c,false)}
$('pgo').onclick=join;$('pin').addEventListener('keydown',e=>{if(e.key==='Enter')join()});$('pscan').onclick=()=>{if(named())scan()};

/* ---- share switches in the activity sheet and the note editor ---- */
const sw=(id,on,off,text)=>'<label class="sw"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+(off?' disabled':'')+'> '+esc(text)+'</label>';
window.shareFolderUI=(f,parent)=>{const up=S.partner&&Sync.folderRoot(f?f.parent:parent),box=$('shshare');
  box.innerHTML=!S.partner?'':up?sw('shsw',true,true,'Shared with '+S.partner.name+' through "'+fName(up)+'"'):sw('shsw',f&&f.shared,false,'Share with '+S.partner.name)+'<p class="hint" style="margin:0">Notes, documents, images and reminders inside are shared. Planned emails stay private.</p>'};
window.folderShared=()=>{const c=$('shsw');return c&&!c.disabled?c.checked:!!(shF&&shF.shared)};
window.shareNoteUI=on=>{const up=S.partner&&Sync.folderRoot($('nfolder').value);
  $('nshare').innerHTML=!S.partner?'':up?sw('nsw',true,true,'Shared with '+S.partner.name+' through "'+fName(up)+'"'):sw('nsw',on,false,'Share with '+S.partner.name)};
window.noteShared=()=>{const c=$('nsw');return c&&!c.disabled?c.checked:!!curNote?.shared};
$('nfolder').addEventListener('change',()=>shareNoteUI(noteShared()));

document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return stopCam();
  /* a phone that slept has often lost its line without noticing */
  if(!link&&peer){const p=peer;peer=trying=null;p.destroy()}fails=peerAt=0;go()});
window.addEventListener('online',()=>{fails=0;go()});
/* called by app.js once the saved data is loaded */
window.partnerBoot=()=>{if(!S.me){S.me={id:rnd(8),name:''}}S.sync=S.sync||Sync.newState();if(S.partner&&Sync.scan())keep();pairUI();refresh();go();setInterval(go,6000);
  const c=/^#pair=/.test(location.hash)&&readCode(location.hash);
  if(c){history.replaceState(null,'',location.pathname+location.search);if(S.partner)toast('You are already paired with '+S.partner.name);else{openPair();setMode('join');$('pin').value=showCode(c);stat('Add your name, then tap Pair.')}}};
})();
