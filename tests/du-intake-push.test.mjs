import test from "node:test";
import assert from "node:assert/strict";
import {newIntakeState,intakePayload,dispatchIntake,sendIntakePush,intakeStore} from "../supabase/functions/_shared/du-intake-push.mjs";
const start=Date.parse("2026-01-01T00:00:00Z"), id="11111111-1111-4111-8111-111111111111";
const job={id,job_number:"JOB-900001",created_at:"2026-01-01T00:00:00Z",client_name:"PRIVATE NAME",phone:"PRIVATE PHONE",subject_name:"PRIVATE PET",notes:"PRIVATE NOTES"};
function harness({accepted=1,jobStatus="pending",receiptFails=0}={}){
 let now=start, seq=0, sends=0, row=null, receipts=0;
 const revision=()=>("22222222-2222-4222-8222-"+String(++seq).padStart(12,"0"));
 row=newIntakeState(job,2,now,revision());
 const copy=x=>x?structuredClone(x):null;
 const store={
  get:async()=>copy(row),next:async()=>copy(row),
  cas:async(old,val)=>{if(row?.val.revision!==old.val.revision)return null;row={key:old.key,val:copy(val)};return copy(row);},
  status:async()=>jobStatus,
  receipt:async()=>{if(receiptFails-- > 0)throw Error("temporary");receipts++;jobStatus="notified";}
 };
 const run=()=>dispatchIntake({store,deliver:async()=>{sends++;return accepted;},clock:()=>now,revision});
 return {run,store,revision,advance:ms=>now+=ms,accept:x=>accepted=x,row:()=>copy(row),counts:()=>({sends,receipts}),setRow:x=>row=copy(x)};
}
test("safe payload does not contain client, contact, pet or notes; uses existing job deep link",()=>{
 const row=newIntakeState(job,2,start),payload=intakePayload(row.val),text=JSON.stringify({row,payload});
 assert.doesNotMatch(text,/PRIVATE|client_name|phone|subject_name|notes/);
 assert.equal(payload.url,"/admin/dyed-and-unattached?job=JOB-900001");
 assert.match(payload.body,/2 source photos saved/);assert.match(payload.body,/Pet portrait/);
 assert.doesNotMatch(payload.body,/ChatGPT ready/);
});
test("invalid job metadata or empty sources fail closed",()=>{
 assert.throws(()=>newIntakeState({...job,job_number:"<unsafe>"},2,start));
 assert.throws(()=>newIntakeState(job,0,start));
 assert.throws(()=>newIntakeState({...job,id:"bad"},2,start));
});
test("one accepted send records state and receipt; subsequent dispatch is quiet",async()=>{
 const h=harness();assert.equal(await h.run(),1);assert.equal(h.row().val.phase,"sent");
 assert.equal(await h.run(),0);assert.deepEqual(h.counts(),{sends:1,receipts:1});
});
test("concurrent dispatch claims only once",async()=>{
 const h=harness();await Promise.all([h.run(),h.run(),h.run()]);
 assert.deepEqual(h.counts(),{sends:1,receipts:1});assert.equal(h.row().val.phase,"sent");
});
test("failed delivery remains queued, quiet until backoff, then sends",async()=>{
 const h=harness({accepted:0});assert.equal(await h.run(),0);assert.equal(h.row().val.phase,"queued");
 h.accept(1);assert.equal(await h.run(),0);h.advance(30*60000);assert.equal(await h.run(),1);
 assert.deepEqual(h.counts(),{sends:2,receipts:1});
});
test("receipt repair after provider acceptance never resends",async()=>{
 const h=harness({receiptFails:1});assert.equal(await h.run(),1);assert.equal(h.row().val.phase,"receipt");
 assert.equal(await h.run(),0);h.advance(30*60000);assert.equal(await h.run(),0);
 assert.equal(h.row().val.phase,"sent");assert.deepEqual(h.counts(),{sends:1,receipts:1});
});
test("a prior notification or missing job is suppressed",async()=>{
 for(const jobStatus of ["notified","missing"]){const h=harness({jobStatus});assert.equal(await h.run(),0);assert.equal(h.row().val.phase,"skipped");assert.equal(h.counts().sends,0);}
});
test("no queued row means no historical replay",async()=>{
 const h=harness();h.setRow(null);assert.equal(await h.run(),0);assert.deepEqual(h.counts(),{sends:0,receipts:0});
});
test("unexpired sending lease suppresses a concurrent retry; expired lease uses stable tag",async()=>{
 const h=harness();const row=h.row();const oldTag=intakePayload(row.val).tag;
 row.val.phase="sending";row.val.due_at=new Date(start+10*60000).toISOString();h.setRow(row);
 assert.equal(await h.run(),0);h.advance(10*60000);assert.equal(await h.run(),1);assert.equal(intakePayload(h.row().val).tag,oldTag);
});
test("provider acceptance survives subscription bookkeeping errors; dead endpoint disabled",async()=>{
 const patches=[],subs=[{id:1,endpoint:"test:one",p256dh:"x",auth:"y"},{id:2,endpoint:"test:two",p256dh:"x",auth:"y"}];
 const service={from(table){return {
  select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{public_key:"synthetic",private_key:"synthetic"}}),
  is:async()=>({data:subs}),update(state){patches.push(state);return {eq:async()=>{throw Error("bookkeeping failure");}};}
 };}};
 const webpush={setVapidDetails(){},async sendNotification(s){if(s.endpoint==="test:two")throw Object.assign(Error("gone"),{statusCode:410});}};
 assert.equal(await sendIntakePush(service,webpush,intakePayload(newIntakeState(job,1,start).val)),1);
 assert.equal(patches.length,2);assert.ok(patches[1].disabled_at);
});
test("PostgREST adapter CAS includes namespace key and revision predicate",async()=>{
 const row=newIntakeState(job,2,start),calls=[];
 const query={update(x){calls.push(["update",x]);return this;},eq(...x){calls.push(["eq",...x]);return this;},select(){return this;},maybeSingle:async()=>({data:null})};
 const store=intakeStore({from(table){assert.equal(table,"du_notify_state");return query;}});
 assert.equal(await store.cas(row,{...row.val,phase:"sending"}),null);
 assert.deepEqual(calls.filter(c=>c[0]==="eq"),[["eq","key",row.key],["eq","val->>revision",row.val.revision]]);
});
test("duplicate enqueue uses original state rather than resetting the delivery receipt",async()=>{
 const row=newIntakeState(job,2,start);const saved=structuredClone(row);saved.val.phase="sent";
 let inserts=0;const service={from(){return {insert:async()=>{inserts++;return {error:{code:"23505"}};},select(){return this;},eq(){return this;},maybeSingle:async()=>({data:saved})};}};
 assert.equal((await intakeStore(service).enqueue(row)).val.phase,"sent");assert.equal(inserts,1);
});

