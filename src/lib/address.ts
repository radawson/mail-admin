const EMAIL = /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/
const DOMAIN = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

export function normalizeDomain(value: string): string {
  return value.trim().toLowerCase()
}

export function isEmail(value: string): boolean {
  return EMAIL.test(normalizeEmail(value)) && value.length <= 255
}

export function isDomain(value: string): boolean {
  return DOMAIN.test(normalizeDomain(value)) && value.length <= 255
}

export function domainOf(email: string): string {
  return normalizeEmail(email).split('@')[1] || ''
}
