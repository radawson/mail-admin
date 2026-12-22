export function maildirFor(email: string, now = new Date()): string {
  const [local, domain] = email.toLowerCase().split('@')
  if (!local || !domain) throw new Error('invalid address')
  const padded = (local + 'xxx').slice(0, 3)
  const stamp = [
    now.getUTCFullYear(),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds()),
  ].join('.')
  return `${domain}/${padded[0]}/${padded[1]}/${padded[2]}/${local}-${stamp}/`
}

export function hasTimestampSuffix(maildir: string): boolean {
  return /-\d{4}(?:\.\d{2}){5}\/?$/.test(maildir.replace(/\/+$/, '') + '/')
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}
