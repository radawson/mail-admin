import { hashSsha512, verifySsha512 } from './ssha512'

test('hashes and verifies a Dovecot SSHA512 password', () => {
  const stored = hashSsha512('CorrectHorse1')
  expect(stored.startsWith('{SSHA512}')).toBe(true)
  expect(verifySsha512('CorrectHorse1', stored)).toBe(true)
  expect(verifySsha512('wrong', stored)).toBe(false)
  expect(verifySsha512('CorrectHorse1', stored.replace('{SSHA512}', '{ssha512}'))).toBe(true)
})
