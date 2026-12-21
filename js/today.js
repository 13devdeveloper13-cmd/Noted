/* ---------- momentum ---------- */
function streak(){let n=0;const d=new Date();if(!(S.log[dayKey(d)]>0))d.setDate(d.getDate()-1);while(S.log[dayKey(d)]>0){n++;d.setDate(d.getDate()-1)}return n}
/* the home screen shows activities only, so progress is kept (and celebrated) without a card on screen */
function renderMo(){}
function burst(el){const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,cols=['#ff5a5f','#4f7cff','#f59f00','#12b76a'];
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<10;i++){const s=document.createElement('i');s.className='spark';const a=Math.PI*2*i/10,d=22+Math.random()*16;
    s.style.cssText='left:'+(x-3)+'px;top:'+(y-3)+'px;background:'+cols[i%4]+';--dx:'+Math.cos(a)*d+'px;--dy:'+Math.sin(a)*d+'px';document.body.appendChild(s);setTimeout(()=>s.remove(),700)}
  const p=document.createElement('div');p.className='plus';p.textContent='+1';p.style.left=(x+10)+'px';p.style.top=(y-18)+'px';document.body.appendChild(p);setTimeout(()=>p.remove(),900);
  try{ac();if(ctx){const t=ctx.currentTime;tone(ctx.destination,660,t,.08,'square',.05,3000);tone(ctx.destination,990,t+.07,.12,'square',.05,3000)}}catch(e){}}
function logTick(on,el){const k=dayKey(new Date()),g=S.goal||5,before=S.log[k]||0;S.log[k]=Math.max(0,before+(on?1:-1));if(!S.log[k])delete S.log[k];
  if(on){burst(el);if(before+1===g)setTimeout(()=>toast('Daily goal reached. Great focus today.'),350)}renderMo()}


