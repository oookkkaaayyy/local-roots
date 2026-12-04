import { useCallback, useEffect, useState } from 'react';
import { callFunction, supabase } from '../lib/supabase';
import './owner-dashboard.css';

/* Loads only when this tab is shown. No timers, no polling. The server caches for 15 minutes. */
type Err = { error: string };
type Group = { count: number; sum: { visits: number }; dimensions: Record<string, string> };
type Inv = { sum: { requests: number; errors: number }; dimensions: { scriptName?: string; date: string } };
export type OwnerData = {
  built_at: string;
  local: Err | {
    db_bytes: number; storage_bytes: number; mau: number; cron_failed_24h: number; cron_runs_24h: number;
    lr: Record<string, number>; du: Record<string, number>; gw: Record<string, number>; email: { today: number; month: number };
  };
  hbnf: Err | {
    db_bytes: number; storage_bytes: number; mau: number; last_round: string | null; rounds_90d: number; state_updated: string | null; next_event: string | null;
    oneoff_active: number; oneoff_error: string | null; incidents_open: number; suggestions_open: number;
    cron: { job: string; runs: number; failed: number; last_failed: string | null }[]; arcade: Record<string, number>;
  };
  cloudflare: null | {
    traffic: Err | { days: Group[]; pages: Group[]; refs: Group[]; devices: Group[] };
    workers: Err | { workers: Inv[]; functions: Inv[] };
    deploys: Err | { pages: { on: string; ok: boolean } | null; workers: Record<string, string> };
    zones: Err | { name: string; requests: number; fivexx: number }[];
  };
  lr_commit: { on: string; sha: string } | null;
  checks: { name: string; url: string; status: number; ms: number; up: boolean }[];
  recorded: { date: string; grace_ends?: string; items: { label: string; used: number; limit: number; unit: string }[] } | null;
};

const LINK = {
  hbnf: 'https://hbnightflyers.com/admin.html', glow: 'https://hbnightflyers.com/glow.html', arcade: 'https://arcade.hbnightflyers.com/',
  cart: 'https://control.hbnightflyers.com/', events: '/admin/events', du: '/admin/dyed-and-unattached', gw: 'https://goodworkgreatjob.com/',
  cf: 'https://dash.cloudflare.com/?to=/:account/workers-and-pages', pages: 'https://dash.cloudflare.com/?to=/:account/pages/view/local-roots',
  analytics: 'https://dash.cloudflare.com/?to=/:account/web-analytics', token: 'https://dash.cloudflare.com/profile/api-tokens',
  secrets: 'https://supabase.com/dashboard/project/wtymjxscneufjlkkywyg/functions/secrets',
  usage: 'https://supabase.com/dashboard/org/xmehsvjpfifrybhomipp/usage', resend: 'https://resend.com/emails',
  hbdb: 'https://supabase.com/dashboard/project/phcpbvuqibyarpfrftgx/integrations/cron/jobs',
  hbtables: 'https://supabase.com/dashboard/project/phcpbvuqibyarpfrftgx/editor',
};

