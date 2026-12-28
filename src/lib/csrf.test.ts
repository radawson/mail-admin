import { originAllowed } from './csrf'

const env = { NEXTAUTH_URL: 'https://mail-admin.example.org', NEXT_PUBLIC_APP_URL: 'https://mail-admin.example.org' }

test('accepts a matching Origin header', () => {
  const request = new Request('https://mail-admin.example.org/api/users', {
    method: 'POST',
    headers: { origin: 'https://mail-admin.example.org' },
  })
  expect(originAllowed(request, env)).toBe(true)
})

test('rejects a missing or foreign Origin', () => {
  expect(originAllowed(new Request('https://mail-admin.example.org/api/users', { method: 'POST' }), env)).toBe(false)
  const foreign = new Request('https://mail-admin.example.org/api/users', {
    method: 'POST',
    headers: { origin: 'https://evil.example' },
  })
  expect(originAllowed(foreign, env)).toBe(false)
})
