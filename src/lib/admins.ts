import { normalizeDomain, normalizeEmail } from './address'
import { DirectoryError } from './directory'
import { vmailQuery, withVmail } from './pg'
import { utcNowSql } from './utc'

export async function listDomainAdmins() {
  return vmailQuery<{ username: string; domain: string; active: number; name: string; isglobaladmin: number }>(
    `SELECT da.username, da.domain, da.active, COALESCE(m.name, '') AS name, COALESCE(m.isglobaladmin, 0) AS isglobaladmin
       FROM domain_admins da
       LEFT JOIN mailbox m ON m.username = da.username
      ORDER BY da.username, da.domain`,
  )
}

export async function setDomainAdmin(username: string, domains: string[]) {
  const email = normalizeEmail(username)
  const wanted = [...new Set(domains.map((domain) => (domain === 'ALL' ? 'ALL' : normalizeDomain(domain))))]
  return withVmail(async (client) => {
    const mailbox = await client.query('SELECT username FROM mailbox WHERE username = $1', [email])
    if (!mailbox.rowCount) throw new DirectoryError('Domain admins must be existing mailboxes.')
    await client.query('DELETE FROM domain_admins WHERE username = $1', [email])
    const global = wanted.includes('ALL')
    await client.query('UPDATE mailbox SET isadmin = $2, isglobaladmin = $3, modified = $4 WHERE username = $1', [
      email,
      wanted.length ? 1 : 0,
      global ? 1 : 0,
      utcNowSql(),
    ])
    for (const domain of wanted) {
      await client.query(
        `INSERT INTO domain_admins (username, domain, created, modified, active)
         VALUES ($1, $2, $3, $3, 1)`,
        [email, domain, utcNowSql()],
      )
    }
    return { username: email, domains: wanted }
  })
}
