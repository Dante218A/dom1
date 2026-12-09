// Stages a new project starts with: the same five steps the site shows in "Етапи роботи".
export const STAGE_TEMPLATE = [
  { title: 'Знайомство, обміри та ТЗ', description: 'Обмірний план і заповнений бриф' },
  { title: 'Планувальне рішення', description: 'Затверджене планування з меблями' },
  { title: 'Стильова концепція', description: 'Мудборди для кожної кімнати' },
  { title: '3D-візуалізація', description: 'Фотореалістичні ракурси всіх приміщень' },
  { title: 'Робоча документація', description: 'Альбом креслень для будівельників' },
]

export const PROJECT_STATUSES = ['planning', 'in_progress', 'review', 'completed', 'paused'] as const
export const STAGE_STATUSES = ['upcoming', 'in_progress', 'review', 'completed'] as const
export const CURRENCIES = ['UAH', 'USD', 'EUR'] as const
