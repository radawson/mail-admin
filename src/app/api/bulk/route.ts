import { deleteMailbox, updateMailbox } from '@/lib/directory'
import { audit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { domainOf, normalizeEmail } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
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
    const results = []
    for (const raw of parsed.data.emails) {
      const email = normalizeEmail(raw)
      if (!canAccessDomain(actor, domainOf(email))) {
        results.push({ email, ok: false, error: 'forbidden' })
        continue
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
    await audit(actor, 'mailbox.bulk', parsed.data.action, { count: results.length }, ip)
    return json({ results })
  })
}
