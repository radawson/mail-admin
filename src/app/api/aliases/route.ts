import { listAliases, saveAlias } from '@/lib/aliases'
import { withAudit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { domainOf } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

const schema = z.object({
  address: z.string().email(),
  name: z.string().optional(),
  members: z.array(z.string()).min(1),
  accesspolicy: z.string().optional(),
  active: z.boolean().optional(),
})

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json(await listAliases(scopeOf(actor))))
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    if (!canAccessDomain(actor, domainOf(parsed.data.address))) return json({ error: 'forbidden' }, 403)
    const saved = await withAudit(actor, 'alias.save', parsed.data.address, { domain: domainOf(parsed.data.address) }, ip, () => saveAlias(parsed.data))
    return json(saved, 201)
  })
}
