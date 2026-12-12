import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTranslations } from 'next-intl/server'
import LogoutButton from '@/components/LogoutButton'

export default async function PendingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  // Si le compte est déjà actif ou admin, pas d'écran d'attente.
  const { data: profile } = await supabase
    .from('profiles')
    .select('prenom, access_status, is_admin')
    .eq('id', user.id)
    .single()

  if (profile?.is_admin || profile?.access_status === 'active') {
    redirect('/dashboard')
  }

  const t = await getTranslations('Pending')
  const prenom = profile?.prenom ?? user.user_metadata?.prenom ?? ''

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-b from-slate-50 to-slate-100">
      <div className="w-full max-w-md text-center">
        <div className="w-16 h-16 mx-auto mb-6 bg-gradient-to-br from-brand-500 to-brand-700 rounded-2xl flex items-center justify-center shadow-lg shadow-brand-500/30">
          <span className="text-white text-2xl font-extrabold">B</span>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-amber-100 flex items-center justify-center">
            <span className="text-2xl">⏳</span>
          </div>

          <h1 className="text-xl font-extrabold text-slate-900 mb-3">
            {prenom ? `${prenom}, ` : ''}{t('titre')}
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed mb-3">{t('message')}</p>
          <p className="text-slate-400 text-xs leading-relaxed">{t('sous_message')}</p>

          <div className="mt-7 pt-5 border-t border-slate-100">
            <LogoutButton label={t('deconnexion')} />
          </div>
        </div>
      </div>
    </main>
  )
}
