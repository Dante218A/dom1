-- Clients leave a phone number when they sign up with email; the studio sees
-- it next to the name in the admin client picker.
alter table public.client_profiles
  add column if not exists phone text check (phone is null or char_length(phone) <= 32);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.client_profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'phone', ''), 32), ''),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Where the client is from and a few words about the project, from sign-up.
alter table public.client_profiles
  add column if not exists city text check (city is null or char_length(city) <= 120),
  add column if not exists about text check (about is null or char_length(about) <= 1000);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.client_profiles (id, full_name, phone, city, about, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'phone', ''), 32), ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'city', ''), 120), ''),
    nullif(left(coalesce(new.raw_user_meta_data->>'about', ''), 1000), ''),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
