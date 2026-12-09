-- Adds stages to a project from a list edited in the "new project" dialog
-- (a template the admin changed: stages added, removed or reordered).
-- p_stages: [{title, description, duration_days, tasks: [text]}]. Dates follow
-- the project's start date the same way apply_template does.
create or replace function public.apply_stages(p_project uuid, p_template uuid, p_stages jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_next int;
  v_had boolean;
  v_cursor date;
  v_start date;
  v_days int;
  v_stage jsonb;
  v_stage_id uuid;
  v_added int := 0;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_stages) <> 'array' or jsonb_array_length(p_stages) > 100 then
    raise exception 'invalid stages' using errcode = '22023';
  end if;
  select coalesce(max(position) + 1, 0), count(*) > 0 into v_next, v_had
    from public.project_stages where project_id = p_project;
  select start_date into v_cursor from public.client_projects where id = p_project;

  for v_stage in select value from jsonb_array_elements(p_stages) loop
    v_days := nullif(v_stage->>'duration_days', '')::int;
    v_start := v_cursor;
    if v_cursor is not null and v_days is not null then v_cursor := v_cursor + v_days; end if;
    insert into public.project_stages (project_id, title, description, position, status, start_date, due_date)
    values (
      p_project, left(v_stage->>'title', 160), nullif(left(coalesce(v_stage->>'description', ''), 1000), ''),
      v_next + v_added,
      case when not v_had and v_added = 0 then 'in_progress' else 'upcoming' end,
      v_start,
      case when v_days is not null then v_cursor end
    )
    returning id into v_stage_id;
    insert into public.project_tasks (stage_id, title, position)
    select v_stage_id, left(t.value, 200), t.ordinality - 1
      from jsonb_array_elements_text(coalesce(v_stage->'tasks', '[]'::jsonb)) with ordinality as t(value, ordinality)
     where btrim(t.value) <> '';
    v_added := v_added + 1;
  end loop;

  if p_template is not null then
    update public.client_projects set template_id = p_template where id = p_project and template_id is null;
  end if;
  return v_added;
end;
$$;

grant execute on function public.apply_stages(uuid, uuid, jsonb) to authenticated;
