-- Actual start and finish days of a project stage, marked with the
-- «Почати» / «Завершити» buttons. start_date / due_date stay the plan.
alter table public.project_stages
  add column if not exists started_on date,
  add column if not exists finished_on date;

alter table public.project_stages
  drop constraint if exists project_stages_actual_dates_order;
alter table public.project_stages
  add constraint project_stages_actual_dates_order
  check (finished_on is null or started_on is null or finished_on >= started_on);

grant update (started_on, finished_on) on public.project_stages to authenticated;

notify pgrst, 'reload schema';
