'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function MailLogPage() {
  const [rows, setRows] = useState<{ id: string; time: string; from: string; subject: string; spam: number }[]>([])
  useEffect(() => { api<typeof rows>('/api/mailops?view=log').then(setRows).catch((err: Error) => toast.error(err.message)) }, [])
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Mail log</h1>
      <div className="card text-sm space-y-1">{rows.map((row) => <div key={row.id}>{row.time} · {row.from} · {row.subject}</div>)}</div>
    </Shell>
  )
}
