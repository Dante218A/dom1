-- Structured location, so the studio can sort and find projects by city,
-- district, street and residential complex / cottage town / cooperative.
-- "location" stays as the ready-made one-line address shown everywhere.
alter table public.client_projects
  add column if not exists city text check (city is null or char_length(city) <= 120),
  add column if not exists district text check (district is null or char_length(district) <= 120),
  add column if not exists complex_name text check (complex_name is null or char_length(complex_name) <= 160),
  add column if not exists street text check (street is null or char_length(street) <= 200),
  add column if not exists unit text check (unit is null or char_length(unit) <= 60);

-- Old one-line addresses become the city until someone fills in the details.
update public.client_projects set city = location
where city is null and location is not null and char_length(location) <= 120;

create index if not exists client_projects_city_idx on public.client_projects (lower(city));
create index if not exists client_projects_complex_idx on public.client_projects (lower(complex_name));
