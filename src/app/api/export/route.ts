import { listMailboxes } from '@/lib/directory'
import { toCsv } from '@/lib/csv'
import { NextResponse } from 'next/server'
import { scopeOf, withActor } from '@/lib/api'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    const users = await listMailboxes(scopeOf(actor))
    const csv = toCsv(users.map((user) => ({
      email: user.username,
      name: user.name,
      domain: user.domain,
      quota: user.quota,
      active: user.active,
    })))
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="mailboxes.csv"',
        'Cache-Control': 'no-store',
      },
    })
  })
}
