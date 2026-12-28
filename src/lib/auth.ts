import type { NextAuthOptions } from 'next-auth'
import KeycloakProvider from 'next-auth/providers/keycloak'
import { isGlobalAdmin, mailboxFromLogin } from './admin-roles'
import { auditLogin } from './audit'
import { refreshRoleSnapshot, roleRefreshMs, snapshotFromAccount } from './keycloak-token'
import { prisma } from './prisma'
import { vmailQuery } from './pg'

type Profile = {
  sub?: string
  email?: string
  name?: string
  preferred_username?: string
  mailbox?: string
  realm_access?: { roles?: string[] }
  resource_access?: Record<string, { roles?: string[] }>
  roles?: string[]
}

async function mailboxActive(mailbox: string): Promise<boolean> {
  const rows = await vmailQuery<{ username: string }>('SELECT username FROM mailbox WHERE username = $1 AND active = 1', [mailbox])
  return rows.length > 0
}

async function domainAdminDomains(mailbox: string): Promise<string[]> {
  if (!mailbox) return []
  const rows = await vmailQuery<{ domain: string }>(
    `SELECT da.domain
       FROM domain_admins da
       JOIN mailbox m ON m.username = da.username
      WHERE da.username = $1 AND da.active = 1 AND m.active = 1 AND da.domain <> 'ALL'`,
    [mailbox],
  )
  return rows.map((row) => row.domain.toLowerCase())
}

const httpsCookies = (process.env.NEXTAUTH_URL || '').startsWith('https://')

export const authOptions: NextAuthOptions = {
  providers: [
    KeycloakProvider({
      clientId: process.env.KEYCLOAK_ID || 'missing',
      clientSecret: process.env.KEYCLOAK_SECRET || 'missing',
      issuer: process.env.KEYCLOAK_ISSUER,
      authorization: { params: { scope: process.env.KEYCLOAK_SCOPES || 'openid profile email' } },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== 'keycloak') return false
      const kc = profile as Profile | undefined
      const id = user.id || kc?.sub
      const email = user.email || kc?.email
      if (!id || !email) {
        await auditLogin({ email: email || 'unknown', ok: false, reason: 'missing identity' }).catch(() => undefined)
        return false
      }
      const globalAdmin = isGlobalAdmin(kc, account)
      const mailbox = mailboxFromLogin(kc, account)
      const domains = globalAdmin ? [] : await domainAdminDomains(mailbox)
      const selfService = !globalAdmin && domains.length === 0 && mailbox ? await mailboxActive(mailbox) : false
      if (!globalAdmin && domains.length === 0 && !selfService) {
        await auditLogin({ id, email, ok: false, reason: 'no mail admin rights' }).catch(() => undefined)
        return false
      }
      await prisma.adminUser.upsert({
        where: { id },
        create: { id, email, name: user.name || kc?.name || kc?.preferred_username || email },
        update: { email, name: user.name || kc?.name || email, lastLoginAt: new Date() },
      })
      await auditLogin({ id, email, ok: true }).catch(() => undefined)
      return true
    },
    async jwt({ token, user, account, profile }) {
      if (user && account) {
        const snapshot = snapshotFromAccount(account, profile)
        token.id = user.id
        token.globalAdmin = snapshot.globalAdmin
        token.mailbox = snapshot.mailbox
        token.accessToken = snapshot.accessToken
        token.refreshToken = snapshot.refreshToken
        token.idToken = snapshot.idToken
        token.accessTokenExpires = snapshot.accessTokenExpires
        token.rolesCheckedAt = snapshot.rolesCheckedAt
        delete token.error
        return token
      }
      const stale = !token.rolesCheckedAt || Date.now() - Number(token.rolesCheckedAt) >= roleRefreshMs()
      if (!stale) return token
      try {
        const snapshot = await refreshRoleSnapshot({
          refreshToken: token.refreshToken,
          accessToken: token.accessToken,
          idToken: token.idToken,
        })
        token.globalAdmin = snapshot.globalAdmin
        token.mailbox = snapshot.mailbox
        token.accessToken = snapshot.accessToken
        token.refreshToken = snapshot.refreshToken
        token.idToken = snapshot.idToken
        token.accessTokenExpires = snapshot.accessTokenExpires
        token.rolesCheckedAt = snapshot.rolesCheckedAt
        delete token.error
      } catch {
        token.error = 'RefreshFailed'
        token.globalAdmin = false
      }
      return token
    },
    async session({ session, token }) {
      if (token.error) {
        session.user = {
          id: '',
          email: '',
          name: '',
          globalAdmin: false,
          mailbox: '',
        }
        return session
      }
      session.user = {
        id: String(token.id || ''),
        email: session.user?.email || '',
        name: session.user?.name || '',
        globalAdmin: Boolean(token.globalAdmin),
        mailbox: String(token.mailbox || ''),
      }
      return session
    },
  },
  pages: { signIn: '/login' },
  session: { strategy: 'jwt', maxAge: 12 * 60 * 60, updateAge: 5 * 60 },
  cookies: {
    sessionToken: {
      name: httpsCookies ? '__Secure-next-auth.session-token' : 'next-auth.session-token',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: httpsCookies },
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
}
