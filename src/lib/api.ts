import { NextResponse } from 'next/server'
import { auditDenied } from './audit'
import { isDirectoryAdmin, type Actor } from './authz'
import { DirectoryError } from './directory'
import { clientIp, guard } from './session'

export async function withActor(
  request: Request,
  write: boolean,
  fn: (actor: Actor, ip: string) => Promise<NextResponse>,
  options: { self?: boolean } = {},
): Promise<NextResponse> {
  const gate = await guard(request, write)
  if ('error' in gate) return gate.error
  const ip = clientIp(request)
  if (!options.self && !isDirectoryAdmin(gate.actor)) {
    await auditDenied(gate.actor, new URL(request.url).pathname, gate.actor.mailbox || gate.actor.email, 'directory admin required', ip).catch(() => undefined)
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  try {
    return await fn(gate.actor, ip)
  } catch (error) {
    if (error instanceof DirectoryError) return NextResponse.json({ error: error.message }, { status: error.status })
    const message = error instanceof Error ? error.message : 'request failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export function scopeOf(actor: Actor): string[] | null {
  return actor.globalAdmin ? null : actor.domains
}

export async function forbidden(actor: Actor, ip: string, action: string, target: string, message = 'forbidden'): Promise<NextResponse> {
  await auditDenied(actor, action, target, message, ip).catch(() => undefined)
  return NextResponse.json({ error: message }, { status: 403 })
}
