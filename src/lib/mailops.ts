import { poolFor } from './pg'
import { DirectoryError } from './directory'

function text(value: unknown): string {
  if (value == null) return ''
  if (Buffer.isBuffer(value)) return value.toString('utf8')
  return String(value)
}

async function rows<T extends Record<string, unknown>>(url: string | undefined, name: string, sql: string, params: unknown[] = []): Promise<T[]> {
  const result = await poolFor(url, name).query<T>(sql, params)
  return result.rows
}

export async function mailLog(limit = 100) {
  const found = await rows<{
    mail_id: Buffer
    time_iso: string
    from_addr: Buffer
    subject: Buffer
    size: number
    spam_level: number
    originating: string
  }>(
    process.env.AMAVIS_DATABASE_URL,
    'amavis',
    `SELECT mail_id, time_iso, from_addr, subject, size, spam_level, originating
       FROM msgs ORDER BY time_num DESC LIMIT $1`,
    [limit],
  )
  return found.map((row) => ({
    id: row.mail_id.toString('hex'),
    time: row.time_iso,
    from: text(row.from_addr),
    subject: text(row.subject),
    size: row.size,
    spam: row.spam_level,
    outbound: row.originating.trim() === 'Y',
  }))
}

export async function quarantineList() {
  const found = await rows<{ mail_id: Buffer; time_iso: string; from_addr: Buffer; subject: Buffer; spam_level: number; quar_type: string }>(
    process.env.AMAVIS_DATABASE_URL,
    'amavis',
    `SELECT mail_id, time_iso, from_addr, subject, spam_level, quar_type
       FROM msgs WHERE quar_type IS NOT NULL AND quar_type <> ' ' ORDER BY time_num DESC LIMIT 200`,
  )
  return found.map((row) => ({
    id: row.mail_id.toString('hex'),
    time: row.time_iso,
    from: text(row.from_addr),
    subject: text(row.subject),
    spam: row.spam_level,
    type: row.quar_type,
  }))
}

export async function deleteQuarantine(mailIdHex: string) {
  const id = Buffer.from(mailIdHex, 'hex')
  const pool = poolFor(process.env.AMAVIS_DATABASE_URL, 'amavis')
  await pool.query('DELETE FROM quarantine WHERE mail_id = $1', [id])
  await pool.query('DELETE FROM msgrcpt WHERE mail_id = $1', [id])
  await pool.query('DELETE FROM msgs WHERE mail_id = $1', [id])
}

export async function releaseQuarantine(mailIdHex: string) {
  const pool = poolFor(process.env.AMAVIS_DATABASE_URL, 'amavis')
  const found = await pool.query<{ mail_id: Buffer; secret_id: Buffer; quar_type: string }>(
    'SELECT mail_id, secret_id, quar_type FROM msgs WHERE mail_id = $1',
    [Buffer.from(mailIdHex, 'hex')],
  )
  const row = found.rows[0]
  if (!row) throw new DirectoryError('Quarantined message not found.', 404)
  const net = await import('net')
  const payload = [
    'request=release',
    `mail_id=${row.mail_id.toString()}`,
    `secret_id=${row.secret_id.toString()}`,
    `quar_type=${row.quar_type}`,
    '',
    '',
  ].join('\n')
  await new Promise<void>((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port: 9998 }, () => socket.end(payload))
    socket.setTimeout(8000, () => socket.destroy(new Error('quarantine release timed out')))
    socket.on('error', reject)
    socket.on('close', () => resolve())
  })
}

export async function listWblist() {
  return rows(process.env.AMAVIS_DATABASE_URL, 'amavis', 
    `SELECT w.rid, w.sid, w.wb, convert_from(r.email, 'UTF8') AS recipient, convert_from(s.email, 'UTF8') AS sender
       FROM wblist w
       JOIN mailaddr r ON r.id = w.rid
       JOIN mailaddr s ON s.id = w.sid
      ORDER BY recipient, sender`)
}

export async function listThrottle() {
  return rows(process.env.IREDAPD_DATABASE_URL, 'iredapd', 'SELECT id, account, kind, period, max_msgs, max_quota, msg_size FROM throttle ORDER BY account, kind')
}

export async function listGreylist() {
  return rows(process.env.IREDAPD_DATABASE_URL, 'iredapd', 'SELECT id, account, sender, comment, active FROM greylisting ORDER BY account, sender')
}

export async function listBanned() {
  return rows(process.env.FAIL2BAN_DATABASE_URL, 'fail2ban', 'SELECT id, ip, jail, hostname, country, failures, timestamp, remove, loglines FROM banned ORDER BY timestamp DESC LIMIT 200')
}

export async function requestUnban(id: number) {
  await poolFor(process.env.FAIL2BAN_DATABASE_URL, 'fail2ban').query('UPDATE banned SET remove = 1 WHERE id = $1', [id])
}

export async function listSpamPolicy() {
  return rows(process.env.AMAVIS_DATABASE_URL, 'amavis', 'SELECT id, policy_name, spam_lover, bypass_spam_checks, spam_tag2_level, spam_kill_level FROM policy ORDER BY id')
}
