type KeycloakProfile = {
  realm_access?: { roles?: string[] }
  resource_access?: Record<string, { roles?: string[] }>
  roles?: string[]
  mailbox?: string
  [claim: string]: unknown
}

export function adminRoleNames(raw = process.env.KEYCLOAK_ADMIN_ROLES): string[] {
  return (raw || 'admin,mail_admin')
    .split(',')
    .map((role) => role.trim().toLowerCase())
    .filter(Boolean)
}

export function decodeJwtPayload(token: string | undefined): KeycloakProfile | undefined {
  if (!token || typeof token !== 'string') return undefined
  const parts = token.split('.')
  if (parts.length !== 3) return undefined
  try {
    const parsed = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined
    return parsed as KeycloakProfile
  } catch {
    return undefined
  }
}

function rolesFrom(claims: KeycloakProfile | undefined, clientId: string): string[] {
  if (!claims) return []
  const lists = [claims.realm_access?.roles, claims.resource_access?.[clientId]?.roles, claims.roles]
  return lists.flatMap((roles) => (Array.isArray(roles) ? roles.filter((role): role is string => typeof role === 'string') : [])).map((role) => role.toLowerCase())
}

export function profileRoles(profile: KeycloakProfile | undefined, clientId = process.env.KEYCLOAK_ID || ''): string[] {
  return rolesFrom(profile, clientId)
}

export function profileIsGlobalAdmin(profile: KeycloakProfile | undefined, clientId = process.env.KEYCLOAK_ID || ''): boolean {
  const allowed = adminRoleNames()
  return profileRoles(profile, clientId).some((role) => allowed.includes(role))
}

export function isGlobalAdmin(
  profile: KeycloakProfile | undefined,
  account: { access_token?: string; id_token?: string } | null | undefined,
  clientId = process.env.KEYCLOAK_ID || '',
): boolean {
  if (profileIsGlobalAdmin(profile, clientId)) return true
  const allowed = adminRoleNames()
  const tokenRoles = [
    ...rolesFrom(decodeJwtPayload(account?.access_token), clientId),
    ...rolesFrom(decodeJwtPayload(account?.id_token), clientId),
  ]
  return tokenRoles.some((role) => allowed.includes(role))
}

export function mailboxClaim(profile: KeycloakProfile | undefined, claim = process.env.KEYCLOAK_MAILBOX_CLAIM || 'mailbox'): string {
  const value = profile?.[claim]
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

export function mailboxFromLogin(
  profile: KeycloakProfile | undefined,
  account: { access_token?: string; id_token?: string } | null | undefined,
  claim = process.env.KEYCLOAK_MAILBOX_CLAIM || 'mailbox',
): string {
  return mailboxClaim(profile, claim) || mailboxClaim(decodeJwtPayload(account?.id_token), claim) || mailboxClaim(decodeJwtPayload(account?.access_token), claim)
}
