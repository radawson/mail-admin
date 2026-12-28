import { createMailbox, listMailboxes } from '@/lib/directory'
import { withAudit } from '@/lib/audit'
import { canAccessDomain, quotaDenied } from '@/lib/authz'
import { domainOf } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { forbidden, scopeOf, withActor } from '@/lib/api'
import { domainMaxQuota } from '@/lib/mailbox-access'
import { z } from 'zod'

const createSchema = z.object({
  email: z.string().email(),
  name: z.string().default(''),
  password: z.string().min(1),
  quota: z.number().int().min(0).optional(),
})

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    const domain = new URL(request.url).searchParams.get('domain') || undefined
    if (domain && !canAccessDomain(actor, domain)) return json({ error: 'forbidden' }, 403)
    return json(await listMailboxes(scopeOf(actor), domain))
  })
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(createSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const domain = domainOf(parsed.data.email)
    if (!canAccessDomain(actor, domain)) return forbidden(actor, ip, 'mailbox.create', parsed.data.email)
    const denied = quotaDenied(actor, parsed.data.quota, await domainMaxQuota(domain))
    if (denied) return json({ error: denied }, 403)
    const created = await withAudit(actor, 'mailbox.create', parsed.data.email, { domain }, ip, () => createMailbox(parsed.data))
    return json(created, 201)
  })
}
