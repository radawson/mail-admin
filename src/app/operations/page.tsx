'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function OperationsPage() {
  const [data, setData] = useState<{ status: unknown; runs: { id: string; job: string; ok: boolean; startedAt: string }[] } | null>(null)
  useEffect(() => {
    api<typeof data>('/api/operations').then(setData).catch((err: Error) => toast.error(err.message))
  }, [])
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Operations</h1>
      <pre className="card text-xs overflow-auto mb-4">{JSON.stringify(data?.status, null, 2)}</pre>
      <div className="card text-sm">{data?.runs.map((run) => <div key={run.id}>{run.job} · {run.ok ? 'ok' : 'failed'} · {run.startedAt}</div>)}</div>
    </Shell>
  )
}
