import { deleteMailbox, getMailbox, updateMailbox } from '@/lib/directory'
import { withAudit } from '@/lib/audit'
import { canAccessDomain, quotaDenied, targetIsProtected } from '@/lib/authz'
import { domainOf, normalizeEmail } from '@/lib/address'
import { json, parse, readJson } from '@/lib/http'
import { forbidden, withActor } from '@/lib/api'
import { domainMaxQuota, loadMailboxTarget } from '@/lib/mailbox-access'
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
    const target = await loadMailboxTarget(email)
    if (!target) return json({ error: 'not found' }, 404)
    if (!canAccessDomain(actor, target.domain)) return forbidden(actor, ip, 'mailbox.update', normalizeEmail(email))
    if (targetIsProtected({ isglobaladmin: target.isglobaladmin, domains: target.domains }, actor)) {
      return forbidden(actor, ip, 'mailbox.update', normalizeEmail(email), 'You cannot change this account.')
    }
    const parsed = parse(updateSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const denied = quotaDenied(actor, parsed.data.quota, await domainMaxQuota(target.domain))
    if (denied) return json({ error: denied }, 403)
    await withAudit(actor, 'mailbox.update', normalizeEmail(email), { domain: target.domain, fields: Object.keys(parsed.data) }, ip, () =>
      updateMailbox(email, parsed.data as Parameters<typeof updateMailbox>[1]),
    )
    return json({ email: normalizeEmail(email) })
  })
}

export async function DELETE(request: Request, context: { params: Promise<{ email: string }> }) {
  return withActor(request, true, async (actor, ip) => {
    const email = decodeURIComponent((await context.params).email)
    const target = await loadMailboxTarget(email)
    if (!target) return json({ error: 'not found' }, 404)
    if (!canAccessDomain(actor, target.domain)) return forbidden(actor, ip, 'mailbox.delete', normalizeEmail(email))
    if (targetIsProtected({ isglobaladmin: target.isglobaladmin, domains: target.domains }, actor)) {
      return forbidden(actor, ip, 'mailbox.delete', normalizeEmail(email), 'You cannot delete this account.')
    }
    const body = (await readJson(request)) as { keepDays?: number | null } | null
    const keepDays = body?.keepDays === undefined ? 7 : body.keepDays
    await withAudit(actor, 'mailbox.delete', normalizeEmail(email), { domain: domainOf(email), keepDays }, ip, () =>
      deleteMailbox(email, keepDays, actor.email),
    )
    return json({ email: normalizeEmail(email) })
  })
}
