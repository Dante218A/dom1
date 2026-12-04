import { NextResponse } from 'next/server'

const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'hello@hugeworld.design'

interface ContactPayload {
  name?: unknown
  phone?: unknown
  email?: unknown
  projectType?: unknown
  message?: unknown
  website?: unknown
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

  if (!name || name.length > 100 || !phone || phone.length > 40) {
    return NextResponse.json({ error: 'Вкажіть ім’я та коректний номер телефону.' }, { status: 400 })
  }

  if (email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return NextResponse.json({ error: 'Перевірте правильність email.' }, { status: 400 })
  }

  if (message.length > 3000 || projectType.length > 100) {
    return NextResponse.json({ error: 'Повідомлення задовге. Скоротіть його та спробуйте ще раз.' }, { status: 400 })
  }

  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL

  if (!apiKey || !from) {
    return NextResponse.json(
      { error: 'Форма тимчасово не налаштована. Напишіть нам на hello@hugeworld.design.' },
      { status: 503 },
    )
  }

  const text = [
    'Нова заявка із сайту huge world of design',
    '',
    `Ім’я: ${name}`,
    `Телефон: ${phone}`,
    `Email: ${email || 'не вказано'}`,
    `Тип проєкту: ${projectType || 'не вказано'}`,
    '',
    'Повідомлення:',
    message || 'Не додано',
  ].join('\n')

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [CONTACT_EMAIL],
        ...(email ? { reply_to: email } : {}),
        subject: `Заявка на консультацію — ${name}`,
        text,
      }),
      cache: 'no-store',
    })

    if (!resendResponse.ok) {
      return NextResponse.json(
        { error: 'Не вдалося надіслати заявку. Спробуйте пізніше або напишіть нам на hello@hugeworld.design.' },
        { status: 502 },
      )
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { error: 'Сервіс надсилання тимчасово недоступний. Напишіть нам на hello@hugeworld.design.' },
      { status: 502 },
    )
  }
}
