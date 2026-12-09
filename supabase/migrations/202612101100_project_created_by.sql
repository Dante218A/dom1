-- Who created a project. Set by the database itself from the signed-in user,
-- so it cannot be faked or changed later.
alter table public.client_projects
  add column if not exists created_by uuid references public.client_profiles(id) on delete set null;

-- Until now only the studio administrator could create projects.
update public.client_projects set created_by = (
  select id from public.client_profiles where role = 'admin' order by created_at limit 1
) where created_by is null;

create or replace function public.set_project_creator()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
drop trigger if exists client_projects_creator on public.client_projects;
create trigger client_projects_creator before insert or update on public.client_projects
  for each row execute function public.set_project_creator();
