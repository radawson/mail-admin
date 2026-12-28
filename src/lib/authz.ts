export type Actor = {
  id: string
  email: string
  name: string
  globalAdmin: boolean
  mailbox: string
  domains: string[]
}

export function isDirectoryAdmin(actor: Actor): boolean {
  return actor.globalAdmin || actor.domains.length > 0
}

export function canAccessDomain(actor: Actor, domain: string): boolean {
  if (actor.globalAdmin) return true
  return actor.domains.includes(domain.toLowerCase())
}

export function denyDomainAdmin(actor: Actor, action: 'grant-admin' | 'domain-limits' | 'other-domain', domain?: string): string | null {
  if (actor.globalAdmin) return null
  if (action === 'grant-admin') return 'Domain admins cannot change admin rights.'
  if (action === 'domain-limits') return 'Domain admins cannot change domain limits, quotas, or transport.'
  if (action === 'other-domain' && domain && !canAccessDomain(actor, domain)) return 'That domain is outside your scope.'
  return null
}

export function targetIsProtected(target: { isglobaladmin: number; domains: string[] }, actor: Actor): boolean {
  if (actor.globalAdmin) return false
  if (target.isglobaladmin === 1) return true
  return target.domains.some((domain) => domain === 'ALL' || !actor.domains.includes(domain))
}

export function domainAdminMaxQuotaMb(env: NodeJS.ProcessEnv = process.env): number {
  const value = Number(env.MAILADMIN_DOMAIN_ADMIN_MAX_QUOTA_MB || 10240)
  return Number.isFinite(value) && value > 0 ? value : 10240
}

export function quotaDenied(actor: Actor, quota: number | undefined, domainMaxQuota = 0, env: NodeJS.ProcessEnv = process.env): string | null {
  if (quota === undefined) return null
  if (!Number.isInteger(quota) || quota < 0) return 'Quota must be a whole number of megabytes.'
  if (actor.globalAdmin) return null
  if (quota === 0) return 'Domain admins cannot set an unlimited quota.'
  const cap = domainMaxQuota > 0 ? domainMaxQuota : domainAdminMaxQuotaMb(env)
  if (quota > cap) return `Quota cannot exceed ${cap} MB.`
  return null
}

export function selfForwardDenied(mailbox: string, forwards: string[]): string | null {
  const domain = mailbox.split('@')[1]?.toLowerCase() || ''
  for (const raw of forwards) {
    const dest = raw.trim().toLowerCase()
    if (!dest) continue
    const destDomain = dest.split('@')[1] || ''
    if (destDomain !== domain) return 'You can only forward mail to addresses in your own domain.'
  }
  return null
}
