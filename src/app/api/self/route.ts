import { getMailbox, updateMailbox } from '@/lib/directory'
import { audit } from '@/lib/audit'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    if (!actor.mailbox) return json({ error: 'No mailbox is linked to this account.' }, 403)
    return json(await getMailbox(actor.mailbox))
  })
}

export async function PATCH(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    if (!actor.mailbox) return json({ error: 'No mailbox is linked to this account.' }, 403)
    const parsed = parse(z.object({ password: z.string().optional(), forwards: z.array(z.string()).optional() }), await readJson(request))
    if (!parsed.ok) return parsed.response
    await updateMailbox(actor.mailbox, parsed.data)
    await audit(actor, 'self.update', actor.mailbox, { fields: Object.keys(parsed.data) }, ip)
    return json({ email: actor.mailbox })
  })
}
