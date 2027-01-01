import { useCallback, useEffect, useState, type PointerEvent } from 'react';
import { callFunction, supabase } from '../lib/supabase';
import './owner-dashboard.css';
import { OwnerFormAdmin } from './OwnerFormAdmin';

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
  glow: 'https://hbnightflyers.com/glow', arcade: 'https://arcade.hbnightflyers.com/',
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

/* Supabase billing figures are a recorded snapshot the dashboard cannot act on, so they never raise an alert. */
const isRec = (m: Meter) => !!m.note?.startsWith('read ');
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


type SiteDef = { name: string; hosts: string[] | null; checks: string[]; site: string; };
const SITES: SiteDef[] = [
  { name: 'HB Night Flyers', hosts: ['hbnightflyers.com'], checks: ['HB Night Flyers'], site: 'https://hbnightflyers.com/', },
  { name: 'Arcade', hosts: ['arcade.hbnightflyers.com'], checks: ['Arcade'], site: 'https://arcade.hbnightflyers.com/', },
  { name: 'Cart screens', hosts: ['control.hbnightflyers.com', 'round.hbnightflyers.com'], checks: ['Cart', 'Round'], site: 'https://control.hbnightflyers.com/', },
  { name: 'Local Roots', hosts: ['localrootsdg.com'], checks: ['Local Roots'], site: 'https://localrootsdg.com/', },
  { name: 'Dyed & Unattached', hosts: ['dyedandunattached.com'], checks: ['D&U domain'], site: 'https://dyedandunattached.com/', },
];

type Traffic = { days: Group[]; pages: Group[]; refs: Group[]; devices: Group[] };
/* Visits: browser-measured page loads from Cloudflare Web Analytics. Unique visitors are not shown: IP-based counts include bots. */
type DayPoint = { date: string; visits: number };

function byDay(t: Traffic | null, hosts: string[] | null, span: number): DayPoint[] {
  return Array.from({ length: span }, (_, i) => {
    const date = utcDay(span - 1 - i);
    const rows = t ? t.days.filter((g) => (!hosts || hosts.includes(g.dimensions.requestHost)) && g.dimensions.date === date) : [];
    return { date, visits: rows.reduce((n, g) => n + g.sum.visits, 0) };
  });
}
const clean = (days: DayPoint[]) => days.filter((x) => x.date >= OWNER_SINCE);
const visits = (days: DayPoint[]) => clean(days).reduce((n, x) => n + x.visits, 0);
const peak = (days: DayPoint[]) => Math.max(0, ...days.map((x) => x.visits));
const latest = (days: DayPoint[]) => days.length ? days[days.length - 1].visits : null;

