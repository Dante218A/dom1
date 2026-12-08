-- Self sign-up for clients: every new auth user gets a client profile, so a
-- visitor who signs in with Google lands in their own cabinet. The role is
-- always 'client' here; staff and admin roles are still granted by hand.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.client_profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Existing users without a profile become clients too.
insert into public.client_profiles (id, full_name, role)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), 'client'
from auth.users u
left join public.client_profiles p on p.id = u.id
where p.id is null;

-- Clients read their projects through the existing RLS policies.
grant select on public.client_projects, public.project_members, public.project_stages,
  public.project_files, public.project_comments, public.project_payments to authenticated;
grant insert on public.project_comments to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
