import { deleteQuarantine, listBanned, listGreylist, listSpamPolicy, listThrottle, listWblist, mailLog, quarantineList, releaseQuarantine, requestUnban } from '@/lib/mailops'
import { withAudit } from '@/lib/audit'
import { json, parse, readJson } from '@/lib/http'
import { withActor } from '@/lib/api'
import { z } from 'zod'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    if (!actor.globalAdmin) return json({ error: 'forbidden' }, 403)
    const view = new URL(request.url).searchParams.get('view') || 'log'
    if (view === 'quarantine') return json(await quarantineList())
    if (view === 'wblist') return json(await listWblist())
    if (view === 'throttle') return json(await listThrottle())
    if (view === 'greylist') return json(await listGreylist())
    if (view === 'fail2ban') return json(await listBanned())
    if (view === 'spam') return json(await listSpamPolicy())
    return json(await mailLog())
  })
}

export async function POST(request: Request) {
  return withActor(request, true, async (actor, ip) => {
    if (!actor.globalAdmin) return json({ error: 'forbidden' }, 403)
    const parsed = parse(z.object({ action: z.enum(['release', 'delete', 'unban']), id: z.string() }), await readJson(request))
    if (!parsed.ok) return parsed.response
    await withAudit(actor, `mailops.${parsed.data.action}`, parsed.data.id, {}, ip, async () => {
      if (parsed.data.action === 'release') await releaseQuarantine(parsed.data.id)
      if (parsed.data.action === 'delete') await deleteQuarantine(parsed.data.id)
      if (parsed.data.action === 'unban') await requestUnban(Number(parsed.data.id))
    })
    return json({ ok: true })
  })
}
