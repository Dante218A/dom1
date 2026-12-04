create extension if not exists pgcrypto;
create table if not exists public.client_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '',
 role text not null default 'client' check (role in ('client','staff','admin')),
 created_at timestamptz not null default now()
);
create table if not exists public.client_projects (
 id uuid primary key default gen_random_uuid(), title text not null, location text, area numeric(10,2), project_type text,
 status text not null default 'in_progress' check(status in ('planning','in_progress','review','completed','paused')),
 progress integer not null default 0 check(progress between 0 and 100), total_amount numeric(12,2), currency text not null default 'UAH',
 start_date date, target_date date, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.project_members (
 project_id uuid not null references public.client_projects(id) on delete cascade,
 user_id uuid not null references public.client_profiles(id) on delete cascade,
 member_role text not null default 'client' check(member_role in ('client','manager')),
 created_at timestamptz not null default now(), primary key(project_id,user_id)
);
create table if not exists public.project_stages (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.client_projects(id) on delete cascade,
 title text not null, description text, position integer not null default 0,
 status text not null default 'upcoming' check(status in ('upcoming','in_progress','review','completed')),
 due_date date, updated_at timestamptz not null default now()
);
create table if not exists public.project_files (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.client_projects(id) on delete cascade,
 uploaded_by uuid references public.client_profiles(id) on delete set null, file_name text not null,
 storage_path text not null unique, file_type text, file_size bigint, category text not null default 'document', created_at timestamptz not null default now()
);
create table if not exists public.project_comments (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.client_projects(id) on delete cascade,
 author_id uuid not null references public.client_profiles(id) on delete cascade, body text not null check(char_length(body) between 1 and 5000),
 created_at timestamptz not null default now()
);
create table if not exists public.project_payments (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.client_projects(id) on delete cascade,
 description text not null, amount numeric(12,2) not null check(amount>=0), currency text not null default 'UAH',
 status text not null default 'pending' check(status in ('pending','paid','cancelled')), paid_at timestamptz, receipt_path text, created_at timestamptz not null default now()
);
create or replace function public.is_project_member(target_project uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.project_members where project_id=target_project and user_id=auth.uid());
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.client_profiles where id=auth.uid() and role in ('staff','admin'));
$$;
alter table public.client_profiles enable row level security;
alter table public.client_projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_stages enable row level security;
alter table public.project_files enable row level security;
alter table public.project_comments enable row level security;
alter table public.project_payments enable row level security;
create policy "read own profile" on public.client_profiles for select using(id=auth.uid() or public.is_staff());
create policy "update own profile" on public.client_profiles for update using(id=auth.uid()) with check(id=auth.uid() and role='client');
create policy "read assigned projects" on public.client_projects for select using(public.is_project_member(id) or public.is_staff());
create policy "staff manage projects" on public.client_projects for all using(public.is_staff()) with check(public.is_staff());
create policy "read project membership" on public.project_members for select using(user_id=auth.uid() or public.is_staff());
create policy "staff manage membership" on public.project_members for all using(public.is_staff()) with check(public.is_staff());
create policy "members read stages" on public.project_stages for select using(public.is_project_member(project_id) or public.is_staff());
create policy "staff manage stages" on public.project_stages for all using(public.is_staff()) with check(public.is_staff());
create policy "members read files" on public.project_files for select using(public.is_project_member(project_id) or public.is_staff());
create policy "staff manage files" on public.project_files for all using(public.is_staff()) with check(public.is_staff());
create policy "members read comments" on public.project_comments for select using(public.is_project_member(project_id) or public.is_staff());
create policy "members write comments" on public.project_comments for insert with check(public.is_project_member(project_id) and author_id=auth.uid());
create policy "staff delete comments" on public.project_comments for delete using(public.is_staff());
create policy "members read payments" on public.project_payments for select using(public.is_project_member(project_id) or public.is_staff());
create policy "staff manage payments" on public.project_payments for all using(public.is_staff()) with check(public.is_staff());
insert into storage.buckets(id,name,public) values('client-project-files','client-project-files',false) on conflict(id) do nothing;
create policy "members read private project files" on storage.objects for select using(
 bucket_id='client-project-files' and exists(select 1 from public.project_files f where f.storage_path=name and public.is_project_member(f.project_id))
);
create policy "staff upload private files" on storage.objects for insert with check(bucket_id='client-project-files' and public.is_staff());
create policy "staff update private files" on storage.objects for update using(bucket_id='client-project-files' and public.is_staff()) with check(bucket_id='client-project-files' and public.is_staff());
create policy "staff delete private files" on storage.objects for delete using(bucket_id='client-project-files' and public.is_staff());
