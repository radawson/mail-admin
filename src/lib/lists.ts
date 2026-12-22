import { randomUUID } from 'crypto'
import { domainOf, isEmail, normalizeEmail } from './address'
import { DirectoryError } from './directory'
import { prisma } from './prisma'
import { vmailQuery, withVmail } from './pg'
import { utcNowSql } from './utc'

async function mlmmj(path: string, body: unknown) {
  const base = process.env.MLMMJADMIN_URL
  const token = process.env.MLMMJADMIN_TOKEN
  if (!base || !token) throw new DirectoryError('Mailing list service is not configured.', 503)
  const response = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-MLMMJADMIN-API-AUTH-TOKEN': token },
    body: JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as { _success?: boolean; _msg?: string }
  if (!response.ok || data._success === false) throw new DirectoryError(data._msg || 'Mailing list service failed.', 502)
}

export async function listLists(scope: string[] | null) {
  const rows = await vmailQuery<{ address: string; name: string; domain: string; active: number; accesspolicy: string; mlid: string }>(
    'SELECT address, name, domain, active, accesspolicy, mlid FROM maillists ORDER BY address',
  )
  return scope ? rows.filter((row) => scope.includes(row.domain)) : rows
}

export async function getList(address: string) {
  const mail = normalizeEmail(address)
  const rows = await vmailQuery<{ address: string; name: string; description: string; domain: string; active: number; accesspolicy: string; mlid: string }>(
    'SELECT address, name, description, domain, active, accesspolicy, mlid FROM maillists WHERE address = $1',
    [mail],
  )
  if (!rows[0]) throw new DirectoryError('List not found.', 404)
  const members = await vmailQuery<{ forwarding: string }>(
    'SELECT forwarding FROM forwardings WHERE address = $1 AND is_list = 1 ORDER BY forwarding',
    [mail],
  )
  return { ...rows[0], members: members.map((row) => row.forwarding) }
}

export async function createList(input: { address: string; name?: string; members?: string[] }) {
  const address = normalizeEmail(input.address)
  if (!isEmail(address)) throw new DirectoryError('Enter a valid list address.')
  const domain = domainOf(address)
  const mlid = randomUUID()
  await mlmmj(`/api/${address}`, { name: input.name || address })
  try {
    await withVmail(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [address])
      const taken = await client.query(
        `SELECT 1 FROM mailbox WHERE username = $1 UNION ALL SELECT 1 FROM alias WHERE address = $1 UNION ALL SELECT 1 FROM maillists WHERE address = $1 LIMIT 1`,
        [address],
      )
      if (taken.rowCount) throw new DirectoryError('That address is already in use.', 409)
      const domainRow = await client.query<{ maillists: number; active: number }>('SELECT maillists, active FROM domain WHERE domain = $1', [domain])
      if (!domainRow.rows[0] || domainRow.rows[0].active !== 1) throw new DirectoryError('That domain is not available.')
      const count = await client.query<{ n: number }>('SELECT count(*)::int AS n FROM maillists WHERE domain = $1', [domain])
      if (domainRow.rows[0].maillists > 0 && (count.rows[0]?.n || 0) >= domainRow.rows[0].maillists) {
        throw new DirectoryError('This domain has reached its list limit.')
      }
      await client.query(
        `INSERT INTO maillists (address, domain, transport, accesspolicy, name, mlid, created, modified, active)
         VALUES ($1, $2, $3, 'public', $4, $5, $6, $6, 1)`,
        [address, domain, `mlmmj:${domain}/${address.split('@')[0]}`, input.name || '', mlid, utcNowSql()],
      )
      for (const member of (input.members || []).map(normalizeEmail).filter(isEmail)) {
        await client.query(
          `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_list, active)
           VALUES ($1, $2, $3, $4, 1, 1)`,
          [address, member, domain, domainOf(member)],
        )
      }
    })
  } catch (error) {
    await prisma.pendingOp.create({
      data: { kind: 'list-create', target: address, step: 'sql', payload: { address }, lastError: error instanceof Error ? error.message : 'failed' },
    })
    throw error
  }
  return { address }
}

export async function updateList(address: string, input: { name?: string; active?: boolean; members?: string[] }) {
  const mail = normalizeEmail(address)
  return withVmail(async (client) => {
    const current = await client.query<{ domain: string }>('SELECT domain FROM maillists WHERE address = $1', [mail])
    if (!current.rows[0]) throw new DirectoryError('List not found.', 404)
    await client.query(
      `UPDATE maillists SET name = COALESCE($2, name), active = COALESCE($3, active), modified = $4 WHERE address = $1`,
      [mail, input.name ?? null, input.active === undefined ? null : input.active ? 1 : 0, utcNowSql()],
    )
    if (input.members) {
      await client.query('DELETE FROM forwardings WHERE address = $1 AND is_list = 1', [mail])
      for (const member of input.members.map(normalizeEmail).filter(isEmail)) {
        await client.query(
          `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_list, active)
           VALUES ($1, $2, $3, $4, 1, 1)`,
          [mail, member, current.rows[0].domain, domainOf(member)],
        )
      }
    }
    return { address: mail }
  })
}

export async function deleteList(address: string) {
  const mail = normalizeEmail(address)
  await withVmail(async (client) => {
    await client.query('DELETE FROM forwardings WHERE address = $1 AND is_list = 1', [mail])
    await client.query('DELETE FROM maillists WHERE address = $1', [mail])
  })
  try {
    await mlmmj(`/api/${mail}/delete`, {})
  } catch (error) {
    await prisma.pendingOp.create({
      data: { kind: 'list-delete', target: mail, step: 'mlmmj', payload: { address: mail }, lastError: error instanceof Error ? error.message : 'failed' },
    })
  }
  return { address: mail }
}
