-- Cram Arcade: account storage on Supabase (Postgres).
--
-- Run this whole file once in the Supabase SQL editor (Dashboard → SQL Editor → New query →
-- paste → Run). It is safe to run again: nothing is dropped and no data is changed.
--
-- What lives here: accounts (profile, plan, streak), each account's synced study data, and
-- the email sign-in records. What stays in Redis: daily AI limits, rate limits, sessions that
-- were ended, classes, crews and the usage counters.
--
-- Only the server can reach these tables. Row level security is on with no policies, so the
-- public ("anon") key can read nothing, and the functions below can only be run with the
-- service key, which is kept in the server's settings and never sent to a browser.

create table if not exists accounts (
  sub          text primary key,                 -- the account id (from Google, Microsoft, or made at sign-up)
  profile      jsonb,                            -- name, email, picture, provider; null until the first sign-in is saved
  name         text generated always as (profile->>'name') stored,
  email        text generated always as (lower(profile->>'email')) stored,
  provider     text generated always as (profile->>'provider') stored,
  plan         jsonb,                            -- { plan, by, at } when a developer has set one; null means Free
  streak_cur   integer not null default 0,
  streak_best  integer not null default 0,
  streak_last  text    not null default '',      -- the last day counted, YYYY-MM-DD in Toronto time
  board_hidden boolean not null default false,   -- asked not to be shown on the streak leaderboard
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists accounts_email_idx on accounts (email);
create index if not exists accounts_streak_idx on accounts (streak_last) where streak_last <> '';

-- Everything an account syncs between devices: study sets, progress, results, settings.
-- Kept as json (not jsonb) so it comes back exactly as it was saved, key order included.
create table if not exists account_data (
  sub      text primary key,
  data     json not null,
  saved_at timestamptz not null default now()
);

-- (An early copy of this file made the column jsonb. This puts it right; it does nothing otherwise.)
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'account_data' and column_name = 'data' and data_type = 'jsonb') then
    alter table account_data alter column data type json using data::json;
  end if;
end $$;

-- Email-and-password sign-in. The key is a SHA-256 hash of the address; the record holds the
-- account id and salted scrypt hashes of the password and recovery code, never the password.
create table if not exists email_logins (
  email_hash text primary key,
  record     jsonb not null,
  sub        text generated always as (record->>'sub') stored,
  updated_at timestamptz not null default now()
);
create index if not exists email_logins_sub_idx on email_logins (sub);

-- Which account last signed in with an address (hashed), so a developer can find it by email.
create table if not exists email_index (
  email_hash text primary key,
  sub        text not null,
  updated_at timestamptz not null default now()
);
create index if not exists email_index_sub_idx on email_index (sub);

alter table accounts     enable row level security;
alter table account_data enable row level security;
alter table email_logins enable row level security;
alter table email_index  enable row level security;

-- ---------------------------------------------------------------------------------------
-- The server reads and writes through these functions only. Each item names a kind
-- ("profile", "data", "plan", "streak", "hide", "emailacct", "acctmail") and an id (the
-- account id, or the email hash for the last two). Values travel as text, as the app
-- stores them.
-- ---------------------------------------------------------------------------------------

create or replace function cram_read(kind text, id text) returns text
language plpgsql stable as $$
declare out text;
begin
  if kind = 'profile' then select profile::text into out from accounts where sub = id;
  elsif kind = 'plan' then select plan::text into out from accounts where sub = id;
  elsif kind = 'streak' then
    select case when streak_last = '' and streak_cur = 0 and streak_best = 0 then null
                else jsonb_build_object('cur', streak_cur, 'best', streak_best, 'last', streak_last)::text end
      into out from accounts where sub = id;
  elsif kind = 'hide' then select case when board_hidden then '1' end into out from accounts where sub = id;
  elsif kind = 'data' then select data::text into out from account_data where sub = id;
  elsif kind = 'emailacct' then select record::text into out from email_logins where email_hash = id;
  elsif kind = 'acctmail' then select e.sub into out from email_index e where email_hash = id;
  else raise exception 'unknown kind %', kind;
  end if;
  return out;
end $$;

-- p: [{ "k": kind, "id": id }, …]  →  [text or null, …] in the same order
create or replace function cram_get(p jsonb) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(to_jsonb(cram_read(item->>'k', item->>'id')) order by n), '[]'::jsonb)
  from jsonb_array_elements(p) with ordinality as t(item, n);
$$;

