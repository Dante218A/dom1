-- Project management, step 1: reusable project templates (stages with tasks),
-- the studio team (foremen and specialists, no login), object types and
-- per-stage tasks in client projects.

-- ---------- Team ----------
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  role text check (role is null or char_length(role) <= 80),
  phone text check (phone is null or char_length(phone) <= 32),
  created_at timestamptz not null default now()
);

-- ---------- Templates ----------
create table if not exists public.project_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  description text check (description is null or char_length(description) <= 2000),
  object_type text check (object_type is null or object_type in ('house', 'apartment', 'land', 'commercial', 'office', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.template_stages (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.project_templates(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text check (description is null or char_length(description) <= 1000),
  duration_days int check (duration_days is null or duration_days between 1 and 1000),
  position int not null default 0
);
create index if not exists template_stages_template_idx on public.template_stages (template_id, position);

create table if not exists public.template_tasks (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.template_stages(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  position int not null default 0
);
create index if not exists template_tasks_stage_idx on public.template_tasks (stage_id, position);

-- ---------- Projects: object type, template, stage foreman, tasks ----------
alter table public.client_projects
  add column if not exists object_type text check (object_type is null or object_type in ('house', 'apartment', 'land', 'commercial', 'office', 'other')),
  add column if not exists template_id uuid references public.project_templates(id) on delete set null;
create index if not exists client_projects_template_idx on public.client_projects (template_id);

alter table public.project_stages
  add column if not exists responsible_id uuid references public.team_members(id) on delete set null;
create index if not exists project_stages_responsible_idx on public.project_stages (responsible_id);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.project_stages(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  position int not null default 0,
  done boolean not null default false,
  done_at timestamptz,
  assignee_id uuid references public.team_members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists project_tasks_stage_idx on public.project_tasks (stage_id, position);
create index if not exists project_tasks_assignee_idx on public.project_tasks (assignee_id);

-- ---------- Access ----------
alter table public.team_members enable row level security;
alter table public.project_templates enable row level security;
alter table public.template_stages enable row level security;
alter table public.template_tasks enable row level security;
alter table public.project_tasks enable row level security;

-- Clients see who is responsible for their stages, so signed-in users may read the team.
create policy "signed in read team" on public.team_members for select to authenticated using (true);
create policy "staff manage team" on public.team_members for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage templates" on public.project_templates for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage template stages" on public.template_stages for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage template tasks" on public.template_tasks for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage tasks" on public.project_tasks for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "members read tasks" on public.project_tasks for select to authenticated using (
  exists (select 1 from public.project_stages s where s.id = stage_id and public.is_project_member(s.project_id))
);

grant select, insert, update, delete on public.team_members, public.project_templates,
  public.template_stages, public.template_tasks, public.project_tasks to authenticated;

drop trigger if exists project_templates_touch on public.project_templates;
create trigger project_templates_touch before update on public.project_templates
  for each row execute function public.touch_updated_at();

-- ---------- Functions ----------
-- Saves a whole template in one go: { title, description, object_type,
-- stages: [{ title, description, duration_days, tasks: [title, …] }, …] }.
-- Stage order is the array order. Creates the template when p_id is null.
create or replace function public.save_template(p_id uuid, p_data jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_template uuid := p_id;
  v_stage jsonb;
  v_stage_index int := 0;
  v_stage_id uuid;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p_data->'stages', '[]'::jsonb)) > 100 then raise exception 'too many stages'; end if;

  if v_template is null then
    insert into public.project_templates (title, description, object_type)
    values (p_data->>'title', nullif(p_data->>'description', ''), nullif(p_data->>'object_type', ''))
    returning id into v_template;
  else
    update public.project_templates
       set title = p_data->>'title', description = nullif(p_data->>'description', ''), object_type = nullif(p_data->>'object_type', '')
     where id = v_template;
    if not found then raise exception 'template not found'; end if;
    delete from public.template_stages where template_id = v_template;
  end if;

  for v_stage in select value from jsonb_array_elements(coalesce(p_data->'stages', '[]'::jsonb)) loop
    if jsonb_array_length(coalesce(v_stage->'tasks', '[]'::jsonb)) > 100 then raise exception 'too many tasks'; end if;
    insert into public.template_stages (template_id, title, description, duration_days, position)
    values (v_template, v_stage->>'title', nullif(v_stage->>'description', ''), nullif(v_stage->>'duration_days', '')::int, v_stage_index)
    returning id into v_stage_id;
    insert into public.template_tasks (stage_id, title, position)
    select v_stage_id, t.value, t.ordinality - 1
      from jsonb_array_elements_text(coalesce(v_stage->'tasks', '[]'::jsonb)) with ordinality as t(value, ordinality);
    v_stage_index := v_stage_index + 1;
  end loop;
  return v_template;
end;
$$;

-- Copies a template with all stages and tasks; the copy is named "… (копія)".
create or replace function public.duplicate_template(p_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  copy_id uuid;
  source_stage record;
  new_stage_id uuid;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.project_templates (title, description, object_type)
  select left(title || ' (копія)', 160), description, object_type from public.project_templates where id = p_id
  returning id into copy_id;
  if copy_id is null then raise exception 'template not found'; end if;

  for source_stage in select * from public.template_stages where template_id = p_id order by position loop
    insert into public.template_stages (template_id, title, description, duration_days, position)
    values (copy_id, source_stage.title, source_stage.description, source_stage.duration_days, source_stage.position)
    returning id into new_stage_id;
    insert into public.template_tasks (stage_id, title, position)
    select new_stage_id, title, position from public.template_tasks where stage_id = source_stage.id;
  end loop;
  return copy_id;
end;
$$;

-- Adds a template's stages and tasks to the end of a project. When the
-- project has a start date, stage due dates follow the template durations.
-- The first stage starts "in progress" if the project had no stages yet.
create or replace function public.apply_template(p_project uuid, p_template uuid)
returns int language plpgsql security invoker set search_path = '' as $$
declare
  next_position int;
  had_stages boolean;
  day_cursor date;
  source_stage record;
  new_stage_id uuid;
  added int := 0;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(max(position) + 1, 0), count(*) > 0 into next_position, had_stages
    from public.project_stages where project_id = p_project;
  select start_date into day_cursor from public.client_projects where id = p_project;

  for source_stage in select * from public.template_stages where template_id = p_template order by position loop
    if day_cursor is not null and source_stage.duration_days is not null then
      day_cursor := day_cursor + source_stage.duration_days;
    end if;
    insert into public.project_stages (project_id, title, description, position, status, due_date)
    values (
      p_project, source_stage.title, source_stage.description, next_position + added,
      case when not had_stages and added = 0 then 'in_progress' else 'upcoming' end,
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

revoke all on function public.save_template(uuid, jsonb), public.duplicate_template(uuid), public.apply_template(uuid, uuid) from public, anon;
grant execute on function public.save_template(uuid, jsonb), public.duplicate_template(uuid), public.apply_template(uuid, uuid) to authenticated;
