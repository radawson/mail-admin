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

export function profileRoles(profile: KeycloakProfile | undefined, clientId = process.env.KEYCLOAK_ID || ''): string[] {
  return [
    ...(profile?.realm_access?.roles || []),
    ...(profile?.resource_access?.[clientId]?.roles || []),
    ...(profile?.roles || []),
  ].map((role) => role.toLowerCase())
}

export function profileIsGlobalAdmin(profile: KeycloakProfile | undefined, clientId = process.env.KEYCLOAK_ID || ''): boolean {
  const allowed = adminRoleNames()
  return profileRoles(profile, clientId).some((role) => allowed.includes(role))
}

export function mailboxClaim(profile: KeycloakProfile | undefined, claim = process.env.KEYCLOAK_MAILBOX_CLAIM || 'mailbox'): string {
  const value = profile?.[claim]
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}
