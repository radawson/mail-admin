import { addAliasDomain, getAliasDomain, listAliasDomains, removeAliasDomain } from '@/lib/aliases'
import { withAudit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { forbidden, scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json(await listAliasDomains(scopeOf(actor))))
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(z.object({ aliasDomain: z.string(), targetDomain: z.string() }), await readJson(request))
    if (!parsed.ok) return parsed.response
    if (!canAccessDomain(actor, parsed.data.targetDomain)) return forbidden(actor, ip, 'alias-domain.add', parsed.data.targetDomain)
    const saved = await withAudit(actor, 'alias-domain.add', parsed.data.aliasDomain, { domain: parsed.data.targetDomain }, ip, () =>
      addAliasDomain(parsed.data.aliasDomain, parsed.data.targetDomain),
    )
    return json(saved, 201)
  })
}

export async function DELETE(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const alias = new URL(request.url).searchParams.get('alias') || ''
    const current = await getAliasDomain(alias)
    if (!canAccessDomain(actor, current.target_domain)) return forbidden(actor, ip, 'alias-domain.remove', current.alias_domain)
    await withAudit(actor, 'alias-domain.remove', current.alias_domain, { domain: current.target_domain }, ip, () => removeAliasDomain(current.alias_domain))
    return json({ alias: current.alias_domain })
  })
}
