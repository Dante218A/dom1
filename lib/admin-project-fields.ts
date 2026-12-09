import { amount, date, oneOf, text } from '@/lib/admin-api'
import { CURRENCIES, OBJECT_TYPES, PROJECT_STATUSES } from '@/lib/project-template'

// Reads the editable project fields from a request body. On create the title is
// required; on update only the fields that were sent are changed. Returns null if
// any sent field is invalid.
export function projectFields(body: Record<string, unknown>, creating: boolean) {
  const values = {
    title: text(body.title, 160, true),
    location: text(body.location, 200),
    city: text(body.city, 120),
    district: text(body.district, 120),
    complex_name: text(body.complex_name, 160),
    street: text(body.street, 200),
    unit: text(body.unit, 60),
    project_type: text(body.project_type, 120),
    object_type: body.object_type === undefined ? undefined : body.object_type === null || body.object_type === '' ? null : oneOf(body.object_type, OBJECT_TYPES),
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
  // The one-line address is put together from the parts when they are sent.
  const parts = ['complex_name', 'street', 'unit', 'district', 'city'] as const
  if (parts.some(sent)) {
    fields.location = parts.map((key) => values[key]).filter(Boolean).join(', ').slice(0, 200) || null
  }
  if (values.start_date && values.target_date && values.target_date < values.start_date) return null
  return Object.keys(fields).length ? fields : null
}
