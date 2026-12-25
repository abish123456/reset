-- Lets a signed-in person delete their own account.
-- Every table of theirs points at auth.users with "on delete cascade", so their rows go with it.
-- It runs as its owner because people may not touch auth.users themselves, and it takes no
-- arguments, so the only account anyone can remove with it is the one they are signed in to.

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
