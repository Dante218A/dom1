import { NextResponse } from 'next/server'
import { getSupabaseEnv } from '@/lib/auth-session'

const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'hello@hugeworld.design'

interface ContactPayload {
  name?: unknown
  phone?: unknown
  email?: unknown
  projectType?: unknown
  message?: unknown
  website?: unknown
  bookingDate?: unknown
  bookingTime?: unknown
  meetingFormat?: unknown
}

function asTrimmedString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export async function POST(request: Request) {
  let payload: ContactPayload

  try {
    payload = await request.json() as ContactPayload
  } catch {
    return NextResponse.json({ error: 'Перевірте заповнені поля та спробуйте ще раз.' }, { status: 400 })
  }

  // Honeypot: silently accept bot submissions without sending an email.
  if (asTrimmedString(payload.website)) {
    return NextResponse.json({ ok: true })
  }

  const name = asTrimmedString(payload.name)
  const phone = asTrimmedString(payload.phone)
  const email = asTrimmedString(payload.email)
  const projectType = asTrimmedString(payload.projectType)
  const message = asTrimmedString(payload.message)
  const bookingDate = asTrimmedString(payload.bookingDate)
  const bookingTime = asTrimmedString(payload.bookingTime)
  const meetingFormat = asTrimmedString(payload.meetingFormat)
  const isBookingRequest = Boolean(bookingDate || bookingTime || meetingFormat)

  if (isBookingRequest) {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bookingDate)
    const timeIsValid = /^(?:10:00|11:30|13:00|14:30|16:00)$/.test(bookingTime)
    const formatIsValid = meetingFormat === 'online' || meetingFormat === 'offline'
    const validDate = dateMatch
      ? new Date(Date.UTC(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]))).toISOString().slice(0, 10) === bookingDate
      : false
    const kyivDateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    const todayInKyiv = `${kyivDateParts.find((part) => part.type === 'year')?.value}-${kyivDateParts.find((part) => part.type === 'month')?.value}-${kyivDateParts.find((part) => part.type === 'day')?.value}`

    if (!validDate || bookingDate < todayInKyiv || !timeIsValid || !formatIsValid) {
      return NextResponse.json({ error: 'Перевірте дату, бажаний час і формат консультації.' }, { status: 400 })
    }
  }

  if (!name || name.length > 100 || !phone || phone.length > 40) {
    return NextResponse.json({ error: 'Вкажіть ім’я та коректний номер телефону.' }, { status: 400 })
  }

  if (email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return NextResponse.json({ error: 'Перевірте правильність email.' }, { status: 400 })
  }

  if (message.length > 3000 || projectType.length > 100) {
    return NextResponse.json({ error: 'Повідомлення задовге. Скоротіть його та спробуйте ще раз.' }, { status: 400 })
  }

  const saved = await saveRequest({
    kind: isBookingRequest ? 'booking' : 'consultation',
    name,
    phone,
    email: email || null,
    project_type: projectType || null,
    message: message || null,
    booking_date: isBookingRequest ? bookingDate : null,
    booking_time: isBookingRequest ? bookingTime : null,
    meeting_format: isBookingRequest ? meetingFormat : null,
  })

  const text = [
    'Нова заявка із сайту huge world of design',
    '',
    `Ім’я: ${name}`,
    `Телефон: ${phone}`,
    `Email: ${email || 'не вказано'}`,
    `Тип проєкту: ${projectType || 'не вказано'}`,
    ...(isBookingRequest ? [
      `Бажана дата: ${bookingDate}`,
      `Бажаний час: ${bookingTime} (за київським часом)`,
      `Формат: ${meetingFormat === 'online' ? 'Онлайн-зустріч' : 'Особиста зустріч'}`,
      'Статус: очікує підтвердження студією',
    ] : []),
    '',
    'Повідомлення:',
    message || 'Не додано',
  ].join('\n')

  const [emailed, telegrammed] = await Promise.all([
    sendEmail({
      subject: `${isBookingRequest ? 'Запис на консультацію' : 'Заявка на консультацію'} — ${name}`,
      text,
      replyTo: email,
    }),
    sendTelegram(`${text}\n\nВсі заявки: ${new URL(request.url).origin}/admin`),
  ])

  if (saved === 'ok' || emailed === 'ok' || telegrammed === 'ok') return NextResponse.json({ ok: true })
  if (saved === 'not_configured' && emailed === 'not_configured' && telegrammed === 'not_configured') {
    return NextResponse.json(
      { error: 'Форма тимчасово не налаштована. Напишіть нам на hello@hugeworld.design.' },
      { status: 503 },
    )
  }
  return NextResponse.json(
    { error: 'Не вдалося надіслати заявку. Спробуйте пізніше або напишіть нам на hello@hugeworld.design.' },
    { status: 502 },
  )
}

type Outcome = 'ok' | 'failed' | 'not_configured'

// Stores the request so it shows up in the admin panel under «Заявки».
async function saveRequest(row: Record<string, string | null>): Promise<Outcome> {
  const env = getSupabaseEnv()
  if (!env) return 'not_configured'
  try {
    const response = await fetch(`${env.url}/rest/v1/contact_requests`, {
      method: 'POST',
      headers: { apikey: env.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
      cache: 'no-store',
    })
    return response.ok ? 'ok' : 'failed'
  } catch {
    return 'failed'
  }
}

// Sends a copy to the studio's inbox when Resend is set up in Vercel.
async function sendEmail({ subject, text, replyTo }: { subject: string; text: string; replyTo: string }): Promise<Outcome> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL
  if (!apiKey || !from) return 'not_configured'
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [CONTACT_EMAIL],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject,
        text,
      }),
      cache: 'no-store',
    })
    return response.ok ? 'ok' : 'failed'
  } catch {
    return 'failed'
  }
}

// Sends the request to the studio's Telegram when the bot is set up in Vercel.
// TELEGRAM_CHAT_ID may list several chats separated by commas.
async function sendTelegram(text: string): Promise<Outcome> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatIds = (process.env.TELEGRAM_CHAT_ID || '').split(',').map((id) => id.trim()).filter(Boolean)
  if (!token || chatIds.length === 0) return 'not_configured'
  const results = await Promise.all(chatIds.map(async (chatId) => {
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
        cache: 'no-store',
      })
      return response.ok
    } catch {
      return false
    }
  }))
  return results.some(Boolean) ? 'ok' : 'failed'
}
