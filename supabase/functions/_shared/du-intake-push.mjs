// One queue and one sender for immediate intake and the existing du-notify cron.
// State contains only job identifiers, timestamps and photo count.
const PREFIX="intake-push:";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOB=/^JOB-\d{1,12}$/;
const MINUTE=60000, LEASE=10*MINUTE;
const iso=ms=>new Date(ms).toISOString();
const sleepDelay=attempt=>Math.min(360,30*2**Math.min(4,Math.max(0,attempt-1)))*MINUTE;
const rev=()=>crypto.randomUUID();
function valid(v){
 return v&&UUID.test(v.job_id)&&JOB.test(v.job_number)&&Number.isFinite(Date.parse(v.created_at))
   &&Number.isSafeInteger(v.photo_count)&&v.photo_count>0&&v.photo_count<=1000
   &&UUID.test(v.revision)&&Number.isSafeInteger(v.attempt)&&v.attempt>=0
   &&["queued","sending","receipt","sent","skipped"].includes(v.phase)
   &&Number.isFinite(Date.parse(v.due_at))
   &&(v.phase!=="receipt"||Number.isFinite(Date.parse(v.accepted_at)));
}
export function newIntakeState(job,count,now=Date.now(),revision=rev()){
 const v={job_id:String(job.id),job_number:String(job.job_number),created_at:iso(Date.parse(job.created_at)),
   photo_count:count,phase:"queued",due_at:iso(now),revision,attempt:0};
 if(!valid(v))throw new Error("Invalid intake notification metadata");
 return {key:PREFIX+v.job_id,val:v};
}
export function intakePayload(v){
 if(!valid(v))throw new Error("Invalid intake notification metadata");
 const count=v.photo_count;
 return {title:"New D&U request: "+v.job_number,
   body:"Pet portrait · "+count+" source photo"+(count===1?"":"s")+" saved · "+v.created_at.slice(0,16).replace("T"," ")+" UTC. Open request for design brief and handoff.",
   url:"/admin/dyed-and-unattached?job="+encodeURIComponent(v.job_number),tag:"du-"+v.job_id,badge:1};
}
const due=(row,now)=>row&&valid(row.val)&&row.key===PREFIX+row.val.job_id
 &&["queued","sending","receipt"].includes(row.val.phase)&&Date.parse(row.val.due_at)<=now;
