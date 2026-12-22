'use client'

import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type List = { address: string; name: string; active: number }

export default function ListsPage() {
  const [rows, setRows] = useState<List[]>([])
  const [address, setAddress] = useState('')
  const load = () => api<List[]>('/api/lists').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function create(event: FormEvent) {
    event.preventDefault()
    try {
      await api('/api/lists', { method: 'POST', body: JSON.stringify({ address }) })
      setAddress('')
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Lists</h1>
      <form onSubmit={create} className="card mb-4 flex gap-2">
        <input className="input" placeholder="list@example.com" value={address} onChange={(event) => setAddress(event.target.value)} />
        <button className="btn btn-primary" type="submit">Add list</button>
      </form>
      <div className="card">{rows.map((row) => <div key={row.address} className="text-sm py-1">{row.address} {row.name}</div>)}</div>
    </Shell>
  )
}
