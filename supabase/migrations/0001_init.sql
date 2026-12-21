-- RE:SET initial schema.
-- Design rules:
--  * Every row belongs to one user (user_id) and is protected by row-level security.
--  * IDs are generated on the device (uuid) so the app works offline and syncs later.
--  * Nothing is hard-deleted: deleted_at is set instead, which also lets sync tell devices about deletions.
--  * updated_at is maintained by a trigger and is what sync compares.

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profile ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  goals text[] not null default '{}',
  bad_day_mode boolean not null default false,
  notification_settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Work module: projects and tasks ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null,
  goal text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create type public.task_status as enum ('pending', 'progress', 'paused', 'done');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  project_id uuid references public.projects (id) on delete set null,
  title text not null,
  status public.task_status not null default 'pending',
  big boolean not null default false,
  essential boolean not null default false,
  estimate_min integer check (estimate_min is null or estimate_min >= 0),
  minimum_version text,
  due_date date,
  worked_sec integer not null default 0 check (worked_sec >= 0),
  missed boolean not null default false,
  parked boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index tasks_user_updated on public.tasks (user_id, updated_at);
create index tasks_user_due on public.tasks (user_id, due_date) where deleted_at is null;

-- Each start/pause span of the work clock, so time reports can be built per day and per project.
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  started_at timestamptz not null,
  seconds integer not null check (seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index time_entries_user_started on public.time_entries (user_id, started_at);

create table public.attendance (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  status text not null check (status in ('office', 'wfh', 'leave', 'half-day')),
  note text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, day)
);

-- ---------- Core: rituals, skipping, money, focus ----------
create table public.skip_reasons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  task_id uuid references public.tasks (id) on delete set null,
  reason text not null check (reason in ('Tired', 'Busy', 'Forgot', 'Other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.daily_resets (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  energy smallint check (energy between 1 and 5),
  win text,
  tomorrow text[] not null default '{}',
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, day)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  category text not null,
  pay text not null check (pay in ('Cash', 'UPI', 'Card')),
  amount numeric(12, 2) not null check (amount >= 0),
  day date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index expenses_user_day on public.expenses (user_id, day);

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  minutes integer not null check (minutes >= 0),
  started_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','projects','tasks','time_entries','attendance','skip_reasons','daily_resets','expenses','focus_sessions']
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- row-level security: a user can only ever see and change their own rows ----------
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['projects','tasks','time_entries','attendance','skip_reasons','daily_resets','expenses','focus_sessions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
