import { createHash, randomBytes, timingSafeEqual } from 'crypto'

const PREFIX = '{SSHA512}'

export function hashSsha512(password: string, salt = randomBytes(8)): string {
  const digest = createHash('sha512').update(password, 'utf8').update(salt).digest()
  return PREFIX + Buffer.concat([digest, salt]).toString('base64')
}

export function verifySsha512(password: string, stored: string): boolean {
  const value = stored.trim()
  const prefix = value.slice(0, PREFIX.length)
  if (prefix.toUpperCase() !== PREFIX) return false
  let decoded: Buffer
  try {
    decoded = Buffer.from(value.slice(PREFIX.length), 'base64')
  } catch {
    return false
  }
  if (decoded.length <= 64) return false
  const digest = decoded.subarray(0, 64)
  const salt = decoded.subarray(64)
  const actual = createHash('sha512').update(password, 'utf8').update(salt).digest()
  return digest.length === actual.length && timingSafeEqual(digest, actual)
}

export function isSsha512(stored: string): boolean {
  return stored.trim().slice(0, PREFIX.length).toUpperCase() === PREFIX
}
