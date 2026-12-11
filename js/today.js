/* ---------- momentum + Today ---------- */
function streak(){let n=0;const d=new Date();if(!(S.log[dayKey(d)]>0))d.setDate(d.getDate()-1);while(S.log[dayKey(d)]>0){n++;d.setDate(d.getDate()-1)}return n}
function renderMo(){const k=dayKey(new Date()),n=S.log[k]||0,g=S.goal||5,f=Math.min(1,n/g);
  $('mon').textContent=n;$('moarc').style.strokeDashoffset=138.2*(1-f);$('mot').textContent=n>=g?'Goal reached: '+n+' tasks done':n+' of '+g+' tasks done';
  const st=streak();$('mos').textContent=st+(st===1?' day':' days');$('mo').classList.toggle('win',n>=g);
  $('tdone').textContent=n>=g?'Goal reached: '+n+' done today':n+' of '+g+' done today';$('tfill').style.width=(f*100)+'%';
  $('tstreak').textContent=st>1?st+'-day streak':'';
  $('tmsg').textContent=n>=g?'You did what you set out to do. Rest well.':n?'Good rhythm. One more step and keep going.':'Pick one small thing that matters and start there.'}
function burst(el){const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,cols=['#ff5a5f','#4f7cff','#f59f00','#12b76a'];
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<10;i++){const s=document.createElement('i');s.className='spark';const a=Math.PI*2*i/10,d=22+Math.random()*16;
    s.style.cssText='left:'+(x-3)+'px;top:'+(y-3)+'px;background:'+cols[i%4]+';--dx:'+Math.cos(a)*d+'px;--dy:'+Math.sin(a)*d+'px';document.body.appendChild(s);setTimeout(()=>s.remove(),700)}
  const p=document.createElement('div');p.className='plus';p.textContent='+1';p.style.left=(x+10)+'px';p.style.top=(y-18)+'px';document.body.appendChild(p);setTimeout(()=>p.remove(),900);
  try{ac();if(ctx){const t=ctx.currentTime;tone(ctx.destination,660,t,.08,'square',.05,3000);tone(ctx.destination,990,t+.07,.12,'square',.05,3000)}}catch(e){}}
function logTick(on,el){const k=dayKey(new Date()),g=S.goal||5,before=S.log[k]||0;S.log[k]=Math.max(0,before+(on?1:-1));if(!S.log[k])delete S.log[k];
  if(on){burst(el);if(before+1===g)setTimeout(()=>toast('Daily goal reached. Great focus today.'),350)}renderMo()}


/* Today: everything due today from every activity, in time order (data from Links.today) */
const ICMAIL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>';
const ICLIST='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>';
const clock=t=>new Date(t).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const actName=item=>{const id=Links.activityOf(item);return id?fName(id):''};
function todayRow(e){const dim=e.past?' style="opacity:.6"':'';
  if(e.kind==='alarm'){const a=e.a,n=Links.note(a.noteId),sub=[actName(a),n?(a.item?'From ':'Opens ')+(n.title||'note'):'',e.past?'Done':inTxt(e.at)].filter(Boolean).join(' · ');
    return '<div class="card rw" data-ta="'+esc(a.id)+'"'+dim+'><span class="tm2">'+esc(clock(e.at))+'</span><span class="tx"><b>'+esc(a.item||a.label||'Alarm')+'</b><small>'+esc(sub)+'</small></span></div>'}
  if(e.kind==='email'){const m=e.m,sub=['Email to '+(m.to||'?'),actName(m),m.at<Date.now()-6e4?(m.at<new Date().setHours(0,0,0,0)?'Overdue':'Ready to send'):''].filter(Boolean).join(' · ');
    return '<div class="card rw" data-tm="'+esc(m.id)+'"><span class="tm2">'+esc(clock(m.at))+'</span><span class="tx"><b>'+esc(m.subject||'(no subject)')+'</b><small>'+esc(sub)+'</small></span></div>'}
  const n=e.n,sub=[e.total?(e.left?e.left+' of '+e.total+' left':'All done'):'',actName(n)].filter(Boolean).join(' · ');
  return '<div class="card rw" data-tn="'+esc(n.id)+'"'+(e.total&&!e.left?' style="opacity:.6"':'')+'><span class="ic2">'+ICLIST+'</span><span class="tx"><b>'+esc(n.title||'Untitled')+'</b><small>'+esc(sub)+'</small></span></div>'}
function renderToday(){const list=Links.today(),left=list.filter(e=>!e.past&&!(e.kind==='list'&&e.total&&!e.left)).length;
  $('htoday').innerHTML='<div class="sec"><h2>Today</h2><span>'+(list.length?left+' to go':'')+'</span></div>'+
    (list.length?list.map(todayRow).join(''):'<p class="hint" style="margin:0 4px 8px">Alarms, planned emails and notes tagged #today from every activity show up here.</p>')}
$('htoday').addEventListener('click',e=>{const r=e.target.closest('[data-ta],[data-tm],[data-tn]');if(!r)return;
  if(r.dataset.ta){const a=S.alarms.find(x=>x.id===r.dataset.ta);if(a)openAlarm(a)}
  else if(r.dataset.tm){const m=S.emails.find(x=>x.id===r.dataset.tm);if(m)(m.at<=Date.now()?dueMail(m,false,true):openMail(m))}
  else{const n=Links.note(r.dataset.tn);if(n)openNote(n)}});
