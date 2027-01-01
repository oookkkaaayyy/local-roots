// Owner dashboard: one call when the tab is opened, cached in the database, never polled.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

const TTL_MS = 15 * 60_000;
const MIN_REBUILD_MS = 60_000;
const HBNF_URL = "https://phcpbvuqibyarpfrftgx.supabase.co";
const HBNF_PUBLISHABLE = "sb_publishable_jc_iBS62kG9OeUNVJalpZQ_-BR9ikSC";
const CHECKS = [
  ["HB Night Flyers", "https://hbnightflyers.com/"],
  ["Arcade", "https://arcade.hbnightflyers.com/"],
  ["Cart", "https://control.hbnightflyers.com/"],
  ["Round", "https://round.hbnightflyers.com/"],
  ["Local Roots", "https://localrootsdg.com/"],
  ["D&U domain", "https://dyedandunattached.com/"],
  ["Good Work", "https://goodworkgreatjob.com/"],
];

const timeout = () => AbortSignal.timeout(8000);

async function check([name, url]: string[]) {
  const t = Date.now();
  try {
    const r = await fetch(url, { redirect: "manual", signal: timeout() });
    await r.body?.cancel();
    return { name, url, status: r.status, ms: Date.now() - t, up: r.status < 500 };
  } catch {
    return { name, url, status: 0, ms: Date.now() - t, up: false };
  }
}

async function cloudflare(token: string, account: string) {
  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const gql = async (query: string) => {
    const r = await fetch("https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: auth, body: JSON.stringify({ query }), signal: timeout() });
    const body = await r.json();
    if (!r.ok || body.errors?.length) throw new Error(body.errors?.[0]?.message ?? `graphql ${r.status}`);
    return body.data.viewer;
  };
  const rest = async (path: string) => {
    const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { headers: auth, signal: timeout() });
    const body = await r.json();
    if (!body.success) throw new Error(body.errors?.[0]?.message ?? `api ${r.status}`);
    return body.result;
  };
  const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  // Owner devices are excluded from this date on; breakdowns start here so they show other people only.
  const OWNER_SINCE = "2026-12-04";
  const since = (back: number) => { const d = day(back); return d < OWNER_SINCE ? OWNER_SINCE : d; };
  const part = async <T>(job: () => Promise<T>) => { try { return await job(); } catch (e) { return { error: String((e as Error).message).slice(0, 140) }; } };
  const acct = (inner: string) => `{viewer{accounts(filter:{accountTag:"${account}"}){${inner}}}}`;
  const rum = (alias: string, from: string, dims: string, limit: number) =>
    `${alias}:rumPageloadEventsAdaptiveGroups(limit:${limit},filter:{date_geq:"${from}"},orderBy:[count_DESC]){count sum{visits} dimensions{${dims}}}`;

  const [traffic, workers, deploys, zones] = await Promise.all([
    part(async () => {
      // Daily history is its own request, ordered by date: bundled with the breakdowns, Cloudflare once returned a single capped row (count 100000, 0 visits) and the chart went blank.
      const dayRows = async () => {
        for (let i = 0; i < 3; i++) {
          const rows = (await gql(acct(`days:rumPageloadEventsAdaptiveGroups(limit:1000,filter:{date_geq:"${day(27)}"},orderBy:[date_ASC]){count sum{visits} dimensions{date requestHost}}`))).accounts[0].days as { count: number }[];
          if (rows.length > 3 && rows.every((g) => g.count < 100000)) return rows;
        }
        throw new Error("daily visits unavailable");
      };
      const [days, rest] = await Promise.all([dayRows(), gql(acct([
        rum("pages", since(6), "requestHost requestPath", 200),
        rum("refs", since(6), "requestHost refererHost", 200),
        rum("devices", since(6), "requestHost deviceType", 100),
      ].join(" ")))]);
      return { days, ...rest.accounts[0] };
    }),
    part(async () => (await gql(acct(
      `workers:workersInvocationsAdaptive(limit:1000,filter:{date_geq:"${day(6)}"}){sum{requests errors} dimensions{scriptName date}}
       functions:pagesFunctionsInvocationsAdaptiveGroups(limit:100,filter:{date_geq:"${day(6)}"}){sum{requests errors} dimensions{date}}`))).accounts[0]),
    part(async () => {
      const [pages, scripts] = await Promise.all([rest(`/accounts/${account}/pages/projects/local-roots`), rest(`/accounts/${account}/workers/scripts`)]);
      return {
        pages: pages.latest_deployment ? { on: pages.latest_deployment.created_on, ok: pages.latest_deployment.latest_stage?.status === "success" } : null,
        workers: Object.fromEntries((scripts as { id: string; modified_on: string }[]).map((s) => [s.id, s.modified_on])),
      };
    }),
    part(async () => {
      const list = await rest(`/zones?per_page=20`) as { id: string; name: string }[];
      const out = [];
      for (const z of list) {
        const d = await gql(`{viewer{zones(filter:{zoneTag:"${z.id}"}){httpRequests1dGroups(limit:7,filter:{date_geq:"${day(6)}"}){sum{requests responseStatusMap{edgeResponseStatus requests}}}}}}`);
        let requests = 0, fivexx = 0;
        for (const g of d.zones[0]?.httpRequests1dGroups ?? []) {
          requests += g.sum.requests;
          for (const s of g.sum.responseStatusMap) if (s.edgeResponseStatus >= 500) fivexx += s.requests;
        }
        out.push({ name: z.name, requests, fivexx });
      }
      return out;
    }),
  ]);
  return { traffic, workers, deploys, zones };
}

