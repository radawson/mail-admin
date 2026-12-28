import { decodeJwtPayload, isGlobalAdmin, mailboxFromLogin } from './admin-roles'

type TokenResponse = {
  access_token?: string
  refresh_token?: string
  id_token?: string
  expires_in?: number
}

export type RoleSnapshot = {
  globalAdmin: boolean
  mailbox: string
  accessToken: string
  refreshToken: string
  idToken: string
  accessTokenExpires: number
  rolesCheckedAt: number
}

function issuer(): string {
  return (process.env.KEYCLOAK_ISSUER || '').replace(/\/$/, '')
}

export function roleRefreshMs(env: NodeJS.ProcessEnv = process.env): number {
  const seconds = Number(env.KEYCLOAK_ROLE_REFRESH_SECONDS || 300)
  return (Number.isFinite(seconds) && seconds > 0 ? seconds : 300) * 1000
}

export function snapshotFromAccount(account: {
  access_token?: string
  refresh_token?: string
  id_token?: string
  expires_at?: number
}, profile?: unknown): RoleSnapshot {
  const expiresAt = account.expires_at ? account.expires_at * 1000 : Date.now() + 60_000
  return {
    globalAdmin: isGlobalAdmin(profile as Parameters<typeof isGlobalAdmin>[0], account),
    mailbox: mailboxFromLogin(profile as Parameters<typeof mailboxFromLogin>[0], account),
    accessToken: account.access_token || '',
    refreshToken: account.refresh_token || '',
    idToken: account.id_token || '',
    accessTokenExpires: expiresAt,
    rolesCheckedAt: Date.now(),
  }
}

export async function refreshRoleSnapshot(current: {
  refreshToken?: string
  accessToken?: string
  idToken?: string
}): Promise<RoleSnapshot> {
  if (!current.refreshToken) throw new Error('missing refresh token')
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: current.refreshToken,
    client_id: process.env.KEYCLOAK_ID || '',
    client_secret: process.env.KEYCLOAK_SECRET || '',
  })
  const response = await fetch(`${issuer()}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!response.ok) throw new Error('token refresh failed')
  const data = (await response.json()) as TokenResponse
  if (!data.access_token) throw new Error('token refresh failed')
  const account = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || current.refreshToken,
    id_token: data.id_token || current.idToken,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 60),
  }
  const profile = decodeJwtPayload(data.id_token) || decodeJwtPayload(data.access_token)
  return snapshotFromAccount(account, profile)
}
