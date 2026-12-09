import { NextResponse } from 'next/server'
import { getAccessToken } from '@/lib/supabase-auth'
import { getSupabaseEnv } from '@/lib/auth-session'

// Shared plumbing for the /api/admin/* route handlers. Every call goes to Supabase
// with the signed-in user's own token, so the "staff manage …" RLS policies decide
// what is allowed: a client's token simply gets no rows back.

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

export function isForeignOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  return Boolean(origin && host && new URL(origin).host !== host)
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : null
  } catch {
    return null
  }
}

export type RestResult = { ok: true; rows: Record<string, unknown>[] } | { ok: false; status: number }

// Calls the Supabase REST API as the current user. Returns the affected rows.
export async function rest(path: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<RestResult> {
  const env = getSupabaseEnv()
  const token = await getAccessToken()
  if (!env || !token) return { ok: false, status: 401 }
  try {
    const response = await fetch(`${env.url}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: env.key,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
    if (!response.ok) return { ok: false, status: response.status === 401 ? 401 : response.status === 403 ? 403 : 400 }
    const text = await response.text()
    return { ok: true, rows: text ? JSON.parse(text) as Record<string, unknown>[] : [] }
  } catch {
    return { ok: false, status: 502 }
  }
}

export function restError(result: { status: number }) {
  if (result.status === 401) return fail('Увійдіть ще раз.', 401)
  if (result.status === 403) return fail('Немає доступу.', 403)
  if (result.status === 502) return fail('Сервіс тимчасово недоступний.', 502)
  return fail('Не вдалося зберегти. Перевірте дані.', 400)
}

// Field readers: each returns the cleaned value, null for "clear it", or undefined when absent/invalid.
export function text(value: unknown, max: number, required = false): string | null | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().slice(0, max)
  if (!trimmed) return required ? undefined : null
  return trimmed
}

export function date(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  return typeof value === 'string' && DATE_PATTERN.test(value) ? value : undefined
}

export function amount(value: unknown, max: number): number | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
  return Number.isFinite(number) && number >= 0 && number <= max ? Math.round(number * 100) / 100 : undefined
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : undefined
}

// Calls a database function (POST /rest/v1/rpc/name) as the current user and returns its result.
export async function rpc(name: string, args: Record<string, unknown>): Promise<{ ok: true; value: unknown } | { ok: false; status: number }> {
  const env = getSupabaseEnv()
  const token = await getAccessToken()
  if (!env || !token) return { ok: false, status: 401 }
  try {
    const response = await fetch(`${env.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: env.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      cache: 'no-store',
    })
    if (!response.ok) return { ok: false, status: response.status === 401 ? 401 : response.status === 403 ? 403 : 400 }
    const body = await response.text()
    return { ok: true, value: body ? JSON.parse(body) : null }
  } catch {
    return { ok: false, status: 502 }
  }
}

// Optional team member id: undefined when absent or invalid, null to clear.
export function memberId(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value : undefined
}

// Calls the Storage API as the current user (RLS on storage.objects applies).
export async function storage(path: string, method: 'POST' | 'DELETE', body?: unknown): Promise<{ ok: true; data: unknown } | { ok: false; status: number }> {
  const env = getSupabaseEnv()
  const token = await getAccessToken()
  if (!env || !token) return { ok: false, status: 401 }
  try {
    const response = await fetch(`${env.url}/storage/v1/${path}`, {
      method,
      headers: { apikey: env.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      cache: 'no-store',
    })
    if (!response.ok) {
      console.error('storage', path, response.status, await response.text().catch(() => ''))
      return { ok: false, status: response.status === 401 ? 401 : response.status === 403 ? 403 : 400 }
    }
    return { ok: true, data: await response.json().catch(() => null) }
  } catch {
    return { ok: false, status: 502 }
  }
}
