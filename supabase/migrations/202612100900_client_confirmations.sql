-- Studio-only mark "confirmed client". Kept apart from client_profiles, which
-- clients may edit themselves, so a client can never confirm their own account.
create table if not exists public.client_confirmations (
  profile_id uuid primary key references public.client_profiles(id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  confirmed_by uuid references public.client_profiles(id) on delete set null default auth.uid()
);
alter table public.client_confirmations enable row level security;
drop policy if exists "staff manage confirmations" on public.client_confirmations;
create policy "staff manage confirmations" on public.client_confirmations for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
grant select, insert, delete on public.client_confirmations to authenticated;

-- Clients the studio already works with count as confirmed.
insert into public.client_confirmations (profile_id, confirmed_by)
select distinct p.id, null::uuid from public.client_profiles p
where p.role = 'client' and (
  exists (select 1 from public.project_members m where m.user_id = p.id)
  or exists (select 1 from public.client_contacts c where c.profile_id = p.id))
on conflict do nothing;

-- A client the studio added by hand is confirmed as soon as they sign up.
create or replace function public.link_contact(p_contact uuid, p_profile uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_contact public.client_contacts;
begin
  update public.client_contacts set profile_id = p_profile where id = p_contact returning * into v_contact;
  if v_contact.id is null then return; end if;
  update public.client_profiles p set
    phone = coalesce(p.phone, v_contact.phone),
    city = coalesce(p.city, v_contact.city),
    about = coalesce(p.about, v_contact.about),
    full_name = case when coalesce(p.full_name, '') = '' then v_contact.full_name else p.full_name end
  where p.id = p_profile;
  insert into public.project_members (project_id, user_id, member_role)
  select cp.id, p_profile, 'client' from public.client_projects cp where cp.contact_id = p_contact
  on conflict (project_id, user_id) do nothing;
  insert into public.client_confirmations (profile_id, confirmed_by) values (p_profile, v_contact.created_by)
  on conflict (profile_id) do nothing;
end;
$$;
revoke all on function public.link_contact(uuid, uuid) from public, anon, authenticated;
