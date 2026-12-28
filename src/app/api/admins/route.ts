import { listDomainAdmins, setDomainAdmin } from '@/lib/admins'
import { withAudit } from '@/lib/audit'
import { denyDomainAdmin } from '@/lib/authz'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

const schema = z.object({ username: z.string().email(), domains: z.array(z.string()) })

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    if (!actor.globalAdmin) return json({ error: 'forbidden' }, 403)
    return json(await listDomainAdmins())
  })
}

export async function PUT(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    const denied = denyDomainAdmin(actor, 'grant-admin')
    if (denied) return json({ error: denied }, 403)
    const parsed = parse(schema, await readJson(request))
    if (!parsed.ok) return parsed.response
    const saved = await withAudit(actor, 'admin.set', parsed.data.username, { domains: parsed.data.domains }, ip, () =>
      setDomainAdmin(parsed.data.username, parsed.data.domains),
    )
    return json(saved)
  })
}
