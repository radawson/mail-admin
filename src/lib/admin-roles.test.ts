import { isGlobalAdmin, mailboxFromLogin } from './admin-roles'

function jwt(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `header.${body}.sig`
}

test('reads the admin role from the access token when the profile has none', () => {
  const access = jwt({ realm_access: { roles: ['mail_admin'] } })
  expect(isGlobalAdmin({}, { access_token: access })).toBe(true)
  expect(isGlobalAdmin({}, { access_token: jwt({ realm_access: { roles: ['user'] } }) })).toBe(false)
})

test('reads the mailbox claim from the id token', () => {
  const idToken = jwt({ mailbox: 'Admin@Example.COM' })
  expect(mailboxFromLogin({}, { id_token: idToken })).toBe('admin@example.com')
})
