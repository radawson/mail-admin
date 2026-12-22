'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type Domain = { domain: string; description: string; active: number; counts?: { users: number; alias_count: number; list_count: number } }

export default function DomainsPage() {
  const [rows, setRows] = useState<Domain[]>([])
  const [domain, setDomain] = useState('')
  const load = () => api<Domain[]>('/api/domains').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  async function onCreate(event: FormEvent) {
    event.preventDefault()
    try {
      await api('/api/domains', { method: 'POST', body: JSON.stringify({ domain }) })
      setDomain('')
      toast.success('Domain created')
      load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'failed')
    }
  }
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Domains</h1>
      <form onSubmit={onCreate} className="card mb-4 flex gap-2">
        <input className="input" placeholder="example.com" value={domain} onChange={(event) => setDomain(event.target.value)} />
        <button className="btn btn-primary" type="submit">Add domain</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th className="text-left p-2">Domain</th><th className="text-left p-2">Mailboxes</th><th className="text-left p-2">Status</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.domain} className="border-t border-gray-200">
                <td className="p-2"><Link className="text-primary-700" href={`/domains/${row.domain}`}>{row.domain}</Link></td>
                <td className="p-2">{row.counts?.users ?? 0}</td>
                <td className="p-2">{row.active === 1 ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  )
}
