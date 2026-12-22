import { readFile } from 'fs/promises'
import { prisma } from '@/lib/prisma'
import { json } from '@/lib/http'
import { withActor } from '@/lib/api'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    if (!actor.globalAdmin) return json({ error: 'forbidden' }, 403)
    let status: unknown = null
    try {
      status = JSON.parse(await readFile(process.env.STATUS_FILE || '/var/lib/mail-admin/status.json', 'utf8'))
    } catch {
      status = { error: 'No status snapshot yet.' }
    }
    const runs = await prisma.maintenanceRun.findMany({ orderBy: { startedAt: 'desc' }, take: 20 })
    return json({ status, runs })
  })
}
