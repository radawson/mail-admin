import { deleteList, getList, updateList } from '@/lib/lists'
import { audit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

const schema = z.object({
  name: z.string().optional(),
  active: z.boolean().optional(),
  members: z.array(z.string()).optional(),
})

export async function GET(request: Request, context: { params: Promise<{ address: string }> }) {
  return withActor(request, false, async (actor) => {
    const list = await getList(decodeURIComponent((await context.params).address))
    if (!canAccessDomain(actor, String(list.domain))) return json({ error: 'forbidden' }, 403)
    return json(list)
  })
}

export async function PATCH(request: Request, context: { params: Promise<{ address: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const address = decodeURIComponent((await context.params).address)
    const list = await getList(address)
    if (!canAccessDomain(actor, String(list.domain))) return json({ error: 'forbidden' }, 403)
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    await updateList(address, parsed.data)
    await audit(actor, 'list.update', String(list.address), { domain: String(list.domain) }, ip)
    return json({ address: list.address })
  })
}

export async function DELETE(request: Request, context: { params: Promise<{ address: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const address = decodeURIComponent((await context.params).address)
    const list = await getList(address)
    if (!canAccessDomain(actor, String(list.domain))) return json({ error: 'forbidden' }, 403)
    await deleteList(address)
    await audit(actor, 'list.delete', String(list.address), { domain: String(list.domain) }, ip)
    return json({ address: list.address })
  })
}
