'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type Row = { id: number; username: string; delete_date: string | null; maildir: string }

export default function DeletedPage() {
  const [rows, setRows] = useState<Row[]>([])
  const load = () => api<Row[]>('/api/deleted').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function restore(id: number) {
    const password = prompt('New password for the restored mailbox')
    if (!password) return
    try {
      await api('/api/deleted', { method: 'POST', body: JSON.stringify({ id, password }) })
      toast.success('Restored')
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Deleted mailboxes</h1>
      <div className="card space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="flex justify-between text-sm">
            <span>{row.username} · purge {row.delete_date || 'kept'}</span>
            <button className="btn btn-secondary" type="button" onClick={() => restore(row.id)}>Restore</button>
          </div>
        ))}
      </div>
    </Shell>
  )
}
