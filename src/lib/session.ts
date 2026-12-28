import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from './auth'
import { auditDenied } from './audit'
import type { Actor } from './authz'
import { originAllowed } from './csrf'
import { vmailQuery } from './pg'
import { isReadOnly, readOnlyError } from './read-only'

export async function currentActor(): Promise<Actor | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null
  const globalAdmin = Boolean(session.user.globalAdmin)
  const mailbox = (session.user.mailbox || '').toLowerCase()
  let domains: string[] = []
  if (!globalAdmin) {
    if (!mailbox) return null
    const rows = await vmailQuery<{ domain: string }>(
      `SELECT da.domain
         FROM domain_admins da
         JOIN mailbox m ON m.username = da.username
        WHERE da.username = $1 AND da.active = 1 AND m.active = 1 AND da.domain <> 'ALL'`,
      [mailbox],
    )
    domains = rows.map((row) => row.domain.toLowerCase())
    if (domains.length === 0) {
      const active = await vmailQuery<{ username: string }>('SELECT username FROM mailbox WHERE username = $1 AND active = 1', [mailbox])
      if (!active.length) return null
    }
  }
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    globalAdmin,
    mailbox,
    domains,
  }
}

export async function guard(request: Request, write = false): Promise<{ actor: Actor } | { error: NextResponse }> {
  const actor = await currentActor()
  if (!actor) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) }
  if (write && isReadOnly()) return { error: NextResponse.json({ error: readOnlyError() }, { status: 403 }) }
  if (request.headers.get('authorization')?.toLowerCase().startsWith('bearer ')) {
    return { error: NextResponse.json({ error: 'bearer tokens are not accepted' }, { status: 401 }) }
  }
  if (write && !originAllowed(request)) {
    await auditDenied(actor, 'csrf', new URL(request.url).pathname, 'origin check failed', clientIp(request)).catch(() => undefined)
    return { error: NextResponse.json({ error: 'forbidden' }, { status: 403 }) }
  }
  return { actor }
}

export function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || ''
}
