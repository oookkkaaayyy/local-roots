import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { callFunction, supabase } from '../lib/supabase';
import { Shell } from '../components/Shell';
import { OwnerDashboard } from '../components/OwnerDashboard';
import { DecisionDialog } from '../components/DecisionDialog';
import type { AdminDashboard, AdminEvent, ResultSubmission, ResultSubmissionRow, Submission } from '../types';

const title=(v:string)=>v.replaceAll('_',' ').replace(/\b\w/g,m=>m.toUpperCase());
function Health({value}:{value:string}){return <span className={`health health-${value}`}>{title(value)}</span>;}

function Login(){
  const [email,setEmail]=useState(''),[message,setMessage]=useState(''),[sending,setSending]=useState(false);
  async function submit(e:FormEvent){e.preventDefault();setSending(true);const {error}=await supabase!.auth.signInWithOtp({email,options:{emailRedirectTo:`${window.location.origin}/admin/events`}});setMessage(error?error.message:'Check your email for the secure sign-in link.');setSending(false);}
  return <div className="admin-login"><span className="eyebrow">Local Roots operations</span><h1>Events admin</h1><p>Authorized reviewers only. Sign in with a magic link.</p><form onSubmit={submit}><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><button type="submit" className="button primary" disabled={sending}>{sending?'Sending…':'Send sign-in link'}</button></form>{message?<div className="notice">{message}</div>:null}</div>;
}

