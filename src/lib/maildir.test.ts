import { hasTimestampSuffix, maildirFor } from './maildir'

test('maildir uses the hashed layout and a timestamp suffix', () => {
  const path = maildirFor('sam@example.com', new Date('2026-12-22T15:04:05Z'))
  expect(path).toBe('example.com/s/a/m/sam-2026.12.22.15.04.05/')
  expect(hasTimestampSuffix(path)).toBe(true)
  expect(hasTimestampSuffix('example.com/p/o/s/postmaster/')).toBe(false)
})
