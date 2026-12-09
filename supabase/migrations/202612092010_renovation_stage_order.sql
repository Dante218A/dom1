-- Renovation template rebuilt in the order work is really done:
-- demolition → walls → rough electrics → rough plumbing → plaster & screed →
-- ceilings → walls finish → flooring → final plumbing → final electrics →
-- doors & trims → cleaning. Ceilings, walls, floor go top to bottom.
-- The new-build template gets the same finishing stages after rough works.
do $$
declare
  v_template uuid;
  v_stage jsonb;
  v_stage_id uuid;
  v_index int := 0;
  v_renovation jsonb := $json$[
    {"title": "Огляд об’єкта та кошторис", "duration_days": 5, "description": "Заміри, перелік робіт і матеріалів, кошторис і графік.",
     "tasks": ["Огляд і заміри", "Перелік робіт і матеріалів", "Кошторис і графік робіт", "Підписання договору"]},
    {"title": "Демонтаж", "duration_days": 7, "description": "Звільняємо приміщення до стін і плит перекриття.",
     "tasks": ["Демонтаж підлогових покриттів", "Демонтаж оздоблення стін і стель", "Демонтаж перегородок і дверей", "Демонтаж старої сантехніки та проводки", "Вивезення будівельного сміття"]},
    {"title": "Монтаж перегородок і прорізів", "duration_days": 10, "description": "Нові стіни та прорізи за планувальним рішенням.",
     "tasks": ["Розмітка за проєктом", "Кладка або гіпсокартонні перегородки", "Дверні прорізи та перемички", "Короби під комунікації"]},
    {"title": "Електрика: чорновий монтаж", "duration_days": 7, "description": "Нова проводка до штукатурки.",
     "tasks": ["Розмітка розеток, вимикачів і світла", "Штроблення", "Прокладання кабелю", "Монтаж щитка й автоматів", "Підрозетники та розподільчі коробки", "Перевірка ліній"]},
    {"title": "Сантехніка: чорновий монтаж", "duration_days": 7, "description": "Розводка води й каналізації до штукатурки.",
     "tasks": ["Розводка водопостачання", "Каналізація", "Інсталяції та бойлер", "Опресування системи"]},
    {"title": "Штукатурка та стяжка", "duration_days": 14, "description": "Рівні стіни й підлога — основа для оздоблення.",
     "tasks": ["Маяки та штукатурка стін", "Стяжка підлоги", "Тепла підлога (за потреби)", "Гідроізоляція мокрих зон"]},
    {"title": "Стелі", "duration_days": 7, "description": "Стелю робимо першою, щоб не забруднити готові стіни. Натяжні стелі монтуються після фарбування стін.",
     "tasks": ["Каркас і гіпсокартон", "Шпаклівка та шліфування стелі", "Фарбування стелі", "Отвори під світильники"]},
    {"title": "Оздоблення стін", "duration_days": 14, "description": "Шпаклівка, плитка, фарба або шпалери.",
     "tasks": ["Шпаклівка та шліфування стін", "Ґрунтування", "Плитка у ванній і санвузлі", "Кухонний фартух", "Фарбування або шпалери"]},
    {"title": "Підлогове покриття", "duration_days": 7, "description": "Укладання фінішної підлоги.",
     "tasks": ["Підготовка основи", "Плитка на підлогу", "Ламінат, паркет або вініл", "Пороги та стики"]},
    {"title": "Сантехніка: встановлення приладів", "duration_days": 3, "description": "Чистова сантехніка після оздоблення.",
     "tasks": ["Унітаз, раковини, змішувачі", "Ванна або душова", "Перевірка на протікання"]},
    {"title": "Електрика: розетки та світло", "duration_days": 3, "description": "Чистова електрика після оздоблення.",
     "tasks": ["Розетки й вимикачі", "Світильники", "Перевірка щитка та всіх ліній"]},
    {"title": "Двері, плінтуси, фурнітура", "duration_days": 5, "description": "Фінальні деталі.",
     "tasks": ["Міжкімнатні двері", "Плінтуси", "Відкоси та фурнітура"]},
    {"title": "Прибирання та здача", "duration_days": 3, "description": "Клінінг, огляд з клієнтом, акт.",
     "tasks": ["Генеральне прибирання", "Огляд з клієнтом", "Усунення зауважень", "Підписання акта"]}
  ]$json$::jsonb;
  v_finishing jsonb := $json$[
    {"title": "Стелі", "duration_days": 10, "description": "Стелю робимо першою, щоб не забруднити готові стіни.",
     "tasks": ["Каркас і гіпсокартон", "Шпаклівка та шліфування стелі", "Фарбування стелі", "Отвори під світильники"]},
    {"title": "Оздоблення стін", "duration_days": 21, "description": "Шпаклівка, плитка, фарба або шпалери.",
     "tasks": ["Шпаклівка та шліфування стін", "Ґрунтування", "Плитка у ванних і санвузлах", "Кухонний фартух", "Фарбування або шпалери"]},
    {"title": "Підлогове покриття", "duration_days": 14, "description": "Укладання фінішної підлоги.",
     "tasks": ["Підготовка основи", "Плитка на підлогу", "Ламінат, паркет або вініл", "Пороги та стики"]},
    {"title": "Чистова сантехніка та електрика", "duration_days": 7, "description": "Прилади, розетки, світло, двері.",
     "tasks": ["Сантехприлади та змішувачі", "Розетки, вимикачі, світильники", "Міжкімнатні двері та плінтуси"]}
  ]$json$::jsonb;
  v_insert_at int;
begin
  -- Renovation: replace all stages.
  select id into v_template from public.project_templates where title = 'Ремонт квартири / приміщення';
  if v_template is not null then
    delete from public.template_stages where template_id = v_template;
    for v_stage in select value from jsonb_array_elements(v_renovation) loop
      insert into public.template_stages (template_id, title, description, duration_days, position)
      values (v_template, v_stage->>'title', v_stage->>'description', (v_stage->>'duration_days')::int, v_index)
      returning id into v_stage_id;
      insert into public.template_tasks (stage_id, title, position)
      select v_stage_id, t.value, t.ordinality - 1
        from jsonb_array_elements_text(v_stage->'tasks') with ordinality as t(value, ordinality);
      v_index := v_index + 1;
    end loop;
  end if;

  -- New build: add finishing stages after rough interior works (once).
  select id into v_template from public.project_templates where title = 'Будівництво будинку з нуля';
  if v_template is not null and not exists (select 1 from public.template_stages where template_id = v_template and title = 'Оздоблення стін') then
    select position + 1 into v_insert_at from public.template_stages where template_id = v_template and title = 'Внутрішні чорнові роботи';
    if v_insert_at is not null then
      update public.template_stages set position = position + jsonb_array_length(v_finishing)
       where template_id = v_template and position >= v_insert_at;
      v_index := v_insert_at;
      for v_stage in select value from jsonb_array_elements(v_finishing) loop
        insert into public.template_stages (template_id, title, description, duration_days, position)
        values (v_template, v_stage->>'title', v_stage->>'description', (v_stage->>'duration_days')::int, v_index)
        returning id into v_stage_id;
        insert into public.template_tasks (stage_id, title, position)
        select v_stage_id, t.value, t.ordinality - 1
          from jsonb_array_elements_text(v_stage->'tasks') with ordinality as t(value, ordinality);
        v_index := v_index + 1;
      end loop;
    end if;
  end if;
end;
$$;