function SubmissionCard({s,events,refresh}:{s:Submission;events:AdminEvent[];refresh:()=>void}){
  const [target,setTarget]=useState(s.matched_event_id??''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function decide(decision:'approve_new'|'merge'|'reject'){
    const {data}=await supabase!.auth.getSession();if(!data.session)return;setBusy(true);setError('');
    try{await callFunction('lr-admin',{action:'decide_submission',submission_id:s.id,decision,target_event_id:decision==='merge'?target||undefined:undefined,resolution_note:note||undefined},data.session.access_token);refresh();}
    catch(e){setError(e instanceof Error?e.message:'Decision failed');}finally{setBusy(false);}
  }
  return <article className="admin-card"><div className="admin-card-head"><div><h3>{s.name}</h3><p>{s.start_date??'No valid date'} · {[s.city,s.county].filter(Boolean).join(', ')}</p></div><div className="pill-row"><Health value={s.validation_status}/><Health value={s.scope_status}/></div></div>
    <dl className="detail-grid"><div><dt>Course</dt><dd>{s.course_name??'—'}</dd></div><div><dt>Type</dt><dd>{title(s.event_type)}</dd></div><div><dt>Sanction</dt><dd>{s.sanctioned==null?'Unknown':s.sanctioned?`Yes${s.tier?` · ${s.tier}`:''}`:'No'}</dd></div><div><dt>Host</dt><dd>{s.club_host??'—'}</dd></div><div><dt>Submitted by</dt><dd>{[s.submitter_name,s.submitter_email].filter(Boolean).join(' · ')||'Anonymous'}</dd></div><div><dt>Submitted</dt><dd>{new Date(s.created_at).toLocaleString()}</dd></div></dl>
    {s.registration_url?<a href={s.registration_url} target="_blank" rel="noreferrer">Registration source ↗</a>:null} {s.source_url?<a href={s.source_url} target="_blank" rel="noreferrer">Source page ↗</a>:null}
    {s.validation_errors?.length?<div className="notice error">{s.validation_errors.join(', ')}</div>:null}{s.notes?<p className="admin-notes">{s.notes}</p>:null}
    <label>Resolution note<input value={note} onChange={e=>setNote(e.target.value)} placeholder="Optional audit note"/></label>
    <div className="merge-row"><select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select event to merge into…</option>{events.map(e=><option key={e.id} value={e.id}>{e.start_date} · {e.name}</option>)}</select><button type="button" className="button ghost" disabled={busy||!target} onClick={()=>decide('merge')}>Merge</button></div>
    <div className="button-row"><button type="button" className="button primary" disabled={busy||s.validation_status==='invalid'||s.scope_status==='out_of_scope'} onClick={()=>decide('approve_new')}>Approve as new</button><button type="button" className="button danger" disabled={busy} onClick={()=>decide('reject')}>Reject</button></div>{error?<div className="form-error">{error}</div>:null}
  </article>;
}

function submittedResultValue(row:ResultSubmissionRow,scoreType:ResultSubmission['score_type']){
  if(scoreType==='to_par')return `${row.value>0?'+':''}${row.value}`;
  if(scoreType==='points')return String(row.value);
  return String(row.value);
}

function ResultSubmissionCard({submission,events,refresh}:{submission:ResultSubmission;events:AdminEvent[];refresh:()=>void}){
  const [note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const event=events.find(item=>item.id===submission.event_id);
  async function decide(decision:'approve'|'reject'){
    const {data}=await supabase!.auth.getSession();if(!data.session)return;setBusy(true);setError('');
    try{await callFunction('lr-admin',{action:'decide_result_submission',submission_id:submission.id,decision,resolution_note:note||undefined},data.session.access_token);refresh();}
    catch(e){setError(e instanceof Error?e.message:'Decision failed');}finally{setBusy(false);}
  }
  return <article className="admin-card result-review-card"><div className="admin-card-head"><div><h3>{event?.name??'Unknown event'}</h3><p>{submission.organization} · {submission.submitter_name} ({submission.submitter_role})</p></div><div className="pill-row"><Health value="valid"/></div></div>
    <dl className="detail-grid"><div><dt>Event date</dt><dd>{event?.start_date??'—'}</dd></div><div><dt>Score format</dt><dd>{title(submission.score_type)}</dd></div><div><dt>Featured division</dt><dd>{submission.featured_division}</dd></div><div><dt>Rows</dt><dd>{submission.results.length}</dd></div><div><dt>Email</dt><dd>{submission.submitter_email}</dd></div><div><dt>Submitted</dt><dd>{new Date(submission.created_at).toLocaleString()}</dd></div></dl>
    {submission.source_notes?<p className="admin-notes">{submission.source_notes}</p>:null}
    <div className="result-review-table"><table><thead><tr><th>Division</th><th>Place</th><th>Player / team</th><th>Score</th></tr></thead><tbody>{submission.results.slice(0,18).map((row,index)=><tr key={`${row.division_code}-${row.place}-${row.player_name}-${index}`}><td>{row.division_code}</td><td>{row.place}</td><td>{row.player_name}</td><td>{submittedResultValue(row,submission.score_type)}</td></tr>)}</tbody></table>{submission.results.length>18?<div className="small-note">+ {submission.results.length-18} more rows</div>:null}</div>
    <p className="small-note">Attestation: {submission.attested?'Organizer-owned / authorized records confirmed':'Missing'}</p>
    <label>Resolution note<input value={note} onChange={e=>setNote(e.target.value)} placeholder="Verification / rejection note"/></label>
    <div className="button-row"><button type="button" className="button primary" disabled={busy||!event||!submission.attested} onClick={()=>decide('approve')}>Approve results</button><button type="button" className="button danger" disabled={busy} onClick={()=>decide('reject')}>Reject</button></div>{error?<div className="form-error">{error}</div>:null}
  </article>;
}

type AdminTab='sites'|'submissions'|'results'|'reviews'|'health'|'events';
const ADMIN_TABS:AdminTab[]=['sites','submissions','results','reviews','health','events'];
function Dashboard({data,refresh}:{data:AdminDashboard;refresh:()=>void}){
  const [tab,setTab]=useState<AdminTab>(()=>{const t=new URLSearchParams(window.location.search).get('tab') as AdminTab|null;return t&&ADMIN_TABS.includes(t)?t:'sites';});
  const [eventId,setEventId]=useState(''),[field,setField]=useState('registration_url'),[value,setValue]=useState(''),[reason,setReason]=useState(''),[message,setMessage]=useState('');
  const [reviewDecision,setReviewDecision]=useState<{id:string;outcome:'resolved'|'rejected'}|null>(null);
  const latest=useMemo(()=>{const m=new Map<string,(typeof data.runs)[number]>();for(const r of data.runs)if(!m.has(r.source_id))m.set(r.source_id,r);return m;},[data.runs]);
  async function token(){const {data:s}=await supabase!.auth.getSession();return s.session?.access_token;}
  async function override(e:FormEvent){e.preventDefault();const access=await token();if(!access)return;let parsed:unknown=value;if(field==='sanctioned')parsed=value==='true';if(field==='td_names')parsed=value.split(',').map(v=>v.trim()).filter(Boolean);try{await callFunction('lr-admin',{action:'set_override',event_id:eventId,field_name:field,value:parsed,reason},access);setMessage('Override applied and locked against automation.');setValue('');setReason('');refresh();}catch(err){setMessage(err instanceof Error?err.message:'Override failed');}}
  async function releaseOverride(){const access=await token();if(!access||!eventId||!field)return;try{const result=await callFunction<{released:boolean}>('lr-admin',{action:'release_override',event_id:eventId,field_name:field},access);setMessage(result.released?'Override released; approved source data may control this field again.':'No active override existed for that event/field.');refresh();}catch(err){setMessage(err instanceof Error?err.message:'Release failed');}}
  async function resolveReview(reviewId:string,outcome:'resolved'|'rejected',resolution:string){const access=await token();if(!access)return;try{await callFunction('lr-admin',{action:'resolve_review',review_id:reviewId,outcome,resolution},access);setReviewDecision(null);refresh();}catch(err){setMessage(err instanceof Error?err.message:'Review update failed');}}
  const reviewCopy=reviewDecision?.outcome==='resolved'?'Add the verification note for this exception.':'Add the reason for rejecting this exception.';
  return <div className={`admin-dashboard${tab==='sites'?' is-sites':''}`}><DecisionDialog open={Boolean(reviewDecision)} title={reviewDecision?.outcome==='resolved'?'Resolve exception':'Reject exception'} body={reviewCopy} confirmLabel={reviewDecision?.outcome==='resolved'?'Resolve':'Reject'} danger={reviewDecision?.outcome==='rejected'} inputLabel="Resolution note" inputPlaceholder="Required audit note" onCancel={()=>setReviewDecision(null)} onConfirm={value=>{if(reviewDecision&&value)void resolveReview(reviewDecision.id,reviewDecision.outcome,value);}} />{tab==='sites'?null:<div className="admin-topbar"><div><span className="eyebrow">Signed in</span><h1>Event operations</h1><p>{data.admin.display_name??data.admin.role}</p></div><div className="admin-metrics"><div><strong>{data.submissions.length}</strong><span>event submissions</span></div><div><strong>{data.result_submissions.length}</strong><span>result submissions</span></div><div><strong>{data.reviews.length}</strong><span>open exceptions</span></div></div></div>}
    <div className="admin-tabs">{ADMIN_TABS.map(t=><button type="button" key={t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{title(t)}</button>)}{tab==='sites'?null:<button type="button" className="refresh" onClick={refresh}>Refresh</button>}</div>
    {tab==='sites'?<OwnerDashboard/>:null}
    {tab==='submissions'?<section className="admin-grid">{data.submissions.length?data.submissions.map(s=><SubmissionCard key={s.id} s={s} events={data.events} refresh={refresh}/>):<div className="empty-state"><strong>Submission queue is clear.</strong><span>No manual work required.</span></div>}</section>:null}
    {tab==='results'?<section className="admin-grid">{data.result_submissions.length?data.result_submissions.map(s=><ResultSubmissionCard key={s.id} submission={s} events={data.events} refresh={refresh}/>):<div className="empty-state"><strong>Results queue is clear.</strong></div>}</section>:null}
    {tab==='reviews'?<section className="table-card"><table><thead><tr><th>Severity</th><th>Issue</th><th>Summary</th><th>Created</th><th>Action</th></tr></thead><tbody>{data.reviews.map(r=><tr key={r.id}><td><Health value={r.severity}/></td><td>{title(r.issue_type)}</td><td>{r.summary}</td><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.issue_type==='organizer_submission'?<span className="small-note">Use Submissions</span>:r.issue_type==='organizer_results_submission'?<span className="small-note">Use Results</span>:<div className="button-row"><button type="button" className="button ghost" onClick={()=>setReviewDecision({id:r.id,outcome:'resolved'})}>Resolve</button><button type="button" className="button danger" onClick={()=>setReviewDecision({id:r.id,outcome:'rejected'})}>Reject</button></div>}</td></tr>)}</tbody></table>{!data.reviews.length?<div className="empty-state">No open exceptions.</div>:null}</section>:null}
    {tab==='health'?<section className="source-grid">{data.sources.map(src=>{const run=latest.get(src.id);return <article className="source-card" key={src.id}><div><h3>{src.name}</h3><span>{title(src.source_type)}</span></div><Health value={run?.health_status??(src.enabled?'unknown':'disabled')}/><dl><div><dt>Last run</dt><dd>{run?new Date(run.started_at).toLocaleString():'Never'}</dd></div><div><dt>Seen / valid</dt><dd>{run?`${run.records_seen} / ${run.records_valid}`:'—'}</dd></div><div><dt>Fetch / parse</dt><dd>{run?`${run.fetch_status} / ${run.parse_status}`:'—'}</dd></div></dl>{run?.error_message?<p className="form-error">{run.error_message}</p>:null}</article>;})}</section>:null}
    {tab==='events'?<section className="admin-events-layout"><div className="table-card"><table><thead><tr><th>Date</th><th>Event</th><th>County</th><th>Status</th><th>Published</th></tr></thead><tbody>{data.events.map(e=><tr key={e.id}><td>{e.start_date}</td><td>{e.name}</td><td>{e.county??'—'}</td><td>{title(e.status)}</td><td>{e.published?'Yes':'No'}</td></tr>)}</tbody></table></div>
      <form className="override-panel" onSubmit={override}><span className="eyebrow">Manual correction</span><h3>Lock an event field</h3><p>This outranks future source updates until explicitly released.</p><label>Event<select required value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">Select…</option>{data.events.map(e=><option key={e.id} value={e.id}>{e.start_date} · {e.name}</option>)}</select></label><label>Field<select value={field} onChange={e=>setField(e.target.value)}>{['name','start_date','end_date','county','city','venue_name','course_name','rounds_text','event_type','format','sanctioned','tier','status','registration_status','registration_url','results_url','club_host','td_names'].map(f=><option key={f} value={f}>{title(f)}</option>)}</select></label><label>Value<input required value={value} onChange={e=>setValue(e.target.value)}/></label><label>Reason<textarea required rows={3} value={reason} onChange={e=>setReason(e.target.value)}/></label><div className="button-row"><button className="button primary" type="submit">Apply override</button><button className="button ghost" type="button" disabled={!eventId} onClick={releaseOverride}>Release active override</button></div>{message?<p className="small-note">{message}</p>:null}</form></section>:null}
  </div>;
}

export function AdminPage(){
  const [session,setSession]=useState<Session|null>(null),[dashboard,setDashboard]=useState<AdminDashboard|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const load=useCallback(async(s?:Session|null)=>{const active=s??session;if(!active){setDashboard(null);setLoading(false);return;}setLoading(true);setError('');try{setDashboard(await callFunction<AdminDashboard>('lr-admin',{action:'dashboard'},active.access_token));}catch(e){setDashboard(null);setError(e instanceof Error?e.message:'Admin access failed');}finally{setLoading(false);}},[session]);
  useEffect(()=>{supabase!.auth.getSession().then(({data})=>{setSession(data.session);void load(data.session);});const {data:sub}=supabase!.auth.onAuthStateChange((_e,next)=>{setSession(next);void load(next);});return()=>sub.subscription.unsubscribe();},[]); // intentional one-time auth bootstrap
  if(!session)return <Shell admin><main className="content narrow"><Login/></main></Shell>;
  return <Shell admin><main className={`content${new URLSearchParams(window.location.search).get('tab')?'':' is-sites'}`}>{loading?<div className="empty-state">Loading</div>:error?<div className="admin-login"><div className="notice error"><strong>Signed in, but not authorized for Local Roots admin.</strong><span>{error}</span></div><button type="button" className="button ghost" onClick={()=>supabase!.auth.signOut()}>Sign out</button></div>:dashboard?<Dashboard data={dashboard} refresh={()=>void load(session)}/>:null}</main></Shell>;
}
