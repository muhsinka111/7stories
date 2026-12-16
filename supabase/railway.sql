-- Private PostgREST exposes only seven. GoTrue owns its own users table.
create schema if not exists seven;
do $$ begin
 if not exists(select from pg_roles where rolname='seven_api') then
   create role seven_api nologin;
 end if;
end $$;
grant usage on schema seven to seven_api;
create table if not exists seven.profiles (
 id uuid primary key references AUTH_SCHEMA.users(id) on delete cascade,
 email text, full_name text, plan text not null default 'free',
 credits integer not null default 50 check (credits>=0),created_at timestamptz not null default now()
);
create or replace function seven.new_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into seven.profiles(id,email) values(new.id,new.email) on conflict(id) do nothing;
 return new;
end $$;
create or replace trigger seven_new_profile after insert on AUTH_SCHEMA.users for each row execute function seven.new_profile();
insert into seven.profiles(id,email) select id,email from AUTH_SCHEMA.users on conflict(id) do nothing;
create table if not exists seven.stories(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references seven.profiles(id) on delete cascade,
 audience text not null default 'brand',plot_key text not null,title text not null,facts text,tone text,
 category text,asset_mode text default 'text',status text default 'draft',story jsonb not null,
 created_at timestamptz default now(),updated_at timestamptz default now()
);
create or replace function seven.touch_story() returns trigger language plpgsql as $$
begin new.updated_at=now();return new;end $$;
create or replace trigger touch_story before update on seven.stories for each row execute function seven.touch_story();
create table if not exists seven.documents(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references seven.profiles(id) on delete cascade,
 name text not null,content_type text,size_bytes bigint,text_content text,created_at timestamptz default now()
);
create table if not exists seven.characters(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references seven.profiles(id) on delete cascade,
 name text not null,image_url text not null,created_at timestamptz default now()
);
create table if not exists seven.purchases(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references seven.profiles(id) on delete cascade,
 package_key text not null,credits integer not null,amount_usd numeric not null,status text default 'pending',created_at timestamptz default now()
);
create table if not exists seven.waitlist(id uuid primary key default gen_random_uuid(),email text unique not null,created_at timestamptz default now());
create index if not exists stories_owner on seven.stories(user_id,created_at desc);
create index if not exists documents_owner on seven.documents(user_id);
create index if not exists characters_owner on seven.characters(user_id);
grant select,insert,update,delete on seven.stories,seven.documents,seven.characters to seven_api;
grant select,update(credits) on seven.profiles to seven_api;
grant insert on seven.purchases,seven.waitlist to seven_api;
notify pgrst,'reload schema';

-- Limit paid operations across all app replicas.
create table if not exists seven.usage_windows (
 scope text primary key,started_at timestamptz not null, hits integer not null
);
create or replace function seven.allow_request(bucket text, ceiling integer)
returns boolean language sql security definer set search_path='' as $$
 insert into seven.usage_windows as w values(bucket,now(),1)
 on conflict(scope) do update set
 hits=case when w.started_at<now()-interval '1 hour' then 1 else w.hits+1 end,
 started_at=case when w.started_at<now()-interval '1 hour' then now() else w.started_at end
 returning hits<=ceiling;
$$;
revoke all on function seven.allow_request(text,integer) from public;
grant execute on function seven.allow_request(text,integer) to seven_api;

-- One credit = five US cents. Keep fractional credits for cent settlement.
do $$ begin
 if exists(select from information_schema.columns where table_schema='seven' and table_name='profiles' and column_name='credits' and data_type='integer') then
 alter table seven.profiles alter column credits type numeric(14,2);
 end if;
end $$;
create table if not exists seven.renders(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references seven.profiles(id) on delete cascade,
 held integer not null check(held>0), cost integer, task text, payload jsonb, created_at timestamptz default now()
);
create index if not exists renders_owner on seven.renders(owner_id,created_at);
grant select,update(task,payload) on seven.renders to seven_api;
create or replace function seven.reserve_render(uid uuid,amount integer) returns uuid language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 update seven.profiles set credits=credits-amount/5.0 where id=uid and credits>=amount/5.0;
 if not found then return null; end if;
 insert into seven.renders(owner_id,held) values(uid,amount) returning id into rid;
 return rid;
