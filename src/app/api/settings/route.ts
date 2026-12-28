import { json } from '@/lib/http'
import { withActor } from '@/lib/api'
import { isReadOnly } from '@/lib/read-only'
import { policyFromEnv } from '@/lib/password-policy'

export async function GET(request: Request) {
  return withActor(request, false, async (actor) => json({
    readOnly: isReadOnly(),
    sogoLogin: process.env.SOGO_LOGIN || 'password',
    passwordPolicy: policyFromEnv(),
    globalAdmin: actor.globalAdmin,
    domains: actor.domains,
  }), { self: true })
}
