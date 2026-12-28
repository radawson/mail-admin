import { getMailbox, mailboxPasswordHash, updateMailbox } from '@/lib/directory'
import { withAudit } from '@/lib/audit'
import { selfForwardDenied } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { forbidden, withActor } from '@/lib/api'
import { verifySsha512 } from '@/lib/ssha512'
import { z } from 'zod'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    if (!actor.mailbox) return json({ error: 'No mailbox is linked to this account.' }, 403)
    return json(await getMailbox(actor.mailbox))
  }, { self: true })
}

export async function PATCH(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    if (!actor.mailbox) return json({ error: 'No mailbox is linked to this account.' }, 403)
    const parsed = parse(z.object({
      password: z.string().optional(),
      currentPassword: z.string().optional(),
      forwards: z.array(z.string()).optional(),
    }), await readJson(request))
    if (!parsed.ok) return parsed.response
    if (parsed.data.forwards) {
      const denied = selfForwardDenied(actor.mailbox, parsed.data.forwards)
      if (denied) return forbidden(actor, ip, 'self.update', actor.mailbox, denied)
    }
    if (parsed.data.password) {
      if (!parsed.data.currentPassword) return json({ error: 'Enter your current password.' }, 400)
      const stored = await mailboxPasswordHash(actor.mailbox)
      if (!verifySsha512(parsed.data.currentPassword, stored)) {
        return forbidden(actor, ip, 'self.update', actor.mailbox, 'Current password is incorrect.')
      }
    }
    await withAudit(actor, 'self.update', actor.mailbox, { fields: Object.keys(parsed.data).filter((key) => key !== 'currentPassword') }, ip, () =>
      updateMailbox(actor.mailbox, { password: parsed.data.password, forwards: parsed.data.forwards }),
    )
    return json({ email: actor.mailbox })
  }, { self: true })
}
