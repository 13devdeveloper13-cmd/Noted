/* ---------- audio engine ---------- */
const LAYERS=[{k:'chime',n:'Classic chime'},{k:'rain',n:'Rain'},{k:'lofi',n:'Lo-fi beat'},{k:'cine',n:'Cinematic'},{k:'amb',n:'Ambient pad'},{k:'birds',n:'Morning birds'}];
const PRESETS={Gentle:{amb:.6,birds:.5,rain:.2},Focus:{lofi:.7,rain:.35},Energetic:{cine:.8,chime:.3},Classic:{chime:.9},Rain:{rain:.8,amb:.2}};
let ctx=null,out=null,noiseBuf=null,schedT=null,nextBeat=0,beat=0;const L={};
function ac(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return ctx}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  ctx=new C();out=ctx.createGain();out.connect(ctx.destination);
  noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  L.bg=ctx.createGain();L.bg.gain.value=0;L.bg.connect(out);
  for(const l of LAYERS){L[l.k]=ctx.createGain();L[l.k].gain.value=0;L[l.k].connect(L.bg)}
  L.voice=ctx.createGain();L.voice.connect(out);L.ring=ctx.createGain();L.ring.gain.value=0;L.ring.connect(out);
  [[2600,.5],[500,.35]].forEach(([f,g])=>{const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;const lp=ctx.createBiquadFilter();lp.frequency.value=f;const gg=ctx.createGain();gg.gain.value=g;s.connect(lp).connect(gg).connect(L.rain);s.start()});
  [130.8,196,261.6,329.6].forEach((f,i)=>{const o=ctx.createOscillator();o.frequency.value=f;o.detune.value=i%2?7:-7;const g=ctx.createGain();g.gain.value=.08;const lfo=ctx.createOscillator();lfo.frequency.value=.05+i*.03;const lg=ctx.createGain();lg.gain.value=.06;lfo.connect(lg).connect(g.gain);o.connect(g).connect(L.amb);o.start();lfo.start()});
  [55,82.4].forEach(f=>{const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f;const lp=ctx.createBiquadFilter();lp.frequency.value=260;const g=ctx.createGain();g.gain.value=.12;o.connect(lp).connect(g).connect(L.cine);o.start()});
  return ctx}
const env=(dest,t,a,d,peak)=>{const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);g.connect(dest);return g};
const tone=(dest,f,t,dur,type='triangle',peak=.12,cut=1200)=>{const o=ctx.createOscillator();o.type=type;o.frequency.value=f;const lp=ctx.createBiquadFilter();lp.frequency.value=cut;o.connect(lp).connect(env(dest,t,.02,dur,peak));o.start(t);o.stop(t+dur+.1)};
const noiseHit=(dest,t,dur,f,type,peak)=>{const s=ctx.createBufferSource();s.buffer=noiseBuf;const fl=ctx.createBiquadFilter();fl.type=type;fl.frequency.value=f;s.connect(fl).connect(env(dest,t,.002,dur,peak));s.start(t,Math.random());s.stop(t+dur+.05)};
const kick=(dest,t,f0,peak)=>{const o=ctx.createOscillator();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(40,t+.25);o.connect(env(dest,t,.003,.35,peak));o.start(t);o.stop(t+.4)};
const chirp=(dest,t)=>{const o=ctx.createOscillator();o.type='sine';const f=2600+Math.random()*1600;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.4,t+.07);o.connect(env(dest,t,.005,.08,.08));o.start(t);o.stop(t+.15)};
const CH=[[261.6,329.6,392,493.9],[220,261.6,329.6,392],[174.6,220,261.6,329.6],[196,246.9,293.7,349.2]];
const TONES=[{k:'classic',n:'Classic'},{k:'digital',n:'Digital'},{k:'marimba',n:'Marimba'},{k:'bell',n:'Bell'},{k:'radar',n:'Radar'},{k:'soft',n:'Soft rise'}];
let ringTone='';
function ringStep(t,b){const R=L.ring;switch(ringTone){
  case'classic':if(b%4===0){tone(R,880,t,.18,'sine',.35,6000);tone(R,1175,t+.2,.25,'sine',.35,6000)}break;
  case'digital':if(b%4===0)for(let i=0;i<4;i++)tone(R,2093,t+i*.09,.05,'square',.12,5000);break;
  case'marimba':if(b%8<4)tone(R,[523.3,659.3,784,1046.5][b%8],t,.35,'sine',.4,8000);break;
  case'bell':if(b%8===0){tone(R,1318.5,t,1.8,'sine',.3,9000);tone(R,659.3,t,1.8,'sine',.18,9000);tone(R,1975.5,t,.8,'sine',.08,9000)}break;
  case'radar':if(b%4===0)for(let i=0;i<3;i++)tone(R,1480,t+i*.13,.08,'triangle',.3,6000);break;
  case'soft':if(b%8===0)[523.3,659.3,784].forEach((f,i)=>tone(R,f,t+i*.18,1.1,'sine',.22,6000));break}}
