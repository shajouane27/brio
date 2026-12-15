'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useTranslations } from 'next-intl'

export default function ResetPasswordPage() {
  const t = useTranslations('Auth')
  const tErrors = useTranslations('Errors')
  const router = useRouter()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [hasSession, setHasSession] = useState<boolean | null>(null)

  // Le lien de récupération a été échangé par /auth/callback → une session existe.
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data }) => {
      setHasSession(!!data.session)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 6) {
      setError(t('reset_erreur_court'))
      return
    }
    if (password !== confirm) {
      setError(t('reset_erreur_match'))
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      const { error: updErr } = await supabase.auth.updateUser({ password })
      if (updErr) {
        const msg = updErr.message.toLowerCase()
        if (msg.includes('session') || msg.includes('jwt') || msg.includes('auth')) {
          setError(t('reset_erreur_session'))
        } else if (msg.includes('load failed') || msg.includes('failed to fetch') || msg.includes('network')) {
          setError(tErrors('load_failed'))
        } else {
          setError(tErrors('unknown'))
        }
        setLoading(false)
        return
      }
      setDone(true)
      setTimeout(() => {
        router.push('/dashboard')
        router.refresh()
      }, 1500)
    } catch {
      setError(tErrors('load_failed'))
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-2xl mb-4">
            <span className="text-white text-2xl font-bold">B</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Brio</h1>
          <p className="text-slate-500 mt-1">{t('sous_titre')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h2 className="text-xl font-semibold text-slate-900 mb-2">{t('reset_titre')}</h2>

          {hasSession === false ? (
            <div className="mt-4 space-y-5">
              <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">
                {t('reset_erreur_session')}
              </div>
              <Link
                href="/auth/forgot"
                className="block text-center text-indigo-600 hover:text-indigo-700 font-medium text-sm"
              >
                {t('oublie_titre')}
              </Link>
            </div>
          ) : done ? (
            <div className="mt-4 bg-emerald-50 text-emerald-700 text-sm px-4 py-3 rounded-xl border border-emerald-100">
              {t('reset_succes')}
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-500 mb-6">{t('reset_desc')}</p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('reset_nouveau_mdp')}</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-900"
                    placeholder={t('mdp_placeholder')}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('reset_confirmer_mdp')}</label>
                  <input
                    type="password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-900"
                    placeholder={t('mdp_placeholder')}
                  />
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>
                )}

                <button
                  type="submit"
                  disabled={loading || hasSession === null}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors"
                >
                  {loading ? t('reset_loading') : t('reset_valider')}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
