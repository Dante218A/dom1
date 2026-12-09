export const PROJECT_STATUSES = ['planning', 'in_progress', 'review', 'completed', 'paused'] as const
export const STAGE_STATUSES = ['upcoming', 'in_progress', 'review', 'needs_changes', 'completed'] as const
export const CURRENCIES = ['UAH', 'USD', 'EUR'] as const

// Kinds of object a project or template is for. "other" carries its own name in project_type.
export const OBJECT_TYPES = ['house', 'apartment', 'land', 'commercial', 'office', 'other'] as const
export type ObjectType = typeof OBJECT_TYPES[number]
export const objectTypeLabel: Record<ObjectType, string> = {
  house: 'Приватний будинок',
  apartment: 'Квартира',
  land: 'Земельна ділянка',
  commercial: 'Комерційна нерухомість',
  office: 'Офіс',
  other: 'Інше',
}

// Typical stage names offered when building stages (any other name can be typed).
// Grouped roughly in the order the work is done.
// Typical stage names, in the order the work is usually done, split into
// design stages and construction stages.
export const STAGE_NAME_GROUPS = [
  {
    id: 'design',
    label: 'Дизайнерські етапи',
    names: [
      'Знайомство та технічне завдання', 'Обміри та обстеження', 'Планувальне рішення', 'Стильова концепція',
      '3D-візуалізації', 'Робоча документація', 'Комплектація матеріалів', 'Авторський нагляд',
    ],
  },
  {
    id: 'build',
    label: 'Будівельні етапи',
    names: [
      // preparation
      'Огляд об’єкта та кошторис', 'Підготовка та документи', 'Підготовка ділянки', 'Демонтаж',
      // new build
      'Земляні роботи та фундамент', 'Коробка будинку', 'Покрівля', 'Вікна та вхідні двері', 'Утеплення', 'Фасад',
      // rough works
      'Монтаж перегородок і прорізів', 'Електрика: чорновий монтаж', 'Сантехніка: чорновий монтаж',
      'Опалення', 'Вентиляція', 'Кондиціонування', 'Тепла підлога', 'Слабкі струми та інтернет',
      'Штукатурка та стяжка', 'Гідроізоляція',
      // finishing, top to bottom
      'Стелі', 'Натяжні стелі', 'Оздоблення стін', 'Плиткові роботи', 'Фарбування', 'Шпалери', 'Підлогове покриття',
      // final
      'Сантехніка: встановлення приладів', 'Електрика: розетки та світло', 'Двері, плінтуси, фурнітура',
      'Кухня та меблі на замовлення', 'Декор і текстиль', 'Благоустрій ділянки', 'Прибирання та здача', 'Здача об’єкта',
    ],
  },
] as const

export type StageGroupId = typeof STAGE_NAME_GROUPS[number]['id'] | 'other'
export const STAGE_NAME_SUGGESTIONS: string[] = STAGE_NAME_GROUPS.flatMap((group) => [...group.names])

// Which group a stage name belongs to; names outside the lists count as "other".
const groupOf = new Map<string, StageGroupId>(STAGE_NAME_GROUPS.flatMap((g) => g.names.map((n) => [n.toLowerCase(), g.id] as const)))
export function stageGroup(name: string): StageGroupId {
  const key = name.trim().toLowerCase()
  if (!key) return 'other'
  const known = groupOf.get(key)
  if (known) return known
  if (/дизайн|концепц|візуал|креслен|планув|обмір|технічне завдання|комплектац|авторськ|ескіз|стиль|бриф|консультац|проєкт|декор|брендув/i.test(key)) return 'design'
  if (/монтаж|робот|стяжк|штукатур|плитк|фарбув|покрівл|фундамент|демонтаж|утеплен|фасад|електрик|сантехнік|опален|вентиляц|підлог|стел|двер|вікн|меблі|будів|обстеж|кошторис|закупів|дозвіл|погодж|майданч|інженерн|мереж|клінінг|здач|приймання|стояк|перегород|підсил|оздобл|освітлен|пусконалагодж|підготов/i.test(key)) return 'build'
  return 'other'
}
