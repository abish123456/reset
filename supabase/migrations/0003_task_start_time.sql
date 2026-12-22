-- A planned start time on tasks, so the Today timeline can place them. 24-hour "HH:MM", local to the user.

alter table public.tasks add column start_time text
  check (start_time is null or start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
