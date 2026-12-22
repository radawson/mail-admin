import { json } from '@/lib/http'
import { prisma } from '@/lib/prisma'
import { vmailPool } from '@/lib/pg'

export async function GET() {
  const checks: Record<string, string> = {}
  try {
    await prisma.$queryRaw`SELECT 1`
    checks.mailadmin = 'ok'
  } catch {
    checks.mailadmin = 'error'
  }
  try {
    await vmailPool().query('SELECT 1')
    checks.vmail = 'ok'
  } catch {
    checks.vmail = 'error'
  }
  const ok = Object.values(checks).every((value) => value === 'ok')
  return json({ ok, checks }, ok ? 200 : 503)
}
