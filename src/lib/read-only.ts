export function isReadOnly(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.MAILADMIN_READ_ONLY === 'true'
}

export function readOnlyError(): string {
  return 'This install is in read-only mode.'
}
