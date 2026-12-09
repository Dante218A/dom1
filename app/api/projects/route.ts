import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, rpc } from '@/lib/admin-api'
import { clientDraft } from '@/lib/client-draft'

const MAX_DRAFTS = 5

// A signed-in client starts a project. It waits for the studio's confirmation.
export async function POST(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  if (!body) return fail('Перевірте дані.', 400)
  const parsed = clientDraft(body, true)
  if ('error' in parsed) return fail(parsed.error, 400)

  const drafts = await rest('client_projects?select=id&confirmed_at=is.null', 'GET')
  if (drafts.ok && drafts.rows.length >= MAX_DRAFTS) {
    return fail(`У вас уже ${MAX_DRAFTS} проєктів, які чекають підтвердження студії. Дочекайтеся відповіді або змініть один із них.`, 429)
  }

  const created = await rpc('client_create_project', { p: parsed.draft })
  if (!created.ok) return restError(created)
  return NextResponse.json({ id: created.value })
}