function step(t){const b=beat%32,on=k=>L[k].gain.value>.001;if(ringTone)ringStep(t,b);
  if(on('chime')&&b%4===0){tone(L.chime,880,t,.18,'sine',.3,6000);tone(L.chime,1175,t+.2,.25,'sine',.3,6000)}
  if(on('lofi')){if(b%8===0)CH[(b/8)|0].forEach((f,i)=>tone(L.lofi,f,t+i*.012,2.6,'triangle',.05,900));
    if(b%4===0)kick(L.lofi,t,120,.5);if(b%4===2)noiseHit(L.lofi,t,.05,7000,'highpass',.08);if(b%8===4)noiseHit(L.lofi,t,.15,1800,'bandpass',.18);
    if(Math.random()<.3)noiseHit(L.lofi,t+Math.random()*.3,.01,3000,'highpass',.05)}
  if(on('cine')){if([0,3,6,8,11,14].includes(b%16))kick(L.cine,t,b%8===0?90:70,.7);if(b%16===0)[110,164.8,220].forEach(f=>tone(L.cine,f,t,1.6,'sawtooth',.04,700))}
  if(on('rain')&&Math.random()<.5)noiseHit(L.rain,t+Math.random()*.3,.02,4000+Math.random()*3000,'bandpass',.07);
  if(on('birds')&&Math.random()<.22){const n=2+Math.floor(Math.random()*4);for(let i=0;i<n;i++)chirp(L.birds,t+i*.11)}}
function sched(){const spb=60/82/2;while(nextBeat<ctx.currentTime+.15){step(nextBeat);nextBeat+=spb;beat++}}
function startBg(mix,vol,fade){ac();if(!ctx)return;const t=ctx.currentTime;
  for(const l of LAYERS){const g=L[l.k].gain;g.cancelScheduledValues(t);g.setValueAtTime(mix[l.k]||0,t)}
  const g=L.bg.gain;g.cancelScheduledValues(t);g.setValueAtTime(.0001,t);g.linearRampToValueAtTime(vol,t+Math.max(.3,fade));
  if(!schedT){nextBeat=ctx.currentTime+.05;schedT=setInterval(sched,40)}}
function setLayer(k,v){if(ctx)L[k].gain.setTargetAtTime(v,ctx.currentTime,.05)}
let vSrc=null,vEl=null,vTimer=null,bgOn=false;
function stopVoice(){clearTimeout(vTimer);try{vSrc&&vSrc.stop()}catch(e){}vSrc=null;if(vEl){vEl.pause();vEl=null}try{speechSynthesis.cancel()}catch(e){}if(tts)try{tts.stop()}catch(e){}}
let ringSrc=null,ringEl=null;
function stopRing(){ringTone='';try{ringSrc&&ringSrc.stop()}catch(e){}ringSrc=null;if(ringEl){ringEl.pause();ringEl=null}if(ctx){L.ring.gain.cancelScheduledValues(ctx.currentTime);L.ring.gain.setValueAtTime(0,ctx.currentTime)}}
async function startRing(r,fade){if(!r||r.kind==='none'||!ctx)return;const t=ctx.currentTime,g=L.ring.gain;g.cancelScheduledValues(t);g.setValueAtTime(.0001,t);g.linearRampToValueAtTime(1,t+Math.max(.2,fade));
  if(!schedT){nextBeat=ctx.currentTime+.05;schedT=setInterval(sched,40)}
  if(r.kind==='tone'){ringTone=r.id;return}
  const blob=await aGet(r.audio);if(!blob)return;try{const buf=await ctx.decodeAudioData(await blob.arrayBuffer());const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.connect(L.ring);s.start();ringSrc=s}catch(e){try{ringEl=new Audio(URL.createObjectURL(blob));ringEl.loop=true;await ringEl.play()}catch(e2){}}}
