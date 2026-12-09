-- Any signed-in client can start a project from the cabinet: pick a studio
-- template or compose the stages, and write their wishes. Such a project waits
-- for the studio: until an admin confirms it, the client sees and edits only
-- the draft (details, stages, wishes); files, photos and comments open after
-- confirmation. Projects created by the studio are confirmed at once.

alter table public.client_projects
  add column if not exists wishes text check (wishes is null or char_length(wishes) <= 4000),
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_by uuid references public.client_profiles(id) on delete set null;

-- Everything that exists today was created by the studio.
alter table public.client_projects disable trigger client_projects_creator;
update public.client_projects set confirmed_at = created_at, confirmed_by = created_by where confirmed_at is null;
alter table public.client_projects enable trigger client_projects_creator;

-- Author, creation time and confirmation are kept by the database itself.
create or replace function public.set_project_creator()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.created_at := now();
    if public.is_staff() then
      new.confirmed_at := now();
      new.confirmed_by := auth.uid();
    else
      new.confirmed_at := null;
      new.confirmed_by := null;
    end if;
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    if not public.is_staff() then
      new.confirmed_at := old.confirmed_at;
      new.confirmed_by := old.confirmed_by;
    elsif new.confirmed_at is distinct from old.confirmed_at then
      new.confirmed_by := case when new.confirmed_at is null then null else auth.uid() end;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.project_is_confirmed(p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.client_projects where id = p_project and confirmed_at is not null and deleted_at is null);
$$;
revoke all on function public.project_is_confirmed(uuid) from public, anon;
grant execute on function public.project_is_confirmed(uuid) to authenticated;

-- Comments, files and uploads need a confirmed project (the studio is not limited).
drop policy if exists "members write comments" on public.project_comments;
create policy "members write comments" on public.project_comments for insert to authenticated
  with check (public.is_project_member(project_id) and public.project_is_confirmed(project_id) and author_id = (select auth.uid()));

drop policy if exists "members add files" on public.project_files;
create policy "members add files" on public.project_files for insert to authenticated
  with check (public.is_project_member(project_id) and public.project_is_confirmed(project_id)
    and uploaded_by = (select auth.uid())
    and (storage_path is null or storage_path like project_id::text || '/%'));

