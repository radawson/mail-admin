'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type Dash = {
  domains: number
  users: number
  disabled: number
  pending: number
  hot: { username: string; used: number; quota: number }[]
  recent: { id: string; action: string; target: string; at: string }[]
}

export default function DashboardPage() {
  const router = useRouter()
  const [data, setData] = useState<Dash | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api<Dash>('/api/dashboard').then(setData).catch((err: Error) => {
      if (err.message === 'forbidden') router.replace('/self')
      else setError(err.message)
    })
  }, [router])
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Dashboard</h1>
      {error && <p className="text-red-700">{error}</p>}
      {data && (
        <div className="grid gap-4 md:grid-cols-4">
          <div className="card"><div className="text-sm text-gray-500">Domains</div><div className="text-3xl font-semibold">{data.domains}</div></div>
          <div className="card"><div className="text-sm text-gray-500">Mailboxes</div><div className="text-3xl font-semibold">{data.users}</div></div>
          <div className="card"><div className="text-sm text-gray-500">Disabled</div><div className="text-3xl font-semibold">{data.disabled}</div></div>
          <div className="card"><div className="text-sm text-gray-500">Pending operations</div><div className="text-3xl font-semibold">{data.pending}</div></div>
          <div className="card md:col-span-2">
            <h2 className="font-medium mb-2">Quota hotspots</h2>
            {data.hot.length === 0 && <p className="text-sm text-gray-500">No mailbox is near its quota.</p>}
            {data.hot.map((row) => <div key={row.username} className="text-sm">{row.username}</div>)}
          </div>
          <div className="card md:col-span-2">
            <h2 className="font-medium mb-2">Recent actions</h2>
            {data.recent.map((row) => <div key={row.id} className="text-sm">{row.action} {row.target}</div>)}
          </div>
        </div>
      )}
    </Shell>
  )
}
