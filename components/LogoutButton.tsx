'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LogoutButton({
  label,
  className,
}: {
  label: string
  className?: string
}) {
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/auth/login')
    router.refresh()
  }

  return (
    <button
      onClick={handleLogout}
      className={
        className ??
        'inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-red-600 transition-colors'
      }
    >
      <span className="text-base">↪</span>
      {label}
    </button>
  )
}
