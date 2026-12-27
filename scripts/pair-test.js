/* Opens the web app as two separate phones, pairs them with the code and checks that everything shared arrives.
   Needs playwright and peer (npm i --no-save playwright peer). Usage:
     node scripts/pair-test.js            with a matchmaking server on this computer
     node scripts/pair-test.js --live     with the public server the app really uses
     node scripts/pair-test.js --shots DIR   also saves screenshots */
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const {chromium}=require('playwright');
const live=process.argv.includes('--live'),si=process.argv.indexOf('--shots'),shots=si>0?process.argv[si+1]:'';
const root=path.join(__dirname,'..'),TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const web=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/\/$/,'/index.html'));
  if(!f.startsWith(root)||!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)});
const step=t=>console.log('ok  '+t);
(async()=>{
  await new Promise(r=>web.listen(8123,r));if(!live)await new Promise(r=>require('peer').PeerServer({port:9123,host:'127.0.0.1',path:'/'},r));
  const b=await chromium.launch({args:['--disable-features=WebRtcHideLocalIpsWithMdns']}),errs=[];
  async function phone(name){const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:shots?2:1,serviceWorkers:'block'});
    await c.route(/fonts\.g/,r=>r.abort());
    /* localStorage 'off' points a phone at a dead port, as if it had no connection */
    await c.addInitScript(live=>{const off=localStorage.getItem('off');if(off||!live)localStorage.setItem('noted-peer',JSON.stringify({host:'127.0.0.1',port:off?1:9123,path:'/',secure:false}));else localStorage.removeItem('noted-peer')},live);
    const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));p.name=name;await p.goto('http://localhost:8123/');await p.waitForFunction(()=>S.seedCleared&&S.me);return p}
  const until=(p,f,a)=>p.waitForFunction(f,a,{timeout:live?60000:30000,polling:100}),shot=(p,n)=>shots&&p.waitForTimeout(350).then(()=>p.screenshot({path:path.join(shots,n+'.png')}));
  const A=await phone('Alex'),B=await phone('Sam');
  try{
  /* something private and something to share on Alex's phone */
  await A.evaluate(async()=>{const at=new Date(Date.now()+2*864e5),d=at.getDate()+'/'+(at.getMonth()+1);
    S.folders.push({id:'ftrip',name:'Trip to Rome',color:'#12b76a',icon:'plane',parent:'',created:Date.now()},{id:'fsub',name:'Tickets',color:'#4f7cff',parent:'ftrip',created:Date.now()},{id:'fpriv',name:'Diary',color:'#8b5cf6',parent:'',created:Date.now()});
    const n=(id,folder,title,body)=>S.notes.push({id,folder,title,body,created:Date.now(),updated:Date.now(),pinned:false,color:'',audio:null});
    n('npack','ftrip','Packing','[ ] Passports\n[ ] Chargers');n('ndin','ftrip','Dinner with Lucia','Table for four, '+d+' at 20:00');n('npriv','fpriv','Private','secret '+d+' at 9:00');
    const c=document.createElement('canvas');c.width=c.height=200;c.getContext('2d').fillRect(20,20,99,99);const img=await new Promise(r=>c.toBlob(r,'image/png'));
    await aSet('dimg',img);S.docs.push({id:'ximg',folder:'fsub',name:'map.png',type:'image/png',size:img.size,blob:'dimg',added:Date.now()});
    const big=new Blob([crypto.getRandomValues(new Uint8Array(60000)),new Uint8Array(3e6).fill(7)],{type:'text/html'});await aSet('dbig',big);S.docs.push({id:'xbig',folder:'ftrip',name:'guide.html',type:'text/html',size:big.size,blob:'dbig',added:Date.now()});
    S.alarms.push({...defAlarm(),id:'ataxi',folder:'ftrip',label:'Taxi to airport',time:'06:30',on:true,updated:Date.now()});
    S.emails.push({id:'mpriv',folder:'ftrip',to:'x@example.com',subject:'Hotel',body:'',at:Date.now()+864e5,status:'planned'});save();renderHome()});

  await A.click('#hpair');await A.fill('#pname','Alex');await A.click('#pmode [data-m=show]');await until(A,()=>$('pstat').textContent.startsWith('Waiting'));await until(A,()=>$('pqr').querySelector('svg'));
  const code=await A.textContent('#pcode');await shot(A,'1-code');
  await A.addScriptTag({path:path.join(root,'js/vendor/jsQR.js')});
  const qr=await A.evaluate(async()=>{const s=$('pqr').querySelector('svg').outerHTML,i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(s.replace('<svg','<svg width="400" height="400"'));await i.decode();const c=document.createElement('canvas');c.width=c.height=460;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,460,460);x.drawImage(i,30,30,400,400);return jsQR(x.getImageData(0,0,460,460).data,460,460)?.data});
  assert.equal(qr,'http://localhost:8123/#pair='+code.replace('-',''));step('QR code holds the pairing link');

  await B.click('#hpair');await B.fill('#pname','Sam');await B.click('#pmode [data-m=join]');await shot(B,'2-join');
  await B.fill('#pin','ABCD-2345');await B.click('#pgo');await until(B,()=>$('pstat').classList.contains('bad'));assert(!(await B.evaluate(()=>S.partner)));step('a wrong code is refused');
  await B.fill('#pin',code.toLowerCase());await B.click('#pgo');
  for(const p of[A,B])await until(p,()=>S.partner&&Partner.online);
  assert.equal(await A.evaluate(()=>S.partner.name),'Sam');assert.equal(await B.evaluate(()=>S.partner.name),'Alex');step('paired and connected');
  assert.equal(await B.evaluate(()=>S.folders.length+S.notes.length),0);step('nothing is shared until it is chosen');

  await A.click('[data-sf=ftrip]');for(let i=0;!(await B.evaluate(async()=>S.docs.length===2&&(await aHas('dbig'))&&(await aHas('dimg'))));i++){assert(i<300,'files did not arrive');await B.waitForTimeout(100)}await shot(A,'3-paired');
  const got=await B.evaluate(async()=>({f:S.folders.map(f=>f.id).sort(),n:S.notes.map(n=>n.id).sort(),d:S.docs.length,m:S.emails.length,a:S.alarms.map(a=>[a.id,a.on,a.label]),big:(await aGet('dbig')).size,type:(await aGet('dbig')).type,img:(await aGet('dimg')).type}));
  assert.deepEqual(got,{f:['fsub','ftrip'],n:['ndin','npack'],d:2,m:0,a:[['ataxi',false,'Taxi to airport']],big:3060000,type:'application/octet-stream',img:'image/png'});
  step('activity, sub-folder, notes, image, 3 MB document and reminder arrive; diary and planned email do not');

  await B.click('#pclose');await until(B,()=>document.querySelectorAll('#folders .shr').length===1);await shot(B,'4-home');
  await B.click('#t-calendar');await until(B,()=>document.querySelectorAll('#cgrid .k-shared').length>=1);
  await A.click('#pclose');await A.click('#t-calendar');await A.evaluate(()=>{const e=calEvents(0,9e15).find(e=>e.title.includes('Table for'));Cal.sel=e.day;Cal.y=+e.day.slice(0,4);Cal.m=e.day.slice(5,7)-1;renderCalendar()});
  assert.equal(await A.locator('#cagenda .k-shared').count(),1);assert.equal(await A.locator('#cagenda .k-note').count(),1);await shot(A,'5-calendar');step('shared appointments have their own colour next to private ones');

  await B.evaluate(()=>openFolder('ftrip'));await B.locator('[data-id=npack] input[type=checkbox]').first().click();await until(A,()=>Links.note('npack').body.startsWith('[x] Passports'));await shot(B,'6-activity');step('a tick on one phone shows on the other');

  /* the partner edits a note that is open here, untouched */
  await A.evaluate(()=>openNote(Links.note('ndin')));await shot(A,'7-note');
  await B.evaluate(()=>{const n=Links.note('ndin');n.title='Dinner with Lucia and Marco';save()});await until(A,()=>$('nt').value.endsWith('Marco'));await A.click('#nback');step('an open note follows the partner’s edit');

  /* a single shared note from Drafts */
  await A.evaluate(()=>{show('home');renderHome()});await A.click('#fab');await A.fill('#nt','Gift ideas');await A.check('#nsw');await A.click('#nsave');
  await until(B,()=>S.notes.some(n=>n.title==='Gift ideas'&&n.shared&&!n.folder));step('a single note can be shared');

  /* both edit while apart */
  const offline=async(p,v)=>{await p.evaluate(v=>v?localStorage.setItem('off','1'):localStorage.removeItem('off'),v);await p.reload();await p.waitForFunction(()=>S.seedCleared&&S.me)};
  await offline(B,true);await until(A,()=>!Partner.online);
  await A.evaluate(()=>{Links.note('npack').body+='\n[ ] Adapter';askDelete('n',Links.note('ndin'))});
  await B.evaluate(()=>{Links.note('npack').body+='\n[ ] Sunscreen';S.notes.push({id:'nb',folder:'ftrip',title:'From Sam',body:'',created:1,updated:1,pinned:false,color:'',audio:null});save()});
  await A.waitForTimeout(700);await offline(B,false);
  for(const p of[A,B])await until(p,()=>S.notes.some(n=>n.id==='nb')&&Sync.reqFor('ndin')&&S.notes.some(n=>n.title==='Packing (my version)'));
  const texts=await Promise.all([A,B].map(p=>p.evaluate(()=>S.notes.filter(n=>n.folder==='ftrip').map(n=>n.title+n.body).sort())));
  assert.deepEqual(texts[0],texts[1]);assert(/Adapter/.test(texts[0].join())&&/Sunscreen/.test(texts[0].join()));step('changes made apart merge, and neither version of a note edited on both is lost');

  /* nothing keeps bouncing between the phones once they agree */
  await A.waitForTimeout(1500);const v=p=>p.evaluate(()=>JSON.stringify([S.sync.clock,Sync.pending()])),v1=await v(A),w1=await v(B);await A.waitForTimeout(1500);assert.equal(await v(A),v1);assert.equal(await v(B),w1);assert(v1.endsWith('null]')&&w1.endsWith('null]'));step('quiet when in step');

  /* deleting needs the other person's yes. Alex asked for the dinner note while Sam was away */
  const home=p=>p.evaluate(()=>{show('home');renderHome()});await home(A);await home(B);
  assert(await A.evaluate(()=>!!Links.note('ndin'))&&await B.evaluate(()=>!!Links.note('ndin')));await shot(A,'8-asked');await shot(B,'9-request');
  await B.click('[data-rq=keep]');await until(A,()=>Sync.reqFor('ndin')?.state==='no');await A.click('[data-rq=drop]');await until(B,()=>!S.reqs.length);assert(await B.evaluate(()=>!!Links.note('ndin')));step('a deletion waits for the partner, who can keep the item');
  await A.evaluate(()=>openNote(Links.note('nb')));await A.click('#ndel');await until(B,()=>document.querySelector('[data-rq=yes]'));assert(await A.evaluate(()=>!!Links.note('nb')));
  await B.click('[data-rq=yes]');for(const p of[A,B])await until(p,()=>!Links.note('nb')&&!S.reqs.length);step('it is deleted for both once the partner agrees');
  await A.evaluate(()=>askDelete('d',S.docs[0]));await until(B,()=>S.reqs.length===1);await home(A);await A.click('[data-rq=drop]');await until(B,()=>!S.reqs.length);step('a request can be cancelled');
  await A.evaluate(()=>{S.notes=S.notes.filter(n=>n.id!=='npack');save()});await until(A,()=>!!Links.note('npack'));assert(await B.evaluate(()=>!!Links.note('npack')));step('a delete nobody agreed to is refused and the item comes back');
  await B.evaluate(()=>{openFolder('fsub');openSheet(fObj('fsub'))});await B.click('#shd');await shot(B,'10-folder');await B.click('#dsall');await home(A);await until(A,()=>document.querySelector('[data-rq=yes]'));await A.click('[data-rq=yes]');
  for(const p of[A,B])await until(p,()=>!Links.activity('fsub')&&!S.docs.some(d=>d.id==='ximg')&&S.docs.some(d=>d.id==='xbig')&&!S.reqs.length);step('a shared sub-folder is deleted with its content after a yes');
  await A.evaluate(()=>{Links.note('ndin').folder='fpriv';save()});await until(B,()=>Links.note('ndin').folder==='');assert.equal(await B.evaluate(()=>Sync.shared('n',Links.note('ndin'))),false);step('moving an item out of a shared activity leaves the partner a private copy');

  /* stop sharing: both keep a copy */
  await A.evaluate(()=>{show('home');renderHome()});await A.click('#hpair');await A.click('[data-sf=ftrip]');await until(B,()=>S.folders.some(f=>f.id==='ftrip')&&!Links.activity('ftrip').shared);
  await A.evaluate(()=>{Links.note('npack').title='After';save()});await A.waitForTimeout(1500);assert.equal(await B.evaluate(()=>Links.note('npack').title),'Packing');step('after sharing stops both keep a copy and changes stay private');

  await A.click('#punpair');await A.click('#punpair');for(const p of[A,B])await until(p,()=>!S.partner);step('unpairing reaches both');

  /* the three dots on an activity: name, share (pairing first when there is no partner) and delete */
  await A.evaluate(()=>{S.folders.push({id:'fgym',name:'Gim',color:'#12b76a',icon:'dumbbell',parent:'',created:Date.now()});S.notes.push({id:'ngym',folder:'fgym',title:'Leg day',body:'',created:1,updated:1,pinned:false,color:'',audio:null});save()});
  await A.click('#pclose');await home(A);await A.click('[data-menu=fgym]');await shot(A,'11-menu');await A.click('#mrename');await A.fill('#mn','Gym');await shot(A,'12-name');await A.click('#mns');
  assert.equal(await A.evaluate(()=>Links.activity('fgym').name),'Gym');assert.equal(await A.locator('[data-f=fgym] b').textContent(),'Gym');assert.equal(await A.locator('#folders .act').first().locator('[data-menu]').count(),1);assert.equal(await A.locator('[data-menu=""]').count(),0);step('an activity is renamed from its menu; Drafts has no menu');
  await A.click('[data-menu=fgym]');await A.click('#mshareb');assert.equal(await A.textContent('#pst'),'Pair to share "Gym"');await A.click('#pmode [data-m=show]');await until(A,()=>$('pstat').textContent.startsWith('Waiting'));
  await B.evaluate(()=>{$('psheet').classList.remove('on')});await home(B);await B.click('#hpair');await B.click('#pmode [data-m=join]');await B.fill('#pin',await A.textContent('#pcode'));await B.click('#pgo');
  await until(B,()=>Links.activity('fgym')?.shared&&!!Links.note('ngym'));assert.deepEqual(await A.evaluate(()=>S.folders.filter(f=>f.shared).map(f=>f.id)),['fgym']);step('Share without a partner pairs first, then shares only that activity');
  await A.click('#pclose');await home(A);await A.click('[data-menu=fpriv]');await A.click('#mshareb');await shot(A,'13-share');assert.equal(await A.evaluate(()=>!!Links.activity('fpriv').shared),false);await A.click('#mshgo');await until(B,()=>!!Links.activity('fpriv'));step('Share with a partner asks once, then shares');
  await A.click('[data-menu=fpriv]');await A.click('#mshareb');assert.equal(await A.textContent('#mshgo'),'Stop sharing');await A.click('#mshgo');await until(B,()=>!Links.activity('fpriv').shared);step('the menu also stops sharing');
  await A.click('[data-menu=fgym]');await A.click('#actdel');await A.click('#dsall');await B.click('#pclose');await until(B,()=>document.querySelector('[data-rq=yes]'));assert(await A.evaluate(()=>!!Links.activity('fgym')));await B.click('[data-rq=yes]');for(const p of[A,B])await until(p,()=>!Links.activity('fgym'));step('deleting a shared activity from the menu still needs the partner’s yes');
  await A.click('[data-menu=fpriv]');await A.click('#actdel');await shot(A,'14-delete');await A.click('#dsall');assert(await A.evaluate(()=>!Links.activity('fpriv')));await A.click('#toastb');assert(await A.evaluate(()=>!!Links.activity('fpriv')));step('a private activity is deleted at once, with undo');
  assert.deepEqual(errs,[]);console.log('all passed'+(live?' (live)':''));
  }catch(e){console.error('FAILED',e.message,errs);for(const p of[A,B]){console.error(p.name,await p.evaluate(()=>({status:$('pstat').textContent,online:Partner.online,partner:!!S.partner})).catch(()=>''));await shot(p,'fail-'+p.name)}process.exitCode=1}
  await b.close();process.exit(process.exitCode||0);
})();
