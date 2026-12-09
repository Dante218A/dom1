import type { Project, ProjectStatus, StageStatus } from '@/lib/client-projects'

export const projectStatusLabel: Record<ProjectStatus, string> = {
  planning: 'Планування',
  in_progress: 'У роботі',
  review: 'На погодженні',
  completed: 'Завершено',
  paused: 'Призупинено',
}
export const stageStatusLabel: Record<StageStatus, string> = {
  upcoming: 'Очікує початку',
  in_progress: 'В роботі',
  review: 'На погодженні',
  needs_changes: 'Потребує коригування',
  completed: 'Завершено',
}
export const paymentStatusLabel = { pending: 'Очікує оплати', paid: 'Сплачено', cancelled: 'Скасовано' } as const

const tz = 'Europe/Kyiv'
export const formatDay = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', timeZone: tz }).format(new Date(value))
export const formatDate = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(new Date(value))
export const formatDateTime = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date(value))
export const formatShort = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', timeZone: tz }).format(new Date(value))
export const formatMoney = (value: number, currency = 'UAH') =>
  new Intl.NumberFormat('uk-UA', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
export const formatSize = (bytes: number | null) => {
  if (!bytes) return null
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} МБ` : `${Math.max(1, Math.round(bytes / 1024))} КБ`
}

export function initials(name: string) {
  return name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('') || 'HW'
}

export function projectSummary(project: Project) {
  const stages = project.project_stages
  const currentIndex = stages.findIndex((s) => s.status === 'in_progress' || s.status === 'review' || s.status === 'needs_changes')
  const current = currentIndex >= 0 ? stages[currentIndex] : stages.find((s) => s.status === 'upcoming') ?? null
  const next = stages.find((s) => s.status !== 'completed' && s.due_date) ?? null
  // Construction-step payments are counted separately (Платежі → Хід будівництва).
  const projectPayments = project.project_payments.filter((p) => !p.construction_step_id)
  const paid = projectPayments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + Number(p.amount), 0)
  const total = project.total_amount != null
    ? Number(project.total_amount)
    : projectPayments.filter((p) => p.status !== 'cancelled').reduce((sum, p) => sum + Number(p.amount), 0)
  const members = project.project_members.filter((m) => m.member_role === 'client').map((m) => m.client_profiles?.full_name || 'Без імені')
  const clients = members.length ? members : project.contact?.full_name ? [project.contact.full_name] : []
  return {
    current,
    currentNumber: current ? stages.indexOf(current) + 1 : stages.length,
    next,
    paid,
    total,
    remaining: Math.max(total - paid, 0),
    paidPercent: total > 0 ? Math.round((paid / total) * 100) : 0,
    clients,
  }
}

export function projectMeta(project: Project) {
  return [project.location, project.area ? `${project.area} м²` : null, project.project_type].filter(Boolean).join(' · ')
}
