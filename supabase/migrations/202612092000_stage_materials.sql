-- Project management, step 3: photos, documents, video links and comments
-- attached to project stages, visible to everyone in the project. Clients
-- may upload and comment too; staff can now comment as well.

-- ---------- Files ----------
alter table public.project_files
  add column if not exists stage_id uuid references public.project_stages(id) on delete set null,
  add column if not exists photo_phase text check (photo_phase is null or photo_phase in ('before', 'progress', 'after')),
  add column if not exists external_url text check (external_url is null or (char_length(external_url) <= 500 and external_url ~ '^https://')),
  add column if not exists caption text check (caption is null or char_length(caption) <= 300);
alter table public.project_files alter column storage_path drop not null;
alter table public.project_files drop constraint if exists project_files_source_check;
alter table public.project_files add constraint project_files_source_check check (storage_path is not null or external_url is not null);
alter table public.project_files drop constraint if exists project_files_category_check;
alter table public.project_files add constraint project_files_category_check check (category in ('photo', 'document', 'video'));
create index if not exists project_files_project_idx on public.project_files (project_id, created_at);
create index if not exists project_files_stage_idx on public.project_files (stage_id);
create index if not exists project_files_uploaded_by_idx on public.project_files (uploaded_by);

-- ---------- Comments ----------
alter table public.project_comments
  add column if not exists stage_id uuid references public.project_stages(id) on delete set null;
create index if not exists project_comments_project_idx on public.project_comments (project_id, created_at);
create index if not exists project_comments_stage_idx on public.project_comments (stage_id);

-- A file or comment may only point at a stage of its own project.
create or replace function public.check_stage_in_project()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.stage_id is not null and not exists (
    select 1 from public.project_stages s where s.id = new.stage_id and s.project_id = new.project_id
  ) then
    raise exception 'stage does not belong to project' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists project_files_stage_check on public.project_files;
create trigger project_files_stage_check before insert or update of stage_id, project_id on public.project_files
  for each row execute function public.check_stage_in_project();
drop trigger if exists project_comments_stage_check on public.project_comments;
create trigger project_comments_stage_check before insert or update of stage_id, project_id on public.project_comments
  for each row execute function public.check_stage_in_project();

-- ---------- Access: table rows ----------
drop policy if exists "members add files" on public.project_files;
create policy "members add files" on public.project_files for insert to authenticated with check (
  public.is_project_member(project_id)
  and uploaded_by = (select auth.uid())
  and (storage_path is null or storage_path like project_id::text || '/%')
);
drop policy if exists "members delete own files" on public.project_files;
create policy "members delete own files" on public.project_files for delete to authenticated using (
  uploaded_by = (select auth.uid()) and public.is_project_member(project_id)
);
drop policy if exists "staff write comments" on public.project_comments;
create policy "staff write comments" on public.project_comments for insert to authenticated with check (
  public.is_staff() and author_id = (select auth.uid())
);
drop policy if exists "authors delete own comments" on public.project_comments;
create policy "authors delete own comments" on public.project_comments for delete to authenticated using (
  author_id = (select auth.uid())
);
grant select, insert, delete on public.project_files to authenticated;
grant select, insert, delete on public.project_comments to authenticated;

-- ---------- Access: stored files ----------
-- Files live under "<project id>/<stage id or general>/<random>-<name>".
create or replace function public.can_upload_project_path(object_name text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_staff() or public.is_project_member(((storage.foldername(object_name))[1])::uuid)
    else false
  end;
$$;

drop policy if exists "members upload project files" on storage.objects;
create policy "members upload project files" on storage.objects for insert to authenticated with check (
  bucket_id = 'client-project-files' and public.can_upload_project_path(name)
);
drop policy if exists "staff read private files" on storage.objects;
create policy "staff read private files" on storage.objects for select to authenticated using (
  bucket_id = 'client-project-files' and public.is_staff()
);
drop policy if exists "owners delete own files" on storage.objects;
create policy "owners delete own files" on storage.objects for delete to authenticated using (
  bucket_id = 'client-project-files' and owner_id = (select auth.uid())::text
);

-- Keep uploads reasonable on the free plan: 25 MB per file, photos and documents only.
update storage.buckets
   set file_size_limit = 26214400,
       allowed_mime_types = array[
         'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
         'application/pdf',
         'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
         'text/plain', 'application/zip', 'image/vnd.dwg', 'application/acad', 'application/octet-stream'
       ]
 where id = 'client-project-files';
