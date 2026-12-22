'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { Activity, AtSign, Globe, Inbox, LayoutDashboard, List, LogOut, ScrollText, Search, Settings, Shield, Trash2, Upload, Users } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import { api } from '@/lib/browser'

const links = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/domains', label: 'Domains', icon: Globe },
  { href: '/users', label: 'Mailboxes', icon: Users },
  { href: '/aliases', label: 'Aliases', icon: AtSign },
  { href: '/lists', label: 'Lists', icon: List },
  { href: '/admins', label: 'Admins', icon: Shield },
  { href: '/deleted', label: 'Deleted', icon: Trash2 },
  { href: '/import', label: 'Import', icon: Upload },
  { href: '/operations', label: 'Operations', icon: Activity },
  { href: '/mail-log', label: 'Mail log', icon: Inbox },
  { href: '/quarantine', label: 'Quarantine', icon: Inbox },
  { href: '/audit', label: 'Audit', icon: ScrollText },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<{ kind: string; address: string }[]>([])
  const [readOnly, setReadOnly] = useState(false)
  const [adminUi, setAdminUi] = useState(true)

  useEffect(() => {
    api<{ readOnly: boolean; globalAdmin: boolean; domains: string[] }>('/api/settings')
      .then((data) => {
        setReadOnly(data.readOnly)
        setAdminUi(data.globalAdmin || data.domains.length > 0)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const handle = setTimeout(() => {
      if (query.trim().length < 2) {
        setHits([])
        return
      }
      api<{ kind: string; address: string }[]>(`/api/search?q=${encodeURIComponent(query)}`).then(setHits).catch(() => setHits([]))
    }, 200)
    return () => clearTimeout(handle)
  }, [query])

  if (!session) return null
  const selfOnly = !adminUi

  return (
    <div className="min-h-screen flex">
      <aside className="w-60 shrink-0 border-r border-gray-200 bg-white p-4 flex flex-col gap-4">
        <Link href="/dashboard" className="text-lg font-bold text-primary-700">Mail Admin</Link>
        <nav className="flex flex-col gap-1">
          {(selfOnly ? [{ href: '/self', label: 'My mailbox', icon: Users }] : links).map((link) => {
            const Icon = link.icon
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
            return (
              <Link key={link.href} href={link.href} className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${active ? 'bg-primary-50 text-primary-800' : 'text-gray-700 hover:bg-gray-100'}`}>
                <Icon size={16} />
                {link.label}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto flex items-center justify-between">
          <ThemeToggle />
          <button type="button" className="p-2 text-gray-600" onClick={() => signOut({ callbackUrl: '/login' })} aria-label="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="flex-1 min-w-0">
        {readOnly && <div className="bg-amber-50 text-amber-900 px-4 py-2 text-sm">Read-only mode. Changes are blocked.</div>}
        <div className="p-4 border-b border-gray-200 bg-white relative">
          <div className="flex items-center gap-2 max-w-xl">
            <Search size={16} className="text-gray-400" />
            <input className="input" placeholder="Search address, name, or domain" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          {hits.length > 0 && (
            <div className="absolute z-10 mt-1 w-full max-w-xl bg-white border border-gray-200 rounded-lg shadow">
              {hits.map((hit) => (
                <Link key={`${hit.kind}-${hit.address}`} href={hit.kind === 'mailbox' ? `/users/${encodeURIComponent(hit.address)}` : hit.kind === 'domain' ? `/domains/${hit.address}` : `/${hit.kind === 'list' ? 'lists' : 'aliases'}`} className="block px-3 py-2 text-sm hover:bg-gray-50" onClick={() => setQuery('')}>
                  <span className="text-gray-500 mr-2">{hit.kind}</span>{hit.address}
                </Link>
              ))}
            </div>
          )}
        </div>
        <main className="p-6">{children}</main>
      </div>
    </div>
  )
}