const patch=(row,fields,revision)=>({...row.val,...fields,revision});
async function repair(store,row,now,revision){
 try{
  await store.receipt(row.val.job_id,row.val.accepted_at);
 }catch{
  await store.cas(row,patch(row,{phase:"receipt",due_at:iso(now+30*MINUTE)},revision()));
  return;
 }
 await store.cas(row,patch(row,{phase:"sent",due_at:iso(now)},revision()));
}
// The store CAS uses the unique per-change revision, not a read-then-blind-write.
export async function dispatchIntake({store,deliver,clock=Date.now,revision=rev},key=null){
 const now=clock();
 const row=key?await store.get(key):await store.next(iso(now));
 if(!due(row,now))return 0;
 if(row.val.phase==="receipt"){await repair(store,row,now,revision);return 0;}
 const claim=await store.cas(row,patch(row,{phase:"sending",attempt:row.val.attempt+1,due_at:iso(now+LEASE)},revision()));
 if(!claim)return 0;
 let accepted=0;
 try{
  const status=await store.status(claim.val.job_id);
  if(status==="notified"||status==="missing"){
   await store.cas(claim,patch(claim,{phase:"skipped",due_at:iso(clock())},revision()));
   return 0;
  }
  if(status!=="pending")throw new Error("Unknown job state");
  accepted=await deliver(intakePayload(claim.val));
  if(!Number.isSafeInteger(accepted)||accepted<0)throw new Error("Invalid delivery result");
 }catch{accepted=0;}
 if(accepted>0){
  const at=iso(clock());
  // Preserve a provider-acceptance receipt before repairing the legacy job flag.
  // If the CAS fails, still try the job receipt. An ambiguous crash between
  // provider acceptance and either durable receipt can retry with the same tag.
  let recorded=null;
  try{recorded=await store.cas(claim,patch(claim,{phase:"receipt",accepted_at:at,due_at:at},revision()));}
  catch{/* receipt fallback below */}
  if(recorded)await repair(store,recorded,clock(),revision);
  else await store.receipt(claim.val.job_id,at);
  return accepted;
 }
 await store.cas(claim,patch(claim,{phase:"queued",due_at:iso(clock()+sleepDelay(claim.val.attempt))},revision()));
 return 0;
}
function fail(error){if(error)throw new Error("D&U notification state unavailable");}
export function intakeStore(service){
 const table=()=>service.from("du_notify_state");
 return {
  async get(key){const {data,error}=await table().select("key,val").eq("key",key).maybeSingle();fail(error);return data;},
  async enqueue(row){
   const {error}=await table().insert({...row,updated_at:iso(Date.now())});
   if(error&&error.code!=="23505")fail(error);
   const saved=await this.get(row.key);
   if(!saved||!valid(saved.val)||["job_id","job_number","created_at","photo_count"].some(k=>saved.val[k]!==row.val[k]))
     throw new Error("Queue receipt unavailable or conflicting");
   return saved;
  },
  async next(at){
   // The due gate permits receipt repair even when all endpoints are disabled.
   // Do not let older unsendable jobs delay an already accepted receipt.
   const findDue=async phases=>{
    const {data,error}=await table().select("key,val").like("key",PREFIX+"%")
     .in("val->>phase",phases).lte("val->>due_at",at)
     .order("val->>due_at",{ascending:true}).limit(5);
    fail(error);return (data||[]).find(row=>due(row,Date.parse(at)))||null;
   };
   const receipt=await findDue(["receipt"]);
   if(receipt)return receipt;
   const pending=await findDue(["queued","sending"]);
   if(!pending)return null;
   const {data,error}=await service.from("du_push_subscriptions").select("id").is("disabled_at",null).limit(1);
   fail(error);return data?.length?pending:null;
  },
  async cas(row,value){
   const {data,error}=await table().update({val:value,updated_at:iso(Date.now())})
    .eq("key",row.key).eq("val->>revision",row.val.revision).select("key,val").maybeSingle();
   fail(error);return data;
  },
  async status(jobId){
   const {data,error}=await service.from("jobs").select("notification_sent_at").eq("id",jobId).maybeSingle();
   fail(error);return !data?"missing":data.notification_sent_at?"notified":"pending";
  },
  async receipt(jobId,at){
   const {error}=await service.from("jobs").update({notification_sent_at:at}).eq("id",jobId).is("notification_sent_at",null);
   fail(error);
  }
 };
}
export async function sendIntakePush(service,webpush,payload){
 const {data:cfg,error:ce}=await service.from("du_push_config").select("public_key,private_key").eq("id",1).maybeSingle();
 const {data:subs,error:se}=await service.from("du_push_subscriptions").select("id,endpoint,p256dh,auth,failure_count").is("disabled_at",null);
 fail(ce||se);
 if(!cfg||!subs?.length)return 0;
 webpush.setVapidDetails("https://localrootsdg.com/dyed-and-unattached",cfg.public_key,cfg.private_key);
 let accepted=0;
 for(const s of subs){
  const at=iso(Date.now());let state;
  try{
   await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},JSON.stringify(payload),{TTL:86400,urgency:"high",timeout:10000});
   accepted++;state={last_success_at:at,failure_count:0,updated_at:at};
  }catch(error){
   state={failure_count:Number(s.failure_count||0)+1,updated_at:at};
   if([404,410].includes(Number(error?.statusCode||0)))state.disabled_at=at;
  }
  // Subscription bookkeeping failure must not erase a known provider acceptance.
  try{await service.from("du_push_subscriptions").update(state).eq("id",s.id);}catch{/* best effort */}
 }
 return accepted;
}
export async function notifyNewIntake(service,webpush,job,count){
 const store=intakeStore(service),row=newIntakeState(job,count);
 // Retry an ambiguous enqueue once; primary-key collision reads the existing state.
 try{await store.enqueue(row);}catch{await store.enqueue(row);}
 return dispatchIntake({store,deliver:payload=>sendIntakePush(service,webpush,payload)},row.key);
}
export async function retryIntake(service,webpush){
 return dispatchIntake({store:intakeStore(service),deliver:payload=>sendIntakePush(service,webpush,payload)});
}
