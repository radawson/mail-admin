'use client'

import Link from 'next/link'
import { Fragment, FormEvent, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

type User = { username: string; name: string; domain: string; quota: number; active: number; used_bytes: number | null; forwards: string[] }
type Domain = { domain: string; active: number }

export default function UsersPage() {
  const [rows, setRows] = useState<User[]>([])
  const [domains, setDomains] = useState<Domain[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [localPart, setLocalPart] = useState('')
  const [domain, setDomain] = useState('')
  const [password, setPassword] = useState('')
  const [open, setOpen] = useState<string[]>([])
  const load = () => api<User[]>('/api/users').then(setRows).catch((err: Error) => toast.error(err.message))
  useEffect(() => { load() }, [])
  useEffect(() => {
    api<Domain[]>('/api/domains')
      .then((items) => {
        const active = items.filter((item) => item.active === 1)
        setDomains(active)
        setDomain((current) => current || active[0]?.domain || '')
      })
      .catch((err: Error) => toast.error(err.message))
  }, [])
  async function create(event: FormEvent) {
    event.preventDefault()
    const username = localPart.trim().toLowerCase()
    if (!username || username.includes('@') || !domain) {
      toast.error('Enter a username and choose a domain.')
      return
    }
    try {
      await api('/api/users', { method: 'POST', body: JSON.stringify({ email: `${username}@${domain}`, name: '', password }) })
      setLocalPart(''); setPassword('')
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
      <form onSubmit={create} className="card mb-4 grid gap-2 md:grid-cols-[1fr_auto_1fr_1fr_auto] md:items-center">
        <input className="input" placeholder="username" value={localPart} onChange={(event) => setLocalPart(event.target.value)} autoComplete="off" />
        <span className="text-center text-gray-500">@</span>
        <select className="input" value={domain} onChange={(event) => setDomain(event.target.value)} disabled={domains.length === 0}>
          {domains.length === 0 && <option value="">No domains</option>}
          {domains.map((item) => <option key={item.domain} value={item.domain}>{item.domain}</option>)}
        </select>
        <input className="input" type="password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={!domain}>Add mailbox</button>
      </form>
      <div className="flex gap-2 mb-3">
        <button className="btn btn-secondary" type="button" onClick={() => bulk('enable')}>Enable</button>
        <button className="btn btn-secondary" type="button" onClick={() => bulk('disable')}>Disable</button>
        <button className="btn btn-danger" type="button" onClick={() => bulk('delete')}>Delete</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th></th><th></th><th className="text-left p-2">Address</th><th className="text-left p-2">Quota MB</th><th className="text-left p-2">Status</th></tr></thead>
          <tbody>
            {rows.map((row) => {
              const expanded = open.includes(row.username)
              const forwards = row.forwards || []
              return (
                <Fragment key={row.username}>
                  <tr className="border-t border-gray-200">
                    <td className="p-2"><input type="checkbox" checked={selected.includes(row.username)} onChange={(event) => setSelected(event.target.checked ? [...selected, row.username] : selected.filter((item) => item !== row.username))} /></td>
                    <td className="p-2">
                      <button
                        type="button"
                        className="text-gray-500"
                        aria-expanded={expanded}
                        aria-label={`${expanded ? 'Hide' : 'Show'} forwarding addresses for ${row.username}`}
                        onClick={() => setOpen(expanded ? open.filter((item) => item !== row.username) : [...open, row.username])}
                      >
                        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </button>
                    </td>
                    <td className="p-2">
                      <Link className="text-primary-700" href={`/users/${encodeURIComponent(row.username)}`}>{row.username}</Link>
                      {forwards.length > 0 && <span className="ml-2 text-xs text-gray-500">{forwards.length} forward{forwards.length === 1 ? '' : 's'}</span>}
                    </td>
                    <td className="p-2">{row.quota || 'unlimited'}</td>
                    <td className="p-2">{row.active === 1 ? 'Active' : 'Disabled'}</td>
                  </tr>
                  {expanded && (
                    <tr className="border-t border-gray-100 bg-gray-50">
                      <td></td>
                      <td></td>
                      <td className="p-2 pb-3" colSpan={3}>
                        {forwards.length === 0 ? (
                          <p className="text-gray-500">No forwarding addresses.</p>
                        ) : (
                          <ul className="space-y-1">
                            {forwards.map((address) => <li key={address}>{address}</li>)}
                          </ul>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </Shell>
  )
}
