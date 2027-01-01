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
  return <div className="od-overview">
    {error ? <div className="notice error" role="alert">{error}</div> : null}
    <section className="od-band"><header><h2>Form store</h2><button type="button" className="od-more" disabled={busy} onClick={() => void load()}>{busy ? 'Loading' : 'Refresh'}</button></header>
      <ul className="od-rows">
        <li><span><span>Storage</span><strong>{mb(d.store_bytes)} of {mb(d.store_cap)}</strong></span></li>
        <li><span><span>Requests today</span><strong>{today ? today.reqs : 0} of {d.day_req_cap}</strong></span></li>
        <li><span><span>Uploads today</span><strong>{today ? today.publishes : 0} of 100</strong></span></li>
        <li><span><span>Unassigned throws</span><strong>{d.unassigned}</strong></span></li>
        <li><span><span>Sharing</span><strong>{d.kill ? 'Paused' : 'On'} <button type="button" className="od-more" onClick={() => void run({ action: 'kill', on: !d.kill })}>{d.kill ? 'Resume' : 'Pause'}</button></strong></span></li>
      </ul>
    </section>
    <section className="od-band"><header><h2>People</h2></header>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { void run({ action: 'person', name: name.trim() }); setName(''); } }} style={{ display: 'flex', gap: 8, margin: '6px 0' }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="HBNF name" aria-label="HBNF name" maxLength={40} />
        <button type="submit" className="od-more">New code</button>
      </form>
      {issued ? <div className="notice" role="status">{issued.name}: <code>{issued.key}</code> (shown once)</div> : null}
      <ul className="od-rows">{d.people.map((p) => <li key={p.id} className={p.blocked ? 'is-warn' : ''}><span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', width: '100%' }}>
        <strong style={{ flex: 1 }}>{p.name}</strong><span>{p.n} throws, {p.npub} public</span>
        <label>Public max <input type="number" min={0} max={20} defaultValue={p.max_public} style={{ width: 52 }} onBlur={(e) => { const v = Number(e.target.value); if (v !== p.max_public) void run({ action: 'limits', id: p.id, max_public: v }); }} /></label>
        <label>Stored max <input type="number" min={0} max={200} defaultValue={p.max_store} style={{ width: 60 }} onBlur={(e) => { const v = Number(e.target.value); if (v !== p.max_store) void run({ action: 'limits', id: p.id, max_store: v }); }} /></label>
        <button type="button" className="od-more" onClick={() => void run({ action: 'limits', id: p.id, blocked: p.blocked ? 0 : 1 })}>{p.blocked ? 'Unblock' : 'Block'}</button>
        <button type="button" className="od-more" onClick={() => void run({ action: 'person', name: p.name })}>New code</button>
      </span></li>)}</ul>
    </section>
    <section className="od-band"><header><h2>Throws</h2></header>
      <ul className="od-rows">{d.throws.map((t) => <li key={t.id}><span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', width: '100%' }}>
        <strong style={{ flex: 1, minWidth: 160 }}>{t.summary.name || 'Unnamed'} · {t.date}<br /><small>{t.summary.headline || ''} · {mb(t.bytes)}</small></strong>
        <select aria-label="Player" value={t.player ?? ''} onChange={(e) => void run({ action: 'throw', id: t.id, player: e.target.value })}><option value="">Unassigned</option>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select aria-label="Visibility" value={t.vis} onChange={(e) => void run({ action: 'throw', id: t.id, vis: e.target.value })}><option value="private">Private</option><option value="link">Link</option><option value="public">Public</option></select>
        <a className="od-more" href={view(t)} target="_blank" rel="noreferrer">View</a>
        <button type="button" className="od-more" onClick={() => { if (window.confirm('Delete this throw for good?')) void run({ action: 'delete', id: t.id }); }}>Delete</button>
      </span></li>)}</ul>
      {d.throws.length ? null : <p className="od-clear">No throws yet</p>}
    </section>
  </div>;
}
