import { addAliasDomain, listAliasDomains, removeAliasDomain } from '@/lib/aliases'
import { audit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json(await listAliasDomains(scopeOf(actor))))
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(z.object({ aliasDomain: z.string(), targetDomain: z.string() }), await readJson(request))
    if (!parsed.ok) return parsed.response
    if (!canAccessDomain(actor, parsed.data.targetDomain)) return json({ error: 'forbidden' }, 403)
    const saved = await addAliasDomain(parsed.data.aliasDomain, parsed.data.targetDomain)
    await audit(actor, 'alias-domain.add', saved.alias, { domain: saved.target }, ip)
    return json(saved, 201)
  })
}

export async function DELETE(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const alias = new URL(request.url).searchParams.get('alias') || ''
    await removeAliasDomain(alias)
    await audit(actor, 'alias-domain.remove', alias, {}, ip)
    return json({ alias })
  })
}
