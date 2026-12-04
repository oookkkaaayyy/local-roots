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
const OWNER_SINCE = '2026-12-04';
const ext = (href: string) => href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {};

type Meter = { label: string; used: number | null; limit: number; fmt: (v: number) => string; href: string; note?: string };
const level = (m: Meter) => m.used === null ? 'na' : m.used >= m.limit * 0.9 ? 'crit' : m.used >= m.limit * 0.7 ? 'warn' : 'ok';
const mb = (v: number) => v >= 1024 ** 3 ? `${(v / 1024 ** 3).toFixed(2)} GB` : `${Math.round(v / 1024 ** 2)} MB`;

function meters(d: OwnerData): Meter[] {
  const l = bad(d.local) ? null : d.local, h = bad(d.hbnf) ? null : d.hbnf;
  const w = d.cloudflare && !bad(d.cloudflare.workers) ? d.cloudflare.workers : null;
  const today = w ? [...w.workers, ...w.functions].filter((r) => r.dimensions.date === d.built_at.slice(0, 10)).reduce((n, r) => n + r.sum.requests, 0) : null;
  const list: Meter[] = [
    { label: 'Worker requests', used: today, limit: 100000, fmt: num, href: LINK.cf, note: 'UTC day' },
    { label: 'HBNF database', used: h?.db_bytes ?? null, limit: 500 * 1024 ** 2, fmt: mb, href: LINK.usage },
    { label: 'D&U database', used: l?.db_bytes ?? null, limit: 500 * 1024 ** 2, fmt: mb, href: LINK.usage },
    { label: 'File storage', used: l && h ? l.storage_bytes + h.storage_bytes : null, limit: 1024 ** 3, fmt: mb, href: LINK.usage },
    { label: 'Monthly users', used: l && h ? l.mau + h.mau : null, limit: 50000, fmt: num, href: LINK.usage, note: 'est.' },
    { label: 'Emails today', used: l?.email.today ?? null, limit: 100, fmt: num, href: LINK.resend, note: 'digest only' },
    { label: 'Emails month', used: l?.email.month ?? null, limit: 3000, fmt: num, href: LINK.resend, note: 'digest only' },
  ];
  for (const r of d.recorded?.items ?? []) list.push({ label: r.label, used: r.used, limit: r.limit, fmt: (v) => `${v} ${r.unit}`, href: LINK.usage, note: `read ${when(d.recorded!.date)}` });
  return list;
}

type Row = { label: string; value: string; href: string; tone?: 'warn' | 'crit' };

