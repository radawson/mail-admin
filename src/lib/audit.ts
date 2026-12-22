import { prisma } from './prisma'
import { sendSyslog } from './syslog'
import type { Actor } from './authz'

const SECRET_KEYS = /password|hash|token|secret/i

export function redact(details: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(details)) {
    clean[key] = SECRET_KEYS.test(key) ? '[redacted]' : value
  }
  return clean
}

export async function audit(actor: Actor, action: string, target: string, details: Record<string, unknown>, ip = ''): Promise<void> {
  const safe = redact(details)
  const domain = typeof details.domain === 'string' ? details.domain : target.includes('@') ? target.split('@')[1] : target
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email,
      action,
      target,
      domain: domain || '',
      ip,
      details: safe as object,
    },
  })
  await sendSyslog('notice', action, { actor: actor.email, action, target, details: safe }).catch(() => undefined)
}