-- p: [{ "k": kind, "id": id, "v": text }, …]  →  how many were written
create or replace function cram_put(p jsonb) returns jsonb
language plpgsql as $$
declare item jsonb; kind text; id text; v text; s jsonb; n integer := 0;
begin
  for item in select * from jsonb_array_elements(p) loop
    kind := item->>'k'; id := item->>'id'; v := item->>'v';
    if id is null or id = '' or v is null then raise exception 'an item needs an id and a value'; end if;
    if kind = 'profile' then
      insert into accounts (sub, profile) values (id, v::jsonb)
      on conflict (sub) do update set profile = excluded.profile, updated_at = now();
    elsif kind = 'plan' then
      insert into accounts (sub, plan) values (id, v::jsonb)
      on conflict (sub) do update set plan = excluded.plan, updated_at = now();
    elsif kind = 'streak' then
      s := v::jsonb;
      insert into accounts (sub, streak_cur, streak_best, streak_last)
      values (id, coalesce((s->>'cur')::integer, 0), coalesce((s->>'best')::integer, 0), coalesce(s->>'last', ''))
      on conflict (sub) do update set streak_cur = excluded.streak_cur, streak_best = excluded.streak_best,
        streak_last = excluded.streak_last, updated_at = now();
    elsif kind = 'hide' then
      insert into accounts (sub, board_hidden) values (id, true)
      on conflict (sub) do update set board_hidden = true, updated_at = now();
    elsif kind = 'data' then
      insert into account_data (sub, data) values (id, v::json)
      on conflict (sub) do update set data = excluded.data, saved_at = now();
    elsif kind = 'emailacct' then
      insert into email_logins (email_hash, record) values (id, v::jsonb)
      on conflict (email_hash) do update set record = excluded.record, updated_at = now();
    elsif kind = 'acctmail' then
      insert into email_index (email_hash, sub) values (id, v)
      on conflict (email_hash) do update set sub = excluded.sub, updated_at = now();
    else raise exception 'unknown kind %', kind;
    end if;
    n := n + 1;
  end loop;
  return to_jsonb(n);
end $$;

-- p: [{ "k": kind, "id": id }, …]. Removing a profile removes the whole account: its row
-- (plan and streak with it) and its synced data.
create or replace function cram_del(p jsonb) returns jsonb
language plpgsql as $$
declare item jsonb; kind text; id text;
begin
  for item in select * from jsonb_array_elements(p) loop
    kind := item->>'k'; id := item->>'id';
    if kind = 'profile' then
      delete from account_data where sub = id;
      delete from accounts where sub = id;
    elsif kind = 'plan' then update accounts set plan = null, updated_at = now() where sub = id;
    elsif kind = 'streak' then update accounts set streak_cur = 0, streak_best = 0, streak_last = '', updated_at = now() where sub = id;
    elsif kind = 'hide' then update accounts set board_hidden = false, updated_at = now() where sub = id;
    elsif kind = 'data' then delete from account_data where sub = id;
    elsif kind = 'emailacct' then delete from email_logins where email_hash = id;
    elsif kind = 'acctmail' then delete from email_index where email_hash = id;
    else raise exception 'unknown kind %', kind;
    end if;
  end loop;
  return 'true'::jsonb;
end $$;

-- Account ids that have a profile, oldest first. p: { "cap": 20000 }
create or replace function cram_subs(p jsonb) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(sub), '[]'::jsonb)
  from (select sub from accounts where profile is not null order by created_at, sub
        limit coalesce((p->>'cap')::integer, 20000)) t;
$$;

-- The streak leaderboard's raw rows: { account id: "current|last day|best" } for everyone
-- who has a streak and hasn't hidden themselves.
create or replace function cram_board(p jsonb) returns jsonb
language sql stable as $$
  select coalesce(jsonb_object_agg(sub, streak_cur || '|' || streak_last || '|' || streak_best), '{}'::jsonb)
  from accounts where streak_last <> '' and not board_hidden;
$$;

-- A cheap question to ask once a day (which also keeps a free project from pausing), and
-- the counts the developer page shows.
create or replace function cram_ping(p jsonb) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'ok', true,
    'accounts', (select count(*) from accounts where profile is not null),
    'data', (select count(*) from account_data),
    'email_logins', (select count(*) from email_logins),
    'email_index', (select count(*) from email_index),
    'plans', (select count(*) from accounts where plan is not null),
    'streaks', (select count(*) from accounts where streak_last <> ''),
    'at', now());
$$;

-- Only the service key may run these.
do $$
declare f text;
begin
  foreach f in array array['cram_read(text, text)', 'cram_get(jsonb)', 'cram_put(jsonb)', 'cram_del(jsonb)', 'cram_subs(jsonb)', 'cram_board(jsonb)', 'cram_ping(jsonb)'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on function %s from authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;

-- Tell the API layer about the new functions straight away.
notify pgrst, 'reload schema';
