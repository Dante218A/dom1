-- save_template keeps/updates the tagline; duplicate_template copies tagline and order.
-- (Applied as save_template_tagline and duplicate_template_tagline.)
create or replace function public.save_template(p_id uuid, p_data jsonb)
returns uuid language plpgsql set search_path = '' as $function$
declare
  v_template uuid := p_id;
  v_stage jsonb;
  v_stage_index int := 0;
  v_stage_id uuid;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p_data->'stages', '[]'::jsonb)) > 100 then raise exception 'too many stages'; end if;

  if v_template is null then
    insert into public.project_templates (title, description, object_type, tagline)
    values (p_data->>'title', nullif(p_data->>'description', ''), nullif(p_data->>'object_type', ''), nullif(p_data->>'tagline', ''))
    returning id into v_template;
  else
    update public.project_templates
       set title = p_data->>'title', description = nullif(p_data->>'description', ''), object_type = nullif(p_data->>'object_type', ''),
           tagline = case when p_data ? 'tagline' then nullif(p_data->>'tagline', '') else tagline end,
           updated_at = now()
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
$function$;

create or replace function public.duplicate_template(p_id uuid)
returns uuid language plpgsql set search_path = '' as $function$
declare
  copy_id uuid;
  source_stage record;
  new_stage_id uuid;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.project_templates (title, description, object_type, tagline, sort_order)
  select left(title || ' (копія)', 160), description, object_type, tagline, sort_order + 1 from public.project_templates where id = p_id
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
$function$;
