import type { NextAuthOptions } from 'next-auth'
import KeycloakProvider from 'next-auth/providers/keycloak'
import { isGlobalAdmin, mailboxFromLogin } from './admin-roles'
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
      if (!id || !email) return false
      const globalAdmin = isGlobalAdmin(kc, account)
      const mailbox = mailboxFromLogin(kc, account)
      const domains = globalAdmin ? [] : await domainAdminDomains(mailbox)
      const selfService = !globalAdmin && domains.length === 0 && mailbox ? await mailboxActive(mailbox) : false
      if (!globalAdmin && domains.length === 0 && !selfService) return false
      await prisma.adminUser.upsert({
        where: { id },
        create: { id, email, name: user.name || kc?.name || kc?.preferred_username || email },
        update: { email, name: user.name || kc?.name || email, lastLoginAt: new Date() },
      })
      return true
    },
    async jwt({ token, user, account, profile }) {
      if (user) {
        const kc = profile as Profile | undefined
        token.id = user.id
        token.globalAdmin = isGlobalAdmin(kc, account)
        token.mailbox = mailboxFromLogin(kc, account)
      }
      return token
    },
    async session({ session, token }) {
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
  session: { strategy: 'jwt' },
  secret: process.env.NEXTAUTH_SECRET,
}