// Org usage from the Management API usage meters (billing counters, not logs). Runs only on a cache rebuild.
// Needs the USAGE_API_TOKEN secret (read-only usage permission). Any failure hides that row.
const METERS = [
  { id: "logs_queried", label: "Log query 30d", limit: 100, variant: "" },
  { id: "logs_ingested", label: "Log ingest 30d", limit: 1, variant: "" },
  { id: "egress", label: "Egress 30d", limit: 5, variant: "uncached" },
];

async function usage(token: string) {
  const errors: string[] = [];
  const end = new Date(), start = new Date(end.getTime() - 30 * 86_400_000);
  const rows = await Promise.all(METERS.map(async ({ id, label, limit, variant }) => {
    try {
      const query = new URLSearchParams({ start_at: start.toISOString(), end_at: end.toISOString(), ...(variant ? { variants: variant } : {}) });
      const r = await fetch(`https://api.supabase.com/v2/organizations/xmehsvjpfifrybhomipp/usage/meters/${id}?${query}`, { headers: { Authorization: `Bearer ${token}` }, signal: timeout() });
      if (!r.ok) { errors.push(`${id} ${r.status} ${(await r.text()).slice(0, 160)}`); return null; }
      const bytes = (await r.json()).data?.attributes?.summary?.quantity;
      return typeof bytes === "number" ? { label, used: Math.round(bytes / 1e7) / 100, limit, unit: "GB" } : null;
    } catch (e) { errors.push(`${id} ${String((e as Error).message).slice(0, 160)}`); return null; }
  }));
  return { rows: rows.filter((row) => row !== null), errors };
}

async function build(service: ReturnType<typeof createClient>) {
  const started = Date.now();
  const [local, key, notes] = await Promise.all([
    service.rpc("owner_dash_local"),
    service.rpc("owner_dash_hbnf_key"),
    service.from("owner_dash_notes").select("key,value"),
  ]);
  const note = Object.fromEntries((notes.data ?? []).map((n: { key: string; value: unknown }) => [n.key, n.value]));

  const hbnf = (async () => {
    try {
      const r = await fetch(`${HBNF_URL}/rest/v1/rpc/hbnf_owner_dash_v1`, { method: "POST", headers: { apikey: HBNF_PUBLISHABLE, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: key.data }), signal: timeout() });
      return r.ok ? await r.json() : { error: `HBNF database ${r.status}` };
    } catch { return { error: "HBNF database unreachable" }; }
  })();
  const commit = (async () => {
    try {
      const r = await fetch("https://api.github.com/repos/oookkkaaayyy/local-roots/commits/main", { headers: { "User-Agent": "owner-dashboard", Accept: "application/vnd.github+json" }, signal: timeout() });
      if (!r.ok) return null;
      const c = await r.json();
      return { on: c.commit.committer.date, sha: String(c.sha).slice(0, 7) };
    } catch { return null; }
  })();
  const token = Deno.env.get("CF_ANALYTICS_TOKEN")?.trim();
  const cf = token && typeof note.cf_account === "string" ? cloudflare(token, note.cf_account) : Promise.resolve(null);
  const usageToken = Deno.env.get("USAGE_API_TOKEN")?.trim();
  const [h, c, cloud, checks, meters] = await Promise.all([hbnf, commit, cf, Promise.all(CHECKS.map(check)), usageToken ? usage(usageToken) : { rows: [], errors: ["no token"] }]);

  return {
    built_at: new Date().toISOString(),
    build_ms: Date.now() - started,
    local: local.error ? { error: "Local database query failed" } : local.data,
    hbnf: h,
    cloudflare: cloud,
    lr_commit: c,
    checks,
    usage: meters.rows,
    usage_errors: meters.errors,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const authClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { ...options, global: { headers: { Authorization: authorization } } });
  const { data: user, error } = await authClient.auth.getUser();
  if (error || !user.user) return json({ error: "unauthorized" }, 401);
  const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, options);
  const { data: admin } = await service.from("lr_admin_users").select("role").eq("user_id", user.user.id).eq("active", true).eq("role", "admin").maybeSingle();
  if (!admin) return json({ error: "forbidden" }, 403);

  const body = await req.json().catch(() => ({}));
  const { data: cached } = await service.from("owner_dash_cache").select("payload,built_at").eq("id", 1).maybeSingle();
  const age = cached ? Date.now() - Date.parse(cached.built_at) : Infinity;
  if (cached && age < (body.refresh ? MIN_REBUILD_MS : TTL_MS)) return json({ ...cached.payload, cached: true });
  const payload = await build(service);
  await service.from("owner_dash_cache").upsert({ id: 1, payload, built_at: payload.built_at });
  return json({ ...payload, cached: false });
});
