import { createMailbox } from '@/lib/directory'
import { parseCsv } from '@/lib/csv'
import { passwordProblems } from '@/lib/password-policy'
import { withAudit } from '@/lib/audit'
import { canAccessDomain, quotaDenied } from '@/lib/authz'
import { domainMaxQuota } from '@/lib/mailbox-access'
import { domainOf, isEmail, normalizeEmail } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

const schema = z.object({ csv: z.string().min(1), commit: z.boolean().default(false) })

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const rows = parseCsv(parsed.data.csv)
    const preview = []
    for (const [index, row] of rows.entries()) {
      const email = normalizeEmail(row.email || '')
      const errors: string[] = []
      if (!isEmail(email)) errors.push('invalid email')
      else if (!canAccessDomain(actor, domainOf(email))) errors.push('outside your domains')
      else {
        const quota = row.quota ? Number(row.quota) : undefined
        const denied = quotaDenied(actor, quota, await domainMaxQuota(domainOf(email)))
        if (denied) errors.push(denied)
      }
      errors.push(...passwordProblems(row.password || ''))
      preview.push({ line: index + 2, email, name: row.name || '', quota: row.quota || '', errors })
    }
    if (!parsed.data.commit) return json({ preview })
    const results: { line: number; email: string; name: string; quota: string; errors: string[]; ok: boolean }[] = []
    for (const row of preview) {
      if (row.errors.length) {
        results.push({ ...row, ok: false })
        continue
      }
      try {
        const source = rows[row.line - 2]
        await createMailbox({ email: row.email, name: row.name, password: source.password, quota: source.quota ? Number(source.quota) : undefined })
        results.push({ ...row, ok: true, errors: [] })
      } catch (error) {
        results.push({ ...row, ok: false, errors: [error instanceof Error ? error.message : 'failed'] })
      }
    }
    await withAudit(actor, 'mailbox.import', 'csv', { rows: results.length, created: results.filter((row) => row.ok).length }, ip, async () => results)
    return json({ results })
  })
}
