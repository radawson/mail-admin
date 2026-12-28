import { normalizeEmail } from './address'
import { vmailQuery } from './pg'

export async function loadMailboxTarget(email: string) {
  const username = normalizeEmail(email)
  const rows = await vmailQuery<{ isglobaladmin: number; domain: string }>(
    'SELECT isglobaladmin, domain FROM mailbox WHERE username = $1',
    [username],
  )
  const adminDomains = await vmailQuery<{ domain: string }>('SELECT domain FROM domain_admins WHERE username = $1 AND active = 1', [username])
  return rows[0] ? { ...rows[0], domains: adminDomains.map((row) => row.domain) } : null
}

export async function domainMaxQuota(domain: string): Promise<number> {
  const rows = await vmailQuery<{ maxquota: number }>('SELECT maxquota FROM domain WHERE domain = $1', [domain.toLowerCase()])
  return rows[0]?.maxquota || 0
}
