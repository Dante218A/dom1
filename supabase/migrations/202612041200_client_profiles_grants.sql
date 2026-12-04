-- The client portal migration enabled RLS but granted no table privileges,
-- so signed-in users could not read their own profile and /admin could not
-- confirm the admin role. RLS policies still limit which rows each user sees.
-- No privileges are granted to anon.
grant usage on schema public to authenticated;
grant select on public.client_profiles to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_project_member(uuid) to authenticated;
