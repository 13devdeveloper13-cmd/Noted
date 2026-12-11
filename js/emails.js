/* ---------- planned emails ---------- */
let curM=null;
const toLocal=t=>{const d=new Date(t);return dayKey(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
const parseLoc=v=>{const m=/^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(v||'');return m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTime():null};
function accOpts(sel){$('macc').innerHTML=S.accounts.map(a=>'<option value="'+esc(a.id)+'"'+(a.id===sel?' selected':'')+'>'+esc(a.provider+' · '+a.address)+'</option>').join('')+'<option value="+">+ Add an email account</option>';$('mnew').hidden=!!S.accounts.length;if(!S.accounts.length)$('macc').value='+'}
/* pre: fields for a new email, e.g. from a note {subject,body,noteId,folder} */
let mPre=null;
function openMail(m,pre){curM=m||null;mPre=m?null:pre||null;$('mst').textContent=m?'Edit planned email':'Plan an email';accOpts(m?.account||S.accounts[0]?.id);
  $('mto').value=m?.to||'';$('msub').value=m?.subject??mPre?.subject??'';$('mbody').value=m?.body??mPre?.body??'';$('mat').value=toLocal(m?.at||Date.now()+60*60e3);$('mdel').hidden=!m;$('msheet').classList.add('on')}
$('macc').addEventListener('change',()=>{$('mnew').hidden=$('macc').value!=='+'});
$('maddok').onclick=()=>{const addr=$('maddr').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)){toast('Enter a valid email address');return}
  const a={id:'acc'+uid(),provider:$('mprov').value,address:addr};S.accounts.push(a);save();accOpts(a.id);$('maddr').value='';toast(a.provider+' account added')};
$('mx').onclick=()=>$('msheet').classList.remove('on');$('msheet').addEventListener('click',e=>{if(e.target.id==='msheet')$('msheet').classList.remove('on')});
$('ms').onclick=()=>{const acc=$('macc').value;if(acc==='+'||!acc){toast('Add the account you send from first');return}const at=parseLoc($('mat').value);if(!at){toast('Pick when to send it');return}
  const m=curM||{id:'m'+uid(),folder:mPre?mPre.folder||'':curF,noteId:mPre?.noteId||'',status:'planned'};Object.assign(m,{updated:Date.now(),account:acc,to:$('mto').value.trim(),subject:$('msub').value.trim(),body:$('mbody').value,at});if(at>Date.now())m.status='planned';
  if(!curM)S.emails.push(m);save();$('msheet').classList.remove('on');refresh();toast('Email planned for '+new Date(at).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'}))};
$('mdel').onclick=()=>{const m=curM;if(!m)return;const i=S.emails.indexOf(m);S.emails.splice(i,1);save();$('msheet').classList.remove('on');refresh();toast('Planned email deleted',()=>{S.emails.splice(i,0,m);save();refresh()})};
$('fmail').onclick=()=>openMail();
$('fmails').addEventListener('click',e=>{const r=e.target.closest('[data-mail]');if(!r)return;const m=S.emails.find(x=>x.id===r.dataset.mail);if(!m)return;if(m.status==='sent')return dueMail(m,true);openMail(m)});
function composeURL(m){const a=S.accounts.find(x=>x.id===m.account)||{},e=encodeURIComponent,to=e(m.to||''),su=e(m.subject||''),bo=e(m.body||'');
  switch(a.provider){case'Gmail':return 'https://mail.google.com/mail/?view=cm&fs=1&to='+to+'&su='+su+'&body='+bo+(a.address?'&authuser='+e(a.address):'');
    case'Outlook':return 'https://outlook.live.com/mail/0/deeplink/compose?to='+to+'&subject='+su+'&body='+bo;
    case'Yahoo':return 'https://compose.mail.yahoo.com/?to='+to+'&subject='+su+'&body='+bo;
    default:return 'mailto:'+(m.to||'')+'?subject='+su+'&body='+bo}}
let dueM=null;
function dueMail(m,view,quiet){dueM=m;const a=S.accounts.find(x=>x.id===m.account);$('mdt').textContent=m.subject||'(no subject)';
  $('mdi').textContent='To '+(m.to||'?')+(a?' · from '+a.address+' ('+a.provider+')':'')+(Links.activityOf(m)?' · '+fName(Links.activityOf(m)):'')+(Links.note(m.noteId)?' · from note "'+(Links.note(m.noteId).title||'Untitled')+'"':'');
  const u=composeURL(m);$('mdopen').href=u;$('mdopen').textContent=a&&a.provider!=='Other'&&a.provider!=='iCloud'?'Open in '+a.provider:'Open in mail app';
  $('mdtxt').textContent=u.startsWith('mailto:')?'If nothing opens, your mail app link may be blocked here. Address: '+(m.to||''):'';
  $('mdlater').hidden=$('mddone').hidden=!!view;$('mdue').classList.add('on');
  if(!view&&!quiet){try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}chime2()}}
function chime2(){ac();if(ctx){const t=ctx.currentTime;tone(ctx.destination,988,t,.2,'sine',.25,6000);tone(ctx.destination,1319,t+.18,.3,'sine',.25,6000)}}
$('mdopen').addEventListener('click',()=>{if(dueM&&dueM.status!=='sent'){dueM.status='opened';save()}});
$('mddone').onclick=()=>{if(dueM){dueM.status='sent';dueM.sentAt=Date.now();save()}$('mdue').classList.remove('on');dueM=null;refresh();toast('Marked as sent')};
$('mdlater').onclick=()=>{if(dueM){dueM.at=Date.now()+60*60e3;dueM.status='planned';save()}$('mdue').classList.remove('on');dueM=null;refresh();toast('Reminder in 1 hour')};
$('mdue').addEventListener('click',e=>{if(e.target.id==='mdue'){$('mdue').classList.remove('on');dueM=null}});
function checkMail(){if(dueM||ringing)return;const t=Date.now();const m=S.emails.find(x=>x.status==='planned'&&x.at<=t);if(m){m.status='due';save();dueMail(m)}}

