import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Pays ISO → langue Brio (utilisé pour request.geo.country sur Vercel)
const COUNTRY_TO_LANG: Record<string, 'fr' | 'pt'> = {
  PT: 'pt',
  // Pays francophones
  FR: 'fr', BE: 'fr', CH: 'fr', LU: 'fr', MC: 'fr',
  MA: 'fr', DZ: 'fr', TN: 'fr', SN: 'fr', CI: 'fr', CM: 'fr', MG: 'fr',
  ML: 'fr', BF: 'fr', NE: 'fr', TD: 'fr', GN: 'fr', RW: 'fr', BJ: 'fr',
  TG: 'fr', CF: 'fr', CD: 'fr', CG: 'fr', GA: 'fr', DJ: 'fr', MR: 'fr',
}

/**
 * Détecte la langue pour un utilisateur non connecté.
 * Priorité :
 * 1. request.geo.country  (Vercel Edge — gratuit, instantané)
 * 2. Accept-Language header (fallback dev local / autres hébergeurs)
 * 3. 'fr' par défaut
 */
function detectLangFromGeoOrHeader(request: NextRequest): 'fr' | 'pt' {
  // 1. Géo Vercel
  const geoCountry = (request as NextRequest & { geo?: { country?: string } }).geo?.country?.toUpperCase()
  if (geoCountry && COUNTRY_TO_LANG[geoCountry]) {
    return COUNTRY_TO_LANG[geoCountry]
  }

  // 2. Accept-Language header
  const acceptLang = request.headers.get('accept-language') ?? ''
  const entries = acceptLang
    .split(',')
    .map((e) => {
      const [tag, q] = e.trim().split(';q=')
      return { tag: tag.trim().toLowerCase(), q: q ? parseFloat(q) : 1 }
    })
    .sort((a, b) => b.q - a.q)

  for (const { tag } of entries) {
    if (tag.startsWith('pt')) return 'pt'
    if (tag.startsWith('fr')) return 'fr'
  }

  return 'fr'
}

export async function updateSession(request: NextRequest) {
  const LANG_COOKIE = { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' as const, httpOnly: false }

  // ── Détecte la langue AVANT de créer la réponse ──────────────────────────
  // On injecte x-brio-lang dans les headers de la REQUÊTE (pas seulement la réponse)
  // pour que i18n/request.ts puisse le lire dans ce même aller-retour.
  const modifiedHeaders = new Headers(request.headers)

  const existingLangCookie = request.cookies.get('brio_lang')?.value
  let detectedLang: 'fr' | 'pt' | null = null

  if (!existingLangCookie) {
    detectedLang = detectLangFromGeoOrHeader(request)
    modifiedHeaders.set('x-brio-lang', detectedLang)
  }

  const modifiedRequest = { headers: modifiedHeaders }

  let supabaseResponse = NextResponse.next({ request: modifiedRequest })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          // Conserver modifiedRequest pour ne pas perdre x-brio-lang
          supabaseResponse = NextResponse.next({ request: modifiedRequest })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // État d'accès (beta sur invitation) — rempli depuis profiles pour un user connecté.
  let accessStatus: string = 'active'
  let isAdmin = false

  if (user) {
    // Connecté : langue depuis le profil.
    // IMPORTANT : la source autoritaire est la table `profiles` (comme /api/generate),
    // PAS user_metadata qui peut être périmé sur les comptes anciens (créés avant
    // la synchro métadonnées). On lit profiles.pays, avec fallback sur les
    // métadonnées puis 'fr-FR'. On reconcilie le cookie à CHAQUE requête pour
    // éviter qu'un cookie brio_lang « collé » sur une mauvaise valeur persiste.
    // On récupère aussi access_status + is_admin dans la MÊME requête (coût nul).
    let pays: string = user.user_metadata?.pays ?? 'fr-FR'
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('pays, access_status, is_admin')
        .eq('id', user.id)
        .single()
      if (profile?.pays) pays = profile.pays
      if (profile?.access_status) accessStatus = profile.access_status
      isAdmin = profile?.is_admin === true
    } catch {
      // En cas d'échec de la requête, on garde le fallback métadonnées.
    }
    const lang: 'fr' | 'pt' = pays === 'pt-PT' ? 'pt' : 'fr'
    const current = request.cookies.get('brio_lang')?.value
    if (current !== lang) {
      // Mettre à jour les headers de la REQUÊTE forwarded (lus par i18n/request.ts
      // via headers()) pour que ce rendu SSR utilise immédiatement la bonne langue.
      modifiedHeaders.set('x-brio-lang', lang)
      // Collecter les cookies auth posés par Supabase, recréer la réponse
      // avec les headers de requête mis à jour, puis les réappliquer.
      const previousCookies = supabaseResponse.cookies.getAll()
      supabaseResponse = NextResponse.next({ request: { headers: modifiedHeaders } })
      previousCookies.forEach(({ name, value, ...opts }) => {
        supabaseResponse.cookies.set(name, value, opts as Parameters<typeof supabaseResponse.cookies.set>[2])
      })
      supabaseResponse.cookies.set('brio_lang', lang, LANG_COOKIE)
    }
  } else if (detectedLang) {
    // Non connecté, première visite : pose le cookie de réponse
    supabaseResponse.cookies.set('brio_lang', detectedLang, LANG_COOKIE)
  }

  const { pathname } = request.nextUrl
  // /auth/reset-password nécessite une session (récupération) : on ne le traite
  // PAS comme une page d'auth à fuir pour un utilisateur connecté.
  const isAuthPage = pathname.startsWith('/auth') && !pathname.startsWith('/auth/reset-password')
  const isPendingPage = pathname.startsWith('/en-attente')
  const isAdminPage = pathname.startsWith('/admin')
  const isProtected = ['/dashboard', '/upload', '/parametres', '/exercices', '/controle', '/cours'].some(
    (p) => pathname.startsWith(p)
  )

  // Redirige tout en conservant le cookie de langue déjà posé sur supabaseResponse.
  const redirectTo = (to: string) => {
    const res = NextResponse.redirect(new URL(to, request.url))
    supabaseResponse.cookies.getAll().forEach(({ name, value, ...opts }) => {
      res.cookies.set(name, value, opts as Parameters<typeof res.cookies.set>[2])
    })
    return res
  }

  if (!user && (isProtected || isAdminPage)) {
    return redirectTo('/auth/login')
  }

  // Gate beta : un compte non actif (pending/blocked) n'accède pas à l'app.
  // Les admins passent toujours. L'écran /en-attente reste accessible.
  if (user && !isAdmin && accessStatus !== 'active' && (isProtected || isAdminPage)) {
    return redirectTo('/en-attente')
  }

  // Un compte actif (ou admin) n'a rien à faire sur l'écran d'attente.
  if (user && (isAdmin || accessStatus === 'active') && isPendingPage) {
    return redirectTo('/dashboard')
  }

  // Seuls les admins accèdent au dashboard admin.
  if (user && isAdminPage && !isAdmin) {
    return redirectTo('/dashboard')
  }

  if (user && isAuthPage) {
    return redirectTo('/dashboard')
  }

  return supabaseResponse
}
