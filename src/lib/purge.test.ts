import { mkdtemp, mkdir, symlink, writeFile } from 'fs/promises'
import os from 'os'
import path from 'path'
import { decidePurge } from './purge'

test('purge refuses unsafe paths and honours due dates', async () => {
  const store = await mkdtemp(path.join(os.tmpdir(), 'mail-store-'))
  const due = path.join(store, 'example.com/s/a/m/sam-2026.01.02.03.04.05')
  await mkdir(due, { recursive: true })
  await writeFile(path.join(due, 'note'), 'x')
  const live = path.join(store, 'example.com/s/a/m/sam-2026.01.02.03.04.05')
  const today = '2026-12-22'

  expect((await decidePurge({ id: 1, username: 'a', maildir: due, deleteDate: null }, store, [], today)).reason).toBe('no delete date')
  expect((await decidePurge({ id: 2, username: 'a', maildir: path.join(store, 'example.com/p/o/s/postmaster'), deleteDate: '2026-01-01' }, store, [], today)).reason).toBe('missing timestamp')
  expect((await decidePurge({ id: 3, username: 'a', maildir: '/tmp/elsewhere-2026.01.02.03.04.05', deleteDate: '2026-01-01' }, store, [], today)).reason).toBe('outside mail store')
  expect((await decidePurge({ id: 4, username: 'a', maildir: due, deleteDate: '2026-01-01' }, store, [live], today)).reason).toBe('overlaps a live mailbox')

  const link = path.join(store, 'link-2026.01.02.03.04.05')
  await symlink(due, link)
  expect((await decidePurge({ id: 5, username: 'a', maildir: link, deleteDate: '2026-01-01' }, store, [], today)).reason).toBe('symlink')

  const ok = await decidePurge({ id: 6, username: 'a', maildir: due, deleteDate: '2026-01-01' }, store, [], today)
  expect(ok.action).toBe('remove')
})
