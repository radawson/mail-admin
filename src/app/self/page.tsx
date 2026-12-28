'use client'

import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function SelfPage() {
  const [forwards, setForwards] = useState('')
  const [password, setPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  useEffect(() => {
    api<{ forwards: string[] }>('/api/self').then((data) => setForwards((data.forwards || []).join(', '))).catch((err: Error) => toast.error(err.message))
  }, [])
  async function save(event: FormEvent) {
    event.preventDefault()
    try {
      await api('/api/self', { method: 'PATCH', body: JSON.stringify({ password: password || undefined, currentPassword: password ? currentPassword : undefined, forwards: forwards.split(',').map((item) => item.trim()).filter(Boolean) }) })
      setPassword('')
      setCurrentPassword('')
      toast.success('Saved')
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">My mailbox</h1>
      <form onSubmit={save} className="card space-y-3 max-w-xl">
        <input className="input" placeholder="Forward copies to addresses in your domain" value={forwards} onChange={(event) => setForwards(event.target.value)} />
        <input className="input" type="password" placeholder="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        <input className="input" type="password" placeholder="New password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <button className="btn btn-primary" type="submit">Save</button>
      </form>
    </Shell>
  )
}
