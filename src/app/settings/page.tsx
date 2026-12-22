'use client'

import { useEffect, useState } from 'react'
import Shell from '@/components/Shell'
import { api } from '@/lib/browser'

export default function SettingsPage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  useEffect(() => { api<Record<string, unknown>>('/api/settings').then(setData).catch(() => undefined) }, [])
  return (
    <Shell>
      <h1 className="text-2xl font-semibold mb-4">Settings</h1>
      <pre className="card text-sm">{JSON.stringify(data, null, 2)}</pre>
    </Shell>
  )
}
