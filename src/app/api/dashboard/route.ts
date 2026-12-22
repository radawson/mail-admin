import { listDomains, listMailboxes } from '@/lib/directory'
import { prisma } from '@/lib/prisma'
import { json } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'
import { isReadOnly } from '@/lib/read-only'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    const scope = scopeOf(actor)
    const domains = await listDomains(scope)
    const users = await listMailboxes(scope)
    const pending = await prisma.pendingOp.count({ where: { done: false } })
    const recent = await prisma.auditLog.findMany({ orderBy: { at: 'desc' }, take: 8 })
    const hot = users
      .filter((user) => user.quota > 0 && user.used_bytes)
      .map((user) => ({ username: user.username, used: user.used_bytes || 0, quota: user.quota }))
      .sort((a, b) => b.used / (b.quota * 1048576) - a.used / (a.quota * 1048576))
      .slice(0, 5)
    return json({
      readOnly: isReadOnly(),
      domains: domains.length,
      users: users.length,
      disabled: users.filter((user) => user.active !== 1).length,
      pending,
      hot,
      recent,
    })
  })
}
