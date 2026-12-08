-- Site visit counter and sign-in log for the admin dashboard.
-- Visitors and signed-in users can only add rows; nobody reads the tables
-- directly. Staff read aggregated numbers through the two functions below.

create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  path text not null check (char_length(path) between 1 and 300),
  visitor_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_at_idx on public.page_views (created_at);

create table if not exists public.login_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null check (provider in ('password', 'google', 'invite')),
  created_at timestamptz not null default now()
);
create index if not exists login_events_user_idx on public.login_events (user_id, created_at);

alter table public.page_views enable row level security;
alter table public.login_events enable row level security;

drop policy if exists "anyone records a page view" on public.page_views;
create policy "anyone records a page view" on public.page_views
  for insert to anon, authenticated with check (true);

drop policy if exists "users record their own sign-in" on public.login_events;
create policy "users record their own sign-in" on public.login_events
  for insert to authenticated with check (user_id = auth.uid());

grant insert on public.page_views to anon, authenticated;
grant insert on public.login_events to authenticated;

create or replace function public.admin_visit_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  day_start timestamptz := date_trunc('day', now() at time zone 'Europe/Kyiv') at time zone 'Europe/Kyiv';
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return json_build_object(
    'today', (select json_build_object('views', count(*), 'visitors', count(distinct visitor_id))
              from page_views where created_at >= day_start),
    'week', (select json_build_object('views', count(*), 'visitors', count(distinct visitor_id))
             from page_views where created_at >= now() - interval '7 days'),
    'month', (select json_build_object('views', count(*), 'visitors', count(distinct visitor_id))
              from page_views where created_at >= now() - interval '30 days'),
    'total', (select json_build_object('views', count(*), 'visitors', count(distinct visitor_id))
              from page_views),
    'top_pages', (select coalesce(json_agg(t), '[]'::json) from (
                    select path, count(*) as views
                    from page_views
                    where created_at >= now() - interval '30 days'
                    group by path
                    order by views desc
                    limit 10
                  ) t)
  );
end;
$$;

create or replace function public.admin_login_stats()
returns table (email text, logins bigint, last_login timestamptz, last_provider text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select u.email::text,
           count(e.id),
           max(e.created_at),
           (array_agg(e.provider order by e.created_at desc))[1]
    from public.login_events e
    join auth.users u on u.id = e.user_id
    group by u.email
    order by max(e.created_at) desc
    limit 100;
end;
$$;

revoke all on function public.admin_visit_stats() from public, anon;
revoke all on function public.admin_login_stats() from public, anon;
grant execute on function public.admin_visit_stats() to authenticated;
grant execute on function public.admin_login_stats() to authenticated;
