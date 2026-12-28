import { getBcc, setBcc } from '@/lib/bcc'
import { withAudit } from '@/lib/audit'
import { canAccessDomain, denyDomainAdmin } from '@/lib/authz'
import { domainOf } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

const kinds = ['sender_bcc_user', 'recipient_bcc_user', 'sender_bcc_domain', 'recipient_bcc_domain'] as const

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    const url = new URL(request.url)
    const kind = url.searchParams.get('kind') as (typeof kinds)[number]
    const key = url.searchParams.get('key') || ''
    if (!kinds.includes(kind)) return json({ error: 'unknown kind' }, 400)
    const domain = kind.endsWith('domain') ? key : domainOf(key)
    if (!canAccessDomain(actor, domain)) return json({ error: 'forbidden' }, 403)
    return json({ bcc: await getBcc(kind, key) })
  })
}

export async function PUT(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(z.object({ kind: z.enum(kinds), key: z.string(), bcc: z.string() }), await readJson(request))
    if (!parsed.ok) return parsed.response
    const domain = parsed.data.kind.endsWith('domain') ? parsed.data.key : domainOf(parsed.data.key)
    if (!canAccessDomain(actor, domain)) return json({ error: 'forbidden' }, 403)
    if (parsed.data.kind.endsWith('domain')) {
      const denied = denyDomainAdmin(actor, 'domain-limits')
      if (denied) return json({ error: denied }, 403)
    }
    const saved = await withAudit(actor, 'bcc.set', parsed.data.key, { domain, kind: parsed.data.kind }, ip, () =>
      setBcc(parsed.data.kind, parsed.data.key, parsed.data.bcc),
    )
    return json(saved)
  })
}
