import { deleteDomain, listDomains, updateDomain } from '@/lib/directory'
import { getCatchAll, setCatchAll } from '@/lib/aliases'
import { withAudit } from '@/lib/audit'
import { canAccessDomain, denyDomainAdmin } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

const updateSchema = z.object({
  description: z.string().optional(),
  active: z.boolean().optional(),
  defaultQuota: z.number().int().min(0).optional(),
  catchAll: z.array(z.string()).optional(),
})

export async function GET(request: Request, context: { params: Promise<{ domain: string }> }) {
  return withActor(request, false, async (actor) => {
    const { domain } = await context.params
    if (!canAccessDomain(actor, domain)) return json({ error: 'forbidden' }, 403)
    const domains = await listDomains(scopeOf(actor))
    const row = domains.find((item) => item.domain === domain)
    if (!row) return json({ error: 'not found' }, 404)
    return json({ ...row, catchAll: await getCatchAll(domain) })
  })
}

export async function PATCH(request: Request, context: { params: Promise<{ domain: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const { domain } = await context.params
    if (!canAccessDomain(actor, domain)) return json({ error: 'forbidden' }, 403)
    const parsed = parse(updateSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    if (parsed.data.defaultQuota !== undefined || parsed.data.active !== undefined) {
      const denied = denyDomainAdmin(actor, 'domain-limits')
      if (denied) return json({ error: denied }, 403)
    }
    await withAudit(actor, 'domain.update', domain, { domain, ...parsed.data }, ip, async () => {
      if (parsed.data.catchAll) await setCatchAll(domain, parsed.data.catchAll)
      await updateDomain(domain, parsed.data)
    })
    return json({ domain })
  })
}

export async function DELETE(request: Request, context: { params: Promise<{ domain: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    if (!actor.globalAdmin) return json({ error: 'Only a global admin can delete a domain.' }, 403)
    const { domain } = await context.params
    await withAudit(actor, 'domain.delete', domain, { domain }, ip, () => deleteDomain(domain))
    return json({ domain })
  })
}
