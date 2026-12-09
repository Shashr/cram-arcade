-- Cram Arcade: account storage in PostgreSQL, on AWS (Aurora Serverless v2) or Supabase.
--
-- AWS: the developer page's "Create the tables on AWS" button runs this file through the Data API.
-- Supabase: run this whole file once in the SQL editor (Dashboard → SQL Editor → New query →
-- paste → Run). Either way it is safe to run again: nothing is dropped and no data is changed.
--
-- What lives here: accounts (profile, plan, streak), each account's synced study data, the
-- email sign-in records, and classes and crews. What stays in Redis: daily AI limits, rate
-- limits, sessions that were ended, and the usage counters.
--
-- Only the server can reach these tables. Row level security is on with no policies, so
-- Supabase's public ("anon") key can read nothing, and the functions below can only be run with
-- the service key. On AWS nothing is reachable from the internet except through the Data API,
-- with the server's own key. Either key is kept in the server's settings, never in a browser.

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
declare item jsonb; kind text; id text; v text; s jsonb; n integer := 0; gentle boolean;
begin
  for item in select * from jsonb_array_elements(p) loop
    kind := item->>'k'; id := item->>'id'; v := item->>'v';
    -- "only": "missing" fills in what isn't there yet and never replaces anything (for synced
    -- data it replaces only an older save). Used to catch up records left behind by the switch.
    gentle := (item->>'only') is not null;
    if id is null or id = '' or v is null then raise exception 'an item needs an id and a value'; end if;
    if kind = 'profile' then
      insert into accounts (sub, profile) values (id, v::jsonb)
      on conflict (sub) do update set profile = excluded.profile, updated_at = now()
        where not gentle or accounts.profile is null;
    elsif kind = 'plan' then
      insert into accounts (sub, plan) values (id, v::jsonb)
      on conflict (sub) do update set plan = excluded.plan, updated_at = now()
        where not gentle or accounts.plan is null;
    elsif kind = 'streak' then
      s := v::jsonb;
      insert into accounts (sub, streak_cur, streak_best, streak_last)
      values (id, coalesce((s->>'cur')::integer, 0), coalesce((s->>'best')::integer, 0), coalesce(s->>'last', ''))
      on conflict (sub) do update set streak_cur = excluded.streak_cur, streak_best = excluded.streak_best,
        streak_last = excluded.streak_last, updated_at = now()
        where not gentle or accounts.streak_last = '';
    elsif kind = 'hide' then
      insert into accounts (sub, board_hidden) values (id, true)
      on conflict (sub) do update set board_hidden = true, updated_at = now() where not gentle;
    elsif kind = 'data' then
      insert into account_data (sub, data) values (id, v::json)
      on conflict (sub) do update set data = excluded.data, saved_at = now()
        where not gentle
           or coalesce((account_data.data::jsonb->>'savedAt')::numeric, 0) < coalesce((excluded.data::jsonb->>'savedAt')::numeric, 0);
    elsif kind = 'emailacct' then
      insert into email_logins (email_hash, record) values (id, v::jsonb)
      on conflict (email_hash) do update set record = excluded.record, updated_at = now() where not gentle;
    elsif kind = 'acctmail' then
      insert into email_index (email_hash, sub) values (id, v)
      on conflict (email_hash) do update set sub = excluded.sub, updated_at = now() where not gentle;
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
language plpgsql as $$
begin
  -- Classes and crews that ran out (a year, or 180 days, without activity) are cleared here.
  delete from group_values v using group_meta m where m.kind = v.kind and m.code = v.code and m.expires_at <= now();
  delete from group_fields f using group_meta m where m.kind = f.kind and m.code = f.code and m.expires_at <= now();
  delete from group_meta where expires_at <= now();
  return (select jsonb_build_object(
    'ok', true,
    'schema', 2,
    'classes', (select count(*) from group_meta where kind = 'class' and (expires_at is null or expires_at > now())),
    'crews', (select count(*) from group_meta where kind = 'crew' and (expires_at is null or expires_at > now())),
    'accounts', (select count(*) from accounts where profile is not null),
    'data', (select count(*) from account_data),
    'email_logins', (select count(*) from email_logins),
    'email_index', (select count(*) from email_index),
    'plans', (select count(*) from accounts where plan is not null),
    'streaks', (select count(*) from accounts where streak_last <> ''),
    'at', now()));
end $$;