function stopAll(){stopVoice();stopRing();bgOn=false;if(ctx){const t=ctx.currentTime;L.bg.gain.cancelScheduledValues(t);L.bg.gain.setValueAtTime(L.bg.gain.value,t);L.bg.gain.linearRampToValueAtTime(0,t+.3)}if(schedT){setTimeout(()=>{if(!bgOn&&schedT){clearInterval(schedT);schedT=null}},400)}}
async function playBlob(blob,vol,onEnd){ac();
  try{const buf=await ctx.decodeAudioData(await blob.arrayBuffer());L.voice.gain.value=vol;const s=ctx.createBufferSource();s.buffer=buf;s.connect(L.voice);s.onended=()=>{if(vSrc===s)onEnd&&onEnd()};s.start();vSrc=s;return true}
  catch(e){try{vEl=new Audio(URL.createObjectURL(blob));vEl.volume=Math.min(1,vol);vEl.onended=()=>onEnd&&onEnd();await vEl.play();return true}catch(e2){return false}}}
let tts=null;try{window.claude?.use?.('tts').then(t=>{tts=t}).catch(()=>{})}catch(e){}
async function speak(text,vol,onEnd){if(!text)return;
  if(tts){try{await tts.speak(text.slice(0,2000));onEnd&&onEnd();return}catch(e){}}
  try{const u=new SpeechSynthesisUtterance(text);u.volume=Math.min(1,vol);u.onend=()=>onEnd&&onEnd();speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
/* play an alarm config: background with fade, then voice after delay, repeating */
async function playAlarm(a,{preview=false}={}){ac();if(!ctx)return;stopVoice();stopRing();bgOn=true;out.gain.value=a.vol;startBg(a.mix||{},1,preview?.5:a.fade);startRing(a.ring,preview?.3:Math.min(a.fade,8));
  const note=S.notes.find(n=>n.id===a.noteId);
  const blob=a.voice?await aGet(a.voice):(note&&note.audio?await aGet(note.audio):null);
  const text=!blob&&a.read&&note?(a.item||((note.title?note.title+'. ':'')+note.body.replace(/\[( |x|X)\]/g,''))):'';
  if(!blob&&!text)return;
  const once=()=>{if(!bgOn)return;const again=()=>{if(bgOn&&a.vrep>0&&!preview)vTimer=setTimeout(once,a.vrep*1000)};
    blob?playBlob(blob,a.vvol,again):speak(text,a.vvol,again)};
  vTimer=setTimeout(once,(preview?Math.min(a.vdel,2):a.vdel)*1000)}

/* ---------- recorder shared by both editors ---------- */
let draft={blob:null,audio:null,box:null,hint:null},rec=null,recTimer=null;
const afile=document.createElement('input');afile.type='file';afile.accept='audio/*';afile.setAttribute('capture','');afile.hidden=true;document.body.appendChild(afile);
function recUI(state){const box=$(draft.box);if(!box)return;
  if(state==='rec')box.innerHTML='<span class="dot"></span><span class="t" id="rt">0:00</span><button type="button" class="btn" data-r="stop">Stop</button>';
  else if(draft.blob||draft.audio)box.innerHTML='<span class="chip acc">Voice note attached</span><button type="button" class="mini" data-r="play">Play</button><button type="button" class="mini" data-r="rec">Re-record</button><button type="button" class="mini warn" data-r="del">Remove</button>';
  else box.innerHTML='<button type="button" class="btn sec2" data-r="rec">Record</button><button type="button" class="mini" data-r="pick">Attach audio file</button>'}
function bindRec(boxId){$(boxId).addEventListener('click',async e=>{const b=e.target.closest('[data-r]');if(!b)return;const r=b.dataset.r;
  if(r==='rec')startRec();else if(r==='stop')rec&&rec.stop();else if(r==='pick')afile.click();
  else if(r==='del'){draft.blob=null;draft.audio=null;recUI()}
  else if(r==='play'){stopVoice();const bl=draft.blob||await aGet(draft.audio);if(bl)playBlob(bl,1)}})}
bindRec('nrec');bindRec('arec');
async function startRec(){ac();let stream;
  try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw 0;stream=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch(e){$(draft.hint).textContent='Recording is blocked on this page, so your phone recorder or file picker opens instead.';afile.click();return}
  const chunks=[];rec=new MediaRecorder(stream);rec.ondataavailable=ev=>ev.data.size&&chunks.push(ev.data);
  rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());clearInterval(recTimer);draft.blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});rec=null;recUI()};
  const t0=Date.now();rec.start();recUI('rec');recTimer=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);const el=$('rt');if(el)el.textContent=Math.floor(s/60)+':'+pad(s%60);if(s>=300&&rec)rec.stop()},250)}
