import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const VALID = ['active', 'pending', 'blocked'] as const
type Status = (typeof VALID)[number]

/**
 * PATCH /api/admin/set-access
 * body: { userId: string, status: 'active' | 'pending' | 'blocked' }
 *
 * Réservé aux admins. Modifie le statut d'accès d'un utilisateur.
 */
export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  // Vérifie que l'appelant est admin (source autoritaire : table profiles)
  const { data: me } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (!me?.is_admin) {
    return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const userId = body?.userId as string | undefined
  const status = body?.status as Status | undefined

  if (!userId || !status || !VALID.includes(status)) {
    return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 })
  }

  // Sécurité : un admin ne peut pas se retirer son propre accès.
  if (userId === user.id && status !== 'active') {
    return NextResponse.json(
      { error: 'Tu ne peux pas modifier ton propre accès.' },
      { status: 400 }
    )
  }

  const patch: Record<string, unknown> = {
    access_status: status,
    updated_at: new Date().toISOString(),
  }
  if (status === 'active') {
    patch.access_granted_at = new Date().toISOString()
    patch.access_granted_by = user.id
  }

  const { error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId)

  if (error) {
    console.error('set-access error:', error)
    return NextResponse.json({ error: 'Erreur lors de la mise à jour' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, userId, status })
}
