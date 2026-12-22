'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type Row = { id: string; from: string; subject: string; time: string }

export default function QuarantinePage() {
  const [rows, setRows] = useState<Row[]>([])
  const load = () => api<Row[]>('/api/mailops?view=quarantine').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function act(action: 'release' | 'delete', id: string) {
    try {
      await api('/api/mailops', { method: 'POST', body: JSON.stringify({ action, id }) })
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Quarantine</h1>
      <div className="card space-y-2 text-sm">
        {rows.map((row) => (
          <div key={row.id} className="flex justify-between gap-2">
            <span>{row.from} · {row.subject}</span>
            <span className="flex gap-2">
              <button className="btn btn-secondary" type="button" onClick={() => act('release', row.id)}>Release</button>
              <button className="btn btn-danger" type="button" onClick={() => act('delete', row.id)}>Delete</button>
            </span>
          </div>
        ))}
      </div>
    </Shell>
  )
}
