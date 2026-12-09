-- Payments table in each project: staff add a payment (amount, date,
-- comment) with an optional receipt file; clients see the list read-only.
alter table public.project_payments
  add column if not exists receipt_name text check (receipt_name is null or char_length(receipt_name) <= 200),
  add column if not exists created_by uuid references public.client_profiles(id) on delete set null;

-- Writes are limited to staff by the existing "staff manage payments" policy.
grant insert, update, delete on public.project_payments to authenticated;

notify pgrst, 'reload schema';
