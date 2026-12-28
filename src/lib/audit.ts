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

function domainOfTarget(target: string, details: Record<string, unknown>): string {
  if (typeof details.domain === 'string' && details.domain) return details.domain
  if (target.includes('@')) return target.split('@')[1] || ''
  return target
}

export async function audit(actor: Actor, action: string, target: string, details: Record<string, unknown>, ip = ''): Promise<void> {
  const safe = redact(details)
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email,
      action,
      target,
      domain: domainOfTarget(target, details),
      ip,
      details: safe as object,
    },
  })
  await sendSyslog('notice', action, { actor: actor.email, action, target, details: safe }).catch(() => undefined)
}

export async function auditDenied(actor: Actor, action: string, target: string, reason: string, ip = ''): Promise<void> {
  await audit(actor, 'access.denied', target, { action, reason, domain: target.includes('@') ? target.split('@')[1] : target }, ip)
}

export async function auditLogin(input: { id?: string; email: string; ok: boolean; reason?: string }): Promise<void> {
  const action = input.ok ? 'auth.login' : 'auth.denied'
  await prisma.auditLog.create({
    data: {
      actorId: input.id || null,
      actorEmail: input.email,
      action,
      target: input.email,
      domain: input.email.includes('@') ? input.email.split('@')[1] : '',
      ip: '',
      details: input.reason ? { reason: input.reason } : {},
    },
  })
  await sendSyslog(input.ok ? 'notice' : 'warning', action, { actor: input.email, action, reason: input.reason || '' }).catch(() => undefined)
}

export async function withAudit<T>(
  actor: Actor,
  action: string,
  target: string,
  details: Record<string, unknown>,
  ip: string,
  fn: () => Promise<T>,
): Promise<T> {
  const result = await fn()
  await audit(actor, action, target, details, ip)
  return result
}
