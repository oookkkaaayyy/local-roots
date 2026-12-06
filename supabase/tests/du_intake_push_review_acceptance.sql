\set ON_ERROR_STOP on
-- Synthetic, disposable database only. Never run this against a project database.
SELECT current_database() = 'du_intake_review' AS fixture_database \gset
\if :fixture_database
\else
  \echo Refusing to run outside the named isolated fixture database.
  \quit 3
\endif
BEGIN;
CREATE TABLE public.du_notify_state(key text primary key, val jsonb not null, updated_at timestamptz default now());
CREATE TABLE public.du_push_subscriptions(disabled_at timestamptz);
CREATE TABLE public.du_dye_recipes(status text, created_at timestamptz);
CREATE TABLE public.jobs(status text, notification_sent_at timestamptz);
CREATE TABLE public.du_stencil_gen_log(ok boolean, ip_hash text, created_at timestamptz);
CREATE FUNCTION public.du_notify_due() RETURNS boolean LANGUAGE sql STABLE AS 'SELECT false';
REVOKE ALL ON FUNCTION public.du_notify_due() FROM PUBLIC;
\ir ../../scripts/du-intake-push-gate-review.sql
CREATE FUNCTION pg_temp.require(ok boolean, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',label; END IF;
  RAISE NOTICE 'PASS: %',label;
END $$;
SELECT pg_temp.require(
  NOT EXISTS (SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a
    WHERE p.oid='public.du_notify_due()'::regprocedure AND a.grantee=0 AND a.privilege_type='EXECUTE'),
  'replacement preserves restricted function ACL');
INSERT INTO public.du_notify_state(key,val) VALUES
 ('sub',jsonb_build_object('cursor',now(),'last',extract(epoch from now())*1000)),
 ('digest',jsonb_build_object('count',0,'last',extract(epoch from now())*1000)),
 ('abuse',jsonb_build_object('last',extract(epoch from now())*1000));
SELECT pg_temp.require(NOT public.du_notify_due(),'quiet initialized gate');
INSERT INTO public.du_notify_state(key,val) VALUES ('intake-push:synthetic',jsonb_build_object(
 'phase','queued','due_at',to_char((now()-interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'revision','one'));
SELECT pg_temp.require(NOT public.du_notify_due(),'no active push endpoint, no retry');
INSERT INTO public.du_push_subscriptions VALUES (null);
SELECT pg_temp.require(public.du_notify_due(),'due queued alert');
UPDATE public.du_notify_state SET val=jsonb_set(val,'{due_at}',to_jsonb(to_char((now()+interval '1 hour') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))) WHERE key='intake-push:synthetic';
SELECT pg_temp.require(NOT public.du_notify_due(),'future queued alert quiet');
UPDATE public.du_notify_state SET val=jsonb_set(val,'{phase}','"sending"') WHERE key='intake-push:synthetic';
SELECT pg_temp.require(NOT public.du_notify_due(),'unexpired lease quiet');
UPDATE public.du_notify_state SET val=jsonb_set(val,'{due_at}',to_jsonb(to_char((now()-interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))) WHERE key='intake-push:synthetic';
SELECT pg_temp.require(public.du_notify_due(),'expired lease retry');
UPDATE public.du_push_subscriptions SET disabled_at=now();
UPDATE public.du_notify_state SET val=jsonb_set(val,'{phase}','"receipt"') WHERE key='intake-push:synthetic';
SELECT pg_temp.require(public.du_notify_due(),'receipt repair without active endpoint');
UPDATE public.du_notify_state SET val=jsonb_set(val,'{phase}','"sent"') WHERE key='intake-push:synthetic';
SELECT pg_temp.require(NOT public.du_notify_due(),'sent receipt quiet');
UPDATE public.du_notify_state SET key='intakeXpush:synthetic',val=jsonb_set(val,'{phase}','"queued"') WHERE key='intake-push:synthetic';
UPDATE public.du_push_subscriptions SET disabled_at=null;
SELECT pg_temp.require(NOT public.du_notify_due(),'unrelated namespace ignored');
UPDATE public.du_notify_state SET key='intake-push:synthetic',val=jsonb_set(val,'{phase}','"skipped"') WHERE key='intakeXpush:synthetic';
SELECT pg_temp.require(NOT public.du_notify_due(),'skipped alert quiet');
-- Real PostgreSQL stale revision CAS behavior, without any production records.
WITH c AS (UPDATE public.du_notify_state SET val=jsonb_set(val,'{revision}','"two"') WHERE key='intake-push:synthetic' AND val->>'revision'='one' RETURNING key)
SELECT pg_temp.require(count(*)=1,'matching revision claims one row') FROM c;
WITH c AS (UPDATE public.du_notify_state SET val=jsonb_set(val,'{revision}','"three"') WHERE key='intake-push:synthetic' AND val->>'revision'='one' RETURNING key)
SELECT pg_temp.require(count(*)=0,'stale revision cannot overwrite claim') FROM c;
-- Legacy gates remain effective when the new queue is quiet.
UPDATE public.du_notify_state SET val=jsonb_build_object('cursor',now()-interval '1 hour','last',extract(epoch from now()-interval '1 hour')*1000) WHERE key='sub';
INSERT INTO public.du_dye_recipes VALUES ('new',now());
SELECT pg_temp.require(public.du_notify_due(),'legacy saved-design gate');
UPDATE public.du_dye_recipes SET status='handled';
UPDATE public.du_notify_state SET val=jsonb_build_object('count',2,'last',extract(epoch from now())*1000) WHERE key='digest';
SELECT pg_temp.require(public.du_notify_due(),'legacy digest reduction gate');
UPDATE public.du_notify_state SET val=jsonb_build_object('count',1,'last',extract(epoch from now()-interval '8 days')*1000) WHERE key='digest';
INSERT INTO public.jobs VALUES ('new',null);
SELECT pg_temp.require(public.du_notify_due(),'legacy weekly digest gate');
UPDATE public.du_notify_state SET val=jsonb_build_object('count',1,'last',extract(epoch from now())*1000) WHERE key='digest';
INSERT INTO public.du_stencil_gen_log SELECT true,'admin',now() FROM generate_series(1,60);
SELECT pg_temp.require(NOT public.du_notify_due(),'legacy visitor-only quota excludes admin');
INSERT INTO public.du_stencil_gen_log SELECT true,'synthetic-visitor',now() FROM generate_series(1,60);
SELECT pg_temp.require(public.du_notify_due(),'legacy visitor quota threshold gate');
INSERT INTO public.du_notify_state VALUES ('usage_'||to_char(date_trunc('month',now() at time zone 'UTC'),'YYYY-MM'),jsonb_build_object('level',3),now());
UPDATE public.du_notify_state SET val=jsonb_build_object('last',0) WHERE key='abuse';
SELECT pg_temp.require(public.du_notify_due(),'legacy hourly abuse gate');
UPDATE public.du_notify_state SET val=jsonb_build_object('last',extract(epoch from now())*1000) WHERE key='abuse';
SELECT pg_temp.require(NOT public.du_notify_due(),'all prior receipts keep gate quiet');
ROLLBACK;
