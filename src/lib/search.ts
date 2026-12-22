import { vmailQuery } from './pg'

export async function searchAccounts(query: string, scope: string[] | null) {
  const q = `%${query.trim().toLowerCase()}%`
  if (query.trim().length < 2) return []
  const rows = await vmailQuery<{ kind: string; address: string; name: string; domain: string; active: number }>(
    `SELECT 'mailbox' AS kind, username AS address, name, domain, active FROM mailbox
      WHERE username LIKE $1 OR lower(name) LIKE $1
     UNION ALL
     SELECT 'alias', address, name, domain, active FROM alias
      WHERE address LIKE $1 OR lower(name) LIKE $1
     UNION ALL
     SELECT 'list', address, name, domain, active FROM maillists
      WHERE address LIKE $1 OR lower(name) LIKE $1
     UNION ALL
     SELECT 'domain', domain, description, domain, active FROM domain
      WHERE domain LIKE $1 OR lower(description) LIKE $1
     ORDER BY address
     LIMIT 50`,
    [q],
  )
  return scope ? rows.filter((row) => scope.includes(row.domain)) : rows
}
