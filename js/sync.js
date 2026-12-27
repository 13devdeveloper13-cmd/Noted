/* ---------- sharing with a partner: the data ----------
   Decides what is shared and merges the two phones' changes. partner.js does the pairing and the connection.

   What is shared: an activity with shared:true and everything inside it (sub-folders, notes, documents, reminders),
   and single notes with shared:true (with their reminders). Planned emails are never shared.

   How it works: scan() compares what is shared now with S.sync.items and gives anything that changed a new
   version t, so no other module has to report its edits or deletes. The highest version wins.
   S.sync.items[id]={k:kind,t:version,s:version the partner has,h:hash,root:id that shares it}
   S.sync.tombs[id]={k,t,s,un}   deleted for both; un = only stopped sharing, both keep their copy

   Deleting something shared needs the other person's yes. The delete buttons call askDelete(), which adds a request
   to S.reqs ({id,target,k,by,state:'ask'|'no'}) that travels like any other item. The other phone deletes on yes and
   answers 'no' on keep. A delete that arrives without our own request is not accepted: apply() sends the item back. */
const SK={f:'folders',n:'notes',d:'docs',a:'alarms',r:'reqs'};
const Sync={
  on:()=>!!S.partner,
  find:(k,id)=>S[SK[k]].find(x=>x.id===id),
  newState:()=>({clock:0,items:{},tombs:{}}),

  /* id of the outermost shared activity around a folder, or '' */
  folderRoot(id){let r='',f=Links.activity(id),g=0;while(f&&g++<30){if(f.shared)r=f.id;f=Links.activity(f.parent)}return r},
  /* id of what shares an item ('' = private) */
  root(k,x){if(!x||!S.partner)return '';
    if(k==='f')return Sync.folderRoot(x.id);
    if(k==='d')return Sync.folderRoot(x.folder);
    if(k==='n')return Sync.folderRoot(x.folder)||(x.shared?x.id:'');
    if(k==='r')return Sync.root(x.k,Sync.find(x.k,x.target));
    if(k==='a')return x.quick?'':Sync.folderRoot(Links.activityOf(x))||Sync.root('n',Links.note(x.noteId));
    return ''},
  shared:(k,x)=>!!Sync.root(k,x),
  /* a reminder the partner made: it shows here, but rings here only if switched on here */
  theirs:a=>!!(a.by&&S.me&&a.by!==S.me.id),

  /* what the partner gets for one item */
  payload(k,x,root){const own=root===x.id;
    if(k==='f')return{name:x.name,color:x.color,icon:x.icon||'',pic:x.pic||'',parent:own?'':x.parent||'',created:x.created||0,shared:own};
    if(k==='n')return{title:x.title,body:x.body,color:x.color||'',audio:x.audio||'',created:x.created,folder:own?null:x.folder,shared:!!x.shared};
    if(k==='d')return{name:x.name,type:x.type,size:x.size,blob:x.blob,added:x.added,folder:x.folder};
    if(k==='r')return{target:x.target,k:x.k,by:x.by,state:x.state};
    return{label:x.label||'',time:x.time,days:x.days||[],at:x.days&&x.days.length?0:x.at||0,on:Sync.theirs(x)?!!x.oon:!!x.on,by:x.by,item:x.item||'',
      noteId:Sync.shared('n',Links.note(x.noteId))?x.noteId:'',folder:x.folder&&Sync.folderRoot(x.folder)?x.folder:''}},
  hash(p){const s=JSON.stringify(p);let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return (a>>>0).toString(36)+(b>>>0).toString(36)+s.length.toString(36)},
  /* versions are clock times that never go back. The last bit differs per phone, so two versions are never equal */
  tick(){const y=S.sync;y.clock=Math.max(y.clock+1,Date.now());return y.clock*2+(S.me.id>S.partner.dev?1:0)},

  /* everything shared now, activities first so parents arrive before their content */
  current(){const m=new Map();for(const k in SK)S[SK[k]].forEach(x=>{const root=Sync.root(k,x);if(root)m.set(x.id,{k,x,root})});return m},
  /* a one-time reminder has no date of its own, so keep the moment it will ring for the partner's calendar */
  stampAlarms(){const now=Date.now();S.alarms.forEach(a=>{if(Sync.theirs(a)||!Sync.shared('a',a))return;a.by=S.me.id;
    if(a.on&&!a.days.length&&!a.snoozeAt){const d=new Date(a.at||0);if(!a.at||a.at<now||pad(d.getHours())+':'+pad(d.getMinutes())!==a.time)a.at=nextAt(a)}})},

  /* give a version to every local change since last time. true if there was one */
  scan(){if(!S.partner)return false;S.reqs=S.reqs.filter(q=>Sync.shared('r',q));Sync.stampAlarms();const y=S.sync,cur=Sync.current();let ch=false;
    for(const[id,{k,x,root}]of cur){const h=Sync.hash(Sync.payload(k,x,root)),r=y.items[id];
      if(!r){y.items[id]={k,h,root,t:Sync.tick(),s:0};delete y.tombs[id];ch=true}
      else{r.root=root;if(r.h!==h){r.h=h;r.t=Sync.tick();ch=true}}}
    const gone=Object.keys(y.items).filter(id=>!cur.has(id)).map(id=>[id,y.items[id],Sync.find(y.items[id].k,id)]);
    const kept=new Set(gone.filter(([,,x])=>x).map(([,r])=>r.root));
    for(const[id,r,x]of gone){const rootOn=r.root!==id&&cur.has(r.root);
      if(x?r.root===id||rootOn:true)y.tombs[id]={k:r.k,t:Sync.tick(),s:0,un:r.k!=='r'&&(!!x||r.k==='f'&&r.root===id&&kept.has(id))};
      delete y.items[id];ch=true}
    return ch},
  /* after a merge: what is here now is the agreed state, not a new local change */
  settle(){const y=S.sync,cur=Sync.current();
    for(const id in y.items){const c=cur.get(id);if(!c)delete y.items[id];else{y.items[id].root=c.root;y.items[id].h=Sync.hash(Sync.payload(c.k,c.x,c.root))}}},

  /* ---- talking to the other phone ---- */
  manifest(){const y=S.sync,o={items:{},tombs:{}};for(const w of['items','tombs'])for(const id in y[w])o[w][id]=y[w][id].t;return o},
  /* the partner told us which versions it has */
  compare(m){const y=S.sync,has=id=>Math.max(+(m.items||{})[id]||0,+(m.tombs||{})[id]||0);
    for(const w of['items','tombs'])for(const id in y[w]){const r=y[w][id],t=has(id);if(t===r.t)r.s=r.t;else if(t<r.t)r.s=0}},
  /* what the partner does not have yet */
  pending(){const y=S.sync,cur=Sync.current(),items=[],tombs=[];
    for(const[id,{k,x,root}]of cur){const r=y.items[id];if(!r||r.s>=r.t)continue;const p=Sync.payload(k,x,root);
      if(k==='n')p.updated=x.updated;/* not part of the hash: opening a note is no change. The calendar reads "tomorrow" from it */
      items.push({id,k,t:r.t,p})}
    for(const id in y.tombs){const r=y.tombs[id];if(r.s<r.t)tombs.push({id,k:r.k,t:r.t,un:!!r.un})}
    return items.length||tombs.length?{items,tombs}:null},
  acked(list){const y=S.sync;for(const[id,t]of list){for(const w of['items','tombs']){const r=y[w][id];if(r&&r.t===t)r.s=t}}},

  /* a note edited on both phones since they last talked: keep our text as a second note */
  keepMine(n,r,p){if(r&&r.t<=r.s)return;if(p&&p.title===n.title&&p.body===n.body)return;
    const voice=n.audio&&(!p||p.audio!==n.audio)?n.audio:null;if(voice)n.audio=null;
    S.notes.push({...n,id:uid(),title:(n.title||'Untitled')+' (my version)',shared:false,audio:voice,updated:Date.now()})},

  /* ---- deletion requests ---- */
  reqFor:id=>S.reqs.find(q=>q.target===id),
  /* true if the item is shared: it stays for now, and the partner is asked */
  askDelete(k,x){if(!Sync.shared(k,x))return false;const q=Sync.reqFor(x.id);
    if(q&&q.by!==S.me.id&&q.state==='ask'){Sync.remove(q);return true}/* both want it gone */
    if(q)Object.assign(q,{by:S.me.id,state:'ask'});else S.reqs.push({id:'r'+x.id,target:x.id,k,by:S.me.id,state:'ask'});return true},
  /* a request covers the item and, for an activity, everything inside it */
  covers(q){const x=Sync.find(q.k,q.target);if(!x)return[];const out=[[q.k,x]];
    if(q.k==='f'){const fam=Links.family(x.id),has=i=>fam.includes(Links.activityOf(i));
      S.folders.forEach(f=>f!==x&&fam.includes(f.id)&&out.push(['f',f]));S.notes.forEach(n=>has(n)&&out.push(['n',n]));S.docs.forEach(d=>fam.includes(d.folder)&&out.push(['d',d]));S.alarms.forEach(a=>has(a)&&out.push(['a',a]))}
    return out},
  /* the partner's request is approved: delete here, which then deletes there */
  remove(q){Sync.scan();for(const[k,x]of Sync.covers(q).reverse())Sync.drop(k,x);S.reqs=S.reqs.filter(r=>r!==q);save()},

  /* merge what the partner sent. Returns {ack:[[id,t]], news:number of changes} */
  apply(m){Sync.scan();const y=S.sync,ack=[],moved=[];let news=0;
    const agreed=new Set(S.reqs.filter(q=>q.by===S.me.id&&q.state==='ask').flatMap(q=>Sync.covers(q).map(([,x])=>x.id)));
    const newer=(id,t)=>{ack.push([id,t]);const mine=Math.max(y.items[id]?.t||0,y.tombs[id]?.t||0);y.clock=Math.max(y.clock,Math.floor(t/2));return t>mine};
    const ok=e=>e&&SK[e.k]&&typeof e.id==='string'&&/^[\w-]{1,40}$/.test(e.id)&&Number.isSafeInteger(e.t)&&e.t>0;
    for(const e of m.items||[]){if(!ok(e)||!e.p||!newer(e.id,e.t))continue;
      const x=Sync.find(e.k,e.id),p=Sync.clean(e.k,e.p);if(e.k==='n'&&x)Sync.keepMine(x,y.items[e.id],p);
      Sync.put(e.k,e.id,x,p);delete y.tombs[e.id];y.items[e.id]={k:e.k,t:e.t,s:e.t,h:'',root:''};news++}
    for(const e of m.tombs||[]){if(!ok(e)||!newer(e.id,e.t))continue;
      const x=Sync.find(e.k,e.id);if(x){news++;
        if(e.un){x.shared=false;moved.push([e.k,x])}
        else if(e.k!=='r'&&!agreed.has(e.id)){if(y.items[e.id])Object.assign(y.items[e.id],{t:Sync.tick(),s:0});continue}
        else{if(e.k==='n')Sync.keepMine(x,y.items[e.id]||{t:0,s:0});Sync.drop(e.k,x)}}
      delete y.items[e.id];y.tombs[e.id]={k:e.k,t:e.t,s:e.t,un:!!e.un}}
    /* the partner took it out of what we share: ours becomes a private copy in Drafts */
    for(const[k,x]of moved)if(Sync.shared(k,x)){if(k==='f')x.parent='';else x.folder='';if(k==='a')x.noteId=''}
    Sync.settle();return{ack,news}},
  drop(k,x){const l=S[SK[k]];l.splice(l.indexOf(x),1);
    if(k==='d')aDel(x.blob);if(k==='n'&&x.audio)aDel(x.audio);
    if(k==='f'){S.notes.concat(S.docs,S.alarms,S.emails).forEach(i=>{if(i.folder===x.id)i.folder=''});S.folders.forEach(f=>{if(f.parent===x.id)f.parent=''})}
    if(Sync.onDrop)Sync.onDrop(k,x)},
  put(k,id,x,p){const isNew=!x;
    if(isNew){x=k==='a'?{...defAlarm(),id,on:false,snoozeAt:null,lastKey:''}:k==='n'?{id,pinned:false,folder:'',audio:null}:{id};S[SK[k]].push(x)}
    if(k==='n'){if(p.folder===null)delete p.folder;if(x.audio&&x.audio!==p.audio)aDel(x.audio)}
    if(k==='f'){if(p.shared&&x.parent&&Links.activity(x.parent))delete p.parent;x.updated=Date.now()}
    if(k==='a'){x.updated=Date.now();x.oon=p.on;delete p.on}
    Object.assign(x,p);if(Sync.onPut)Sync.onPut(k,x,isNew)},

  /* the partner's phone is another device: accept only the fields we know, in the shape we expect */
  clean(k,p){const str=(v,n)=>typeof v==='string'?v.slice(0,n):'',id=v=>typeof v==='string'&&/^[\w-]{1,40}$/.test(v)?v:'',num=v=>Number.isFinite(v)&&v>=0?v:0,col=v=>/^#[0-9a-f]{6}$/i.test(v)?v:'';
    if(k==='f')return{name:str(p.name,80)||'Shared',color:col(p.color)||FCOL[0],icon:/^[a-z0-9-]{1,40}$/.test(p.icon)?p.icon:'',pic:typeof p.pic==='string'&&p.pic.length<2e6&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.pic)?p.pic:'',parent:id(p.parent),created:num(p.created),shared:p.shared===true};
    if(k==='n')return{title:str(p.title,200),body:str(p.body,1e6),color:col(p.color),audio:id(p.audio)||null,created:num(p.created)||Date.now(),updated:Math.min(num(p.updated)||Date.now(),Date.now()),folder:p.folder===null?null:id(p.folder),shared:p.shared===true};
    if(k==='r')return{target:id(p.target),k:['f','n','d','a'].includes(p.k)?p.k:'n',by:id(p.by),state:p.state==='no'?'no':'ask'};
    if(k==='d')return{name:str(p.name,300)||'Document',type:str(p.type,120),size:num(p.size),blob:id(p.blob),added:num(p.added),folder:id(p.folder)};
    return{label:str(p.label,120),time:/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)?p.time:'09:00',days:Array.isArray(p.days)?[...new Set(p.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7))]:[],at:num(p.at),on:p.on===true,by:id(p.by),item:str(p.item,500),noteId:id(p.noteId),folder:id(p.folder)}},

  /* ---- files: documents, images and voice notes travel after the text ---- */
  blobOf:(k,x)=>k==='d'?x.blob:k==='n'?x.audio:'',
  isSharedBlob(b){for(const{k,x}of Sync.current().values())if(b&&Sync.blobOf(k,x)===b)return true;return false},
  async missing(){const out=[];for(const{k,x}of Sync.current().values()){const b=Sync.blobOf(k,x);if(b&&!(await aHas(b)))out.push(b)}return out},
  /* a file from someone else must never open as a web page inside the app */
  safeType:t=>/^(image\/(jpeg|png|gif|webp|avif|heic|heif|bmp)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/pdf|text\/plain)(;[\w\s=".,+-]*)?$/i.test(t||'')?t:'application/octet-stream'
};
