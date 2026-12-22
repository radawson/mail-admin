import { Pool, types, type PoolClient, type QueryResultRow } from 'pg'

// Keep timestamps as strings so a session time zone cannot shift them.
types.setTypeParser(1114, (value) => value)
types.setTypeParser(1184, (value) => value)
types.setTypeParser(20, (value) => Number(value))
types.setTypeParser(21, (value) => Number(value))

const pools = new Map<string, Pool>()

export function poolFor(url: string | undefined, name: string): Pool {
  if (!url) throw new Error(`${name} is not configured`)
  const existing = pools.get(name)
  if (existing) return existing
  const pool = new Pool({ connectionString: url, max: 5 })
  pools.set(name, pool)
  return pool
}

export function vmailPool(): Pool {
  return poolFor(process.env.VMAIL_DATABASE_URL, 'vmail')
}

export async function withVmail<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await vmailPool().connect()
  try {
    await client.query('BEGIN')
    await client.query("SET TIME ZONE 'UTC'")
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function vmailQuery<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const client = await vmailPool().connect()
  try {
    await client.query("SET TIME ZONE 'UTC'")
    const result = await client.query<T>(sql, params)
    return result.rows
  } finally {
    client.release()
  }
}
