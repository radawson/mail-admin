import { isGlobalAdmin, mailboxFromLogin } from './admin-roles'

function jwt(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `header.${body}.sig`
}

beforeEach(() => {
  process.env.KEYCLOAK_ID = 'ptx-mailadmin'
  process.env.KEYCLOAK_ADMIN_ROLES = 'mail-admin'
})

test('accepts only the dedicated client role', () => {
  const access = jwt({ resource_access: { 'ptx-mailadmin': { roles: ['mail-admin'] } } })
  expect(isGlobalAdmin({}, { access_token: access })).toBe(true)
  expect(isGlobalAdmin({}, { access_token: jwt({ realm_access: { roles: ['mail-admin'] } }) })).toBe(false)
  expect(isGlobalAdmin({}, { access_token: jwt({ realm_access: { roles: ['admin'] } }) })).toBe(false)
  expect(isGlobalAdmin({}, { access_token: jwt({ roles: ['mail-admin'] }) })).toBe(false)
  expect(isGlobalAdmin({ resource_access: { 'ptx-mailadmin': { roles: ['user'] } } }, null)).toBe(false)
})

test('reads the mailbox claim from the id token', () => {
  const idToken = jwt({ mailbox: 'Admin@Example.COM' })
  expect(mailboxFromLogin({}, { id_token: idToken })).toBe('admin@example.com')
})
