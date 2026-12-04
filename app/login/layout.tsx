import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getAuthState } from '@/lib/supabase-auth'

export const dynamic = 'force-dynamic'

// Already signed-in visitors skip the form: /admin sends staff to the
// dashboard and clients on to /cabinet.
export default async function LoginLayout({ children }: { children: ReactNode }) {
  const state = await getAuthState()
  if (state.status === 'ok') redirect('/admin')
  return children
}
