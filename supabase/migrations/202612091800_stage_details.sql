-- Project management, step 2: fuller stages.
-- Start date, completion percent and a "needs changes" status. A stage's
-- percent follows its ticked-off tasks; a completed stage is always 100%.
-- Project progress becomes the average percent of its stages.

alter table public.project_stages
  add column if not exists start_date date,
  add column if not exists progress int not null default 0 check (progress between 0 and 100);

alter table public.project_stages drop constraint if exists project_stages_status_check;
alter table public.project_stages add constraint project_stages_status_check
  check (status in ('upcoming', 'in_progress', 'review', 'needs_changes', 'completed'));
alter table public.project_stages drop constraint if exists project_stages_dates_check;
alter table public.project_stages add constraint project_stages_dates_check
  check (start_date is null or due_date is null or due_date >= start_date);

-- Existing completed stages count as 100%.
update public.project_stages set progress = 100 where status = 'completed' and progress <> 100;

-- A completed stage is 100%.
create or replace function public.stage_complete_progress()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.status = 'completed' then new.progress := 100; end if;
  return new;
end;
$$;

drop trigger if exists project_stages_complete_progress on public.project_stages;
create trigger project_stages_complete_progress
before insert or update of status, progress on public.project_stages
for each row execute function public.stage_complete_progress();

-- A stage with tasks takes its percent from the share of done tasks
-- (unless it is already completed). Stages without tasks keep the manual value.
create or replace function public.sync_stage_progress()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  target uuid := coalesce(new.stage_id, old.stage_id);
  total int;
  finished int;
begin
  select count(*), count(*) filter (where done) into total, finished
    from public.project_tasks where stage_id = target;
  if total > 0 then
    update public.project_stages
       set progress = round(100.0 * finished / total)::int
     where id = target and status <> 'completed';
  end if;
  return null;
end;
$$;

drop trigger if exists project_tasks_sync_progress on public.project_tasks;
create trigger project_tasks_sync_progress
after insert or update of done or delete on public.project_tasks
for each row execute function public.sync_stage_progress();

-- Project progress = average stage percent.
create or replace function public.sync_project_progress()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  target uuid := coalesce(new.project_id, old.project_id);
begin
  update public.client_projects p
     set progress = coalesce((
           select round(avg(case when s.status = 'completed' then 100 else s.progress end))::int
             from public.project_stages s
            where s.project_id = target
         ), 0)
   where p.id = target;
  return null;
end;
$$;

drop trigger if exists project_stages_sync_progress on public.project_stages;
create trigger project_stages_sync_progress
after insert or update of status, progress or delete on public.project_stages
for each row execute function public.sync_project_progress();

-- Recalculate every project once with the new rule.
update public.client_projects p
   set progress = coalesce((
         select round(avg(case when s.status = 'completed' then 100 else s.progress end))::int
           from public.project_stages s where s.project_id = p.id
       ), 0);

-- Templates now fill in each stage's start date as well as its due date.
create or replace function public.apply_template(p_project uuid, p_template uuid)
returns int language plpgsql security invoker set search_path = '' as $$
declare
  next_position int;
  had_stages boolean;
  day_cursor date;
  stage_start date;
  source_stage record;
  new_stage_id uuid;
  added int := 0;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(max(position) + 1, 0), count(*) > 0 into next_position, had_stages
    from public.project_stages where project_id = p_project;
  select start_date into day_cursor from public.client_projects where id = p_project;

  for source_stage in select * from public.template_stages where template_id = p_template order by position loop
    stage_start := day_cursor;
    if day_cursor is not null and source_stage.duration_days is not null then
      day_cursor := day_cursor + source_stage.duration_days;
    end if;
    insert into public.project_stages (project_id, title, description, position, status, start_date, due_date)
    values (
      p_project, source_stage.title, source_stage.description, next_position + added,
      case when not had_stages and added = 0 then 'in_progress' else 'upcoming' end,
      stage_start,
      case when source_stage.duration_days is not null then day_cursor end
    )
    returning id into new_stage_id;
    insert into public.project_tasks (stage_id, title, position)
    select new_stage_id, title, position from public.template_tasks where stage_id = source_stage.id;
    added := added + 1;
  end loop;

  update public.client_projects set template_id = p_template where id = p_project and template_id is null;
  return added;
end;
$$;
