import { lstat, realpath, rm } from 'fs/promises'
import path from 'path'
import { hasTimestampSuffix } from './maildir'

export type PurgeCandidate = {
  id: number
  username: string
  maildir: string
  deleteDate: string | null
}

export type PurgeDecision = { id: number; action: 'remove' | 'skip'; reason: string; path?: string }

export async function decidePurge(candidate: PurgeCandidate, mailStore: string, livePaths: string[], today: string): Promise<PurgeDecision> {
  if (!candidate.deleteDate) return { id: candidate.id, action: 'skip', reason: 'no delete date' }
  if (candidate.deleteDate > today) return { id: candidate.id, action: 'skip', reason: 'not due' }
  if (!hasTimestampSuffix(candidate.maildir)) return { id: candidate.id, action: 'skip', reason: 'missing timestamp' }
  const store = path.resolve(mailStore)
  const target = path.resolve(candidate.maildir)
  if (!target.startsWith(store + path.sep)) return { id: candidate.id, action: 'skip', reason: 'outside mail store' }
  let real: string
  try {
    const stat = await lstat(target)
    if (stat.isSymbolicLink()) return { id: candidate.id, action: 'skip', reason: 'symlink' }
    real = await realpath(target)
  } catch {
    return { id: candidate.id, action: 'skip', reason: 'missing directory' }
  }
  if (!real.startsWith(store + path.sep)) return { id: candidate.id, action: 'skip', reason: 'outside mail store' }
  for (const live of livePaths) {
    const livePath = path.resolve(live)
    if (real === livePath || real.startsWith(livePath + path.sep) || livePath.startsWith(real + path.sep)) {
      return { id: candidate.id, action: 'skip', reason: 'overlaps a live mailbox' }
    }
  }
  return { id: candidate.id, action: 'remove', reason: 'due', path: real }
}

export async function removeMailboxDir(target: string): Promise<void> {
  await rm(target, { recursive: true, force: false })
}
