import { domainOf, isEmail, normalizeDomain, normalizeEmail } from './address'
import { DirectoryError } from './directory'
import { vmailQuery, withVmail } from './pg'
import { utcNowSql } from './utc'

type BccKind = 'sender_bcc_user' | 'recipient_bcc_user' | 'sender_bcc_domain' | 'recipient_bcc_domain'

export async function getBcc(kind: BccKind, key: string) {
  const column = kind.endsWith('domain') ? 'domain' : 'username'
  const rows = await vmailQuery<{ bcc_address: string }>(`SELECT bcc_address FROM ${kind} WHERE ${column} = $1`, [key])
  return rows[0]?.bcc_address || ''
}

export async function setBcc(kind: BccKind, key: string, bcc: string) {
  const target = kind.endsWith('domain') ? normalizeDomain(key) : normalizeEmail(key)
  const address = bcc ? normalizeEmail(bcc) : ''
  if (address && !isEmail(address)) throw new DirectoryError('Enter a valid BCC address.')
  const column = kind.endsWith('domain') ? 'domain' : 'username'
  return withVmail(async (client) => {
    await client.query(`DELETE FROM ${kind} WHERE ${column} = $1`, [target])
    if (address) {
      if (kind.endsWith('domain')) {
        await client.query(
          `INSERT INTO ${kind} (domain, bcc_address, created, modified, active) VALUES ($1, $2, $3, $3, 1)`,
          [target, address, utcNowSql()],
        )
      } else {
        await client.query(
          `INSERT INTO ${kind} (username, bcc_address, domain, created, modified, active) VALUES ($1, $2, $3, $4, $4, 1)`,
          [target, address, domainOf(target), utcNowSql()],
        )
      }
    }
    return { key: target, bcc: address }
  })
}
