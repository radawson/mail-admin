import { deleteAlias, getAlias, saveAlias } from '@/lib/aliases'
import { audit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

const schema = z.object({
  name: z.string().optional(),
  members: z.array(z.string()).min(1),
  accesspolicy: z.string().optional(),
  active: z.boolean().optional(),
})

export async function GET(request: Request, context: { params: Promise<{ address: string }> }) {
  return withActor(request, false, async (actor) => {
    const alias = await getAlias(decodeURIComponent((await context.params).address))
    if (!canAccessDomain(actor, alias.domain)) return json({ error: 'forbidden' }, 403)
    return json(alias)
  })
}

export async function PATCH(request: Request, context: { params: Promise<{ address: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const address = decodeURIComponent((await context.params).address)
    const current = await getAlias(address)
    if (!canAccessDomain(actor, current.domain)) return json({ error: 'forbidden' }, 403)
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    await saveAlias({ address, ...parsed.data })
    await audit(actor, 'alias.save', current.address, { domain: current.domain }, ip)
    return json({ address: current.address })
  })
}

export async function DELETE(request: Request, context: { params: Promise<{ address: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const address = decodeURIComponent((await context.params).address)
    const current = await getAlias(address)
    if (!canAccessDomain(actor, current.domain)) return json({ error: 'forbidden' }, 403)
    await deleteAlias(address)
    await audit(actor, 'alias.delete', current.address, { domain: current.domain }, ip)
    return json({ address: current.address })
  })
}
