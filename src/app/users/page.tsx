'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type User = { username: string; name: string; domain: string; quota: number; active: number; used_bytes: number | null }

export default function UsersPage() {
  const [rows, setRows] = useState<User[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const load = () => api<User[]>('/api/users').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function create(event: FormEvent) {
    event.preventDefault()
    try {
      await api('/api/users', { method: 'POST', body: JSON.stringify({ email, name: '', password }) })
      setEmail(''); setPassword('')
      toast.success('Mailbox created')
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  async function bulk(action: 'enable' | 'disable' | 'delete') {
    if (!selected.length || !confirm(`${action} ${selected.length} mailboxes?`)) return
    await api('/api/bulk', { method: 'POST', body: JSON.stringify({ emails: selected, action }) })
    setSelected([])
    load()
  }
  return (
    <Shell>
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-semibold">Mailboxes</h1>
        <a className="btn btn-secondary" href="/api/export">Export CSV</a>
      </div>
      <form onSubmit={create} className="card mb-4 grid gap-2 md:grid-cols-3">
        <input className="input" placeholder="user@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        <input className="input" type="password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <button className="btn btn-primary" type="submit">Add mailbox</button>
      </form>
      <div className="flex gap-2 mb-3">
        <button className="btn btn-secondary" type="button" onClick={() => bulk('enable')}>Enable</button>
        <button className="btn btn-secondary" type="button" onClick={() => bulk('disable')}>Disable</button>
        <button className="btn btn-danger" type="button" onClick={() => bulk('delete')}>Delete</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th></th><th className="text-left p-2">Address</th><th className="text-left p-2">Quota MB</th><th className="text-left p-2">Status</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.username} className="border-t border-gray-200">
                <td className="p-2"><input type="checkbox" checked={selected.includes(row.username)} onChange={(event) => setSelected(event.target.checked ? [...selected, row.username] : selected.filter((item) => item !== row.username))} /></td>
                <td className="p-2"><Link className="text-primary-700" href={`/users/${encodeURIComponent(row.username)}`}>{row.username}</Link></td>
                <td className="p-2">{row.quota || 'unlimited'}</td>
                <td className="p-2">{row.active === 1 ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  )
}
