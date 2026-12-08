// The canonical public origin used in auth redirects. Falls back to the
// incoming request's origin when NEXT_PUBLIC_SITE_URL is unset or unsafe.
export function getSiteUrl(requestUrl: URL) {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL
  if (!configuredUrl) return requestUrl.origin

  try {
    const parsed = new URL(configuredUrl)
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') return requestUrl.origin
    return parsed.origin
  } catch {
    return requestUrl.origin
  }
}
