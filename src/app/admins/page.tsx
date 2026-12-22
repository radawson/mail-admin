'use client'

import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type Admin = { username: string; domain: string; name: string }

export default function AdminsPage() {
  const [rows, setRows] = useState<Admin[]>([])
  const [username, setUsername] = useState('')
  const [domains, setDomains] = useState('')
  const load = () => api<Admin[]>('/api/admins').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function save(event: FormEvent) {
    event.preventDefault()
    try {
      await api('/api/admins', { method: 'PUT', body: JSON.stringify({ username, domains: domains.split(',').map((item) => item.trim()).filter(Boolean) }) })
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Domain admins</h1>
      <form onSubmit={save} className="card mb-4 grid gap-2 md:grid-cols-3">
        <input className="input" placeholder="mailbox" value={username} onChange={(event) => setUsername(event.target.value)} />
        <input className="input" placeholder="domains, or ALL" value={domains} onChange={(event) => setDomains(event.target.value)} />
        <button className="btn btn-primary" type="submit">Save</button>
      </form>
      <div className="card">{rows.map((row) => <div key={`${row.username}-${row.domain}`} className="text-sm py-1">{row.username} · {row.domain}</div>)}</div>
    </Shell>
  )
}
