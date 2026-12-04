'use strict';
const buffer=require('node:buffer'); if(!buffer.SlowBuffer) buffer.SlowBuffer=buffer.Buffer;
require('dotenv').config();
const m=require('mongoose');
const fs=require('node:fs');
const names=['accounts','teachers','students','courses','room_bookings','sessions','reviews','forumposts','forumcomments','exams','notifications'];
const apply=process.argv.includes('--apply');
const fix=process.argv.includes('--fix-review-index');
const key=v=>String(v??'');
const date=v=>v instanceof Date?v.toISOString().slice(0,10):key(v).slice(0,10);
async function main(){
 if(!process.env.MONGO_URI) throw Error('Missing MONGO_URI');
 if((apply||fix)&&!process.argv.includes('--confirm-learning')) throw Error('Missing --confirm-learning');
 if(apply&&fix) throw Error('Run index fix separately');
 await m.connect(process.env.MONGO_URI,{dbName:'learning',autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:10000});
 const client=m.connection.getClient(), dst=client.db('learning'), src=client.db('learning_da4_demo_v1');
 const issues=[], rows=[], data={}, existing={}; let total=0;
 for(const n of names){
  console.log('Checking',n);
  const a=await src.collection(n).find({}).toArray(), b=await dst.collection(n).find({}).toArray();
  data[n]=a; existing[n]=b; total+=a.length; rows.push({collection:n,old:b.length,demo:a.length});
  const ids=new Set(b.map(x=>key(x._id))); for(const x of a) if(n!=='room_bookings' && ids.has(key(x._id))) issues.push(n+': duplicate ID '+x._id);
  const fields=['accounts','teachers','students'].includes(n)?['email']:n==='forumposts'?['seedKey']:[];
  for(const f of fields){const seen=new Set(b.filter(x=>Object.hasOwn(x,f)).map(x=>key(x[f]).toLowerCase()));for(const x of a.filter(x=>Object.hasOwn(x,f))){const k=key(x[f]).toLowerCase();if(seen.has(k))issues.push(n+': duplicate '+f);seen.add(k);}}

 }
 // Replan demo only, keeping historical courses unchanged in time.
 const {rooms,schedule,overlap}=require('../utils/courseSchedule');
 const occupied=new Set(), ids=new Set(existing.room_bookings.map(x=>key(x._id)));
 const slot=(r,d,p)=>`${r}:${date(d)}:${p}`;
 const lock=(t,d,p)=>slot('teacher:'+t,d,p);
 const periods=l=>Array.from({length:l.toPeriod-l.fromPeriod+1},(_,i)=>l.fromPeriod+i);
 const reserve=(c,lessons)=>{for(const l of lessons)for(const p of periods(l)){occupied.add(slot(c.room,l.date,p));occupied.add(lock(c.teacherID,l.date,p));}};
 for(const x of existing.room_bookings) {if(x.room)occupied.add(slot(x.room,x.date,x.period));if(x.teacherID)occupied.add(lock(x.teacherID,x.date,x.period));}
 for(const c of existing.courses.filter(x=>['published','pending'].includes(x.status)))reserve(c,c.lessons||[]);
 const sessions=[...existing.sessions,...data.sessions].filter(x=>!['cancelled','canceled','rejected'].includes(x.status));
 const byCourse=new Map();for(const x of data.room_bookings){const k=key(x.courseID);if(!byCourse.has(k))byCourse.set(k,[]);byCourse.get(k).push(x);}
 const changes=[], rebuilt=[];const known=new Set(data.courses.map(c=>key(c._id)));
 for(const k of byCourse.keys())if(!known.has(k))issues.push('Orphan demo booking');
 const shiftDate=(d,n)=>new Date(Date.parse(date(d)+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const historicalCourse=c=>date(c.endDate)<today||(c.lessons||[]).some(l=>Number(l.completedPeriods)>0);
 const ordered=[...data.courses].sort((a,b)=>Number(historicalCourse(b))-Number(historicalCourse(a))||date(a.startDate).localeCompare(date(b.startDate)));
 for(const c of ordered){
  const bookings=byCourse.get(key(c._id))||[], physical=bookings.filter(x=>x.room), teacher=bookings.filter(x=>!x.room);
  if(!physical.length){if(c.status!=='draft'||bookings.length)issues.push('Missing room bookings '+c._id);continue;}
  const expected=new Set((c.lessons||[]).flatMap(l=>periods(l).map(p=>`${date(l.date)}:${p}`)));
  const valid=xs=>xs.length===expected.size&&new Set(xs.map(x=>`${date(x.date)}:${x.period}`)).size===expected.size&&xs.every(x=>expected.has(`${date(x.date)}:${x.period}`)&&key(x.teacherID)===key(c.teacherID));
  if(!valid(physical)||!valid(teacher)||physical.some(x=>x.room!==c.room)){issues.push('Inconsistent demo course '+c._id);continue;}
  const historical=historicalCourse(c);
  const duration=c.toPeriod-c.fromPeriod+1;let chosen;
  const starts=[c.fromPeriod,...Array.from({length:15},(_,i)=>i+1).filter(p=>p!==c.fromPeriod&&p+duration-1<=15&&Math.floor((p-1)/5)===Math.floor((p+duration-2)/5))];
  for(let weeks=0;weeks<=(historical?0:52)&&!chosen;weeks++)for(const p of historical?[c.fromPeriod]:starts){
   const b={startDate:shiftDate(c.startDate,weeks*7),endDate:shiftDate(c.endDate,weeks*7),deadline:c.deadline?shiftDate(c.deadline,weeks*7):c.deadline,weekdays:c.weekdays,fromPeriod:p,toPeriod:p+duration-1};
   const unchanged=weeks===0&&p===c.fromPeriod;
   if(!historical&&!unchanged&&date(b.startDate)<today)continue;
   const lessons=unchanged?c.lessons:schedule(b).map((l,i)=>({...c.lessons[i],...l,_id:c.lessons[i]?._id}));
   if(lessons.length!==c.lessons.length)continue;
   if(lessons.some(l=>periods(l).some(q=>occupied.has(lock(c.teacherID,l.date,q))||ids.has(lock(c.teacherID,l.date,q)))||sessions.some(x=>key(x.teacherID)===key(c.teacherID)&&overlap(l,x))))continue;
   const room=[c.room,...rooms.filter(r=>r!==c.room)].find(r=>rooms.includes(r)&&lessons.every(l=>periods(l).every(q=>!occupied.has(slot(r,l.date,q))&&!ids.has(slot(r,l.date,q)))));
   if(room){chosen={...b,room,lessons};break;}
  }
  if(!chosen){issues.push('No safe schedule for course '+c._id+' historical='+historical+' start='+date(c.startDate)+' end='+date(c.endDate));continue;}
  if(c.room!==chosen.room||c.startDate!==chosen.startDate||c.fromPeriod!==chosen.fromPeriod)changes.push({course:key(c._id),old:c.room+' '+c.startDate+' P'+c.fromPeriod,new:chosen.room+' '+chosen.startDate+' P'+chosen.fromPeriod});
  Object.assign(c,chosen);reserve(c,c.lessons);
  for(const l of c.lessons)for(const p of periods(l))for(const r of [c.room,''])rebuilt.push({_id:r?slot(r,l.date,p):lock(c.teacherID,l.date,p),teacherID:c.teacherID,courseID:c._id,room:r,date:l.date,period:p,__v:0});
 }
 if(rebuilt.length!==data.room_bookings.length)issues.push('Booking count mismatch');
 data.room_bookings=rebuilt;
 const seenSlots=new Set(existing.room_bookings.map(x=>slot(x.room||'teacher:'+x.teacherID,x.date,x.period)));
 for(const x of data.room_bookings){const k=slot(x.room||'teacher:'+x.teacherID,x.date,x.period);if(ids.has(key(x._id))||seenSlots.has(k))issues.push('Booking conflict '+k);ids.add(key(x._id));seenSlots.add(k);}
 console.log('Courses reassigned:',changes.length);console.table(changes);
 console.table(rows); console.log('Total:',total);
 if(total!==6130) issues.push('Demo count changed; review before migration');
 for(const a of data.accounts) if(!/^da4-v1-(student|teacher)-\d+@demo\.invalid$/i.test(a.email)||!Array.isArray(a.roles)||a.roles.some(r=>!['student','teacher'].includes(r))) issues.push('Unexpected demo account');
 const idx=await dst.collection('reviews').indexes();
 const old=idx.find(i=>i.unique&&i.key.sessionID===1&&i.key.reviewerRole===1&&!i.partialFilterExpression);
 const desired=idx.find(i=>i.unique&&i.key.sessionID===1&&i.key.reviewerRole===1&&i.partialFilterExpression?.sessionID?.$type==='objectId');
 if(!old&&!desired) issues.push('Unexpected review index');
 for(const [fields,filter] of [[['sessionID','reviewerRole'],x=>x.sessionID?._bsontype==='ObjectId'],[['courseID','studentID','reviewerRole'],x=>x.courseID?._bsontype==='ObjectId']]){const seen=new Set();for(const x of data.reviews.filter(filter)){const k=fields.map(f=>key(x[f])).join('|');if(seen.has(k))issues.push('reviews: duplicate '+fields.join('/'));seen.add(k);}}
 console.log('Review index needs fix:',!!old); console.log('Conflicts:',issues.length); for(const i of issues.slice(0,30))console.log(i);
 if(issues.length)throw Error('Conflicts found; no changes made');
 if(fix){const backup=process.env.DA4_BACKUP_FILE;if(!backup||!fs.existsSync(backup)||fs.statSync(backup).size===0)throw Error('Set DA4_BACKUP_FILE first');if(!old){console.log('Index already correct');return;}const c=dst.collection('reviews');if(await c.countDocuments()!==0)throw Error('Reviews no longer empty; stop');await c.dropIndex(old.name);try{await c.createIndex({sessionID:1,reviewerRole:1},{name:old.name,unique:true,partialFilterExpression:{sessionID:{$type:'objectId'}}});}catch(e){await c.createIndex({sessionID:1,reviewerRole:1},{name:old.name,unique:true});throw e;}console.log('Review index fixed');return;}
 if(!apply){console.log('PREVIEW ONLY - no writes');return;}
 if(old)throw Error('Fix review index first');
 const backup=process.env.DA4_BACKUP_FILE;if(!backup||!fs.existsSync(backup)||fs.statSync(backup).size===0)throw Error('Set DA4_BACKUP_FILE to verified backup');
 const tx=client.startSession();try{await tx.withTransaction(async()=>{for(const n of names){console.log('Inserting',n,data[n].length);for(let i=0;i<data[n].length;i+=500)await dst.collection(n).insertMany(data[n].slice(i,i+500),{session:tx,ordered:true});}},{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await tx.endSession();}
 console.log('COMMITTED');for(const n of names)console.log(n,await dst.collection(n).countDocuments());
}
main().catch(e=>{console.error('STOP:',e.name, e.code||'',String(e.message).replace(/mongodb(?:\+srv)?:\/\/[^\s]+/g,'[URI hidden]'));process.exitCode=1;}).finally(()=>m.disconnect());
