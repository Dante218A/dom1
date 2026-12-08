-- TEST DATA: a sample client project for checking the admin panel and the
-- client cabinet. Not a migration; run it by hand in the SQL Editor.
--
-- Before running: Supabase → Authentication → Users → Add user → Create new
-- user, email test.client@example.com, any password, "Auto Confirm User" on.
-- To remove the test data later, run the block at the bottom of this file.

do $$
declare
  test_client uuid;
  studio_admin uuid;
  new_project uuid;
begin
  select id into test_client from auth.users where lower(email) = 'test.client@example.com';
  if test_client is null then
    raise exception 'Create the user test.client@example.com in Authentication → Users first';
  end if;
  select id into studio_admin from auth.users where lower(email) = 'galgameshgal@gmail.com';

  insert into public.client_profiles (id, full_name, role)
  values (test_client, 'Тестовий Клієнт', 'client')
  on conflict (id) do update set full_name = excluded.full_name;

  insert into public.client_projects
    (title, location, area, project_type, status, progress, total_amount, currency, start_date, target_date)
  values
    ('ТЕСТ · Квартира на Французькому бульварі', 'Одеса', 86, 'Дизайн інтер’єру', 'in_progress', 42, 180000, 'UAH', '2026-11-12', '2027-02-15')
  returning id into new_project;

  insert into public.project_members (project_id, user_id, member_role) values (new_project, test_client, 'client');
  if studio_admin is not null then
    insert into public.project_members (project_id, user_id, member_role) values (new_project, studio_admin, 'manager')
    on conflict do nothing;
  end if;

  insert into public.project_stages (project_id, title, description, position, status, due_date) values
    (new_project, 'Знайомство та технічне завдання', 'Узгодження побажань і задач', 1, 'completed', '2026-11-12'),
    (new_project, 'Обміри та планування', 'Планувальні рішення й зонування', 2, 'completed', '2026-11-20'),
    (new_project, 'Концепція інтер’єру', 'Стиль, матеріали та палітра', 3, 'in_progress', '2026-12-15'),
    (new_project, '3D-візуалізації', 'Фотореалістичні зображення простору', 4, 'upcoming', '2027-01-15'),
    (new_project, 'Робоча документація', 'Креслення для реалізації', 5, 'upcoming', '2027-02-15');

  insert into public.project_payments (project_id, description, amount, currency, status, paid_at) values
    (new_project, 'Аванс · Договір № TEST-001', 72000, 'UAH', 'paid', '2026-11-15'),
    (new_project, 'Оплата за візуалізації', 54000, 'UAH', 'pending', null),
    (new_project, 'Фінальний платіж', 54000, 'UAH', 'pending', null);

  insert into public.project_comments (project_id, author_id, body) values
    (new_project, coalesce(studio_admin, test_client), 'Підготували перші варіанти палітри матеріалів. Чекаємо на ваші враження.'),
    (new_project, test_client, 'Дякую! Хочу трохи більше натурального дерева у вітальні.');
end $$;

-- Remove the test data (uncomment and run):
-- delete from public.client_projects where title like 'ТЕСТ · %';
