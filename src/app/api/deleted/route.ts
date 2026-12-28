import { getDeletedMailbox, listDeleted, restoreMailbox, setDeleteDate } from '@/lib/directory'
import { withAudit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { forbidden, scopeOf, withActor } from '@/lib/api'
import { z } from 'zod'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json(await listDeleted(scopeOf(actor))))
}

const restoreSchema = z.object({ id: z.number().int(), password: z.string().min(1) })
const dateSchema = z.object({ id: z.number().int(), deleteDate: z.string().nullable() })

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(restoreSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const pending = await getDeletedMailbox(parsed.data.id)
    if (!canAccessDomain(actor, pending.domain)) return forbidden(actor, ip, 'mailbox.restore', pending.username)
    const restored = await withAudit(actor, 'mailbox.restore', pending.username, { domain: pending.domain }, ip, () =>
      restoreMailbox(parsed.data.id, parsed.data.password),
    )
    return json(restored)
  })
}

export async function PATCH(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(dateSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const pending = await getDeletedMailbox(parsed.data.id)
    if (!canAccessDomain(actor, pending.domain)) return forbidden(actor, ip, 'mailbox.delete-date', pending.username)
    await withAudit(actor, 'mailbox.delete-date', pending.username, { domain: pending.domain, deleteDate: parsed.data.deleteDate }, ip, () =>
      setDeleteDate(parsed.data.id, parsed.data.deleteDate),
    )
    return json({ id: parsed.data.id })
  })
}
