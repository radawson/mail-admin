/**
 * @jest-environment node
 */

const selfService = { id: '2', email: 'u@example.com', name: 'U', globalAdmin: false, mailbox: 'u@example.com', domains: [] as string[] }
const domainAdmin = { id: '1', email: 'a@example.com', name: 'A', globalAdmin: false, mailbox: 'a@example.com', domains: ['example.com'] }

const restoreMailbox = jest.fn()
const setDeleteDate = jest.fn()
const getDeletedMailbox = jest.fn()
const removeAliasDomain = jest.fn()
const getAliasDomain = jest.fn()
const deleteMailbox = jest.fn()
const updateMailbox = jest.fn()
const loadMailboxTarget = jest.fn()
const auditLogFindMany = jest.fn()

jest.mock('@/lib/session', () => ({
  guard: jest.fn(),
  clientIp: () => '127.0.0.1',
}))

jest.mock('@/lib/directory', () => ({
  DirectoryError: class DirectoryError extends Error {
    status = 400
  },
  listDeleted: jest.fn(async () => []),
  restoreMailbox: (...args: unknown[]) => restoreMailbox(...args),
  setDeleteDate: (...args: unknown[]) => setDeleteDate(...args),
  getDeletedMailbox: (...args: unknown[]) => getDeletedMailbox(...args),
  deleteMailbox: (...args: unknown[]) => deleteMailbox(...args),
  updateMailbox: (...args: unknown[]) => updateMailbox(...args),
  listDomains: jest.fn(async () => []),
  listMailboxes: jest.fn(async () => []),
}))

jest.mock('@/lib/aliases', () => ({
  listAliasDomains: jest.fn(async () => []),
  addAliasDomain: jest.fn(),
  removeAliasDomain: (...args: unknown[]) => removeAliasDomain(...args),
  getAliasDomain: (...args: unknown[]) => getAliasDomain(...args),
}))

jest.mock('@/lib/audit', () => ({
  audit: jest.fn(async () => undefined),
  auditDenied: jest.fn(async () => undefined),
  withAudit: async (_actor: unknown, _action: unknown, _target: unknown, _details: unknown, _ip: unknown, fn: () => Promise<unknown>) => fn(),
}))

jest.mock('@/lib/mailbox-access', () => ({
  loadMailboxTarget: (...args: unknown[]) => loadMailboxTarget(...args),
  domainMaxQuota: jest.fn(async () => 1024),
}))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    pendingOp: { count: jest.fn(async () => 0) },
    auditLog: { findMany: (...args: unknown[]) => auditLogFindMany(...args) },
  },
}))

jest.mock('@/lib/read-only', () => ({
  isReadOnly: () => false,
  readOnlyError: () => 'read only',
}))

import { guard } from '@/lib/session'
import { POST as restoreDeleted, PATCH as patchDeleted } from './deleted/route'
import { DELETE as deleteAliasDomain } from './alias-domains/route'
import { POST as bulk } from './bulk/route'
import { GET as dashboard } from './dashboard/route'

const mockedGuard = guard as jest.MockedFunction<typeof guard>

function asActor(actor: typeof selfService) {
  mockedGuard.mockResolvedValue({ actor })
}

beforeEach(() => {
  jest.clearAllMocks()
  auditLogFindMany.mockResolvedValue([])
})

test('self-service cannot restore a deleted mailbox', async () => {
  asActor(selfService)
  const response = await restoreDeleted(new Request('http://localhost/api/deleted', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 9, password: 'CorrectHorse1' }),
  }))
  expect(response.status).toBe(403)
  expect(restoreMailbox).not.toHaveBeenCalled()
})

test('restore checks domain access before changing the mailbox', async () => {
  asActor(domainAdmin)
  getDeletedMailbox.mockResolvedValue({ id: 9, username: 'boss@other.com', domain: 'other.com' })
  const response = await restoreDeleted(new Request('http://localhost/api/deleted', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 9, password: 'CorrectHorse1' }),
  }))
  expect(response.status).toBe(403)
  expect(restoreMailbox).not.toHaveBeenCalled()
})

test('changing a purge date requires domain access first', async () => {
  asActor(domainAdmin)
  getDeletedMailbox.mockResolvedValue({ id: 4, username: 'boss@other.com', domain: 'other.com' })
  const response = await patchDeleted(new Request('http://localhost/api/deleted', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 4, deleteDate: null }),
  }))
  expect(response.status).toBe(403)
  expect(setDeleteDate).not.toHaveBeenCalled()
})

test('alias domain delete checks the target domain first', async () => {
  asActor(domainAdmin)
  getAliasDomain.mockResolvedValue({ alias_domain: 'alias.other.com', target_domain: 'other.com', active: 1 })
  const response = await deleteAliasDomain(new Request('http://localhost/api/alias-domains?alias=alias.other.com', { method: 'DELETE' }))
  expect(response.status).toBe(403)
  expect(removeAliasDomain).not.toHaveBeenCalled()
})

test('bulk actions skip protected accounts', async () => {
  asActor(domainAdmin)
  loadMailboxTarget.mockResolvedValue({ isglobaladmin: 1, domain: 'example.com', domains: ['ALL'] })
  const response = await bulk(new Request('http://localhost/api/bulk', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ emails: ['admin@example.com'], action: 'disable' }),
  }))
  const body = await response.json()
  expect(body.results[0].ok).toBe(false)
  expect(updateMailbox).not.toHaveBeenCalled()
  expect(deleteMailbox).not.toHaveBeenCalled()
})

test('dashboard audit rows stay inside the actor domains', async () => {
  asActor(domainAdmin)
  await dashboard(new Request('http://localhost/api/dashboard'))
  expect(auditLogFindMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { domain: { in: ['example.com'] } },
  }))
})