function nextStore({receipt=null,pending=null,endpoints=[]}={}){
 const calls=[];
 const store=intakeStore({from(table){
  if(table==="du_push_subscriptions")return {
   select(){return this;},is(){return this;},limit:async()=>{calls.push("endpoints");return {data:endpoints};}
  };
  assert.equal(table,"du_notify_state");
  return {select(){return this;},like(){return this;},in(_field,phases){this.phases=phases;return this;},
   lte(){return this;},order(){return this;},async limit(){calls.push(this.phases.join(","));return {data:(this.phases[0]==="receipt"?[receipt]:[pending]).filter(Boolean)};}};
 }});
 return {store,calls};
}
test("accepted receipt takes priority over older queued jobs even with no endpoints",async()=>{
 const receipt=newIntakeState(job,2,start);receipt.val.phase="receipt";receipt.val.accepted_at=receipt.val.due_at;
 const pending=newIntakeState({...job,id:"33333333-3333-4333-8333-333333333333"},2,start-60000);
 const h=nextStore({receipt,pending});
 assert.deepEqual(await h.store.next(new Date(start).toISOString()),receipt);
 assert.deepEqual(h.calls,["receipt"]);
});
test("cron does not claim a queued send when no active endpoint exists",async()=>{
 const pending=newIntakeState(job,2,start);
 const h=nextStore({pending});
 assert.equal(await h.store.next(new Date(start).toISOString()),null);
 assert.deepEqual(h.calls,["receipt","queued,sending","endpoints"]);
});
test("cron finds a due pending send when an endpoint exists; idle never checks endpoints",async()=>{
 const pending=newIntakeState(job,2,start),h=nextStore({pending,endpoints:[{id:1}]});
 assert.deepEqual(await h.store.next(new Date(start).toISOString()),pending);
 const idle=nextStore();assert.equal(await idle.store.next(new Date(start).toISOString()),null);
 assert.deepEqual(idle.calls,["receipt","queued,sending"]);
});
