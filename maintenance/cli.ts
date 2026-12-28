import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { execFile } from 'child_process'
import { promisify } from 'util'
import pg from 'pg'
import { decidePurge, removeMailboxDir } from '../src/lib/purge.ts'

const execFileAsync = promisify(execFile)
const job = process.argv[2]

async function record(jobName: string, ok: boolean, summary: unknown, dryRun: boolean) {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  await pool.query(
    `INSERT INTO "MaintenanceRun" (id, job, "startedAt", "finishedAt", ok, "dryRun", summary)
     VALUES ($1, $2, NOW(), NOW(), $3, $4, $5)`,
    [`run_${Date.now()}`, jobName, ok, dryRun, JSON.stringify(summary)],
  )
  await pool.end()
}

async function pruneAmavis() {
  const pool = new pg.Pool({ connectionString: process.env.AMAVIS_DATABASE_URL })
  const mailDays = Number(process.env.AMAVIS_MAILLOG_DAYS || 3)
  const quarDays = Number(process.env.AMAVIS_QUARANTINE_DAYS || 7)
  const quar = await pool.query(`DELETE FROM msgs WHERE quar_type = 'Q' AND time_num < EXTRACT(EPOCH FROM NOW()) - $1`, [quarDays * 86400])
  const logs = await pool.query(`DELETE FROM msgs WHERE time_num < EXTRACT(EPOCH FROM NOW()) - $1`, [mailDays * 86400])
  await pool.query('DELETE FROM msgrcpt WHERE NOT EXISTS (SELECT 1 FROM msgs WHERE msgs.mail_id = msgrcpt.mail_id)')
  await pool.query('DELETE FROM quarantine WHERE NOT EXISTS (SELECT 1 FROM msgs WHERE msgs.mail_id = quarantine.mail_id)')
  await pool.end()
  return { quarantine: quar.rowCount, messages: logs.rowCount }
}

async function purgeMailboxes() {
  const dryRun = process.env.PURGE_DRY_RUN !== 'false'
  const cap = Number(process.env.PURGE_MAX_PER_RUN || 20)
  const store = process.env.MAIL_STORE || '/var/vmail/vmail1'
  const pool = new pg.Pool({ connectionString: process.env.VMAIL_DATABASE_URL })
  const due = await pool.query<{ id: number; username: string; maildir: string; delete_date: string | null }>(
    `SELECT id, username, maildir, delete_date::text FROM deleted_mailboxes WHERE delete_date IS NOT NULL AND delete_date <= CURRENT_DATE`,
  )
  if (due.rows.length > cap) {
    await pool.end()
    return { stopped: true, due: due.rows.length, cap }
  }
  const live = await pool.query<{ path: string }>(
    `SELECT storagebasedirectory || '/' || storagenode || '/' || maildir AS path FROM mailbox`,
  )
  const today = new Date().toISOString().slice(0, 10)
  const decisions = []
  const app = dryRun ? null : new pg.Pool({ connectionString: process.env.DATABASE_URL })
  for (const row of due.rows) {
    const decision = await decidePurge({ id: row.id, username: row.username, maildir: row.maildir, deleteDate: row.delete_date }, store, live.rows.map((item) => item.path), today)
    decisions.push(decision)
    if (decision.action === 'remove' && decision.path && !dryRun) {
      await removeMailboxDir(decision.path)
      await pool.query('DELETE FROM deleted_mailboxes WHERE id = $1', [row.id])
      await app?.query('DELETE FROM "MailboxArchive" WHERE username = $1', [row.username])
    }
  }
  await pool.end()
  await app?.end()
  return { dryRun, decisions }
}

async function statusSnapshot() {
  const services = ['postfix', 'dovecot', 'sogo', 'amavis', 'clamav-daemon', 'spamd', 'iredapd', 'mlmmjadmin', 'nginx', 'fail2ban', 'postgresql']
  const states: Record<string, string> = {}
  for (const service of services) {
    try {
      const { stdout } = await execFileAsync('systemctl', ['is-active', service])
      states[service] = stdout.trim()
    } catch {
      states[service] = 'unknown'
    }
  }
  const file = process.env.STATUS_FILE || '/var/lib/mail-admin/status.json'
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify({ at: new Date().toISOString(), services: states }, null, 2))
  return { file, services: states }
}

async function pruneApp() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  const days = Number(process.env.AUDIT_KEEP_DAYS || 365)
  const removed = await pool.query(`DELETE FROM "AuditLog" WHERE at < NOW() - ($1 || ' days')::interval`, [days])
  await pool.end()
  return { auditRemoved: removed.rowCount }
}

const runners: Record<string, () => Promise<unknown>> = {
  'prune-amavisd': pruneAmavis,
  'prune-app': pruneApp,
  'purge-mailboxes': purgeMailboxes,
  'status-snapshot': statusSnapshot,
}

if (!runners[job]) {
  console.error('usage: maintenance/cli.ts <prune-amavisd|prune-app|purge-mailboxes|status-snapshot>')
  process.exit(1)
}

runners[job]()
  .then(async (summary) => {
    await record(job, true, summary, process.env.PURGE_DRY_RUN !== 'false' && job === 'purge-mailboxes')
    console.log(JSON.stringify(summary))
  })
  .catch(async (error) => {
    await record(job, false, { error: error instanceof Error ? error.message : 'failed' }, false).catch(() => undefined)
    console.error(error)
    process.exit(1)
  })
