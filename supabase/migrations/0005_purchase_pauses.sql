-- Purchase Pause: a purchase put on hold for 24 hours, then decided.
create table public.purchase_pauses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  tag text not null check (tag in ('Need', 'Want', 'Impulse')),
  created_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'waiting' check (status in ('waiting', 'skipped', 'saved', 'bought')),
  decided_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index purchase_pauses_user_status on public.purchase_pauses (user_id, status);

create trigger set_updated_at before update on public.purchase_pauses
  for each row execute function public.set_updated_at();

alter table public.purchase_pauses enable row level security;
create policy "own rows" on public.purchase_pauses for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
