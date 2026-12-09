const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type ClientFields = { full_name?: string; email?: string | null; phone?: string | null; city?: string | null; about?: string | null }

// Validates a hand-added client. With partial=true only the sent keys are checked.
export function clientFields(body: Record<string, unknown>, partial = false): { fields: ClientFields } | { error: string } {
  const text = (key: string, max: number) => {
    const value = body[key]
    if (value === undefined) return undefined
    if (value === null) return null
    if (typeof value !== 'string') return null
    const clean = (key === 'about' ? value.trim() : value.trim().replace(/\s+/g, ' ')).slice(0, max)
    return clean || null
  }
  const fields: ClientFields = {}
  const name = text('full_name', 160)
  if (name !== undefined || !partial) {
    if (!name || name.length < 2) return { error: 'Вкажіть імʼя клієнта.' }
    fields.full_name = name
  }
  const email = text('email', 320)
  if (email !== undefined) {
    if (email && !EMAIL_PATTERN.test(email)) return { error: 'Перевірте email.' }
    fields.email = email ? email.toLowerCase() : null
  }
  const phone = text('phone', 32)
  if (phone !== undefined) {
    const digits = phone?.replace(/\D/g, '') ?? ''
    if (phone && (!/^\+?[\d\s()-]+$/.test(phone) || digits.length < 9 || digits.length > 15)) {
      return { error: 'Перевірте номер телефону, наприклад +380 67 123 45 67.' }
    }
    fields.phone = phone
  }
  const city = text('city', 120)
  if (city !== undefined) fields.city = city
  const about = text('about', 1000)
  if (about !== undefined) fields.about = about
  return { fields }
}