end $$;
create or replace function seven.finish_render(uid uuid,rid uuid,charge integer) returns integer language plpgsql security definer set search_path='' as $$
declare balance integer;
begin
 update seven.renders set cost=charge where id=rid and owner_id=uid and cost is null and charge between 0 and held returning held-charge into balance;
 if found then update seven.profiles set credits=credits+balance/5.0 where id=uid; end if;
 return (select cost from seven.renders where id=rid and owner_id=uid);
end $$;
revoke all on function seven.reserve_render(uuid,integer),seven.finish_render(uuid,uuid,integer) from public;
grant execute on function seven.reserve_render(uuid,integer),seven.finish_render(uuid,uuid,integer) to seven_api;
notify pgrst,'reload schema';

-- Movie bytes are accessed by the authenticated app server only.
create table if not exists seven.movies(
 id uuid primary key references seven.renders(id) on delete cascade,
 media bytea not null, created_at timestamptz default now()
);
alter table seven.movies add column if not exists last_task text;
alter table seven.movies add column if not exists previews jsonb not null default '[]'::jsonb;

alter table seven.purchases add column if not exists checkout_id text;
create unique index if not exists purchases_checkout on seven.purchases(checkout_id);
create index if not exists purchases_history on seven.purchases(user_id, created_at desc);
create table if not exists seven.bookmarks(
 user_id uuid not null references seven.profiles(id) on delete cascade,
 film text not null,
 primary key(user_id,film)
);

create table if not exists seven.verified_emails(
 user_id uuid primary key references seven.profiles(id) on delete cascade,
 email text not null, verified_at timestamptz not null default now()
);
create table if not exists seven.email_challenges(
 user_id uuid primary key references seven.profiles(id) on delete cascade,
 digest text not null, expires_at timestamptz not null, attempts int not null default 0
);
create table if not exists seven.publishers(
 user_id uuid primary key references seven.profiles(id) on delete cascade,
 profile text unique not null
);

-- Private inbox for paid Stripe links, including payments before verification.
create table if not exists seven.stripe_receipts(
 checkout_id text primary key, email_hash text not null, package_key text not null,
 credits integer not null check(credits>0), amount_usd integer not null check(amount_usd>0),
 created_at timestamptz not null default now(), applied_at timestamptz
);
create index if not exists stripe_pending_email on seven.stripe_receipts(email_hash) where applied_at is null;

alter table seven.profiles add column if not exists suspended boolean not null default false;
create table if not exists seven.studio_settings(
 singleton boolean primary key default true check(singleton),
 registrations boolean not null default true, notice text not null default '',
 revision integer not null default 0
);
insert into seven.studio_settings(singleton) values(true) on conflict do nothing;
create table if not exists seven.owner_log(
 id uuid primary key default gen_random_uuid(), actor uuid not null, target uuid,
 created_at timestamptz not null default now(), reason text not null, changes jsonb not null
);
create index if not exists owner_log_time on seven.owner_log(created_at desc);

-- Private OAuth data. The REST role has no access to these tables.
create table if not exists seven.oauth_states (
 digest text primary key, provider text not null, destination text not null,
 expires_at timestamptz not null default now()+interval '10 minutes'
);
create table if not exists seven.social_identities (
 provider text not null, subject text not null, user_id uuid not null references seven.profiles(id) on delete cascade,
 email text not null, primary key(provider,subject), unique(provider,user_id)
);
create table if not exists seven.social_sessions (
 digest text primary key, provider text not null, subject text not null,
 user_id uuid not null references seven.profiles(id) on delete cascade, email text not null,
 ready boolean not null, expires_at timestamptz not null
);
create index if not exists social_session_expiry on seven.social_sessions(expires_at);
create index if not exists oauth_state_expiry on seven.oauth_states(expires_at);

