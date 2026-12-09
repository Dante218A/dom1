-- 1) Trash for projects: a deleted project keeps all its data until it is
--    removed for good. Clients stop seeing it at once (is_project_member is
--    false for trashed projects, which covers stages, files, comments, payments).
alter table public.client_projects add column if not exists deleted_at timestamptz;
create index if not exists client_projects_deleted_idx on public.client_projects (deleted_at) where deleted_at is not null;

create or replace function public.is_project_member(target_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.project_members m
      join public.client_projects p on p.id = m.project_id
     where m.project_id = target_project and m.user_id = auth.uid() and p.deleted_at is null
  );
$$;

drop policy if exists "read assigned projects" on public.client_projects;
create policy "read assigned projects" on public.client_projects for select to authenticated
  using ((public.is_project_member(id) and deleted_at is null) or public.is_staff());

-- 2) Client e-mail on the profile so the studio sees it in the clients list.
alter table public.client_profiles add column if not exists email text check (email is null or char_length(email) <= 320);
update public.client_profiles p set email = u.email from auth.users u where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $function$
begin
  insert into public.client_profiles (id, full_name, phone, city, about, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'phone', ''), 32), ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'city', ''), 120), ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'about', ''), 1000), ''),
    new.email,
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $function$
begin
  update public.client_profiles set email = new.email where id = new.id;
  return new;
end;
$function$;
revoke all on function public.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.sync_profile_email();
