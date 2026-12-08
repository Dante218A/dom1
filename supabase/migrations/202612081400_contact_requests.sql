-- Requests from the site's consultation and booking forms.
-- Anyone can add a request; only staff can read them or change their status.

create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('consultation', 'booking')),
  name text not null check (char_length(name) between 1 and 100),
  phone text not null check (char_length(phone) between 1 and 40),
  email text check (email is null or char_length(email) <= 254),
  project_type text check (project_type is null or char_length(project_type) <= 100),
  message text check (message is null or char_length(message) <= 3000),
  booking_date date,
  booking_time text check (booking_time is null or char_length(booking_time) <= 10),
  meeting_format text check (meeting_format is null or meeting_format in ('online', 'offline')),
  status text not null default 'new' check (status in ('new', 'done'))
);
create index if not exists contact_requests_created_at_idx on public.contact_requests (created_at desc);

alter table public.contact_requests enable row level security;

drop policy if exists "anyone sends a request" on public.contact_requests;
create policy "anyone sends a request" on public.contact_requests
  for insert to anon, authenticated with check (status = 'new');

drop policy if exists "staff read requests" on public.contact_requests;
create policy "staff read requests" on public.contact_requests
  for select to authenticated using (public.is_staff());

drop policy if exists "staff update requests" on public.contact_requests;
create policy "staff update requests" on public.contact_requests
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

grant insert on public.contact_requests to anon, authenticated;
grant select, update (status) on public.contact_requests to authenticated;
