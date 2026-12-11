/* ---------- link layer ----------
   The one place that knows how things connect. Every module asks Links instead of
   reading another module's fields, so notes, alarms, emails, documents and activities
   stay separate files but behave as one app.

   Connections are derived from a few small fields, so nothing can point at a missing item:
   - note.folder, doc.folder, alarm.folder, email.folder   the activity it belongs to
   - alarm.noteId, email.noteId                            the note it opens
   - alarm.item                                            the checklist line it reminds you of
   Reminders are shown only on their checklist item / note, and in Alarms grouped by activity.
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

  /* when anything in an activity (or its sub-activities) last changed */
  touched(id){const fam=Links.family(id),f=Links.activity(id);let t=f?(f.updated||f.created||0):0;
    S.notes.forEach(n=>{if(fam.includes(Links.activityOf(n)))t=Math.max(t,n.updated||0)});
    S.docs.forEach(d=>{if(fam.includes(d.folder||''))t=Math.max(t,d.added||0)});
    [...S.alarms,...S.emails].forEach(x=>{if(fam.includes(Links.activityOf(x)))t=Math.max(t,x.updated||0)});
    return t}
};
