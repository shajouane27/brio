'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations, useLocale } from 'next-intl'

export interface AdminUser {
  id: string
  prenom: string | null
  email: string | null
  profile_type: string | null
  niveau: string | null
  pays: string | null
  created_at: string
  access_status: string
  is_admin: boolean
}

type Filter = 'all' | 'pending' | 'active' | 'blocked'

export default function AdminUserTable({
  users,
  currentUserId,
}: {
  users: AdminUser[]
  currentUserId: string
}) {
  const t = useTranslations('Admin')
  const locale = useLocale()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'fr-FR', { dateStyle: 'medium' }),
    [locale]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((u) => {
      if (filter !== 'all' && u.access_status !== filter) return false
      if (!q) return true
      return (
        (u.prenom ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q)
      )
    })
  }, [users, query, filter])

  async function setAccess(userId: string, status: 'active' | 'blocked') {
    setBusyId(userId)
    setError('')
    try {
      const res = await fetch('/api/admin/set-access', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, status }),
      })
      if (!res.ok) throw new Error()
      router.refresh()
    } catch {
      setError(t('erreur'))
    } finally {
      setBusyId(null)
    }
  }

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: t('filtre_tous') },
    { key: 'pending', label: t('statut_pending') },
    { key: 'active', label: t('statut_active') },
    { key: 'blocked', label: t('statut_blocked') },
  ]

  return (
    <div>
      {/* Barre de recherche + filtres */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('recherche')}
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent"
        />
        <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === f.key
                  ? 'bg-white text-brand-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mb-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* Tableau */}
      <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-400 border-b border-slate-100">
              <th className="px-4 py-3">{t('col_utilisateur')}</th>
              <th className="px-4 py-3 hidden md:table-cell">{t('col_type')}</th>
              <th className="px-4 py-3 hidden lg:table-cell">{t('col_niveau')}</th>
              <th className="px-4 py-3 hidden lg:table-cell">{t('col_pays')}</th>
              <th className="px-4 py-3 hidden sm:table-cell">{t('col_inscription')}</th>
              <th className="px-4 py-3">{t('col_statut')}</th>
              <th className="px-4 py-3 text-right">{t('col_actions')}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  {t('aucun')}
                </td>
              </tr>
            )}
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-800 flex items-center gap-2">
                    {u.prenom || '—'}
                    {u.is_admin && (
                      <span className="text-[10px] font-bold uppercase tracking-wide bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded">
                        {t('badge_admin')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 truncate max-w-[14rem]">{u.email}</div>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">
                  {u.profile_type === 'parent' ? t('type_parent') : t('type_eleve')}
                </td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">{u.niveau || '—'}</td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">{u.pays || '—'}</td>
                <td className="px-4 py-3 hidden sm:table-cell text-slate-500">
                  {dateFmt.format(new Date(u.created_at))}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={u.access_status} t={t} />
                </td>
                <td className="px-4 py-3 text-right">
                  {u.id === currentUserId ? (
                    <span className="text-xs text-slate-300">—</span>
                  ) : u.access_status === 'active' ? (
                    <button
                      disabled={busyId === u.id}
                      onClick={() => setAccess(u.id, 'blocked')}
                      className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-40 px-2.5 py-1 rounded-lg hover:bg-red-50 transition-colors"
                    >
                      {t('action_suspendre')}
                    </button>
                  ) : (
                    <button
                      disabled={busyId === u.id}
                      onClick={() => setAccess(u.id, 'active')}
                      className="text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-40 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      {u.access_status === 'blocked' ? t('action_reactiver') : t('action_activer')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StatusBadge({
  status,
  t,
}: {
  status: string
  t: ReturnType<typeof useTranslations>
}) {
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: t('statut_active'), cls: 'bg-emerald-100 text-emerald-700' },
    pending: { label: t('statut_pending'), cls: 'bg-amber-100 text-amber-700' },
    blocked: { label: t('statut_blocked'), cls: 'bg-red-100 text-red-600' },
  }
  const s = map[status] ?? map.pending
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${s.cls}`}>
      {s.label}
    </span>
  )
}
