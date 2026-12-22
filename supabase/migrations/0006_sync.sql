-- Sync: one row per record, whatever its kind, holding the record as the app stores it.
-- The newest change wins, and every accepted change gets the next number so a device can ask "what is new since N?".
-- The typed tables from earlier migrations are left as they are; the app does not write to them.

create sequence public.sync_seq;

create table public.sync_items (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('task', 'skip', 'focus', 'thought', 'expense', 'pause', 'setting')),
  id text not null check (length(id) between 1 and 200),
  data jsonb check (data is null or pg_column_size(data) < 200000),
  changed_at timestamptz not null,
  deleted boolean not null default false,
  seq bigint not null default nextval('public.sync_seq'),
  primary key (user_id, kind, id)
);
create index sync_items_user_seq on public.sync_items (user_id, seq);

alter table public.sync_items enable row level security;
create policy "own rows" on public.sync_items for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Signed-in people only. No delete: a removed record is kept as a marker so other devices learn about it.
revoke all on public.sync_items from anon, authenticated;
grant select, insert, update on public.sync_items to authenticated;
revoke all on sequence public.sync_seq from anon, authenticated;
grant usage on sequence public.sync_seq to authenticated;

create function public.sync_push(items jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  accepted integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if jsonb_array_length(items) > 500 then
    raise exception 'too many items in one call';
  end if;
  -- One push at a time per person, so their numbers become visible in order and none is skipped by a reader.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  insert into public.sync_items as s (user_id, kind, id, data, changed_at, deleted, seq)
  select auth.uid(), x.kind, x.id, x.data,
         least(x.changed_at, now() + interval '5 minutes'), -- a device clock set far ahead cannot win for ever
         coalesce(x.deleted, false), nextval('public.sync_seq')
  from jsonb_to_recordset(items) as x(kind text, id text, data jsonb, changed_at timestamptz, deleted boolean)
  on conflict (user_id, kind, id) do update
    set data = excluded.data, changed_at = excluded.changed_at, deleted = excluded.deleted, seq = excluded.seq
    where s.changed_at < excluded.changed_at;
  get diagnostics accepted = row_count;
  return accepted;
end $$;

revoke all on function public.sync_push(jsonb) from public, anon;
grant execute on function public.sync_push(jsonb) to authenticated;
