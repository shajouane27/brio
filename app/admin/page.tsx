import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTranslations } from 'next-intl/server'
import Navbar from '@/components/Navbar'
import AdminUserTable, { type AdminUser } from '@/components/admin/AdminUserTable'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  // Garde-fou serveur (en plus du middleware) : réservé aux admins.
  const { data: me } = await supabase
    .from('profiles')
    .select('prenom, profile_type, pays, is_admin')
    .eq('id', user.id)
    .single()

  if (!me?.is_admin) redirect('/dashboard')

  // Grâce aux policies RLS admin, cette requête renvoie TOUS les profils.
  const { data: rows } = await supabase
    .from('profiles')
    .select('id, prenom, email, profile_type, niveau, pays, created_at, access_status, is_admin')
    .order('created_at', { ascending: false })

  const users: AdminUser[] = (rows ?? []).map((r) => ({
    id: r.id,
    prenom: r.prenom,
    email: r.email,
    profile_type: r.profile_type,
    niveau: r.niveau,
    pays: r.pays,
    created_at: r.created_at,
    access_status: r.access_status ?? 'pending',
    is_admin: r.is_admin === true,
  }))

  const t = await getTranslations('Admin')

  const total = users.length
  const actifs = users.filter((u) => u.access_status === 'active').length
  const attente = users.filter((u) => u.access_status === 'pending').length
  const bloques = users.filter((u) => u.access_status === 'blocked').length
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const recents = users.filter((u) => new Date(u.created_at).getTime() >= weekAgo).length

  const stats = [
    { label: t('stat_total'), value: total, cls: 'text-slate-900' },
    { label: t('stat_actifs'), value: actifs, cls: 'text-emerald-600' },
    { label: t('stat_attente'), value: attente, cls: 'text-amber-600' },
    { label: t('stat_bloques'), value: bloques, cls: 'text-red-500' },
    { label: t('stat_7j'), value: recents, cls: 'text-brand-600' },
  ]

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar prenom={me.prenom ?? undefined} profileType={me.profile_type ?? undefined} pays={me.pays ?? undefined} isAdmin />

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            🛡️ {t('titre')}
          </h1>
          <p className="text-slate-500 text-sm mt-1">{t('sous_titre')}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-7">
          {stats.map((s) => (
            <div key={s.label} className="bg-white rounded-2xl border border-slate-200 shadow-sm px-4 py-4">
              <div className={`text-2xl font-extrabold ${s.cls}`}>{s.value}</div>
              <div className="text-xs font-medium text-slate-400 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        <AdminUserTable users={users} currentUserId={user.id} />
      </main>
    </div>
  )
}