afile.addEventListener('change',()=>{const f=afile.files[0];if(f){draft.blob=f;recUI();$(draft.hint).textContent=''}afile.value=''});
async function commitDraft(old){if(draft.blob){const id='a'+uid();await aSet(id,draft.blob);if(old)aDel(old);return id}if(!draft.audio&&old){aDel(old);return null}return old||null}

/* ---------- ringtone picker (quick alarm + editor) ---------- */
const ringFile=document.createElement('input');ringFile.type='file';ringFile.accept='audio/*';ringFile.hidden=true;document.body.appendChild(ringFile);
let ringPick=null;
function ringChips(boxId,hintId,state,withNone){const r=state.ring||{kind:'none'};
  $(boxId).innerHTML=(withNone?'<button type="button" data-tone="" aria-pressed="'+(r.kind==='none')+'">None</button>':'')+TONES.map(t=>'<button type="button" data-tone="'+t.k+'" aria-pressed="'+(r.kind==='tone'&&r.id===t.k)+'">'+t.n+'</button>').join('')+
    '<button type="button" class="file" data-tone="file" aria-pressed="'+(r.kind==='file')+'">'+(r.kind==='file'?esc((r.name||'My song').slice(0,22)):'From my phone')+'</button>';
  $(hintId).textContent=r.kind==='file'?'Plays your own audio file on repeat.':''}
let pvT=null;
function previewTone(id){ac();if(!ctx)return;stopRing();clearTimeout(pvT);out.gain.value=.8;startRing({kind:'tone',id},.05);pvT=setTimeout(()=>{if(!bgOn)stopRing()},2600)}
function bindRing(boxId,hintId,getState,withNone){$(boxId).addEventListener('click',e=>{const b=e.target.closest('[data-tone]');if(!b)return;const st=getState(),v=b.dataset.tone;
  if(v==='file'){ringPick={st,boxId,hintId,withNone};ringFile.click();return}
  st.ring=v?{kind:'tone',id:v}:{kind:'none'};ringChips(boxId,hintId,st,withNone);if(v)previewTone(v);else stopRing()})}
ringFile.addEventListener('change',async()=>{const f=ringFile.files[0];ringFile.value='';if(!f||!ringPick)return;const id='r'+uid();await aSet(id,f);
  const{st,boxId,hintId,withNone}=ringPick;st.ring={kind:'file',audio:id,name:f.name.replace(/\.[^.]+$/,'')};ringChips(boxId,hintId,st,withNone);ringPick=null});

