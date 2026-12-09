-- Requests from the site: "read" moves them to «Прочитані», delete moves them
-- to the trash first; only from the trash are they removed for good.
alter table public.contact_requests add column if not exists deleted_at timestamptz;
grant update (status, deleted_at) on public.contact_requests to authenticated;
drop policy if exists "staff delete trashed requests" on public.contact_requests;
create policy "staff delete trashed requests" on public.contact_requests
  for delete to authenticated using (public.is_staff() and deleted_at is not null);
grant delete on public.contact_requests to authenticated;