function Band({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return <section className="od-band">
    <header><h2>{title}</h2>{right}</header>
    {children}
  </section>;
}

function Rows({ rows }: { rows: Row[] }) {
  return <ul className="od-rows">{rows.map((r) => <li key={r.label} className={r.tone ? `is-${r.tone}` : ''}>
    <a href={r.href} {...ext(r.href)}><span>{r.label}</span><strong>{r.value}</strong></a>
  </li>)}</ul>;
}

function Tiles({ rows }: { rows: Row[] }) {
  return <div className="od-tiles">{rows.map((r) => <a key={r.label} className={`od-tile${r.tone ? ` is-${r.tone}` : ''}`} href={r.href} {...ext(r.href)}>
    <strong>{r.value}</strong><span>{r.label}</span>
  </a>)}</div>;
}

function Overview({ d }: { d: OwnerData }) {
  const l = bad(d.local) ? null : d.local, h = bad(d.hbnf) ? null : d.hbnf, cf = d.cloudflare;
  const dep = cf && !bad(cf.deploys) ? cf.deploys : null;
  const traffic = cf && !bad(cf.traffic) ? cf.traffic : null;
  const visits = (hosts: string[]) => traffic ? num(traffic.days.filter((g) => hosts.includes(g.dimensions.requestHost) && g.dimensions.date >= utcDay(6)).reduce((n, g) => n + g.sum.visits, 0)) : '-';
  const cronFailed = h ? h.cron.reduce((n, c) => n + c.failed, 0) : 0;
  const ms = meters(d);

  const alerts: Row[] = [];
  for (const c of d.checks) if (!c.up) alerts.push({ label: `${c.name} down`, value: String(c.status || 'No answer'), href: c.url, tone: 'crit' });
  if (l?.du.jobs_failed) alerts.push({ label: 'D&U jobs failed', value: num(l.du.jobs_failed), href: LINK.du, tone: 'crit' });
  for (const m of ms) { const lv = level(m); if (lv === 'crit' || lv === 'warn') alerts.push({ label: m.label, value: `${m.fmt(m.used!)} of ${m.fmt(m.limit)}`, href: m.href, tone: lv }); }
  if (d.recorded?.grace_ends) alerts.push({ label: 'Supabase limit date', value: when(d.recorded.grace_ends), href: LINK.usage, tone: 'warn' });
  if (cronFailed) alerts.push({ label: 'HBNF scheduled jobs failed 24h', value: num(cronFailed), href: LINK.hbdb, tone: 'warn' });
  if (l?.cron_failed_24h) alerts.push({ label: 'Local Roots scheduled jobs failed 24h', value: num(l.cron_failed_24h), href: LINK.usage, tone: 'warn' });
  if (h?.oneoff_error) alerts.push({ label: 'One-off round sync', value: 'Error', href: LINK.cart, tone: 'warn' });
  if (h?.incidents_open) alerts.push({ label: 'HBNF score mismatches', value: num(h.incidents_open), href: LINK.hbtables, tone: 'warn' });
  if (l?.lr.sources_failing) alerts.push({ label: 'Event sources failing', value: `${l.lr.sources_failing} of ${l.lr.sources_enabled}`, href: '/admin/events?tab=health', tone: 'warn' });
  if (l?.gw.email_failed_7d) alerts.push({ label: 'Good Work emails failed 7d', value: num(l.gw.email_failed_7d), href: LINK.gw, tone: 'warn' });

  const ranked = [...alerts].sort((a, b) => (a.tone === 'crit' ? 0 : 1) - (b.tone === 'crit' ? 0 : 1));

  const todo: Row[] = [];
  const subs = l ? l.lr.event_submissions + l.lr.result_submissions : 0;
  if (subs) todo.push({ label: 'Event submissions', value: num(subs), href: '/admin/events?tab=submissions', tone: 'warn' });
  if (l?.lr.review_open) todo.push({ label: 'Event review queue', value: num(l.lr.review_open), href: '/admin/events?tab=reviews' });
  if (l?.du.jobs_open) todo.push({ label: 'D&U open jobs', value: num(l.du.jobs_open), href: LINK.du });
  if (l?.du.gallery_unpublished) todo.push({ label: 'D&U unpublished', value: num(l.du.gallery_unpublished), href: LINK.du });
  if (h?.suggestions_open) todo.push({ label: 'HBNF suggestions', value: num(h.suggestions_open), href: LINK.hbtables });
  if (l?.gw.paused) todo.push({ label: 'Good Work paused', value: num(l.gw.paused), href: LINK.gw });

  const week: Row[] = [
    { label: 'HB Night Flyers', value: visits(['hbnightflyers.com']), href: LINK.hbnf },
    { label: 'Arcade', value: visits(['arcade.hbnightflyers.com']), href: LINK.arcade },
    { label: 'Local Roots', value: visits(['localrootsdg.com']), href: LINK.events },
    { label: 'Dyed & Unattached', value: visits(['dyedandunattached.com']), href: LINK.du },
    { label: 'Cart screens', value: visits(['control.hbnightflyers.com', 'round.hbnightflyers.com']), href: LINK.cart },
    { label: 'Arcade plays', value: num(h?.arcade.plays_7d), href: LINK.arcade },
    { label: 'Good Work signups', value: num(l?.gw.signups_7d), href: LINK.gw },
    { label: 'Events upcoming', value: num(l?.lr.upcoming), href: LINK.events },
  ];

  const sites: [string, string, string][] = [
    ['HB Night Flyers', 'HB Night Flyers', LINK.hbnf],
    ['Arcade', 'Arcade', LINK.arcade],
    ['Cart', 'Cart', LINK.cart],
    ['Round screen', 'Round', 'https://round.hbnightflyers.com/'],
    ['Local Roots', 'Local Roots', LINK.events],
    ['Dyed & Unattached', 'D&U domain', LINK.du],
    ['Good Work', 'Good Work', LINK.gw],
  ];
  const quiet = ms.filter((m) => level(m) === 'ok' || level(m) === 'na');

  return <div className="od-overview">
    <Band title="Needs attention">
      {alerts.length ? <Rows rows={ranked.slice(0, 9)} /> : <p className="od-clear">All clear</p>}
    </Band>
    <Band title="Waiting for you">
      {todo.length ? <Tiles rows={todo} /> : <p className="od-clear">Nothing waiting</p>}
    </Band>
    <Band title="Visits 7 days" right={<em className="od-note">owner excluded from {when(OWNER_SINCE)}</em>}>
      <Tiles rows={week} />
    </Band>
    <div className="od-foot">
      <Band title="Sites">
        <ul className="od-chips">{sites.map(([name, check, href]) => {
          const c = d.checks.find((x) => x.name === check);
          return <li key={name}><a href={href} {...ext(href)}>
            <i className={c ? c.up ? 'is-ok' : 'is-crit' : ''} /><span>{name}</span>{c && !c.up ? <em>Down</em> : null}
          </a></li>;
        })}</ul>
      </Band>
      <Band title="Limits">
        <ul className="od-mini">{quiet.map((m) => <li key={m.label}><a href={m.href} {...ext(m.href)}>
          <span>{m.label}</span><strong>{m.used === null ? '-' : m.fmt(m.used)} <small>/ {m.fmt(m.limit)}</small></strong>
          <i><b style={{ width: `${m.used === null ? 0 : Math.min(100, (m.used / m.limit) * 100)}%` }} /></i>
        </a></li>)}</ul>
      </Band>
    </div>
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
      <span><strong>{num(sum('views'))}</strong> views · <strong>{num(sum('visits'))}</strong> visits · 28d · sampled estimate · owner excluded from {when(OWNER_SINCE)}</span>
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
  const dep = cf && !bad(cf.deploys) ? cf.deploys : null;
  const dates = [...Object.values(dep?.workers ?? {}), dep?.pages?.on].filter(Boolean) as string[];
  const newest = dates.length ? when(dates.sort().slice(-1)[0]) : d.lr_commit ? when(d.lr_commit.on) : '';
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
      <li><span>Site code updated</span><strong>{newest || '-'}</strong></li>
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
