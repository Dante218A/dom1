import { Briefcase, Building2, Home, Layers, Store, Trees, type LucideIcon } from 'lucide-react'
import type { ProjectTemplate } from '@/lib/admin-templates'
import { objectTypeLabel, type ObjectType } from '@/lib/project-template'

const ICONS: Record<ObjectType, LucideIcon> = {
  house: Home,
  apartment: Building2,
  land: Trees,
  commercial: Store,
  office: Briefcase,
  other: Layers,
}

export function templateTotals(template: ProjectTemplate) {
  const stages = template.template_stages
  const tasks = stages.reduce((sum, stage) => sum + stage.template_tasks.length, 0)
  const days = stages.reduce((sum, stage) => sum + (stage.duration_days ?? 0), 0)
  return { stages: stages.length, tasks, days }
}

// "≈ 4,5 міс." for long projects, "≈ 21 дн." for short ones.
export function formatDuration(days: number) {
  if (days <= 0) return null
  if (days < 60) return `≈ ${days} дн.`
  const months = Math.round(days / 30.4 * 2) / 2
  return `≈ ${String(months).replace('.', ',')} міс.`
}

// The visual part of a template card, shared by the templates section and the
// "new project" picker: icon, type, title, tagline, description, stage timeline.
export function TemplateCardBody({ template, stagesShown = 4 }: { template: ProjectTemplate; stagesShown?: number }) {
  const Icon = template.object_type ? ICONS[template.object_type] : Layers
  const { stages, tasks, days } = templateTotals(template)
  const totalWeight = template.template_stages.reduce((sum, stage) => sum + (stage.duration_days ?? 7), 0)

  return (
    <>
      <span className="tpl-card-top">
        <span className="tpl-card-icon" aria-hidden="true"><Icon /></span>
        <span className="tpl-card-type">{template.object_type ? objectTypeLabel[template.object_type] : 'Будь-який об’єкт'}</span>
      </span>
      <span className="tpl-card-heading">
        <h3>{template.title}</h3>
        {template.tagline && <em>{template.tagline}</em>}
      </span>
      {template.description && <p className="tpl-card-description">{template.description}</p>}

      {stages > 0 && (
        <span className="tpl-card-timeline" aria-hidden="true">
          {template.template_stages.map((stage) => (
            <i key={stage.id} style={{ flexGrow: (stage.duration_days ?? 7) / totalWeight }} title={`${stage.title}${stage.duration_days ? ` · ${stage.duration_days} дн.` : ''}`} />
          ))}
        </span>
      )}

      <ol className="tpl-card-stages" aria-label="Етапи">
        {template.template_stages.slice(0, stagesShown).map((stage) => <li key={stage.id}>{stage.title}</li>)}
        {stages > stagesShown && <li className="is-more">ще {stages - stagesShown} етапів</li>}
      </ol>

      <span className="tpl-card-meta">
        <span><strong>{stages}</strong> етапів</span>
        <span><strong>{tasks}</strong> задач</span>
        {formatDuration(days) && <span><strong>{formatDuration(days)}</strong></span>}
      </span>
    </>
  )
}
