import type { PoolClient } from 'pg'
import { domainOf, isDomain, isEmail, normalizeDomain, normalizeEmail } from './address'
import { maildirFor } from './maildir'
import { hashSsha512 } from './ssha512'
import { passwordProblems } from './password-policy'
import { SERVICE_GROUPS, SOGO_FLAGS, assertServiceColumn, type ServiceName } from './services'
import { vmailQuery, withVmail } from './pg'
import { utcNowSql } from './utc'

export class DirectoryError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

async function lockAddress(client: PoolClient, address: string) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [address])
}

async function addressTaken(client: PoolClient, address: string): Promise<boolean> {
  const result = await client.query(
    `SELECT 1 FROM mailbox WHERE username = $1
     UNION ALL SELECT 1 FROM alias WHERE address = $1
     UNION ALL SELECT 1 FROM maillists WHERE address = $1
     LIMIT 1`,
    [address],
  )
  return (result.rowCount || 0) > 0
}

async function domainRow(client: PoolClient, domain: string) {
  const result = await client.query<{ domain: string; mailboxes: number; aliases: number; maillists: number; settings: string; active: number }>(
    'SELECT domain, mailboxes, aliases, maillists, settings, active FROM domain WHERE domain = $1',
    [domain],
  )
  return result.rows[0]
}

function parseSettings(raw: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of raw.split(';')) {
    const [key, value] = part.split(':')
    if (key && value !== undefined) out[key] = value
  }
  return out
}

