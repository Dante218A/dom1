import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, UUID_PATTERN } from '@/lib/admin-api'
import { projectFields } from '@/lib/admin-project-fields'
import { STAGE_TEMPLATE } from '@/lib/project-template'

// Creates a project, optionally assigns a client and fills in the standard stages.
export async function POST(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  if (!body) return fail('Некоректний запит.', 400)

  const fields = projectFields(body, true)
  if (!fields) return fail('Вкажіть назву проєкту та перевірте поля.', 400)

  const clientId = typeof body.clientId === 'string' && body.clientId ? body.clientId : null
  if (clientId && !UUID_PATTERN.test(clientId)) return fail('Некоректний клієнт.', 400)

  const created = await rest('client_projects', 'POST', fields)
  if (!created.ok) return restError(created)
  const id = created.rows[0]?.id as string | undefined
  if (!id) return fail('Немає доступу.', 403)

  // The project exists from here on; problems below are reported but do not undo it.
  const problems: string[] = []
  if (clientId) {
    const member = await rest('project_members', 'POST', { project_id: id, user_id: clientId, member_role: 'client' })
    if (!member.ok) problems.push('клієнта не призначено')
  }
  if (body.useTemplate !== false) {
    const stages = await rest('project_stages', 'POST', STAGE_TEMPLATE.map((stage, index) => ({
      project_id: id,
      title: stage.title,
      description: stage.description,
      position: index,
      status: index === 0 ? 'in_progress' : 'upcoming',
    })))
    if (!stages.ok) problems.push('етапи не додано')
  }

  return NextResponse.json({ id, warning: problems.length ? `Проєкт створено, але ${problems.join(' і ')}.` : undefined })
}
