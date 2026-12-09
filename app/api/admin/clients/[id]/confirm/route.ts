import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, rest, restError, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Studio-only mark: the client is recognised. Clients never see it.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Клієнта не знайдено.', 404)
  const saved = await rest('client_confirmations?on_conflict=profile_id', 'POST', { profile_id: id })
  if (!saved.ok && saved.status !== 409) return restError(saved)
  return NextResponse.json({ ok: true })
}

// Takes the mark back.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Клієнта не знайдено.', 404)
  const removed = await rest(`client_confirmations?profile_id=eq.${id}`, 'DELETE')
  if (!removed.ok) return restError(removed)
  return NextResponse.json({ ok: true })
}