-- ---------------------------------------------------------------------------------------
-- Classes and crews. Each is a group with a join code. A group's records are kept as the app
-- writes them: single values (a class's details, its assigned sets and tasks) and lists of
-- named fields (students, progress, history, tickets). The views further down present the
-- people in them as ordinary rows.
-- ---------------------------------------------------------------------------------------
create table if not exists group_meta (
  kind       text not null check (kind in ('class', 'crew')),
  code       text not null,
  expires_at timestamptz,                         -- cleared after this, unless used again first
  created_at timestamptz not null default now(),
  primary key (kind, code)
);
create table if not exists group_values (
  kind text not null, code text not null, part text not null,
  value text not null,
  primary key (kind, code, part)
);
create table if not exists group_fields (
  kind text not null, code text not null, part text not null, field text not null,
  value text not null,
  primary key (kind, code, part, field)
);
create index if not exists group_fields_field_idx on group_fields (field);
alter table group_meta   enable row level security;
alter table group_values enable row level security;
alter table group_fields enable row level security;

-- Everyone in a class or crew, one row each. security_invoker keeps these as private as the tables.
create or replace view class_students with (security_invoker = true) as
  select code as class_code, field as player_id, value::jsonb->>'name' as name, (value::jsonb->>'joined')::numeric as joined_ms
  from group_fields where kind = 'class' and part = 'students';
create or replace view crew_members with (security_invoker = true) as
  select n.code as crew_code, n.field as player_id, n.value::jsonb->>'name' as name, coalesce(t.value::bigint, 0) as tickets, coalesce(w.value::bigint, 0) as wins
  from group_fields n
  left join group_fields t on t.kind = 'crew' and t.code = n.code and t.part = 'total' and t.field = n.field
  left join group_fields w on w.kind = 'crew' and w.code = n.code and w.part = 'wins' and w.field = n.field
  where n.kind = 'crew' and n.part = 'names';

-- One function for every group operation. p: { op, kind, code, part, field, v, n, parts, seconds, values, fields }
create or replace function cram_group(p jsonb) returns jsonb
language plpgsql as $$
declare
  o text := p->>'op'; g_kind text := p->>'kind'; g_code text := p->>'code'; g_part text := p->>'part'; g_field text := p->>'field';
  out jsonb; num bigint; hit boolean; rec record;
begin
  if g_kind not in ('class', 'crew') or coalesce(g_code, '') = '' then raise exception 'a group needs a kind and a code'; end if;
  -- A group past its date is gone, exactly as if it had never been made.
  if exists (select 1 from group_meta where kind = g_kind and code = g_code and expires_at <= now()) then
    delete from group_values where kind = g_kind and code = g_code;
    delete from group_fields where kind = g_kind and code = g_code;
    delete from group_meta where kind = g_kind and code = g_code;
  end if;
  if o in ('set', 'hset', 'hincrby', 'hsetnx', 'import') then
    insert into group_meta (kind, code) values (g_kind, g_code) on conflict do nothing;
  end if;

  if o = 'has' then
    return to_jsonb(exists (select 1 from group_meta where kind = g_kind and code = g_code));
  elsif o = 'get' then
    return (select to_jsonb(value) from group_values where kind = g_kind and code = g_code and part = g_part);
  elsif o = 'set' then
    insert into group_values (kind, code, part, value) values (g_kind, g_code, g_part, p->>'v')
    on conflict (kind, code, part) do update set value = excluded.value;
    return 'true'::jsonb;
  elsif o = 'exists' then
    return to_jsonb(exists (select 1 from group_values where kind = g_kind and code = g_code and part = g_part)
                 or exists (select 1 from group_fields where kind = g_kind and code = g_code and part = g_part));
  elsif o = 'hgetall' then
    return (select coalesce(jsonb_object_agg(field, value), '{}'::jsonb) from group_fields where kind = g_kind and code = g_code and part = g_part);
  elsif o = 'hset' then
    insert into group_fields (kind, code, part, field, value) values (g_kind, g_code, g_part, g_field, p->>'v')
    on conflict (kind, code, part, field) do update set value = excluded.value;
    return 'true'::jsonb;
  elsif o = 'hsetnx' then
    insert into group_fields (kind, code, part, field, value) values (g_kind, g_code, g_part, g_field, p->>'v')
    on conflict do nothing;
    get diagnostics num = row_count;
    return to_jsonb(num);
  elsif o = 'hincrby' then
    insert into group_fields (kind, code, part, field, value) values (g_kind, g_code, g_part, g_field, (p->>'n'))
    on conflict (kind, code, part, field) do update set value = (group_fields.value::bigint + (p->>'n')::bigint)::text
    returning value::bigint into num;
    return to_jsonb(num);
  elsif o = 'hdel' then
    delete from group_fields where kind = g_kind and code = g_code and part = g_part and field = g_field;
    return 'true'::jsonb;
  elsif o = 'del' then
    delete from group_values where kind = g_kind and code = g_code and part in (select jsonb_array_elements_text(p->'parts'));
    delete from group_fields where kind = g_kind and code = g_code and part in (select jsonb_array_elements_text(p->'parts'));
    if not exists (select 1 from group_values where kind = g_kind and code = g_code)
       and not exists (select 1 from group_fields where kind = g_kind and code = g_code) then
      delete from group_meta where kind = g_kind and code = g_code;
    end if;
    return 'true'::jsonb;
  elsif o = 'expire' then
    update group_meta set expires_at = now() + make_interval(secs => (p->>'seconds')::numeric) where kind = g_kind and code = g_code;
    return 'true'::jsonb;
  elsif o = 'import' then
    -- Brings a whole group across from the old store. Never replaces anything already here.
    for rec in select key, value from jsonb_each_text(coalesce(p->'values', '{}'::jsonb)) loop
      insert into group_values (kind, code, part, value) values (g_kind, g_code, rec.key, rec.value) on conflict do nothing;
    end loop;
    for rec in select v.key as part, f.key as field, f.value as value from jsonb_each(coalesce(p->'fields', '{}'::jsonb)) v, jsonb_each_text(v.value) f loop
      insert into group_fields (kind, code, part, field, value) values (g_kind, g_code, rec.part, rec.field, rec.value) on conflict do nothing;
    end loop;
    update group_meta set expires_at = now() + make_interval(secs => (p->>'seconds')::numeric)
      where kind = g_kind and code = g_code and expires_at is null and (p->>'seconds') is not null;
    return 'true'::jsonb;
  end if;
  raise exception 'unknown group operation %', o;
end $$;

-- Only the service key may run these.
do $$
declare f text;
begin
  foreach f in array array['cram_read(text, text)', 'cram_get(jsonb)', 'cram_put(jsonb)', 'cram_del(jsonb)', 'cram_subs(jsonb)', 'cram_board(jsonb)', 'cram_ping(jsonb)', 'cram_group(jsonb)'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on function %s from authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;

-- Tell the API layer about the new functions straight away.
notify pgrst, 'reload schema';
