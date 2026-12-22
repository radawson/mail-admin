export type Actor = {
  id: string
  email: string
  name: string
  globalAdmin: boolean
  mailbox: string
  domains: string[]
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
