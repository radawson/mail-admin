import { deleteMailbox, getMailbox, updateMailbox } from '@/lib/directory'
import { audit } from '@/lib/audit'
import { canAccessDomain, targetIsProtected } from '@/lib/authz'
import { domainOf, normalizeEmail } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { vmailQuery } from '@/lib/pg'
import { z } from 'zod'

const updateSchema = z.object({
  name: z.string().optional(),
  quota: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
  password: z.string().optional(),
  services: z.record(z.string(), z.boolean()).optional(),
  sogo: z.record(z.string(), z.boolean()).optional(),
  forwards: z.array(z.string()).optional(),
})

async function loadTarget(email: string) {
  const rows = await vmailQuery<{ isglobaladmin: number; domain: string }>(
    'SELECT isglobaladmin, domain FROM mailbox WHERE username = $1',
    [normalizeEmail(email)],
  )
  const adminDomains = await vmailQuery<{ domain: string }>('SELECT domain FROM domain_admins WHERE username = $1 AND active = 1', [normalizeEmail(email)])
  return rows[0] ? { ...rows[0], domains: adminDomains.map((row) => row.domain) } : null
}

export async function GET(request: Request, context: { params: Promise<{ email: string }> }) {
  return withActor(request, false, async (actor) => {
    const { email } = await context.params
    const mailbox = await getMailbox(decodeURIComponent(email))
    if (!canAccessDomain(actor, String(mailbox.domain))) return json({ error: 'forbidden' }, 403)
    return json(mailbox)
  })
}

export async function PATCH(request: Request, context: { params: Promise<{ email: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const email = decodeURIComponent((await context.params).email)
    const target = await loadTarget(email)
    if (!target) return json({ error: 'not found' }, 404)
    if (!canAccessDomain(actor, target.domain)) return json({ error: 'forbidden' }, 403)
    if (targetIsProtected({ isglobaladmin: target.isglobaladmin, domains: target.domains }, actor)) {
      return json({ error: 'You cannot change this account.' }, 403)
    }
    const parsed = parse(updateSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    await updateMailbox(email, parsed.data as Parameters<typeof updateMailbox>[1])
    await audit(actor, 'mailbox.update', normalizeEmail(email), { domain: target.domain, fields: Object.keys(parsed.data) }, ip)
    return json({ email: normalizeEmail(email) })
  })
}

export async function DELETE(request: Request, context: { params: Promise<{ email: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const email = decodeURIComponent((await context.params).email)
    const target = await loadTarget(email)
    if (!target) return json({ error: 'not found' }, 404)
    if (!canAccessDomain(actor, target.domain)) return json({ error: 'forbidden' }, 403)
    if (targetIsProtected({ isglobaladmin: target.isglobaladmin, domains: target.domains }, actor)) {
      return json({ error: 'You cannot delete this account.' }, 403)
    }
    const body = (await readJson(request)) as { keepDays?: number | null } | null
    const keepDays = body?.keepDays === undefined ? 7 : body.keepDays
    await deleteMailbox(email, keepDays, actor.email)
    await audit(actor, 'mailbox.delete', normalizeEmail(email), { domain: domainOf(email), keepDays }, ip)
    return json({ email: normalizeEmail(email) })
  })
}