-- Showcase films the owner adds from X links or uploads. Media lives in the Railway bucket.
create table if not exists seven.showcase_films(
 id uuid primary key default gen_random_uuid(),
 slug text unique not null,
 title text not null,
 genre text not null default 'Featured',
 prompt text not null default '',
 description text not null default '',
 collection text,
 source_url text,
 video_key text,
 poster_key text,
 video_url text,
 poster_url text,
 seconds integer not null default 0,
 width integer,
 height integer,
 size_bytes bigint,
 status text not null default 'processing',
 error text,
 published boolean not null default false,
 publish_when_ready boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists showcase_published on seven.showcase_films(published, created_at desc);
alter table seven.showcase_films add column if not exists cut_start numeric not null default 0;
alter table seven.showcase_films add column if not exists cut_seconds numeric;
alter table seven.showcase_films add column if not exists kind text not null default 'full';
alter table seven.showcase_films add column if not exists sort integer not null default 0;
alter table seven.showcase_films add column if not exists media_url text;
create table if not exists seven.showcase_seeded(slug text primary key, created_at timestamptz not null default now());

-- 7Stories redesign: card previews, categories, brand-neutral slugs.
alter table seven.showcase_films add column if not exists preview_key text;
alter table seven.showcase_films add column if not exists thumb_key text;
alter table seven.showcase_films add column if not exists tags text;
update seven.showcase_films f set slug=m.new_slug, updated_at=now()
from (values
  ('introducing-happywan','the-launch-trailer'),
  ('introducing-happywan-short-1','the-launch-trailer-short-1'),
  ('introducing-happywan-short-2','the-launch-trailer-short-2'),
  ('introducing-happywan-short-3','the-launch-trailer-short-3'),
  ('three-two-wan-action-short-1','three-two-one-action-short-1'),
  ('three-two-wan-action-short-2','three-two-one-action-short-2'),
  ('three-two-wan-action-short-3','three-two-one-action-short-3'),
  ('45-seconds-70-references','the-gingerbread-run'),
  ('45-seconds-70-references-short-1','the-gingerbread-run-short-1'),
  ('chamber-wan-short-1','the-chamber-short-1'),
  ('chamber-wan-short-2','the-chamber-short-2'),
  ('chamber-wan-short-3','the-chamber-short-3'),
  ('chamber-wan-short-4','the-chamber-short-4'),
  ('happywan-is-craaaazy','this-is-craaaazy')
) as m(old_slug,new_slug)
where f.slug=m.old_slug and not exists (select 1 from seven.showcase_films x where x.slug=m.new_slug);
insert into seven.showcase_seeded(slug) values
  ('the-launch-trailer'),('the-launch-trailer-short-1'),('the-launch-trailer-short-2'),('the-launch-trailer-short-3'),('three-two-one-action-short-1'),('three-two-one-action-short-2'),('three-two-one-action-short-3'),('the-gingerbread-run'),('the-gingerbread-run-short-1'),('the-chamber-short-1'),('the-chamber-short-2'),('the-chamber-short-3'),('the-chamber-short-4'),('this-is-craaaazy')
on conflict do nothing;

-- Free script & prompt generator: saved prompts and daily usage limits.
create table if not exists seven.saved_prompts(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  title text not null,
  logline text not null default '',
  script text not null default '',
  prompt text not null,
  idea text not null default '',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists saved_prompts_owner on seven.saved_prompts(owner_id, created_at desc);
create or replace function seven.allow_daily(bucket text, ceiling integer)
returns boolean language sql security definer set search_path='' as $$
 insert into seven.usage_windows as w values(bucket,now(),1)
 on conflict(scope) do update set
 hits=case when w.started_at<now()-interval '24 hours' then 1 else w.hits+1 end,
 started_at=case when w.started_at<now()-interval '24 hours' then now() else w.started_at end
 returning hits<=ceiling;
$$;
revoke all on function seven.allow_daily(text,integer) from public;

-- Film projects: up to 6 sessions (parts) of up to 10 minutes each, rendered by the background worker.
create table if not exists seven.projects(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  title text not null,
  logline text not null default '',
  idea text not null default '',
  bible jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_owner on seven.projects(owner_id, updated_at desc);
create table if not exists seven.project_sessions(
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references seven.projects(id) on delete cascade,
  owner_id uuid not null,
  position integer not null check(position between 1 and 6),
  title text not null default '',
  synopsis text not null default '',
  prompt text not null default '',
  duration integer not null check(duration between 2 and 600),
  status text not null default 'draft' check(status in ('draft','queued','starting','rendering','done','failed','blocked')),
  render_id uuid,
  attempts integer not null default 0,
  error text,
  next_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_sessions_project on seven.project_sessions(project_id, position);
create index if not exists project_sessions_work on seven.project_sessions(status, next_at);
