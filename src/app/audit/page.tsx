'use client'

import { useEffect, useState } from 'react'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function AuditPage() {
  const [rows, setRows] = useState<{ id: string; at: string; actorEmail: string; action: string; target: string }[]>([])
  useEffect(() => { api<typeof rows>('/api/audit').then(setRows).catch(() => undefined) }, [])
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Audit</h1>
      <div className="card text-sm space-y-1">{rows.map((row) => <div key={row.id}>{row.at} · {row.actorEmail} · {row.action} · {row.target}</div>)}</div>
    </Shell>
  )
}
