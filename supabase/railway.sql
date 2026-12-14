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
