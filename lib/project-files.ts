// Shared rules for stage materials: what may be uploaded and how video links are shown.

export const FILE_BUCKET = 'client-project-files'
export const MAX_FILE_BYTES = 25 * 1024 * 1024

export const PHOTO_PHASES = ['before', 'progress', 'after'] as const
export type PhotoPhase = typeof PHOTO_PHASES[number]
export const photoPhaseLabel: Record<PhotoPhase, string> = { before: 'До', progress: 'В процесі', after: 'Після' }

export const FILE_CATEGORIES = ['photo', 'document', 'video'] as const
export type FileCategory = typeof FILE_CATEGORIES[number]

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
export const DOCUMENT_TYPES = [
  ...PHOTO_TYPES,
  'application/pdf',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'application/zip', 'image/vnd.dwg', 'application/acad', 'application/octet-stream',
]
export const DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.dwg,image/*'

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif',
  'application/pdf': 'pdf', 'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt', 'application/zip': 'zip', 'image/vnd.dwg': 'dwg', 'application/acad': 'dwg',
}

// Storage keys stay ASCII; the original name is kept in the table.
export function fileExtension(type: string, name: string) {
  const fromName = name.includes('.') ? name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : ''
  return EXTENSIONS[type] ?? (fromName || 'bin')
}

export type VideoLink =
  | { kind: 'youtube'; embed: string }
  | { kind: 'drive'; embed: string }
  | { kind: 'vimeo'; embed: string }
  | { kind: 'telegram'; href: string }
  | { kind: 'link'; href: string }

// Turns a pasted link into an embeddable player where the site allows it.
export function parseVideoLink(raw: string): VideoLink | null {
  let url: URL
  try { url = new URL(raw.trim()) } catch { return null }
  if (url.protocol !== 'https:') return null
  const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '')

  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0]
    return /^[\w-]{6,20}$/.test(id) ? { kind: 'youtube', embed: `https://www.youtube-nocookie.com/embed/${id}` } : null
  }
  if (host === 'youtube.com') {
    const id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? ''
    return /^[\w-]{6,20}$/.test(id) ? { kind: 'youtube', embed: `https://www.youtube-nocookie.com/embed/${id}` } : { kind: 'link', href: url.href }
  }
  if (host === 'drive.google.com') {
    const id = url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id') ?? ''
    return /^[\w-]{10,}$/.test(id) ? { kind: 'drive', embed: `https://drive.google.com/file/d/${id}/preview` } : { kind: 'link', href: url.href }
  }
  if (host === 'vimeo.com') {
    const id = url.pathname.match(/^\/(\d+)/)?.[1]
    return id ? { kind: 'vimeo', embed: `https://player.vimeo.com/video/${id}` } : { kind: 'link', href: url.href }
  }
  if (host === 't.me' || host === 'telegram.me') return { kind: 'telegram', href: url.href }
  return { kind: 'link', href: url.href }
}
