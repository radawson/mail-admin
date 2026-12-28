function allowedOrigins(env: Record<string, string | undefined> = process.env): Set<string> {
  const values = [env.NEXTAUTH_URL, env.NEXT_PUBLIC_APP_URL, ...(env.MAILADMIN_ALLOWED_ORIGINS || '').split(',')]
  const origins = new Set<string>()
  for (const value of values) {
    const trimmed = value?.trim()
    if (!trimmed) continue
    try {
      origins.add(new URL(trimmed).origin)
    } catch {
      // Ignore malformed origin entries.
    }
  }
  return origins
}

export function originAllowed(request: Request, env: Record<string, string | undefined> = process.env): boolean {
  const allowed = allowedOrigins(env)
  if (allowed.size === 0) return false
  const origin = request.headers.get('origin')
  if (origin) return allowed.has(origin)
  const referer = request.headers.get('referer')
  if (!referer) return false
  try {
    return allowed.has(new URL(referer).origin)
  } catch {
    return false
  }
}
