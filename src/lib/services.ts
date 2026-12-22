export const SERVICE_GROUPS = {
  smtp: ['enablesmtp', 'enablesmtpsecured'],
  pop3: ['enablepop3', 'enablepop3secured', 'enablepop3tls'],
  imap: ['enableimap', 'enableimapsecured', 'enableimaptls'],
  sieve: ['enablesieve', 'enablesievesecured', 'enablesievetls', 'enablemanagesieve', 'enablemanagesievesecured'],
  deliver: ['enabledeliver'],
  sogo: ['enablesogo'],
} as const

export type ServiceName = keyof typeof SERVICE_GROUPS

export const SOGO_FLAGS = ['enablesogowebmail', 'enablesogocalendar', 'enablesogoactivesync'] as const

const ALLOWED = new Set<string>([
  ...Object.values(SERVICE_GROUPS).flat(),
  ...SOGO_FLAGS,
])

export function assertServiceColumn(column: string): string {
  if (!ALLOWED.has(column)) throw new Error(`column ${column} is not a managed service flag`)
  return column
}
