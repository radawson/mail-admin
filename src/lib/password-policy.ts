export type PasswordPolicy = {
  minLength: number
  requireUpper: boolean
  requireLower: boolean
  requireDigit: boolean
}

export function policyFromEnv(env: NodeJS.ProcessEnv = process.env): PasswordPolicy {
  return {
    minLength: Number(env.PASSWORD_MIN_LENGTH || 10),
    requireUpper: env.PASSWORD_REQUIRE_UPPER !== 'false',
    requireLower: env.PASSWORD_REQUIRE_LOWER !== 'false',
    requireDigit: env.PASSWORD_REQUIRE_DIGIT !== 'false',
  }
}

export function passwordProblems(password: string, policy = policyFromEnv()): string[] {
  const problems: string[] = []
  if (password.length < policy.minLength) problems.push(`Password must be at least ${policy.minLength} characters.`)
  if (policy.requireUpper && !/[A-Z]/.test(password)) problems.push('Password must include an uppercase letter.')
  if (policy.requireLower && !/[a-z]/.test(password)) problems.push('Password must include a lowercase letter.')
  if (policy.requireDigit && !/[0-9]/.test(password)) problems.push('Password must include a digit.')
  return problems
}
