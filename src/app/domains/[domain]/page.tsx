'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function DomainPage() {
  const domain = String(useParams().domain || '')
  const [row, setRow] = useState<{ domain: string; description: string; active: number; catchAll: string[]; counts?: { users: number } } | null>(null)
  const [users, setUsers] = useState<{ username: string; name: string; active: number }[]>([])
  useEffect(() => {
    api<typeof row>(`/api/domains/${domain}`).then(setRow).catch((err: Error) => toast.error(err.message))
    api<typeof users>(`/api/users?domain=${domain}`).then(setUsers).catch(() => undefined)
  }, [domain])
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-2">{domain}</h1>
      {row && <p className="text-sm text-gray-600 mb-4">{row.description || 'No description'} · {row.active === 1 ? 'Active' : 'Disabled'} · catch-all {row.catchAll.join(', ') || 'none'}</p>}
      <div className="card">
        <h2 className="font-medium mb-2">Mailboxes</h2>
        {users.map((user) => (
          <div key={user.username} className="text-sm py-1">
            <Link className="text-primary-700" href={`/users/${encodeURIComponent(user.username)}`}>{user.username}</Link>
            <span className="text-gray-500"> {user.name}</span>
          </div>
        ))}
      </div>
    </Shell>
  )
}
