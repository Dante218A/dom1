// Types and helpers for construction tracking that both server and browser code use.

export interface ConstructionStep {
  id: string
  project_id: string
  position: number
  title: string
  start_date: string | null
  end_date: string | null
  starter?: { full_name: string | null } | null
  finisher?: { full_name: string | null } | null
}

export interface StaffNotification {
  id: string
  project_id: string | null
  kind: string
  title: string
  body: string | null
  created_at: string
  read_at: string | null
}

export type StepState = 'done' | 'active' | 'ready' | 'waiting'

// Where a step stands: finished, in progress, may start now, or waits for the previous one.
export function stepState(steps: ConstructionStep[], index: number): StepState {
  const step = steps[index]
  if (step.end_date) return 'done'
  if (step.start_date) return 'active'
  const previous = steps[index - 1]
  return !previous || previous.end_date ? 'ready' : 'waiting'
}
