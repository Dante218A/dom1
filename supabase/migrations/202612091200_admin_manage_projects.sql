-- Lets staff create and edit client projects, their stages and members from /admin.
-- The "staff manage …" RLS policies from the client portal migration already
-- limit these writes to staff and admins; until now the table privileges were missing.

grant insert, update, delete on public.client_projects to authenticated;
grant insert, update, delete on public.project_stages to authenticated;
grant insert, update, delete on public.project_members to authenticated;

-- Stages and members are always looked up by project.
create index if not exists project_stages_project_id_idx on public.project_stages (project_id, position);
create index if not exists project_members_user_id_idx on public.project_members (user_id);

-- Keep project progress in step with its stages: the share of completed stages.
-- Runs with the caller's rights, so RLS still applies to the project update.
create or replace function public.sync_project_progress()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target uuid := coalesce(new.project_id, old.project_id);
begin
  update public.client_projects p
     set progress = coalesce((
           select round(100.0 * count(*) filter (where s.status = 'completed') / nullif(count(*), 0))::int
             from public.project_stages s
            where s.project_id = target
         ), 0),
         updated_at = now()
   where p.id = target;
  return null;
end;
$$;

drop trigger if exists project_stages_sync_progress on public.project_stages;
create trigger project_stages_sync_progress
after insert or update of status or delete on public.project_stages
for each row execute function public.sync_project_progress();

-- Stamp edits so the newest change is visible.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists client_projects_touch on public.client_projects;
create trigger client_projects_touch before update on public.client_projects
for each row execute function public.touch_updated_at();

drop trigger if exists project_stages_touch on public.project_stages;
create trigger project_stages_touch before update on public.project_stages
for each row execute function public.touch_updated_at();
