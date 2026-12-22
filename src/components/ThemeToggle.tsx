'use client'

import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'

const STORAGE_KEY = 'mail-admin-theme'

function subscribe(onStoreChange: () => void) {
  window.addEventListener('mail-admin-theme', onStoreChange)
  window.addEventListener('storage', onStoreChange)
  return () => {
    window.removeEventListener('mail-admin-theme', onStoreChange)
    window.removeEventListener('storage', onStoreChange)
  }
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'), () => 'light')
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      className="p-2 rounded-md text-gray-600 hover:bg-gray-100"
      aria-label={isDark ? 'Switch to day theme' : 'Switch to night theme'}
      onClick={() => {
        const next = isDark ? 'light' : 'dark'
        localStorage.setItem(STORAGE_KEY, next)
        document.documentElement.classList.toggle('dark', next === 'dark')
        window.dispatchEvent(new Event('mail-admin-theme'))
      }}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
