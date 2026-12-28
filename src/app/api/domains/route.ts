import { createDomain, listDomains } from '@/lib/directory'
import { withAudit } from '@/lib/audit'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

const createSchema = z.object({
  domain: z.string().min(3),
  description: z.string().optional(),
  defaultQuota: z.number().int().min(0).optional(),
})

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json(await listDomains(scopeOf(actor))))
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    if (!actor.globalAdmin) return json({ error: 'Only a global admin can add a domain.' }, 403)
    const parsed = parse(createSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const created = await withAudit(actor, 'domain.create', parsed.data.domain, { domain: parsed.data.domain }, ip, () => createDomain(parsed.data))
    return json(created, 201)
  })
}
