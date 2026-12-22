import { canAccessDomain, denyDomainAdmin, targetIsProtected } from './authz'

const domainAdmin = { id: '1', email: 'a@example.com', name: 'A', globalAdmin: false, mailbox: 'a@example.com', domains: ['example.com'] }

test('domain scope and escalation rules', () => {
  expect(canAccessDomain(domainAdmin, 'example.com')).toBe(true)
  expect(canAccessDomain(domainAdmin, 'other.com')).toBe(false)
  expect(denyDomainAdmin(domainAdmin, 'grant-admin')).toMatch(/cannot change admin/)
  expect(targetIsProtected({ isglobaladmin: 1, domains: ['ALL'] }, domainAdmin)).toBe(true)
  expect(targetIsProtected({ isglobaladmin: 0, domains: ['example.com'] }, domainAdmin)).toBe(false)
})