async function countUnder(client: PoolClient, table: 'mailbox' | 'alias' | 'maillists', domain: string): Promise<number> {
  const result = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table} WHERE domain = $1`, [domain])
  return result.rows[0]?.n || 0
}

export async function listDomains(scope: string[] | null) {
  const rows = await vmailQuery<{
    domain: string
    description: string
    mailboxes: number
    aliases: number
    maillists: number
    active: number
    settings: string
  }>('SELECT domain, description, mailboxes, aliases, maillists, active, settings FROM domain ORDER BY domain')
  const filtered = scope ? rows.filter((row) => scope.includes(row.domain)) : rows
  const counts = await vmailQuery<{ domain: string; users: number; alias_count: number; list_count: number }>(
    `SELECT d.domain,
            (SELECT count(*) FROM mailbox m WHERE m.domain = d.domain)::int AS users,
            (SELECT count(*) FROM alias a WHERE a.domain = d.domain)::int AS alias_count,
            (SELECT count(*) FROM maillists l WHERE l.domain = d.domain)::int AS list_count
       FROM domain d`,
  )
  const byDomain = new Map(counts.map((row) => [row.domain, row]))
  return filtered.map((row) => ({ ...row, counts: byDomain.get(row.domain) }))
}

export async function createDomain(input: { domain: string; description?: string; defaultQuota?: number }) {
  const domain = normalizeDomain(input.domain)
  if (!isDomain(domain)) throw new DirectoryError('Enter a valid domain name.')
  return withVmail(async (client) => {
    await lockAddress(client, domain)
    const existing = await domainRow(client, domain)
    if (existing) throw new DirectoryError('That domain already exists.', 409)
    const quota = input.defaultQuota ?? 1024
    await client.query(
      `INSERT INTO domain (domain, description, settings, transport, created, modified)
       VALUES ($1, $2, $3, 'dovecot', $4, $4)`,
      [domain, input.description || '', `default_user_quota:${quota};`, utcNowSql()],
    )
    return { domain }
  })
}

export async function updateDomain(domainName: string, input: { description?: string; active?: boolean; defaultQuota?: number }) {
  const domain = normalizeDomain(domainName)
  return withVmail(async (client) => {
    const row = await domainRow(client, domain)
    if (!row) throw new DirectoryError('Domain not found.', 404)
    const settings = parseSettings(row.settings)
    if (input.defaultQuota !== undefined) settings.default_user_quota = String(input.defaultQuota)
    const settingsText = Object.entries(settings).map(([key, value]) => `${key}:${value}`).join(';') + (Object.keys(settings).length ? ';' : '')
    await client.query(
      `UPDATE domain
          SET description = COALESCE($2, description),
              active = COALESCE($3, active),
              settings = $4,
              modified = $5
        WHERE domain = $1`,
      [domain, input.description ?? null, input.active === undefined ? null : input.active ? 1 : 0, settingsText, utcNowSql()],
    )
    return { domain }
  })
}

export async function deleteDomain(domainName: string) {
  const domain = normalizeDomain(domainName)
  return withVmail(async (client) => {
    const users = await countUnder(client, 'mailbox', domain)
    const aliases = await countUnder(client, 'alias', domain)
    const lists = await countUnder(client, 'maillists', domain)
    if (users || aliases || lists) throw new DirectoryError('Remove every mailbox, alias, and list before deleting the domain.')
    await client.query('DELETE FROM alias_domain WHERE target_domain = $1 OR alias_domain = $1', [domain])
    await client.query('DELETE FROM domain_admins WHERE domain = $1', [domain])
    await client.query('DELETE FROM domain WHERE domain = $1', [domain])
    return { domain }
  })
}

export async function listMailboxes(scope: string[] | null, domain?: string) {
  const rows = await vmailQuery<{
    username: string
    name: string
    domain: string
    quota: number
    active: number
    isadmin: number
    isglobaladmin: number
    enablesogo: number
    used_bytes: number | null
  }>(
    `SELECT m.username, m.name, m.domain, m.quota, m.active, m.isadmin, m.isglobaladmin, m.enablesogo, q.bytes AS used_bytes
       FROM mailbox m
       LEFT JOIN used_quota q ON q.username = m.username
      WHERE ($1::text IS NULL OR m.domain = $1)
      ORDER BY m.username`,
    [domain || null],
  )
  const visible = scope ? rows.filter((row) => scope.includes(row.domain)) : rows
  if (visible.length === 0) return visible.map((row) => ({ ...row, forwards: [] as string[] }))
  const forwards = await vmailQuery<{ address: string; forwarding: string }>(
    `SELECT address, forwarding FROM forwardings
      WHERE is_forwarding = 1 AND forwarding <> address AND address = ANY($1::text[])
      ORDER BY forwarding`,
    [visible.map((row) => row.username)],
  )
  const byAddress = new Map<string, string[]>()
  for (const item of forwards) {
    const list = byAddress.get(item.address) || []
    list.push(item.forwarding)
    byAddress.set(item.address, list)
  }
  return visible.map((row) => ({ ...row, forwards: byAddress.get(row.username) || [] }))
}

export async function getMailbox(email: string) {
  const username = normalizeEmail(email)
  const rows = await vmailQuery<Record<string, unknown> & { domain: string; password?: string }>(
    `SELECT m.*, q.bytes AS used_bytes, q.messages AS used_messages
       FROM mailbox m
       LEFT JOIN used_quota q ON q.username = m.username
      WHERE m.username = $1`,
    [username],
  )
  const mailbox = rows[0]
  if (!mailbox) throw new DirectoryError('Mailbox not found.', 404)
  delete mailbox.password
  const forwards = await vmailQuery<{ forwarding: string }>(
    `SELECT forwarding FROM forwardings
      WHERE address = $1 AND is_forwarding = 1 AND forwarding <> address
      ORDER BY forwarding`,
    [username],
  )
  return { ...mailbox, forwards: forwards.map((row) => row.forwarding) }
}

export async function createMailbox(input: { email: string; name: string; password: string; quota?: number }) {
  const email = normalizeEmail(input.email)
  if (!isEmail(email)) throw new DirectoryError('Enter a valid email address.')
  const problems = passwordProblems(input.password)
  if (problems.length) throw new DirectoryError(problems.join(' '))
  const domain = domainOf(email)
  return withVmail(async (client) => {
    await lockAddress(client, email)
    const row = await domainRow(client, domain)
    if (!row || row.active !== 1) throw new DirectoryError('That domain is not available.')
    if (await addressTaken(client, email)) throw new DirectoryError('That address is already in use.', 409)
    if (row.mailboxes > 0 && (await countUnder(client, 'mailbox', domain)) >= row.mailboxes) {
      throw new DirectoryError('This domain has reached its mailbox limit.')
    }
    const settings = parseSettings(row.settings)
    const quota = input.quota ?? Number(settings.default_user_quota || 1024)
    const now = utcNowSql()
    await client.query(
      `INSERT INTO mailbox
         (username, password, name, quota, domain, maildir, passwordlastchange, created, modified, language)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $7, $8)`,
      [email, hashSsha512(input.password), input.name || '', quota, domain, maildirFor(email), now, settings.default_language || ''],
    )
    await client.query(
      `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_forwarding, active)
       VALUES ($1, $1, $2, $2, 1, 1)`,
      [email, domain],
    )
    return { email }
  })
}

export async function updateMailbox(
  email: string,
  input: {
    name?: string
    quota?: number
    active?: boolean
    password?: string
    services?: Partial<Record<ServiceName, boolean>>
    sogo?: Partial<Record<(typeof SOGO_FLAGS)[number], boolean>>
    forwards?: string[]
  },
) {
  const username = normalizeEmail(email)
  if (input.password) {
    const problems = passwordProblems(input.password)
    if (problems.length) throw new DirectoryError(problems.join(' '))
  }
  return withVmail(async (client) => {
    const current = await client.query<{ domain: string; active: number }>('SELECT domain, active FROM mailbox WHERE username = $1', [username])
    if (!current.rows[0]) throw new DirectoryError('Mailbox not found.', 404)
    const domain = current.rows[0].domain
    const sets: string[] = ['modified = $2']
    const params: unknown[] = [username, utcNowSql()]
    const add = (sql: string, value: unknown) => {
      params.push(value)
      sets.push(sql.replace('?', `$${params.length}`))
    }
    if (input.name !== undefined) add('name = ?', input.name)
    if (input.quota !== undefined) add('quota = ?', input.quota)
    if (input.active !== undefined) add('active = ?', input.active ? 1 : 0)
    if (input.password) {
      add('password = ?', hashSsha512(input.password))
      sets.push('passwordlastchange = $2')
    }
    if (input.services) {
      for (const [service, enabled] of Object.entries(input.services) as [ServiceName, boolean][]) {
        for (const column of SERVICE_GROUPS[service]) {
          add(`${assertServiceColumn(column)} = ?`, enabled ? 1 : 0)
        }
      }
    }
    if (input.sogo) {
      for (const [column, enabled] of Object.entries(input.sogo)) {
        add(`${assertServiceColumn(column)} = ?`, enabled ? 'y' : 'n')
      }
    }
    await client.query(`UPDATE mailbox SET ${sets.join(', ')} WHERE username = $1`, params)
    if (input.active !== undefined) {
      await client.query('UPDATE forwardings SET active = $2 WHERE address = $1', [username, input.active ? 1 : 0])
    }
    if (input.forwards) {
      await client.query('DELETE FROM forwardings WHERE address = $1 AND is_forwarding = 1 AND forwarding <> address', [username])
      for (const dest of input.forwards.map(normalizeEmail)) {
        if (!isEmail(dest) || dest === username) continue
        await client.query(
          `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_forwarding, active)
           VALUES ($1, $2, $3, $4, 1, 1)
           ON CONFLICT (address, forwarding) DO UPDATE SET active = 1, is_forwarding = 1`,
          [username, dest, domain, domainOf(dest)],
        )
      }
    }
    return { email: username }
  })
}

export async function deleteMailbox(email: string, keepDays: number | null, admin: string) {
  const username = normalizeEmail(email)
  return withVmail(async (client) => {
    const current = await client.query('SELECT username FROM mailbox WHERE username = $1', [username])
    if (!current.rowCount) throw new DirectoryError('Mailbox not found.', 404)
    await client.query(
      `INSERT INTO deleted_mailboxes (username, maildir, domain, admin, delete_date, bytes, messages)
       SELECT m.username,
              m.storagebasedirectory || '/' || m.storagenode || '/' || m.maildir,
              split_part(m.username, '@', 2),
              $2,
              CASE WHEN $3::int IS NULL THEN NULL ELSE (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date + $3::int END,
              COALESCE(q.bytes, 0),
              COALESCE(q.messages, 0)
         FROM mailbox m
         LEFT JOIN used_quota q ON q.username = m.username
        WHERE m.username = $1`,
      [username, admin, keepDays],
    )
    await client.query('DELETE FROM forwardings WHERE address = $1 OR forwarding = $1', [username])
    await client.query('DELETE FROM domain_admins WHERE username = $1', [username])
    await client.query('DELETE FROM mailbox WHERE username = $1', [username])
    return { email: username }
  })
}

export async function listDeleted(scope: string[] | null) {
  const rows = await vmailQuery<{ id: number; username: string; domain: string; maildir: string; delete_date: string | null; admin: string }>(
    'SELECT id, username, domain, maildir, delete_date, admin FROM deleted_mailboxes ORDER BY id DESC',
  )
  return scope ? rows.filter((row) => scope.includes(row.domain)) : rows
}

export async function restoreMailbox(id: number, password: string) {
  const problems = passwordProblems(password)
  if (problems.length) throw new DirectoryError(problems.join(' '))
  return withVmail(async (client) => {
    const found = await client.query<{ username: string; maildir: string; domain: string }>(
      'SELECT username, maildir, domain FROM deleted_mailboxes WHERE id = $1',
      [id],
    )
    const row = found.rows[0]
    if (!row) throw new DirectoryError('Deleted mailbox not found.', 404)
    await lockAddress(client, row.username)
    if (await addressTaken(client, row.username)) throw new DirectoryError('That address is in use again.', 409)
    const relative = row.maildir.replace(/^\/var\/vmail\/vmail1\//, '')
    const now = utcNowSql()
    await client.query(
      `INSERT INTO mailbox (username, password, name, domain, maildir, passwordlastchange, created, modified)
       VALUES ($1, $2, '', $3, $4, $5, $5, $5)`,
      [row.username, hashSsha512(password), row.domain, relative, now],
    )
    await client.query(
      `INSERT INTO forwardings (address, forwarding, domain, dest_domain, is_forwarding, active)
       VALUES ($1, $1, $2, $2, 1, 1)`,
      [row.username, row.domain],
    )
    await client.query('DELETE FROM deleted_mailboxes WHERE id = $1', [id])
    return { email: row.username, maildir: row.maildir }
  })
}

export async function setDeleteDate(id: number, deleteDate: string | null) {
  await vmailQuery('UPDATE deleted_mailboxes SET delete_date = $2 WHERE id = $1', [id, deleteDate])
}
