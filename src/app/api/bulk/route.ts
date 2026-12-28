import { deleteMailbox, updateMailbox } from '@/lib/directory'
import { withAudit } from '@/lib/audit'
import { canAccessDomain, quotaDenied, targetIsProtected } from '@/lib/authz'
import { domainOf, normalizeEmail } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { domainMaxQuota, loadMailboxTarget } from '@/lib/mailbox-access'
import { z } from 'zod'

const schema = z.object({
  emails: z.array(z.string()).min(1),
  action: z.enum(['enable', 'disable', 'quota', 'delete']),
  quota: z.number().int().min(0).optional(),
  keepDays: z.number().int().nullable().optional(),
})

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const results: { email: string; ok: boolean; error?: string }[] = []
    for (const raw of parsed.data.emails) {
      const email = normalizeEmail(raw)
      const target = await loadMailboxTarget(email)
      if (!target || !canAccessDomain(actor, target.domain || domainOf(email))) {
        results.push({ email, ok: false, error: 'forbidden' })
        continue
      }
      if (targetIsProtected({ isglobaladmin: target.isglobaladmin, domains: target.domains }, actor)) {
        results.push({ email, ok: false, error: 'You cannot change this account.' })
        continue
      }
      if (parsed.data.action === 'quota') {
        const denied = quotaDenied(actor, parsed.data.quota ?? 0, await domainMaxQuota(target.domain))
        if (denied) {
          results.push({ email, ok: false, error: denied })
          continue
        }
      }
      try {
        if (parsed.data.action === 'delete') await deleteMailbox(email, parsed.data.keepDays ?? 7, actor.email)
        else if (parsed.data.action === 'quota') await updateMailbox(email, { quota: parsed.data.quota ?? 0 })
        else await updateMailbox(email, { active: parsed.data.action === 'enable' })
        results.push({ email, ok: true })
      } catch (error) {
        results.push({ email, ok: false, error: error instanceof Error ? error.message : 'failed' })
      }
    }
    await withAudit(actor, 'mailbox.bulk', parsed.data.action, { count: results.length }, ip, async () => results)
    return json({ results })
  })
}
