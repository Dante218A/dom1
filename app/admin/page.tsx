import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAuthState } from '@/lib/supabase-auth'
import { ArrowUpRight, FolderKanban, Users, ShieldCheck, LogOut } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const state = await getAuthState()
  if (state.status === 'signed_out') redirect('/login')
  if (state.status !== 'ok') redirect(`/login?error=${state.status === 'not_configured' ? 'auth_not_configured' : state.status}`)
  const { profile } = state
  if (profile.role !== 'admin' && profile.role !== 'staff') redirect('/cabinet')

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Link href="/" className="admin-brand">HUGE WORLD <span>OF DESIGN</span></Link>
        <form action="/api/auth/logout" method="post"><button formAction="/api/auth/logout" formMethod="post"><LogOut size={15}/> Вийти</button></form>
      </header>
      <section className="admin-content">
        <p className="admin-eyebrow"><ShieldCheck size={15}/> SECURE WORKSPACE · {profile.role.toUpperCase()}</p>
        <h1>Панель<br/><em>керування.</em></h1>
        <p className="admin-welcome">Вітаємо, {profile.fullName}. Вхід підтверджено через Supabase.</p>
        <div className="admin-cards">
          <article><Users/><span>Клієнтська база</span><strong>Підготовлено</strong><small>Підключення списку клієнтів — наступний етап</small></article>
          <article><FolderKanban/><span>Проєкти</span><strong>Підготовлено</strong><small>Керування етапами, файлами та платежами — наступний етап</small></article>
        </div>
        <div className="admin-notice"><ShieldCheck size={18}/><p>Захищений вхід працює на основі ролі в базі даних. Інструменти зміни клієнтських даних ще не активовані, доки не завершимо перевірку прав доступу та початкове налаштування адміністратора.</p></div>
        <Link className="admin-link" href="/cabinet">Переглянути клієнтський кабінет <ArrowUpRight size={16}/></Link>
      </section>
    </main>
  )
}