const bad = <T,>(v: T | Err | null | undefined): v is Err | null | undefined => !v || typeof (v as Err).error === 'string';
const num = (v: number | undefined) => v === undefined || Number.isNaN(v) ? '-' : v >= 10000 ? `${(v / 1000).toFixed(v >= 100000 ? 0 : 1)}k` : v.toLocaleString();
const when = (v: string | null | undefined) => {
  if (!v) return '-';
  const d = new Date(v.length === 10 ? `${v}T12:00:00` : v);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const time = (v: string) => new Date(v).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const utcDay = (back = 0) => new Date(Date.now() - back * 86400000).toISOString().slice(0, 10);
const ext = (href: string) => href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {};

type Meter = { label: string; used: number | null; limit: number; fmt: (v: number) => string; href: string; note?: string };
const level = (m: Meter) => m.used === null ? 'na' : m.used >= m.limit * 0.9 ? 'crit' : m.used >= m.limit * 0.7 ? 'warn' : 'ok';
const mb = (v: number) => v >= 1024 ** 3 ? `${(v / 1024 ** 3).toFixed(2)} GB` : `${Math.round(v / 1024 ** 2)} MB`;

function meters(d: OwnerData): Meter[] {
  const l = bad(d.local) ? null : d.local, h = bad(d.hbnf) ? null : d.hbnf;
  const w = d.cloudflare && !bad(d.cloudflare.workers) ? d.cloudflare.workers : null;
  const today = w ? [...w.workers, ...w.functions].filter((r) => r.dimensions.date === d.built_at.slice(0, 10)).reduce((n, r) => n + r.sum.requests, 0) : null;
  const list: Meter[] = [
    { label: 'Worker requests today', used: today, limit: 100000, fmt: num, href: LINK.cf, note: 'UTC day' },
    { label: 'HBNF database', used: h?.db_bytes ?? null, limit: 500 * 1024 ** 2, fmt: mb, href: LINK.usage },
    { label: 'D&U database', used: l?.db_bytes ?? null, limit: 500 * 1024 ** 2, fmt: mb, href: LINK.usage },
    { label: 'File storage', used: l && h ? l.storage_bytes + h.storage_bytes : null, limit: 1024 ** 3, fmt: mb, href: LINK.usage },
    { label: 'Monthly users', used: l && h ? l.mau + h.mau : null, limit: 50000, fmt: num, href: LINK.usage, note: 'est.' },
    { label: 'Emails today', used: l?.email.today ?? null, limit: 100, fmt: num, href: LINK.resend, note: 'digest only' },
    { label: 'Emails this month', used: l?.email.month ?? null, limit: 3000, fmt: num, href: LINK.resend, note: 'digest only' },
  ];
  for (const r of d.recorded?.items ?? []) list.push({ label: r.label, used: r.used, limit: r.limit, fmt: (v) => `${v} ${r.unit}`, href: LINK.usage, note: `read ${when(d.recorded!.date)}` });
  return list;
}

function Stat({ n, label, href, tone }: { n: string; label: string; href: string; tone?: 'warn' | 'crit' }) {
  return <a className={`od-stat${tone ? ` is-${tone}` : ''}`} href={href} {...ext(href)}><strong>{n}</strong><span>{label}</span></a>;
}

function Card({ title, href, up, meta, children }: { title: string; href: string; up?: OwnerData['checks'][number]; meta: string; children: React.ReactNode }) {
  return <section className="od-card">
    <header><a href={href} {...ext(href)}>{title}</a><span className={`od-up ${up ? up.up ? 'is-ok' : 'is-crit' : ''}`}>{up ? up.up ? `Up ${up.ms} ms` : `Down ${up.status || ''}` : '-'}</span></header>
    <div className="od-stats">{children}</div>
    <p>{meta}</p>
  </section>;
}

function Overview({ d }: { d: OwnerData }) {
  const l = bad(d.local) ? null : d.local, h = bad(d.hbnf) ? null : d.hbnf, cf = d.cloudflare;
  const dep = cf && !bad(cf.deploys) ? cf.deploys : null;
  const up = (name: string) => d.checks.find((c) => c.name === name);
  const deployed = (worker: string) => dep?.workers[worker] ? `Deployed ${when(dep.workers[worker])}` : 'Deploy date unknown';
  const lrDeploy = dep?.pages ? `Deployed ${when(dep.pages.on)}${dep.pages.ok ? '' : ' · failed'}` : d.lr_commit ? `Last commit ${when(d.lr_commit.on)}` : 'Deploy date unknown';
  const traffic = cf && !bad(cf.traffic) ? cf.traffic : null;
  const views = (hosts: string[]) => traffic ? traffic.days.filter((g) => hosts.includes(g.dimensions.requestHost) && g.dimensions.date >= utcDay(6)).reduce((n, g) => n + g.count, 0) : undefined;
  const cronFailed = h?.cron.reduce((n, c) => n + c.failed, 0);
  return <div className="od-overview">
    <div className="od-cards">
      <Card title="HB Night Flyers" href={LINK.hbnf} up={up('HB Night Flyers')} meta={`${deployed('hbnf')} · Next round ${when(h?.next_event)}`}>
        <Stat n={when(h?.last_round)} label="Last round" href={LINK.glow} />
        <Stat n={num(cronFailed)} label="Job failures 24h" href={LINK.hbdb} tone={cronFailed ? 'warn' : undefined} />
        <Stat n={num(h ? h.incidents_open + h.suggestions_open + (h.oneoff_error ? 1 : 0) : undefined)} label="Pending" href={LINK.hbtables} tone={h && (h.incidents_open || h.oneoff_error) ? 'warn' : undefined} />
      </Card>
      <Card title="Arcade" href={LINK.arcade} up={up('Arcade')} meta={deployed('hbnf-arcade')}>
        <Stat n={num(h?.arcade.plays_7d)} label="Plays 7d" href={LINK.arcade} />
        <Stat n={num(h?.arcade.devices_7d)} label="Devices 7d" href={LINK.arcade} />
        <Stat n={num(h?.arcade.challenges_open)} label="Open challenges" href={LINK.arcade} />
      </Card>
      <Card title="Cart" href={LINK.cart} up={up('Cart')} meta={deployed('hbnf-cart-remote')}>
        <Stat n={num(views(['control.hbnightflyers.com']))} label="Control views 7d" href={LINK.cart} />
        <Stat n={num(views(['round.hbnightflyers.com']))} label="Round views 7d" href="https://round.hbnightflyers.com/" />
        <Stat n={num(h?.oneoff_active)} label="Live one-offs" href={LINK.cart} />
      </Card>
      <Card title="Local Roots" href={LINK.events} up={up('Local Roots')} meta={`${lrDeploy} · ${num(l?.lr.upcoming)} upcoming`}>
        <Stat n={num(l ? l.lr.event_submissions + l.lr.result_submissions : undefined)} label="Submissions" href="/admin/events?tab=submissions" tone={l && l.lr.event_submissions + l.lr.result_submissions ? 'warn' : undefined} />
        <Stat n={num(l?.lr.review_open)} label="Review queue" href="/admin/events?tab=reviews" tone={l?.lr.review_open ? 'warn' : undefined} />
        <Stat n={l ? `${l.lr.sources_failing}/${l.lr.sources_enabled}` : '-'} label="Sources failing" href="/admin/events?tab=health" tone={l?.lr.sources_failing ? 'warn' : undefined} />
      </Card>
      <Card title="Dyed & Unattached" href={LINK.du} up={up('Local Roots')} meta={`${num(l?.du.gallery_unpublished)} unpublished gallery · $${Number(l?.du.stencil_cost_month ?? 0).toFixed(2)} stencils this month`}>
        <Stat n={num(l?.du.jobs_open)} label="Open jobs" href={LINK.du} tone={l?.du.jobs_failed ? 'crit' : undefined} />
        <Stat n={num(l?.du.jobs_30d)} label="New 30d" href={LINK.du} />
        <Stat n={num(l?.du.stencils_month)} label="Stencils this month" href={LINK.du} />
      </Card>
      <Card title="Good Work" href={LINK.gw} up={up('Good Work')} meta={`${num(l?.gw.paused)} paused · ${num(l?.gw.email_failed_7d)} failed emails 7d`}>
        <Stat n={num(l?.gw.profiles)} label="Profiles" href={LINK.gw} />
        <Stat n={num(l?.gw.signups_7d)} label="Signups 7d" href={LINK.gw} />
        <Stat n={num(l?.gw.active_7d)} label="Signed in 7d" href={LINK.gw} />
      </Card>
    </div>
    <div className="od-meters">{meters(d).map((m) => <a key={m.label} className={`od-meter is-${level(m)}`} href={m.href} {...ext(m.href)}>
      <span>{m.label}</span>
      <strong>{m.used === null ? '-' : m.fmt(m.used)} <small>/ {m.fmt(m.limit)}</small></strong>
      <i><b style={{ width: `${m.used === null ? 0 : Math.min(100, (m.used / m.limit) * 100)}%` }} /></i>
      <em>{level(m) === 'crit' ? m.used! > m.limit ? 'Over limit' : 'Near limit' : level(m) === 'warn' ? 'Watch' : ''}{m.note ? `${level(m) === 'ok' || level(m) === 'na' ? '' : ' · '}${m.note}` : ''}</em>
    </a>)}</div>
  </div>;
}

const SITES: [string, string[] | null][] = [
  ['All sites', null], ['HB Night Flyers', ['hbnightflyers.com']], ['Arcade', ['arcade.hbnightflyers.com']], ['Cart', ['control.hbnightflyers.com', 'round.hbnightflyers.com']],
  ['Local Roots and D&U', ['localrootsdg.com']], ['D&U domain', ['dyedandunattached.com']],
];

function Top({ title, rows }: { title: string; rows: [string, number][] }) {
  return <section className="od-panel"><header><h2>{title}</h2></header>
    {rows.length ? <ul>{rows.map(([k, v]) => <li key={k}><span title={k}>{k}</span><strong>{num(v)}</strong></li>)}</ul> : <p>No data</p>}
  </section>;
}

function NotConnected({ error }: { error?: string }) {
  return <div className="od-connect"><strong>{error ? 'Cloudflare data unavailable' : 'Cloudflare not connected'}</strong>{error ? <span>{error}</span> : <span>CF_ANALYTICS_TOKEN missing</span>}
    <div><a className="button primary" href={LINK.token} target="_blank" rel="noreferrer">Create token</a><a className="button ghost" href={LINK.secrets} target="_blank" rel="noreferrer">Add secret</a><a className="button ghost" href={LINK.analytics} target="_blank" rel="noreferrer">Open analytics</a></div></div>;
}

function Traffic({ d }: { d: OwnerData }) {
  const [site, setSite] = useState(0);
  if (!d.cloudflare) return <NotConnected />;
  const t = d.cloudflare.traffic;
  if (bad(t)) return <NotConnected error={(t as Err | undefined)?.error} />;
  const hosts = SITES[site][1];
  const keep = (g: Group) => !hosts || hosts.includes(g.dimensions.requestHost);
  const days = Array.from({ length: 28 }, (_, i) => utcDay(27 - i)).map((date) => {
    const rows = t.days.filter((g) => keep(g) && g.dimensions.date === date);
    return { date, views: rows.reduce((n, g) => n + g.count, 0), visits: rows.reduce((n, g) => n + g.sum.visits, 0) };
  });
  const max = Math.max(1, ...days.map((x) => x.views));
  const top = (groups: Group[], key: (g: Group) => string) => {
    const m = new Map<string, number>();
    for (const g of groups.filter(keep)) m.set(key(g), (m.get(key(g)) ?? 0) + g.count);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6);
  };
  const sum = (k: 'views' | 'visits') => days.reduce((n, x) => n + x[k], 0);
  return <div className="od-traffic">
    <div className="od-filter"><select aria-label="Site" value={site} onChange={(e) => setSite(Number(e.target.value))}>{SITES.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select>
      <span><strong>{num(sum('views'))}</strong> views · <strong>{num(sum('visits'))}</strong> visits · 28d · sampled estimate</span>
      <span>Good Work not tracked</span></div>
    <div className="od-chart" role="img" aria-label={`Page views by day, peak ${max}`}>{days.map((x) => <div key={x.date} title={`${x.date}: ${x.views} views, ${x.visits} visits`}><b style={{ height: `${(x.views / max) * 100}%` }} /><i style={{ height: `${(x.visits / max) * 100}%` }} /></div>)}</div>
    <div className="od-axis"><span>{when(days[0].date)}</span><span><b /> Views <i /> Visits · peak {num(max)}</span><span>{when(days[27].date)}</span></div>
    <div className="od-three">
      <Top title="Top pages 7d" rows={top(t.pages, (g) => (hosts?.length === 1 ? '' : g.dimensions.requestHost.replace('.com', '')) + g.dimensions.requestPath)} />
      <Top title="Referrers 7d" rows={top(t.refs, (g) => g.dimensions.refererHost || 'Direct')} />
      <Top title="Devices 7d" rows={top(t.devices, (g) => g.dimensions.deviceType || 'Unknown')} />
    </div>
  </div>;
}

function Health({ d }: { d: OwnerData }) {
  const l = bad(d.local) ? null : d.local, h = bad(d.hbnf) ? null : d.hbnf, cf = d.cloudflare;
  const w = cf && !bad(cf.workers) ? cf.workers : null;
  const zones = cf && !bad(cf.zones) ? cf.zones : null;
  const errors = new Map<string, [number, number]>();
  for (const r of w?.workers ?? []) {
    const k = r.dimensions.scriptName ?? '';
    const v = errors.get(k) ?? [0, 0];
    v[0] += r.sum.errors; v[1] += r.sum.requests; errors.set(k, v);
  }
  for (const r of w?.functions ?? []) { const v = errors.get('Pages functions') ?? [0, 0]; v[0] += r.sum.errors; v[1] += r.sum.requests; errors.set('Pages functions', v); }
  const rows = [...errors].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, 6);
  const jobs = (h?.cron ?? []).slice(0, 6);
  return <div className="od-health">
    <section className="od-panel"><header><h2>Up now</h2></header><ul>{d.checks.map((c) => <li key={c.name}><span>{c.name}</span><strong className={c.up ? 'is-ok' : 'is-crit'}>{c.up ? `${c.ms} ms` : `Down ${c.status || ''}`}</strong></li>)}</ul></section>
    <section className="od-panel"><header><h2>Errors 7d</h2><a href={LINK.cf} target="_blank" rel="noreferrer">Open</a></header>
      {w ? <ul>{rows.map(([k, [e, n]]) => <li key={k}><span>{k}</span><strong className={e ? 'is-warn' : ''}>{num(e)} / {num(n)}</strong></li>)}
        {(zones ?? []).map((z) => <li key={z.name}><span>{z.name} 5xx</span><strong className={z.fivexx ? 'is-warn' : ''}>{num(z.fivexx)} / {num(z.requests)}</strong></li>)}</ul> : <p>{cf ? 'Unavailable' : 'Cloudflare not connected'}</p>}</section>
    <section className="od-panel"><header><h2>HBNF jobs 24h</h2><a href={LINK.hbdb} target="_blank" rel="noreferrer">Open</a></header>
      {h ? <ul>{jobs.map((j) => <li key={j.job}><span>{j.job.replace('hbnf-', '')}</span><strong className={j.failed ? 'is-warn' : 'is-ok'}>{j.failed ? `${j.failed} failed · ${time(j.last_failed!)}` : `${j.runs} ok`}</strong></li>)}</ul> : <p>Unavailable</p>}</section>
    <section className="od-panel"><header><h2>Sync and deploys</h2><a href={LINK.pages} target="_blank" rel="noreferrer">Open</a></header><ul>
      <li><span>League data saved</span><strong>{h?.state_updated ? time(h.state_updated) : '-'}</strong></li>
      <li><span>Last round ingested</span><strong>{when(h?.last_round)}</strong></li>
      <li><span>One-off sync</span><strong className={h?.oneoff_error ? 'is-warn' : ''}>{h ? h.oneoff_error ? 'Error' : h.oneoff_active ? 'Live' : 'Idle' : '-'}</strong></li>
      <li><span>LR database jobs 24h</span><strong className={l?.cron_failed_24h ? 'is-warn' : ''}>{l ? `${l.cron_failed_24h} failed / ${l.cron_runs_24h}` : '-'}</strong></li>
      <li><span>Local Roots commit</span><strong>{d.lr_commit ? `${d.lr_commit.sha} · ${when(d.lr_commit.on)}` : '-'}</strong></li>
      <li><span>Supabase grace ends</span><strong className={d.recorded?.grace_ends ? 'is-warn' : ''}>{when(d.recorded?.grace_ends)}</strong></li>
    </ul></section>
  </div>;
}

