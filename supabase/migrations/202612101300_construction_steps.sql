-- Construction tracking: a fixed list of building steps per project, each with
-- an actual start and finish date. A step can start only after the previous one
-- is finished. Admins and foremen get a notification on every start and finish.
-- Team members (foreman, designer) can be given a login to the control panel.

-- ---------- Admin check ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.client_profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Team logins ----------
alter table public.team_members
  add column if not exists profile_id uuid unique references public.client_profiles(id) on delete set null;

-- Links a team member to a registered account (found by e-mail) and opens the
-- control panel for it. Admins only.
create or replace function public.link_team_account(p_member uuid, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile uuid;
  v_name text;
  v_role text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select id, full_name, role into v_profile, v_name, v_role
    from public.client_profiles where lower(email) = lower(trim(p_email)) limit 1;
  if v_profile is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if exists(select 1 from public.team_members where profile_id = v_profile and id <> p_member) then
    return jsonb_build_object('ok', false, 'reason', 'taken');
  end if;
  update public.team_members set profile_id = v_profile where id = p_member;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_member'); end if;
  if v_role = 'client' then update public.client_profiles set role = 'staff' where id = v_profile; end if;
  return jsonb_build_object('ok', true, 'name', v_name);
end $$;

-- Takes the login away again: the account goes back to an ordinary client account.
create or replace function public.unlink_team_account(p_member uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_profile uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select profile_id into v_profile from public.team_members where id = p_member;
  if v_profile is null then return jsonb_build_object('ok', true); end if;
  if v_profile = auth.uid() then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  update public.team_members set profile_id = null where id = p_member;
  update public.client_profiles set role = 'client' where id = v_profile and role = 'staff';
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.link_team_account(uuid, text) from public, anon;
revoke all on function public.unlink_team_account(uuid) from public, anon;
grant execute on function public.link_team_account(uuid, text) to authenticated;
grant execute on function public.unlink_team_account(uuid) to authenticated;

-- ---------- Construction steps ----------
create table if not exists public.construction_steps (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.client_projects(id) on delete cascade,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 160),
  start_date date,
  end_date date,
  started_by uuid references public.client_profiles(id) on delete set null,
  finished_by uuid references public.client_profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (project_id, position),
  check (end_date is null or (start_date is not null and end_date >= start_date))
);
create index if not exists construction_steps_started_by_idx on public.construction_steps(started_by);
create index if not exists construction_steps_finished_by_idx on public.construction_steps(finished_by);

alter table public.construction_steps enable row level security;
-- Reading only: every change goes through construction_mark(), which keeps the order rules.
create policy "staff read construction" on public.construction_steps
  for select to authenticated using (public.is_staff());
create policy "members read construction" on public.construction_steps
  for select to authenticated using (public.is_project_member(project_id));
revoke insert, update, delete on public.construction_steps from authenticated, anon;
grant select on public.construction_steps to authenticated;

-- ---------- Notifications for the studio ----------
create table if not exists public.staff_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.client_profiles(id) on delete cascade,
  project_id uuid references public.client_projects(id) on delete cascade,
  kind text not null check (char_length(kind) <= 40),
  title text not null check (char_length(title) <= 200),
  body text check (body is null or char_length(body) <= 600),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists staff_notifications_recipient_idx on public.staff_notifications(recipient_id, created_at desc);
create index if not exists staff_notifications_project_idx on public.staff_notifications(project_id);

alter table public.staff_notifications enable row level security;
create policy "read own notifications" on public.staff_notifications
  for select to authenticated using (recipient_id = auth.uid());
create policy "mark own notifications" on public.staff_notifications
  for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy "delete own notifications" on public.staff_notifications
  for delete to authenticated using (recipient_id = auth.uid());
revoke insert, update on public.staff_notifications from authenticated, anon;
grant select, delete on public.staff_notifications to authenticated;
grant update (read_at) on public.staff_notifications to authenticated;

-- Admins and foremen (team members with a login whose role mentions «прораб»).
create or replace function public.construction_recipients()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.client_profiles where role = 'admin'
  union
  select profile_id from public.team_members where profile_id is not null and role ilike '%прораб%';
$$;
revoke all on function public.construction_recipients() from public, anon, authenticated;

-- Creates the standard list of steps for a project (only once).
create or replace function public.construction_init(p_project uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists(select 1 from public.client_projects where id = p_project and deleted_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'no_project');
  end if;
  if exists(select 1 from public.construction_steps where project_id = p_project) then
    return jsonb_build_object('ok', true);
  end if;
  insert into public.construction_steps(project_id, position, title)
  select p_project, ordinality, title from unnest(array[
    'Демонтаж',
    'Монтажні роботи',
    'Штукатурка',
    'Розводка сантехніки',
    'Тепла підлога',
    'Розводка електрики',
    'Вентиляція',
    'Чистова стяжка',
    'Монтаж коробів дверей прихованого монтажу',
    'Малярні роботи',
    'Чистове оздоблення',
    'Укладання плитки',
    'Укладання підлогового покриття',
    'Натяжні стелі',
    'Збирання меблів',
    'Навішування штор'
  ]) with ordinality as t(title, ordinality);
  return jsonb_build_object('ok', true);
end $$;

-- Marks a step: start / finish / undo_start / undo_finish, with the date of the event.
-- Rules: start only after the previous step is finished; finish only after start;
-- a finished step can be reopened only while the next one has not started.
create or replace function public.construction_mark(p_step uuid, p_action text, p_date date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s public.construction_steps;
  prev public.construction_steps;
  nxt public.construction_steps;
  v_project text;
  v_day date := coalesce(p_date, (now() at time zone 'Europe/Kyiv')::date);
  v_title text;
  v_body text;
  v_kind text;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.construction_steps where id = p_step for update;
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'no_step'); end if;
  select * into prev from public.construction_steps
    where project_id = s.project_id and position < s.position order by position desc limit 1;
  select * into nxt from public.construction_steps
    where project_id = s.project_id and position > s.position order by position asc limit 1;
  select title into v_project from public.client_projects where id = s.project_id;

  if p_action = 'start' then
    if s.start_date is not null then return jsonb_build_object('ok', false, 'reason', 'already_started'); end if;
    if prev.id is not null and prev.end_date is null then
      return jsonb_build_object('ok', false, 'reason', 'previous_not_finished', 'previous', prev.title);
    end if;
    if prev.id is not null and v_day < prev.end_date then
      return jsonb_build_object('ok', false, 'reason', 'before_previous', 'previous', prev.title, 'date', prev.end_date);
    end if;
    update public.construction_steps
      set start_date = v_day, started_by = auth.uid(), updated_at = now() where id = s.id;
    v_kind := 'construction_started';
    v_title := 'Почато: ' || s.title;
    v_body := v_project || ' · з ' || to_char(v_day, 'DD.MM.YYYY');

  elsif p_action = 'finish' then
    if s.start_date is null then return jsonb_build_object('ok', false, 'reason', 'not_started'); end if;
    if s.end_date is not null then return jsonb_build_object('ok', false, 'reason', 'already_finished'); end if;
    if v_day < s.start_date then return jsonb_build_object('ok', false, 'reason', 'before_start', 'date', s.start_date); end if;
    update public.construction_steps
      set end_date = v_day, finished_by = auth.uid(), updated_at = now() where id = s.id;
    v_kind := 'construction_finished';
    v_title := 'Завершено: ' || s.title;
    v_body := v_project || ' · ' || to_char(s.start_date, 'DD.MM') || '–' || to_char(v_day, 'DD.MM.YYYY') || '. '
      || case when nxt.id is null then 'Усі етапи будівництва завершено.'
              else 'Можна переходити до етапу «' || nxt.title || '».' end;

  elsif p_action = 'undo_finish' then
    if s.end_date is null then return jsonb_build_object('ok', false, 'reason', 'not_finished'); end if;
    if nxt.id is not null and nxt.start_date is not null then
      return jsonb_build_object('ok', false, 'reason', 'next_started', 'next', nxt.title);
    end if;
    update public.construction_steps
      set end_date = null, finished_by = null, updated_at = now() where id = s.id;
    v_kind := 'construction_reopened';
    v_title := 'Відкрито знову: ' || s.title;
    v_body := v_project || ' · етап знову в роботі.';

  elsif p_action = 'undo_start' then
    if s.start_date is null then return jsonb_build_object('ok', false, 'reason', 'not_started'); end if;
    if s.end_date is not null then return jsonb_build_object('ok', false, 'reason', 'already_finished'); end if;
    update public.construction_steps
      set start_date = null, started_by = null, updated_at = now() where id = s.id;
    return jsonb_build_object('ok', true);

  else
    return jsonb_build_object('ok', false, 'reason', 'bad_action');
  end if;

  insert into public.staff_notifications(recipient_id, project_id, kind, title, body)
  select r, s.project_id, v_kind, v_title, v_body
    from public.construction_recipients() as r
   where r is distinct from auth.uid();

  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.construction_init(uuid) from public, anon;
revoke all on function public.construction_mark(uuid, text, date) from public, anon;
grant execute on function public.construction_init(uuid) to authenticated;
grant execute on function public.construction_mark(uuid, text, date) to authenticated;
