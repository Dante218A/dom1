import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, rpc, UUID_PATTERN } from '@/lib/admin-api'
import { projectFields } from '@/lib/admin-project-fields'
import { stagesData, type StageInput } from '@/lib/admin-template-data'

// Creates a project, optionally assigns a client and copies a template's stages and tasks.
export async function POST(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  if (!body) return fail('Некоректний запит.', 400)

  const fields = projectFields(body, true)
  if (!fields) return fail('Вкажіть назву проєкту та перевірте поля.', 400)

  const clientId = typeof body.clientId === 'string' && body.clientId ? body.clientId : null
  if (clientId && !UUID_PATTERN.test(clientId)) return fail('Некоректний клієнт.', 400)
  const templateId = typeof body.templateId === 'string' && body.templateId ? body.templateId : null
  if (templateId && !UUID_PATTERN.test(templateId)) return fail('Некоректний шаблон.', 400)
  // Stages edited in the dialog win over the template's own list.
  let stages: StageInput[] | null = null
  if (body.stages !== undefined && body.stages !== null) {
    const checked = stagesData(body.stages)
    if ('error' in checked) return fail(checked.error, 400)
    stages = checked.stages
  }

  const created = await rest('client_projects', 'POST', fields)
  if (!created.ok) return restError(created)
  const id = created.rows[0]?.id as string | undefined
  if (!id) return fail('Немає доступу.', 403)

  // The project exists from here on; problems below are reported but do not undo it.
  const problems: string[] = []
  if (clientId) {
    // clientId is an account or a hand-added contact without one.
    const member = await rpc('set_project_client', { p_project: id, p_client: clientId })
    if (!member.ok) problems.push('клієнта не призначено')
  }
  if (stages) {
    if (stages.length > 0) {
      const applied = await rpc('apply_stages', { p_project: id, p_template: templateId, p_stages: stages })
      if (!applied.ok) problems.push('етапи не додано')
    }
  } else if (templateId) {
    const applied = await rpc('apply_template', { p_project: id, p_template: templateId })
    if (!applied.ok) problems.push('етапи з шаблону не додано')
  }

  return NextResponse.json({ id, warning: problems.length ? `Проєкт створено, але ${problems.join(' і ')}.` : undefined })
}
