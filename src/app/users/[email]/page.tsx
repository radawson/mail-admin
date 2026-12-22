'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function UserPage() {
  const email = decodeURIComponent(String(useParams().email || ''))
  const [row, setRow] = useState<Record<string, unknown> | null>(null)
  const [password, setPassword] = useState('')
  const [forwards, setForwards] = useState('')
  const load = useCallback(() => api<Record<string, unknown>>(`/api/users/${encodeURIComponent(email)}`).then((data) => {
    setRow(data)
    setForwards(((data.forwards as string[]) || []).join(', '))
  }).catch((err: Error) => toast.error(err.message)), [email])
  useEffect(() => { load() }, [email, load])
  async function save(event: FormEvent) {
    event.preventDefault()
    try {
      await api(`/api/users/${encodeURIComponent(email)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: row?.name,
          quota: Number(row?.quota || 0),
          password: password || undefined,
          forwards: forwards.split(',').map((item) => item.trim()).filter(Boolean),
        }),
      })
      setPassword('')
      toast.success('Saved')
      load()
    } catch (err) { toast.error(err instanceof Error ? err.message : 'failed') }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">{email}</h1>
      {row && (
        <form onSubmit={save} className="card space-y-3 max-w-xl">
          <label className="block text-sm">Display name<input className="input mt-1" value={String(row.name || '')} onChange={(event) => setRow({ ...row, name: event.target.value })} /></label>
          <label className="block text-sm">Quota MB, 0 for unlimited<input className="input mt-1" value={String(row.quota ?? 0)} onChange={(event) => setRow({ ...row, quota: event.target.value })} /></label>
          <label className="block text-sm">Forward copies to<input className="input mt-1" value={forwards} onChange={(event) => setForwards(event.target.value)} /></label>
          <label className="block text-sm">New password<input className="input mt-1" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="btn btn-primary" type="submit">Save</button>
        </form>
      )}
    </Shell>
  )
}
