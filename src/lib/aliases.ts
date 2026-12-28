import { domainOf, isDomain, isEmail, normalizeDomain, normalizeEmail } from './address'
import { DirectoryError } from './directory'
import { vmailQuery, withVmail } from './pg'
import { utcNowSql } from './utc'

export async function listAliases(scope: string[] | null) {
  const rows = await vmailQuery<{ address: string; name: string; domain: string; active: number; accesspolicy: string }>(
    'SELECT address, name, domain, active, accesspolicy FROM alias ORDER BY address',
  )
  return scope ? rows.filter((row) => scope.includes(row.domain)) : rows
}

export async function getAlias(address: string) {
  const mail = normalizeEmail(address)
  const rows = await vmailQuery<{ address: string; name: string; domain: string; active: number; accesspolicy: string }>(
    'SELECT address, name, domain, active, accesspolicy FROM alias WHERE address = $1',
    [mail],
  )
  if (!rows[0]) throw new DirectoryError('Alias not found.', 404)
  const members = await vmailQuery<{ forwarding: string }>(
    'SELECT forwarding FROM forwardings WHERE address = $1 AND is_alias = 1 ORDER BY forwarding',
    [mail],
  )
  return { ...rows[0], members: members.map((row) => row.forwarding) }
}

export async function saveAlias(input: { address: string; name?: string; members: string[]; accesspolicy?: string; active?: boolean }) {
  const address = normalizeEmail(input.address)
  if (!isEmail(address)) throw new DirectoryError('Enter a valid alias address.')
  const domain = domainOf(address)
  const members = [...new Set(input.members.map(normalizeEmail).filter(isEmail))]
  if (members.length === 0) throw new DirectoryError('An alias needs at least one member.')
  return withVmail(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [address])
    const domainRow = await client.query<{ aliases: number; active: number }>('SELECT aliases, active FROM domain WHERE domain = $1', [domain])
    if (!domainRow.rows[0] || domainRow.rows[0].active !== 1) throw new DirectoryError('That domain is not available.')
    const existing = await client.query<{ address: string; active: number }>('SELECT address, active FROM alias WHERE address = $1', [address])
    if (!existing.rowCount) {
      const taken = await client.query(
        `SELECT 1 FROM mailbox WHERE username = $1 UNION ALL SELECT 1 FROM maillists WHERE address = $1 LIMIT 1`,
        [address],
      )
      if (taken.rowCount) throw new DirectoryError('That address is already in use.', 409)
      const count = await client.query<{ n: number }>('SELECT count(*)::int AS n FROM alias WHERE domain = $1', [domain])
      if (domainRow.rows[0].aliases > 0 && (count.rows[0]?.n || 0) >= domainRow.rows[0].aliases) {
        throw new DirectoryError('This domain has reached its alias limit.')
      }
      await client.query(
        `INSERT INTO alias (address, name, domain, accesspolicy, created, modified, active)
         VALUES ($1, $2, $3, $4, $5, $5, $6)`,
        [address, input.name || '', domain, input.accesspolicy || '', utcNowSql(), input.active === false ? 0 : 1],
      )
    } else {
      await client.query(
        `UPDATE alias SET name = COALESCE($2, name), accesspolicy = COALESCE($3, accesspolicy),
                active = COALESCE($4, active), modified = $5 WHERE address = $1`,
        [address, input.name ?? null, input.accesspolicy ?? null, input.active === undefined ? null : input.active ? 1 : 0, utcNowSql()],
      )
    }
    const active = input.active === undefined ? (existing.rows[0]?.active ?? 1) : input.active ? 1 : 0
    await client.query('DELETE FROM forwardings WHERE address = $1 AND is_alias = 1', [address])
    for (const member of members) {
      await client.query(
        `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_alias, active)
         VALUES ($1, $2, $3, $4, 1, $5)`,
        [address, member, domain, domainOf(member), active],
      )
    }
    return { address }
  })
}

export async function deleteAlias(address: string) {
  const mail = normalizeEmail(address)
  return withVmail(async (client) => {
    await client.query('DELETE FROM forwardings WHERE address = $1 AND is_alias = 1', [mail])
    await client.query('DELETE FROM alias WHERE address = $1', [mail])
    return { address: mail }
  })
}

export async function listAliasDomains(scope: string[] | null) {
  const rows = await vmailQuery<{ alias_domain: string; target_domain: string; active: number }>(
    'SELECT alias_domain, target_domain, active FROM alias_domain ORDER BY alias_domain',
  )
  return scope ? rows.filter((row) => scope.includes(row.target_domain)) : rows
}

export async function addAliasDomain(aliasDomain: string, targetDomain: string) {
  const alias = normalizeDomain(aliasDomain)
  const target = normalizeDomain(targetDomain)
  if (!isDomain(alias) || !isDomain(target)) throw new DirectoryError('Enter valid domain names.')
  return withVmail(async (client) => {
    const targetRow = await client.query('SELECT domain FROM domain WHERE domain = $1 AND active = 1', [target])
    if (!targetRow.rowCount) throw new DirectoryError('Target domain not found.', 404)
    await client.query(
      `INSERT INTO alias_domain (alias_domain, target_domain, created, modified, active)
       VALUES ($1, $2, $3, $3, 1)`,
      [alias, target, utcNowSql()],
    )
    return { alias, target }
  })
}

export async function getAliasDomain(aliasDomain: string) {
  const alias = normalizeDomain(aliasDomain)
  const rows = await vmailQuery<{ alias_domain: string; target_domain: string; active: number }>(
    'SELECT alias_domain, target_domain, active FROM alias_domain WHERE alias_domain = $1',
    [alias],
  )
  if (!rows[0]) throw new DirectoryError('Alias domain not found.', 404)
  return rows[0]
}

export async function removeAliasDomain(aliasDomain: string) {
  const alias = normalizeDomain(aliasDomain)
  await vmailQuery('DELETE FROM alias_domain WHERE alias_domain = $1', [alias])
  return { alias }
}

export async function getCatchAll(domain: string) {
  const name = normalizeDomain(domain)
  const rows = await vmailQuery<{ forwarding: string }>(
    'SELECT forwarding FROM forwardings WHERE address = $1 AND active = 1 ORDER BY forwarding',
    [name],
  )
  return rows.map((row) => row.forwarding)
}

export async function setCatchAll(domain: string, destinations: string[]) {
  const name = normalizeDomain(domain)
  const dests = [...new Set(destinations.map(normalizeEmail).filter(isEmail))]
  return withVmail(async (client) => {
    await client.query('DELETE FROM forwardings WHERE address = $1', [name])
    for (const dest of dests) {
      await client.query(
        `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_forwarding, active)
         VALUES ($1, $2, $1, $3, 1, 1)`,
        [name, dest, domainOf(dest)],
      )
    }
    return { domain: name, destinations: dests }
  })
}
