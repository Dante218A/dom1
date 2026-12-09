-- A payment can belong to a construction step: the «Хід будівництва»
-- sub-section of «Платежі» totals payments per step.
alter table public.project_payments
  add column if not exists construction_step_id uuid references public.construction_steps(id) on delete set null;
create index if not exists project_payments_construction_step_idx on public.project_payments(construction_step_id);

notify pgrst, 'reload schema';

-- Construction-step payments are internal: clients (project members) never
-- see them; staff see everything.
drop policy if exists "members read payments" on public.project_payments;
create policy "members read payments" on public.project_payments for select
  using (public.is_staff() or (construction_step_id is null and public.is_project_member(project_id)));
