import { createList, listLists } from '@/lib/lists'
import { withAudit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { domainOf } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

const schema = z.object({
  address: z.string().email(),
  name: z.string().optional(),
  members: z.array(z.string()).optional(),
})

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json(await listLists(scopeOf(actor))))
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    if (!canAccessDomain(actor, domainOf(parsed.data.address))) return json({ error: 'forbidden' }, 403)
    const created = await withAudit(actor, 'list.create', parsed.data.address, { domain: domainOf(parsed.data.address) }, ip, () => createList(parsed.data))
    return json(created, 201)
  })
}
