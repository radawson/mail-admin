import { canAccessDomain, denyDomainAdmin, isDirectoryAdmin, quotaDenied, selfForwardDenied, targetIsProtected } from './authz'

const domainAdmin = { id: '1', email: 'a@example.com', name: 'A', globalAdmin: false, mailbox: 'a@example.com', domains: ['example.com'] }
const selfService = { id: '2', email: 'u@example.com', name: 'U', globalAdmin: false, mailbox: 'u@example.com', domains: [] }
const globalAdmin = { id: '3', email: 'g@example.com', name: 'G', globalAdmin: true, mailbox: '', domains: [] }

test('domain scope and escalation rules', () => {
  expect(canAccessDomain(domainAdmin, 'example.com')).toBe(true)
  expect(canAccessDomain(domainAdmin, 'other.com')).toBe(false)
  expect(denyDomainAdmin(domainAdmin, 'grant-admin')).toMatch(/cannot change admin/)
  expect(targetIsProtected({ isglobaladmin: 1, domains: ['ALL'] }, domainAdmin)).toBe(true)
  expect(targetIsProtected({ isglobaladmin: 0, domains: ['example.com'] }, domainAdmin)).toBe(false)
})

test('self-service users are not directory admins', () => {
  expect(isDirectoryAdmin(selfService)).toBe(false)
  expect(isDirectoryAdmin(domainAdmin)).toBe(true)
  expect(isDirectoryAdmin(globalAdmin)).toBe(true)
})

test('domain admins cannot set unlimited or oversized quotas', () => {
  expect(quotaDenied(domainAdmin, 0)).toMatch(/unlimited/)
  expect(quotaDenied(domainAdmin, 2048, 1024)).toMatch(/1024/)
  expect(quotaDenied(domainAdmin, 512, 1024)).toBeNull()
  expect(quotaDenied(globalAdmin, 0)).toBeNull()
})

test('self-service forwarding stays inside the mailbox domain', () => {
  expect(selfForwardDenied('u@example.com', ['copy@example.com'])).toBeNull()
  expect(selfForwardDenied('u@example.com', ['copy@other.com'])).toMatch(/own domain/)
})
