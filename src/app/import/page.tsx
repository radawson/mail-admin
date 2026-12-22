'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function ImportPage() {
  const [csv, setCsv] = useState('email,name,password,quota\n')
  const [preview, setPreview] = useState<{ line: number; email: string; errors: string[] }[]>([])
  async function run(commit: boolean) {
    try {
      const data = await api<{ preview?: typeof preview; results?: typeof preview }>('/api/import', { method: 'POST', body: JSON.stringify({ csv, commit }) })
      setPreview(data.results || data.preview || [])
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Import mailboxes</h1>
      <textarea className="input min-h-40 mb-3" value={csv} onChange={(event) => setCsv(event.target.value)} />
      <div className="flex gap-2 mb-4">
        <button className="btn btn-secondary" type="button" onClick={() => run(false)}>Preview</button>
        <button className="btn btn-primary" type="button" onClick={() => run(true)}>Import</button>
      </div>
      <div className="card text-sm">{preview.map((row) => <div key={row.line}>{row.email || `line ${row.line}`}: {row.errors.join(', ') || 'ok'}</div>)}</div>
    </Shell>
  )
}
