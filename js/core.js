const APP_NAME='Noted.';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad=n=>String(n).padStart(2,'0');
const dayKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const hm=(h,m)=>new Date(2000,0,1,h,m).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const fmtT=t=>{const[h,m]=t.split(':').map(Number);return hm(h,m)};
const ago=t=>{const s=(Date.now()-t)/1000;if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';
  return new Date(t).toLocaleDateString([], {month:'short',day:'numeric'})};

/* ---------- storage ---------- */
let idb=null;const mem={};
const openDB=()=>new Promise(res=>{try{const r=indexedDB.open('smartnote',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('audio')};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
const tx=(store,mode,fn)=>new Promise(res=>{if(!idb)return res(undefined);try{const t=idb.transaction(store,mode),q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>res(undefined)}catch(e){res(undefined)}});
const kvGet=async k=>{if(idb)return tx('kv','readonly',s=>s.get(k));try{const v=localStorage.getItem('sn_'+k);return v?JSON.parse(v):undefined}catch(e){return mem[k]}};
const kvSet=async(k,v)=>{if(idb)return tx('kv','readwrite',s=>s.put(v,k));try{localStorage.setItem('sn_'+k,JSON.stringify(v))}catch(e){mem[k]=v}};
const aGet=id=>idb?tx('audio','readonly',s=>s.get(id)):Promise.resolve(mem['a_'+id]);
const aSet=(id,b)=>idb?tx('audio','readwrite',s=>s.put(b,id)):(mem['a_'+id]=b,Promise.resolve());
const aDel=id=>idb?tx('audio','readwrite',s=>s.delete(id)):(delete mem['a_'+id],Promise.resolve());
const aHas=id=>idb?tx('audio','readonly',s=>s.count(id)).then(n=>n>0):Promise.resolve(('a_'+id) in mem);
let S={notes:[],alarms:[],folders:[],docs:[],emails:[],accounts:[],reqs:[],log:{},goal:5};
/* onSave: the Android app hooks in here to keep the phone's alarm schedule in step. onShare: partner.js sends changes from here */
const save=()=>{const p=kvSet('app2',S);if(window.onSave)onSave();if(window.onShare)onShare();return p};

/* ---------- toast with undo ---------- */
let undoFn=null;
function toast(t,undo){$('toastt').textContent=t;undoFn=undo||null;$('toastb').hidden=!undo;const e=$('toast');e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>{e.classList.remove('on');undoFn=null},undo?5000:2200)}
$('toastb').onclick=()=>{undoFn&&undoFn();undoFn=null;$('toast').classList.remove('on')};

