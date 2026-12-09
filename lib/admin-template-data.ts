import { oneOf } from '@/lib/admin-api'
import { OBJECT_TYPES } from '@/lib/project-template'

const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : ''

// Validates a whole template from the editor: title, description, object type and
// the ordered stages with their tasks. Returns the cleaned data or an error text.
export function templateData(body: Record<string, unknown>): { data: Record<string, unknown> } | { error: string } {
  const title = clean(body.title, 160)
  if (!title) return { error: 'Вкажіть назву шаблону.' }
  const description = clean(body.description, 2000)
  const tagline = clean(body.tagline, 120)
  const objectType = body.object_type ? oneOf(body.object_type, OBJECT_TYPES) : ''
  if (objectType === undefined) return { error: 'Некоректний тип об’єкта.' }

  const stages = stagesData(body.stages)
  if ('error' in stages) return stages
  return { data: { title, description, tagline, object_type: objectType, stages: stages.stages } }
}

export interface StageInput { title: string; description: string; duration_days: number | null; tasks: string[] }

// Validates an ordered list of stages with their tasks (template editor and new-project dialog).
export function stagesData(value: unknown): { stages: StageInput[] } | { error: string } {
  if (!Array.isArray(value) || value.length > 100) return { error: 'Забагато етапів (до 100).' }
  const stages: StageInput[] = []
  for (const raw of value as unknown[]) {
    if (!raw || typeof raw !== 'object') return { error: 'Некоректний етап.' }
    const stage = raw as Record<string, unknown>
    const stageTitle = clean(stage.title, 160)
    if (!stageTitle) return { error: 'У кожного етапу має бути назва.' }
    const days = stage.duration_days === null || stage.duration_days === '' || stage.duration_days === undefined ? null : Number(stage.duration_days)
    if (days !== null && (!Number.isInteger(days) || days < 1 || days > 1000)) return { error: `Тривалість етапу «${stageTitle}» — від 1 до 1000 днів.` }
    const tasks = Array.isArray(stage.tasks) ? (stage.tasks as unknown[]).map((task) => clean(task, 200)).filter(Boolean) : []
    if (tasks.length > 100) return { error: `Забагато задач в етапі «${stageTitle}».` }
    stages.push({ title: stageTitle, description: clean(stage.description, 1000), duration_days: days, tasks })
  }
  return { stages }
}
