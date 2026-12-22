import { prisma } from '@/lib/prisma'
import { json } from '@/lib/http'
import { withActor } from '@/lib/api'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    const rows = await prisma.auditLog.findMany({
      where: actor.globalAdmin ? undefined : { domain: { in: actor.domains } },
      orderBy: { at: 'desc' },
      take: 200,
    })
    return json(rows)
  })
}
