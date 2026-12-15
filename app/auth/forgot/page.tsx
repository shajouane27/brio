'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useTranslations } from 'next-intl'

export default function ForgotPasswordPage() {
  const t = useTranslations('Auth')
  const tErrors = useTranslations('Errors')

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const supabase = createClient()
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      })
      if (resetError) {
        const msg = resetError.message.toLowerCase()
        if (msg.includes('load failed') || msg.includes('failed to fetch') || msg.includes('network')) {
          setError(tErrors('load_failed'))
        } else {
          setError(tErrors('unknown'))
        }
        setLoading(false)
        return
      }
      // On affiche toujours un message neutre (ne révèle pas si l'email existe)
      setSent(true)
      setLoading(false)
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
          <h2 className="text-xl font-semibold text-slate-900 mb-2">{t('oublie_titre')}</h2>

          {sent ? (
            <div className="mt-4 space-y-5">
              <div className="bg-emerald-50 text-emerald-700 text-sm px-4 py-3 rounded-xl border border-emerald-100">
                {t('oublie_succes')}
              </div>
              <Link
                href="/auth/login"
                className="block text-center text-indigo-600 hover:text-indigo-700 font-medium text-sm"
              >
                {t('oublie_retour_login')}
              </Link>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-500 mb-6">{t('oublie_desc')}</p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('email')}</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-900"
                    placeholder={t('email_placeholder')}
                  />
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors"
                >
                  {loading ? t('oublie_envoi') : t('oublie_envoyer')}
                </button>
              </form>

              <p className="text-center text-sm text-slate-500 mt-6">
                <Link href="/auth/login" className="text-indigo-600 hover:text-indigo-700 font-medium">
                  {t('oublie_retour_login')}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
