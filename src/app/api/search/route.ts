import { searchAccounts } from '@/lib/search'
import { json } from '@/lib/http'
import { scopeOf, withActor } from '@/lib/api'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => {
    const q = new URL(request.url).searchParams.get('q') || ''
    return json(await searchAccounts(q, scopeOf(actor)))
  })
}
