-- Match the app: seven skip reasons (was four) and a flag for tasks finished via their smallest version.

alter table public.skip_reasons drop constraint skip_reasons_reason_check;
alter table public.skip_reasons add constraint skip_reasons_reason_check
  check (reason in ('Tired', 'Busy', 'Forgot', 'Not in the mood', 'Unwell', 'Plans changed', 'Other'));

alter table public.tasks add column done_minimum boolean not null default false;
