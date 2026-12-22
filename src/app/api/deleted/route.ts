import { listDeleted, restoreMailbox, setDeleteDate } from '@/lib/directory'
import { audit } from '@/lib/audit'
import { canAccessDomain } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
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
    const restored = await restoreMailbox(parsed.data.id, parsed.data.password)
    if (!canAccessDomain(actor, restored.email.split('@')[1])) return json({ error: 'forbidden' }, 403)
    await audit(actor, 'mailbox.restore', restored.email, { domain: restored.email.split('@')[1] }, ip)
    return json(restored)
  })
}

export async function PATCH(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const parsed = parse(dateSchema, await readJson(request))
    if (!parsed.ok) return parsed.response
    await setDeleteDate(parsed.data.id, parsed.data.deleteDate)
    await audit(actor, 'mailbox.delete-date', String(parsed.data.id), { deleteDate: parsed.data.deleteDate }, ip)
    return json({ id: parsed.data.id })
  })
}
