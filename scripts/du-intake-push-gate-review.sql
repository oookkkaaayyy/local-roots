-- REVIEW ONLY: exact live gate plus narrowly scoped intake queue condition.
-- Not an applied migration. Use existing release admission and generate a real migration
-- with Supabase CLI only after approval. No cron change. Roll back to captured prior function.
CREATE OR REPLACE FUNCTION public.du_notify_due()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nowms numeric := extract(epoch from now())*1000; sub jsonb; dg jsonb; us jsonb; ab jsonb; wait int; used int; lvl int; hr int; m timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
begin
  -- Existing private state only; no historical job scan, new cron or new table.
  if exists(
    select 1 from public.du_notify_state s
    where s.key like 'intake_push:%'
      and s.val->>'phase' in ('queued','sending','receipt')
      and s.val->>'due_at' <= to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      and (s.val->>'phase'='receipt' or exists(select 1 from public.du_push_subscriptions where disabled_at is null))
  ) then return true; end if;
  select val into sub from public.du_notify_state where key='sub';
  select val into dg from public.du_notify_state where key='digest';
  if sub is null or dg is null then return true; end if;
  if nowms - coalesce((sub->>'last')::numeric,0) >= 1800000 and exists(select 1 from public.du_dye_recipes where status='new' and created_at > (sub->>'cursor')::timestamptz) then return true; end if;
  wait := (select count(*) from public.du_dye_recipes where status='new') + (select count(*) from public.jobs where status='new');
  if wait < (dg->>'count')::int then return true; end if;
  if wait > 0 and (wait - (dg->>'count')::int >= 5 or nowms - (dg->>'last')::numeric >= 7*86400000) then return true; end if;
  used := (select count(*) from public.du_stencil_gen_log where ok and ip_hash is distinct from 'admin' and created_at >= m);
  lvl := (case when used >= 60 then 1 else 0 end) + (case when used >= 96 then 1 else 0 end) + (case when used >= 120 then 1 else 0 end);
  select val into us from public.du_notify_state where key='usage_'||to_char(m,'YYYY-MM');
  if lvl > coalesce((us->>'level')::int,0) then return true; end if;
  hr := (select count(*) from public.du_stencil_gen_log where ok and ip_hash is distinct from 'admin' and created_at >= now()-interval '1 hour');
  select val into ab from public.du_notify_state where key='abuse';
  if hr >= 15 and nowms - coalesce((ab->>'last')::numeric,0) >= 21600000 then return true; end if;
  return false;
end $function$
;
