import { NextResponse } from 'next/server'
import { DirectoryError } from './directory'
import { clientIp, guard } from './session'
import type { Actor } from './authz'

export async function withActor(
  request: Request,
  write: boolean,
  fn: (actor: Actor, ip: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const gate = await guard(request, write)
  if ('error' in gate) return gate.error
  try {
    return await fn(gate.actor, clientIp(request))
  } catch (error) {
    if (error instanceof DirectoryError) return NextResponse.json({ error: error.message }, { status: error.status })
    const message = error instanceof Error ? error.message : 'request failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export function scopeOf(actor: Actor): string[] | null {
  return actor.globalAdmin ? null : actor.domains
}
