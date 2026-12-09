import { amount, date, oneOf, text } from '@/lib/admin-api'
import { CURRENCIES, PROJECT_STATUSES } from '@/lib/project-template'

// Reads the editable project fields from a request body. On create the title is
// required; on update only the fields that were sent are changed. Returns null if
// any sent field is invalid.
export function projectFields(body: Record<string, unknown>, creating: boolean) {
  const values = {
    title: text(body.title, 160, true),
    location: text(body.location, 200),
    project_type: text(body.project_type, 120),
    area: amount(body.area, 100000),
    total_amount: amount(body.total_amount, 1e10),
    currency: body.currency === undefined ? undefined : oneOf(body.currency, CURRENCIES),
    status: body.status === undefined ? undefined : oneOf(body.status, PROJECT_STATUSES),
    start_date: date(body.start_date),
    target_date: date(body.target_date),
  }

  const sent = (key: string) => body[key] !== undefined
  for (const [key, value] of Object.entries(values)) {
    if (sent(key) && value === undefined) return null
  }
  if (creating && !values.title) return null

  const fields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) fields[key] = value
  }
  if (values.start_date && values.target_date && values.target_date < values.start_date) return null
  return Object.keys(fields).length ? fields : null
}
