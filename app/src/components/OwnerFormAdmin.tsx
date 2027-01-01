import { useCallback, useEffect, useState } from 'react';
import { callFunction, supabase } from '../lib/supabase';

/* Owner view of the shared throw analyses (free Cloudflare store). Loads when this tab opens. No timers. */
type Person = { id: string; name: string; max_public: number; max_store: number; blocked: number; n: number; npub: number };
type Tip = { title: string };
type Throw = { id: string; player: string | null; vis: string; date: string; bytes: number; link_token: string; summary: { name?: string; headline?: string; tips?: Tip[] } };
type Overview = { people: Person[]; throws: Throw[]; usage: { day: string; reqs: number; publishes: number }[]; store_bytes: number; store_cap: number; day_req_cap: number; kill: boolean; unassigned: number };

const mb = (v: number) => v >= 1024 ** 3 ? `${(v / 1024 ** 3).toFixed(2)} GB` : `${(v / 1024 ** 2).toFixed(1)} MB`;
const view = (t: Throw) => `https://hbnightflyers.com/?form=${t.id}&t=${t.link_token}`;

export function OwnerFormAdmin() {
  const [d, setD] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [name, setName] = useState(''), [issued, setIssued] = useState<{ name: string; key: string } | null>(null);
  const act = useCallback(async (body: Record<string, unknown>) => {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) throw new Error('Signed out');
    return callFunction<any>('owner-form-admin', body, s.session.access_token);
  }, []);
  const load = useCallback(async () => {
    setBusy(true); setError('');
    try { setD(await act({ action: 'overview' })); } catch (e) { setError(e instanceof Error ? e.message : 'Failed'); } finally { setBusy(false); }
  }, [act]);
  useEffect(() => { void load(); }, [load]);
  const run = async (body: Record<string, unknown>) => {
    setError('');
    try { const r = await act(body); if (body.action === 'person') setIssued({ name: r.name, key: r.key }); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Failed'); }
  };
  if (!d) return <div className="od-connect"><strong>{error || 'Loading'}</strong></div>;
  const today = d.usage[0];
  const limit = (p: Person, patch: Record<string, unknown>) => void run({ action: 'limits', id: p.id, ...patch });
  return <div className="od-overview fm">
    {error ? <div className="notice error" role="alert">{error}</div> : null}
    <section className="od-band"><header><h2>Form store</h2><button type="button" className="od-more" disabled={busy} onClick={() => void load()}>{busy ? 'Loading' : 'Refresh'}</button></header>
      <div className="fm-tiles">
        <div className="fm-tile"><span>Storage</span><strong>{mb(d.store_bytes)} <small>of {mb(d.store_cap)}</small></strong></div>
        <div className="fm-tile"><span>Requests today</span><strong>{today ? today.reqs : 0} <small>of {d.day_req_cap}</small></strong></div>
        <div className="fm-tile"><span>Uploads today</span><strong>{today ? today.publishes : 0} <small>of 100</small></strong></div>
        <div className="fm-tile"><span>Unassigned throws</span><strong>{d.unassigned}</strong></div>
        <div className={`fm-tile${d.kill ? ' is-warn' : ''}`}><span>Sharing</span><strong>{d.kill ? 'Paused' : 'On'}</strong><button type="button" className="od-more" onClick={() => void run({ action: 'kill', on: !d.kill })}>{d.kill ? 'Resume' : 'Pause'}</button></div>
      </div>
    </section>
    <section className="od-band"><header><h2>People</h2></header>
      <form className="fm-add" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { void run({ action: 'person', name: name.trim() }); setName(''); } }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="HBNF name" aria-label="HBNF name" maxLength={40} />
        <button type="submit" className="od-more">New code</button>
      </form>
      {issued ? <div className="notice fm-issued" role="status"><b>{issued.name}</b> <code>{issued.key}</code> <small>Shown once. Copy it now.</small></div> : null}
      <div className="fm-list">{d.people.map((p) => <article key={p.id} className={`fm-card${p.blocked ? ' is-warn' : ''}`}>
        <header><strong>{p.name}</strong><span>{p.n} throws · {p.npub} public{p.blocked ? ' · blocked' : ''}</span></header>
        <div className="fm-ctl">
          <label><span>Public max</span><input type="number" min={0} max={20} defaultValue={p.max_public} onBlur={(e) => { const v = Number(e.target.value); if (v !== p.max_public) limit(p, { max_public: v }); }} /></label>
          <label><span>Stored max</span><input type="number" min={0} max={200} defaultValue={p.max_store} onBlur={(e) => { const v = Number(e.target.value); if (v !== p.max_store) limit(p, { max_store: v }); }} /></label>
          <button type="button" className="od-more" onClick={() => limit(p, { blocked: p.blocked ? 0 : 1 })}>{p.blocked ? 'Unblock' : 'Block'}</button>
          <button type="button" className="od-more" onClick={() => void run({ action: 'person', name: p.name })}>New code</button>
        </div>
      </article>)}</div>
    </section>
    <section className="od-band"><header><h2>Throws</h2></header>
      <div className="fm-list">{d.throws.map((t) => <article key={t.id} className="fm-card">
        <header><strong>{t.summary.name || 'Unnamed'}</strong><span>{t.date} · {mb(t.bytes)}</span></header>
        {t.summary.headline ? <p className="fm-note">{t.summary.headline}</p> : null}
        <div className="fm-ctl">
          <label><span>Player</span><select value={t.player ?? ''} onChange={(e) => void run({ action: 'throw', id: t.id, player: e.target.value })}><option value="">Unassigned</option>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label><span>Visibility</span><select value={t.vis} onChange={(e) => void run({ action: 'throw', id: t.id, vis: e.target.value })}><option value="private">Private</option><option value="link">Link</option><option value="public">Public</option></select></label>
          <a className="od-more" href={view(t)} target="_blank" rel="noreferrer">View</a>
          <button type="button" className="od-more" onClick={() => { if (window.confirm('Delete this throw for good?')) void run({ action: 'delete', id: t.id }); }}>Delete</button>
        </div>
      </article>)}</div>
      {d.throws.length ? null : <p className="od-clear">No throws yet</p>}
    </section>
  </div>;
}
