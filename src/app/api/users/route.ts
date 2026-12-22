import { createMailbox, listMailboxes } from '@/lib/directory'
import { audit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { domainOf } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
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
    if (!canAccessDomain(actor, domainOf(parsed.data.email))) return json({ error: 'forbidden' }, 403)
    const created = await createMailbox(parsed.data)
    await audit(actor, 'mailbox.create', created.email, { domain: domainOf(created.email) }, ip)
    return json(created, 201)
  })
}
