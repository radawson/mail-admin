'use client'

import { signIn } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Mail } from 'lucide-react'

function LoginForm() {
  const denied = useSearchParams().get('error')
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100 px-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 space-y-6">
        <div className="text-center space-y-2">
          <Mail className="mx-auto text-primary-600" size={36} />
          <h1 className="text-3xl font-bold text-primary-600">Mail Admin</h1>
          <p className="text-gray-600">Sign in with Keycloak.</p>
        </div>
        {denied && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">Sign-in was refused.</p>}
        <button type="button" className="btn btn-primary w-full" onClick={() => signIn('keycloak', { callbackUrl: '/dashboard' })}>
          Sign in with Keycloak
        </button>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
