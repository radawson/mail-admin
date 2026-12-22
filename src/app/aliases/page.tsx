'use client'

import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type Alias = { address: string; name: string; domain: string; active: number }

export default function AliasesPage() {
  const [rows, setRows] = useState<Alias[]>([])
  const [address, setAddress] = useState('')
  const [members, setMembers] = useState('')
  const load = () => api<Alias[]>('/api/aliases').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function create(event: FormEvent) {
    event.preventDefault()
    try {
      await api('/api/aliases', { method: 'POST', body: JSON.stringify({ address, members: members.split(',').map((item) => item.trim()) }) })
      setAddress(''); setMembers('')
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Aliases</h1>
      <form onSubmit={create} className="card mb-4 grid gap-2 md:grid-cols-3">
        <input className="input" placeholder="alias@example.com" value={address} onChange={(event) => setAddress(event.target.value)} />
        <input className="input" placeholder="members, comma separated" value={members} onChange={(event) => setMembers(event.target.value)} />
        <button className="btn btn-primary" type="submit">Add alias</button>
      </form>
      <div className="card">{rows.map((row) => <div key={row.address} className="text-sm py-1">{row.address}</div>)}</div>
    </Shell>
  )
}