create or replace function public.can_upload_project_path(object_name text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_staff() or (
        public.is_project_member(((storage.foldername(object_name))[1])::uuid)
        and public.project_is_confirmed(((storage.foldername(object_name))[1])::uuid))
    else false
  end;
$$;

-- Clients may look through the studio's templates to start from one.
drop policy if exists "signed in read templates" on public.project_templates;
create policy "signed in read templates" on public.project_templates for select to authenticated using (true);
drop policy if exists "signed in read template stages" on public.template_stages;
create policy "signed in read template stages" on public.template_stages for select to authenticated using (true);
drop policy if exists "signed in read template tasks" on public.template_tasks;
create policy "signed in read template tasks" on public.template_tasks for select to authenticated using (true);
grant select on public.project_templates, public.template_stages, public.template_tasks to authenticated;

-- Writes a client's draft fields and (optionally) replaces its stages.
create or replace function public.client_write_draft(p_project uuid, p jsonb, p_replace_stages boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_stage jsonb;
  v_stage_id uuid;
  v_pos int := 0;
  v_area numeric;
  v_type text := nullif(p->>'object_type', '');
begin
  if v_type is not null and v_type not in ('house', 'apartment', 'land', 'commercial', 'office', 'other') then
    raise exception 'invalid object type' using errcode = '22023';
  end if;
  v_area := nullif(replace(coalesce(p->>'area', ''), ',', '.'), '')::numeric;
  if v_area is not null and (v_area <= 0 or v_area > 100000) then raise exception 'invalid area' using errcode = '22023'; end if;

  update public.client_projects set
    title = left(btrim(p->>'title'), 160),
    object_type = v_type,
    project_type = nullif(left(btrim(coalesce(p->>'project_type', '')), 120), ''),
    area = v_area,
    city = nullif(left(btrim(coalesce(p->>'city', '')), 120), ''),
    district = nullif(left(btrim(coalesce(p->>'district', '')), 120), ''),
    complex_name = nullif(left(btrim(coalesce(p->>'complex_name', '')), 160), ''),
    street = nullif(left(btrim(coalesce(p->>'street', '')), 200), ''),
    unit = nullif(left(btrim(coalesce(p->>'unit', '')), 60), ''),
    wishes = nullif(left(btrim(coalesce(p->>'wishes', '')), 4000), ''),
    template_id = coalesce(nullif(p->>'template_id', '')::uuid, template_id)
  where id = p_project;
  update public.client_projects set location = nullif(left(concat_ws(', ', complex_name, street, unit, district, city), 200), '')
  where id = p_project;

  if p_replace_stages then
    if jsonb_typeof(coalesce(p->'stages', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p->'stages', '[]'::jsonb)) > 60 then
      raise exception 'invalid stages' using errcode = '22023';
    end if;
    delete from public.project_stages where project_id = p_project;
    for v_stage in select value from jsonb_array_elements(coalesce(p->'stages', '[]'::jsonb)) loop
      if btrim(coalesce(v_stage->>'title', '')) = '' then continue; end if;
      insert into public.project_stages (project_id, title, description, position, status)
      values (p_project, left(btrim(v_stage->>'title'), 160), nullif(left(btrim(coalesce(v_stage->>'description', '')), 1000), ''), v_pos, 'upcoming')
      returning id into v_stage_id;
      insert into public.project_tasks (stage_id, title, position)
      select v_stage_id, left(btrim(t.value), 200), t.ordinality - 1
        from jsonb_array_elements_text(coalesce(v_stage->'tasks', '[]'::jsonb)) with ordinality as t(value, ordinality)
       where btrim(t.value) <> '' and t.ordinality <= 60;
      v_pos := v_pos + 1;
    end loop;
  end if;
end;
$$;
revoke all on function public.client_write_draft(uuid, jsonb, boolean) from public, anon, authenticated;

-- A client starts a project. Returns its id.
create or replace function public.client_create_project(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p->>'title', ''))) < 2 then raise exception 'title required' using errcode = '22023'; end if;
  if (select count(*) from public.client_projects cp join public.project_members m on m.project_id = cp.id
      where m.user_id = v_uid and cp.created_by = v_uid and cp.confirmed_at is null and cp.deleted_at is null) >= 5 then
    raise exception 'too many drafts' using errcode = 'P0001', hint = 'too_many_drafts';
  end if;
  insert into public.client_projects (title, status, progress) values (left(btrim(p->>'title'), 160), 'planning', 0) returning id into v_id;
  insert into public.project_members (project_id, user_id, member_role) values (v_id, v_uid, 'client');
  perform public.client_write_draft(v_id, p, true);
  return v_id;
end;
$$;
revoke all on function public.client_create_project(jsonb) from public, anon;
grant execute on function public.client_create_project(jsonb) to authenticated;

-- A client edits their own project while the studio has not confirmed it yet.
create or replace function public.client_update_project(p_project uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.client_projects cp join public.project_members m on m.project_id = cp.id
    where cp.id = p_project and m.user_id = auth.uid() and m.member_role = 'client'
      and cp.confirmed_at is null and cp.deleted_at is null
  ) then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p->>'title', ''))) < 2 then raise exception 'title required' using errcode = '22023'; end if;
  perform public.client_write_draft(p_project, p, p ? 'stages');
end;
$$;
revoke all on function public.client_update_project(uuid, jsonb) from public, anon;
grant execute on function public.client_update_project(uuid, jsonb) to authenticated;

-- A client withdraws a project that is not confirmed yet (it goes to the studio's trash).
create or replace function public.client_withdraw_project(p_project uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.client_projects cp set deleted_at = now()
  where cp.id = p_project and cp.confirmed_at is null and cp.deleted_at is null
    and exists (select 1 from public.project_members m where m.project_id = cp.id and m.user_id = auth.uid() and m.member_role = 'client');
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.client_withdraw_project(uuid) from public, anon;
grant execute on function public.client_withdraw_project(uuid) to authenticated;

create index if not exists client_projects_unconfirmed_idx on public.client_projects (created_at) where confirmed_at is null;
