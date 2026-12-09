-- Clients the studio adds by hand, before they have an account. Projects can be
-- assigned to such a contact; once a person with the same e-mail signs up (by
-- themselves or through the access link), the contact is linked to the account
-- and the person becomes a member of all its projects automatically.
create table if not exists public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 160),
  email text check (email is null or (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone text check (phone is null or char_length(phone) <= 32),
  city text check (city is null or char_length(city) <= 120),
  about text check (about is null or char_length(about) <= 1000),
  profile_id uuid references public.client_profiles(id) on delete set null,
  invited_at timestamptz,
  created_by uuid references public.client_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists client_contacts_email_key on public.client_contacts (lower(email)) where email is not null;
create index if not exists client_contacts_profile_idx on public.client_contacts (profile_id);

alter table public.client_contacts enable row level security;
drop policy if exists "staff manage contacts" on public.client_contacts;
create policy "staff manage contacts" on public.client_contacts for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.client_contacts to authenticated;

alter table public.client_projects add column if not exists contact_id uuid references public.client_contacts(id) on delete set null;
create index if not exists client_projects_contact_idx on public.client_projects (contact_id);

-- Links a contact to an account and gives the account access to its projects.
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
end;
$$;
revoke all on function public.link_contact(uuid, uuid) from public, anon, authenticated;

-- Staff-only wrapper used by the admin API (e.g. contact added for an e-mail
-- that already has an account).
create or replace function public.staff_link_contact(p_contact uuid, p_profile uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  perform public.link_contact(p_contact, p_profile);
end;
$$;
revoke all on function public.staff_link_contact(uuid, uuid) from public, anon;
grant execute on function public.staff_link_contact(uuid, uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $function$
declare v_contact uuid;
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

  if new.email is not null then
    for v_contact in select id from public.client_contacts where lower(email) = lower(new.email) and profile_id is null loop
      perform public.link_contact(v_contact, new.id);
    end loop;
  end if;
  return new;
end;
$function$;

-- Personal access link: /login?invite=<token> pre-fills the sign-up form.
alter table public.client_contacts add column if not exists invite_token uuid unique;

create or replace function public.invite_info(p_token uuid)
returns table (full_name text, email text, phone text)
language sql stable security definer set search_path = public as $$
  select c.full_name, c.email, c.phone from public.client_contacts c
  where c.invite_token = p_token and c.profile_id is null;
$$;
revoke all on function public.invite_info(uuid) from public;
grant execute on function public.invite_info(uuid) to anon, authenticated;
