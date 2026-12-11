/* ---------- link layer ----------
   The one place that knows how things connect. Every module asks Links instead of
   reading another module's fields, so notes, alarms, emails, documents and activities
   stay separate files but behave as one app.

   Connections are derived from a few small fields, so nothing can point at a missing item:
   - note.folder, doc.folder, alarm.folder, email.folder   the activity it belongs to
   - alarm.noteId, email.noteId                            the note it opens
   - alarm.item                                            the checklist line it reminds you of
   An alarm or email with no folder of its own belongs to its note's activity. */
const Links={
  note:id=>id?S.notes.find(n=>n.id===id)||null:null,
  activity:id=>id?S.folders.find(f=>f.id===id)||null:null,

  /* activity id an item lives in ('' means Drafts / no activity) */
  activityOf(item){if(!item)return '';const own=item.folder&&Links.activity(item.folder)?item.folder:'';
    if(own)return own;const n=Links.note(item.noteId);return n&&n!==item?Links.activityOf(n):''},

  /* the activity and every activity nested inside it */
  family(id){if(!id)return[''];const out=[],st=[id];while(st.length){const x=st.pop();out.push(x);S.folders.forEach(f=>{if(f.parent===x)st.push(f.id)})}return out},

  /* checklist lines of a note: [{i,done,t}] where i is the line number */
  checklist(n){const out=[];(n&&n.body||'').split('\n').forEach((ln,i)=>{const m=/^\s*\[( |x|X)\]\s?(.*)$/.exec(ln);if(m)out.push({i,done:m[1]!==' ',t:m[2].trim()})});return out},
  setItem(n,i,done){const ls=n.body.split('\n');if(ls[i]==null)return;ls[i]=ls[i].replace(/\[( |x|X)\]/,done?'[x]':'[ ]');n.body=ls.join('\n');n.updated=Date.now()},

  /* what points at a note */
  alarmsFor:n=>n?S.alarms.filter(a=>a.noteId===n.id):[],
  emailsFor:n=>n?S.emails.filter(m=>m.noteId===n.id):[],
  reminderFor:(n,text)=>n&&text?S.alarms.find(a=>a.noteId===n.id&&a.item===text)||null:null,

  /* the checklist line an alarm was set for, if it still exists */
  itemOf(a){const n=Links.note(a&&a.noteId);if(!n||!a.item)return null;return Links.checklist(n).find(x=>x.t===a.item)||null},

  /* everything an activity holds. deep includes its sub-activities */
  itemsIn(id,deep){const fam=deep?Links.family(id):[id||''],has=x=>fam.includes(Links.activityOf(x));
    const notes=S.notes.filter(has);
    return{notes,
      checklists:notes.filter(n=>Links.checklist(n).length),
      voice:notes.filter(n=>n.audio),
      alarms:S.alarms.filter(a=>!a.quick&&has(a)),
      emails:S.emails.filter(has),
      docs:S.docs.filter(d=>fam.includes(d.folder||'')),
      subs:id?S.folders.filter(f=>f.parent===id):[]}},

  /* everything due today, across all activities, sorted by time.
     kinds: alarm (incl. checklist reminders), email, list (notes tagged #today) */
  today(now=Date.now()){const d0=new Date(now);d0.setHours(0,0,0,0);const start=d0.getTime(),end=start+864e5,dow=d0.getDay(),out=[];
    for(const a of S.alarms){if(!a.on)continue;
      const[h,m]=a.time.split(':').map(Number),at=start+(h*60+m)*6e4;
      const nx=nextAt(a,now);
      if(nx&&nx<end)out.push({kind:'alarm',at:nx,a,past:false});
      else if(a.days.length&&a.days.includes(dow)&&at<=now)out.push({kind:'alarm',at,a,past:true})}
    for(const m of S.emails){if(m.status==='sent'||m.at>=end)continue;out.push({kind:'email',at:m.at,m,past:m.at<=now})}
    for(const n of S.notes){if(!/(^|\s)#today\b/i.test(n.body))continue;const cl=Links.checklist(n);
      out.push({kind:'list',at:end-1,n,left:cl.filter(x=>!x.done).length,total:cl.length})}
    return out.sort((x,y)=>x.at-y.at)}
};