let memo: { at: number; data: OwnerData } | null = null;

export function OwnerDashboard() {
  const [data, setData] = useState<OwnerData | null>(memo?.data ?? null);
  const [view, setView] = useState<'overview' | 'traffic' | 'health'>('overview');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const load = useCallback(async (refresh: boolean) => {
    if (!refresh && memo && Date.now() - memo.at < 300000) { setData(memo.data); return; }
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return;
    setBusy(true); setError('');
    try {
      const next = await callFunction<OwnerData>('owner-dashboard', { refresh }, s.session.access_token);
      memo = { at: Date.now(), data: next }; setData(next);
    } catch (e) { setError(e instanceof Error ? e.message : 'Dashboard failed'); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(false); }, [load]);
  return <div className="od">
    <div className="od-bar">
      {(['overview', 'traffic', 'health'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
      <span>{data ? time(data.built_at) : ''}</span>
      <button type="button" disabled={busy} onClick={() => void load(true)}>{busy ? 'Loading' : 'Refresh'}</button>
    </div>
    {error ? <div className="notice error" role="alert">{error}</div> : null}
    {data ? view === 'overview' ? <Overview d={data} /> : view === 'traffic' ? <Traffic d={data} /> : <Health d={data} /> : busy ? <div className="od-connect"><strong>Loading</strong></div> : null}
  </div>;
}
