import { OBJECT_TYPES } from '@/lib/project-template'
import { stagesData } from '@/lib/admin-template-data'
import { UUID_PATTERN } from '@/lib/admin-api'

const str = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : ''

// Cleans what a client sends for their own project draft.
export function clientDraft(body: Record<string, unknown>, withStages: boolean): { draft: Record<string, unknown> } | { error: string } {
  const title = str(body.title, 160)
  if (title.length < 2) return { error: 'Вкажіть назву проєкту.' }
  const objectType = str(body.object_type, 20)
  if (objectType && !(OBJECT_TYPES as readonly string[]).includes(objectType)) return { error: 'Оберіть тип об’єкта.' }
  const area = str(body.area, 12).replace(',', '.')
  if (area && (!/^\d+(\.\d+)?$/.test(area) || Number(area) <= 0 || Number(area) > 100000)) return { error: 'Площа — число, наприклад 64.' }
  const templateId = str(body.template_id, 40)
  if (templateId && !UUID_PATTERN.test(templateId)) return { error: 'Некоректний шаблон.' }

  const draft: Record<string, unknown> = {
    title,
    object_type: objectType,
    project_type: objectType === 'other' ? str(body.project_type, 120) : '',
    area,
    city: str(body.city, 120),
    district: str(body.district, 120),
    complex_name: str(body.complex_name, 160),
    street: str(body.street, 200),
    unit: str(body.unit, 60),
    wishes: str(body.wishes, 4000),
    template_id: templateId,
  }
  if (withStages) {
    const parsed = stagesData(body.stages ?? [])
    if ('error' in parsed) return { error: parsed.error }
    if (parsed.stages.length > 60) return { error: 'Забагато етапів (до 60).' }
    draft.stages = parsed.stages
  }
  return { draft }
}
