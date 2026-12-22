-- Focus sessions remember which task they were for, and thoughts parked during a
-- session get their own table.

alter table public.focus_sessions
  add column task_id uuid references public.tasks (id) on delete set null;

create table public.parked_thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger set_updated_at before update on public.parked_thoughts
  for each row execute function public.set_updated_at();

alter table public.parked_thoughts enable row level security;
create policy "own rows" on public.parked_thoughts for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