/* Reads like the weather charts: drag or tap anywhere for that day's figures. */
function Days({ days, title }: { days: DayPoint[]; title: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const W = 480, H = 96;
  const max = Math.max(1, ...days.map((x) => x.visits));
  const col = W / days.length;
  const cx = (i: number) => col * i + col / 2;
  const h = (v: number) => Math.max(v > 0 ? 2 : 0, (v / max) * H);
  function pick(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setSel(Math.min(days.length - 1, Math.max(0, Math.floor(px / col))));
  }
  const pt = sel !== null ? days[sel] : null;
  const head = pt ? `${when(pt.date)} · ${num(pt.visits)} visits${pt.date < OWNER_SINCE ? ' · incl. owner' : ''}` : `${num(visits(days))} visits since ${when(OWNER_SINCE)}`;
  return <div className="od-days">
    <div className="od-cap"><span>{title}</span><strong>{head}</strong></div>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${title}, peak ${peak(days)} visits`}
      onPointerDown={pick} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setSel(null); }}>
      {days.map((x, i) => <g key={x.date}>
        {sel === i ? <rect className="od-sel" x={col * i} y={0} width={col} height={H} /> : null}
        <rect className={x.date < OWNER_SINCE ? 'od-s od-pre' : 'od-s'} x={cx(i) - col * 0.33} y={H - h(x.visits)} width={col * 0.66} height={h(x.visits)} />
      </g>)}
    </svg>
    <div className="od-ax"><span>{when(days[0].date)}</span><span><i /> Others · <i className="od-pre" /> incl. owner (before {when(OWNER_SINCE)}) · peak {num(max)}</span><span>{when(days[days.length - 1].date)}</span></div>
  </div>;
}

type Row = { label: string; value: string; href: string; tone?: 'warn' | 'crit' };

/* Plain-language meaning of every term a non-specialist might not know. Shown by the ? beside a heading. */
const TERMS: Record<string, string> = {
  attention: 'Live problems you can act on now: a site that is down, failed scheduled jobs, or a limit almost used up. Nothing here means all clear.',
  waiting: 'Items that need a decision or review from you, such as event submissions, the review queue and unpublished D&U work.',
  visits: 'One visit is one person opening a page, counted by a script in the page. Most bots are not counted. Your own devices are left out from Dec 4. Earlier days include you.',
  activity: 'Arcade plays: games finished in the last 7 days. Arcade devices: different phones or tablets that played. Signups: new Good Work profiles. Events upcoming: events on the Local Roots calendar.',
  pages: 'The pages people opened most, with the number of visits. Your own devices are left out.',
  limits: 'How much of each free allowance has been used. At 100% the provider can slow, block or charge. Supabase rows are a recorded snapshot, not live.',
  referrers: 'Where visitors came from just before landing on the site: another website, a search engine, or Direct (typed address, bookmark, or a link in a text message or app).',
  devices: 'The kind of device used to visit: phone, tablet or computer.',
  up: 'Whether each site answered a test request just now. A number under 500 means the site responded.',
  errors: 'Server errors (status 500 and up) in the last 7 days per domain. Zero is normal.',
  jobs: 'Scheduled background tasks in the HBNF database, such as backups and closing rounds. Failed counts the runs that errored in 24 hours.',
  sync: 'When each system last updated: the Local Roots site deploy and each Cloudflare worker.',
};

function Help({ term }: { term: string }) {
  const [open, setOpen] = useState(false);
  return <span className="od-help">
    <button type="button" aria-expanded={open} aria-label="What is this?" title={TERMS[term]} onClick={() => setOpen((o) => !o)}><i>?</i></button>
    {open ? <em role="note" onClick={() => setOpen(false)}>{TERMS[term]}</em> : null}
  </span>;
}

function Band({ title, help, right, children }: { title: string; help?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return <section className="od-band">
    <header><h2>{title}{help ? <Help term={help} /> : null}</h2>{right}</header>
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

function Overview({ d, onDrill }: { d: OwnerData; onDrill: (site: number) => void }) {
  const l = bad(d.local) ? null : d.local, h = bad(d.hbnf) ? null : d.hbnf, cf = d.cloudflare;
  const traffic = cf && !bad(cf.traffic) ? (cf.traffic as Traffic) : null;
  const cronFailed = h ? h.cron.reduce((n, c) => n + c.failed, 0) : 0;
  const ms = meters(d);

  const alerts: Row[] = [];
  for (const c of d.checks) if (!c.up) alerts.push({ label: `${c.name} down`, value: String(c.status || 'No answer'), href: c.url, tone: 'crit' });
  if (l?.du.jobs_failed) alerts.push({ label: 'D&U jobs failed', value: num(l.du.jobs_failed), href: LINK.du, tone: 'crit' });
  for (const m of ms) { if (isRec(m)) continue; const lv = level(m); if (lv === 'crit' || lv === 'warn') alerts.push({ label: m.label, value: `${m.fmt(m.used!)} of ${m.fmt(m.limit)}`, href: m.href, tone: lv }); }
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

  const all = byDay(traffic, null, 14);
  const quiet = ms.filter((m) => isRec(m) || level(m) === 'ok' || level(m) === 'na');
  const activity: Row[] = [
    { label: 'Arcade plays 7d', value: num(h?.arcade.plays_7d), href: LINK.arcade },
    { label: 'Arcade devices', value: num(h?.arcade.devices_7d), href: LINK.arcade },
    { label: 'Signups', value: num(l?.gw.signups_7d), href: LINK.gw },
    { label: 'Events upcoming', value: num(l?.lr.upcoming), href: LINK.events },
  ];

  return <div className="od-overview">
    <Band title="Needs attention" help="attention">
      {alerts.length ? <Rows rows={ranked.slice(0, 9)} /> : <p className="od-clear">All clear</p>}
    </Band>
    <Band title="Waiting for you" help="waiting">
      {todo.length ? <Tiles rows={todo} /> : <p className="od-clear">Nothing waiting</p>}
    </Band>
    <Band title="Visits by day" help="visits" right={<button type="button" className="od-more" onClick={() => onDrill(0)}>28 days</button>}>
      <div className="od-split">
        <Days days={all} title="All sites" />
        <ul className="od-sites"><li className="od-sites-key"><span /><b>Today</b><b>Total</b></li>
        {SITES.map((sdef, i) => {
          const days = sdef.hosts ? byDay(traffic, sdef.hosts, 7) : null;
          const checks = d.checks.filter((c) => sdef.checks.includes(c.name));
          const down = checks.filter((c) => !c.up).length;
          const state = !checks.length ? '' : down ? 'is-crit' : 'is-ok';
          return <li key={sdef.name}>
            <button type="button" onClick={() => onDrill(sdef.hosts ? i + 1 : 0)} aria-label={`${sdef.name} traffic`}>
              <i className={state} /><span>{sdef.name}</span>
              <b>{days ? num(latest(days) ?? 0) : '-'}</b>
              <b>{days ? num(visits(days)) : '-'}</b>
              {down ? <em>Down</em> : null}
            </button>
          </li>;
        })}
        </ul>
      </div>
      <em className="od-note">Browser-measured page visits · Total = since {when(OWNER_SINCE)}, owner excluded</em>
    </Band>
    <div className="od-foot">
      <Band title="Activity" help="activity"><Tiles rows={activity} /></Band>
      <Band title={`Top pages since ${when(OWNER_SINCE)}`} help="pages">
        {traffic ? <Top title="" rows={topRows(traffic.pages, () => true, (g) => g.dimensions.requestHost.replace('.com', '').replace('hbnightflyers', 'hb') + g.dimensions.requestPath, (g) => `https://${g.dimensions.requestHost}${g.dimensions.requestPath}`, 4)} /> : <p className="od-clear">No data</p>}
      </Band>
      <Band title="Limits" help="limits" right={d.recorded ? <em className="od-note">{d.recorded.grace_ends && d.recorded.grace_ends >= new Date().toISOString().slice(0, 10) ? `Supabase resets ${when(d.recorded.grace_ends)}` : `Supabase figures recorded ${when(d.recorded.date)}, not live`}</em> : undefined}>
        <ul className="od-mini">{quiet.map((m) => <li key={m.label}><a href={m.href} {...ext(m.href)}>
          <span>{m.label}</span><strong>{m.used === null ? '-' : m.fmt(m.used)} <small>/ {m.fmt(m.limit)}</small></strong>
          <i><b style={{ width: `${m.used === null ? 0 : Math.min(100, (m.used / m.limit) * 100)}%` }} /></i>
        </a></li>)}</ul>
      </Band>
    </div>
  </div>;
}

const FILTERS: [string, string[] | null, string | null][] = [['All sites', null, null], ...SITES.filter((x) => x.hosts).map((x) => [x.name, x.hosts, x.site] as [string, string[], string])];

const clip = (v: string, n: number) => v.length > n ? `...${v.slice(-(n - 3))}` : v;

function topRows(groups: Group[], keep: (g: Group) => boolean, key: (g: Group) => string, link: (g: Group) => string | null, n = 6) {
  const m = new Map<string, [number, string | null]>();
  for (const g of groups.filter(keep)) { const k = key(g); m.set(k, [(m.get(k)?.[0] ?? 0) + g.count, m.get(k)?.[1] ?? link(g)]); }
  return [...m].sort((a, b) => b[1][0] - a[1][0]).slice(0, n).map(([k, [v, l]]) => [k, v, l] as [string, number, string | null]);
}

function Top({ title, rows, href, help }: { title: string; rows: [string, number, string | null][]; href?: string; help?: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return <section className="od-panel"><header><h2>{title}{help ? <Help term={help} /> : null}</h2>{href ? <a href={href} target="_blank" rel="noreferrer">Open</a> : null}</header>
    {rows.length ? <ul className="od-top">{rows.map(([k, v, link]) => <li key={k}>
      {link ? <a href={link} target="_blank" rel="noreferrer" title={k}><span>{clip(k, 26)}</span><strong>{num(v)}</strong><i style={{ width: `${(v / max) * 100}%` }} /></a>
        : <span className="od-top-flat" title={k}><span>{clip(k, 26)}</span><strong>{num(v)}</strong><i style={{ width: `${(v / max) * 100}%` }} /></span>}
    </li>)}</ul> : <p>No data</p>}
  </section>;
}

function NotConnected({ error }: { error?: string }) {
  return <div className="od-connect"><strong>{error ? 'Cloudflare data unavailable' : 'Cloudflare not connected'}</strong>{error ? <span>{error}</span> : <span>CF_ANALYTICS_TOKEN missing</span>}
    <div><a className="button primary" href={LINK.token} target="_blank" rel="noreferrer">Create token</a><a className="button ghost" href={LINK.secrets} target="_blank" rel="noreferrer">Add secret</a><a className="button ghost" href={LINK.analytics} target="_blank" rel="noreferrer">Open analytics</a></div></div>;
}

function Traffic({ d, site, setSite }: { d: OwnerData; site: number; setSite: (n: number) => void }) {
  if (!d.cloudflare) return <NotConnected />;
  const t = d.cloudflare.traffic;
  if (bad(t)) return <NotConnected error={(t as Err | undefined)?.error} />;
  const [name, hosts, live] = FILTERS[site];
  const keep = (g: Group) => !hosts || hosts.includes(g.dimensions.requestHost);
  const days = byDay(t as Traffic, hosts, 28);
  const top = (groups: Group[], key: (g: Group) => string, link: (g: Group) => string | null) => topRows(groups, keep, key, link);
  return <div className="od-traffic">
    <div className="od-filter">
      <select aria-label="Site" value={site} onChange={(e) => setSite(Number(e.target.value))}>{FILTERS.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select>
      {live ? <a className="od-more" href={live} target="_blank" rel="noreferrer">Open {name}</a> : null}
      <span><strong>{num(visits(days))}</strong> visits · 28 days · owner excluded from {when(OWNER_SINCE)}</span>
    </div>
    <Days days={days} title={`${name} · tap any day`} />
    <div className="od-three">
      <Top title="Top pages" help="pages" href={LINK.analytics} rows={top(t.pages, (g) => (hosts?.length === 1 ? '' : g.dimensions.requestHost.replace('.com', '')) + g.dimensions.requestPath, (g) => `https://${g.dimensions.requestHost}${g.dimensions.requestPath}`)} />
      <Top title="Referrers" help="referrers" rows={top(t.refs, (g) => g.dimensions.refererHost || 'Direct', (g) => g.dimensions.refererHost ? `https://${g.dimensions.refererHost}` : null)} />
      <Top title="Devices" help="devices" rows={top(t.devices, (g) => g.dimensions.deviceType || 'Unknown', () => null)} />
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
    <section className="od-panel"><header><h2>Up now<Help term="up" /></h2></header><ul>{d.checks.map((c) => <li key={c.name}><a href={c.url} target="_blank" rel="noreferrer"><span>{c.name}</span><strong className={c.up ? 'is-ok' : 'is-crit'}>{c.up ? `${c.ms} ms` : `Down ${c.status || ''}`}</strong></a></li>)}</ul></section>
    <section className="od-panel"><header><h2>Errors 7d<Help term="errors" /></h2><a href={LINK.cf} target="_blank" rel="noreferrer">Open</a></header>
      {w ? <ul>{rows.map(([k, [e, n]]) => <li key={k}><a href={LINK.cf} target="_blank" rel="noreferrer"><span>{k}</span><strong className={e ? 'is-warn' : ''}>{num(e)} / {num(n)}</strong></a></li>)}
        {(zones ?? []).map((z) => <li key={z.name}><a href={LINK.analytics} target="_blank" rel="noreferrer"><span>{z.name} 5xx</span><strong className={z.fivexx ? 'is-warn' : ''}>{num(z.fivexx)} / {num(z.requests)}</strong></a></li>)}</ul> : <p>{cf ? 'Unavailable' : 'Cloudflare not connected'}</p>}</section>
    <section className="od-panel"><header><h2>HBNF jobs 24h<Help term="jobs" /></h2><a href={LINK.hbdb} target="_blank" rel="noreferrer">Open</a></header>
      {h ? <ul>{jobs.map((j) => <li key={j.job}><a href={LINK.hbdb} target="_blank" rel="noreferrer"><span>{j.job.replace('hbnf-', '')}</span><strong className={j.failed ? 'is-warn' : 'is-ok'}>{j.failed ? `${j.failed} failed · ${time(j.last_failed!)}` : `${j.runs} ok`}</strong></a></li>)}</ul> : <p>Unavailable</p>}</section>
    <section className="od-panel"><header><h2>Sync and deploys<Help term="sync" /></h2><a href={LINK.pages} target="_blank" rel="noreferrer">Open</a></header><ul>
      <li><a href={LINK.hbtables} target="_blank" rel="noreferrer"><span>League data saved</span><strong>{h?.state_updated ? time(h.state_updated) : '-'}</strong></a></li>
      <li><a href={LINK.glow} target="_blank" rel="noreferrer"><span>Last round ingested</span><strong>{when(h?.last_round)}</strong></a></li>
      <li><a href={LINK.cart} target="_blank" rel="noreferrer"><span>One-off sync</span><strong className={h?.oneoff_error ? 'is-warn' : ''}>{h ? h.oneoff_error ? 'Error' : h.oneoff_active ? 'Live' : 'Idle' : '-'}</strong></a></li>
      <li><a href={LINK.usage} target="_blank" rel="noreferrer"><span>LR database jobs 24h</span><strong className={l?.cron_failed_24h ? 'is-warn' : ''}>{l ? `${l.cron_failed_24h} failed / ${l.cron_runs_24h}` : '-'}</strong></a></li>
      <li><a href={LINK.cf} target="_blank" rel="noreferrer"><span>Site code updated</span><strong>{newest || '-'}</strong></a></li>
      <li><a href={LINK.pages} target="_blank" rel="noreferrer"><span>Local Roots commit</span><strong>{d.lr_commit ? `${d.lr_commit.sha} · ${when(d.lr_commit.on)}` : '-'}</strong></a></li>
      {d.recorded?.grace_ends && d.recorded.grace_ends >= new Date().toISOString().slice(0, 10) ? <li><a href={LINK.usage} target="_blank" rel="noreferrer"><span>Supabase grace ends</span><strong className="is-warn">{when(d.recorded.grace_ends)}</strong></a></li> : null}
    </ul></section>
  </div>;
}

let memo: { at: number; data: OwnerData } | null = null;

export function OwnerDashboard() {
  const [data, setData] = useState<OwnerData | null>(memo?.data ?? null);
  const [view, setView] = useState<'overview' | 'traffic' | 'health' | 'form'>('overview');
  const [site, setSite] = useState(0);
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
      {(['overview', 'traffic', 'health', 'form'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
      <span>{data ? time(data.built_at) : ''}</span>
      <button type="button" disabled={busy} onClick={() => void load(true)}>{busy ? 'Loading' : 'Refresh'}</button>
    </div>
    {error ? <div className="notice error" role="alert">{error}</div> : null}
    {view === 'form' ? <OwnerFormAdmin /> : data ? view === 'overview' ? <Overview d={data} onDrill={(n) => { setSite(n); setView('traffic'); }} /> : view === 'traffic' ? <Traffic d={data} site={site} setSite={setSite} /> : <Health d={data} /> : busy ? <div className="od-connect"><strong>Loading</strong></div> : null}
  </div>;
}
