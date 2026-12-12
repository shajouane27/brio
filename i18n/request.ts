import { getRequestConfig } from 'next-intl/server'
import { cookies, headers } from 'next/headers'

const LOCALES = ['fr', 'pt'] as const
type Locale = typeof LOCALES[number]

function isLocale(v: string | undefined): v is Locale {
  return LOCALES.includes(v as Locale)
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const headerStore = await headers()

  // Priorité 1 : header x-brio-lang posé par le middleware. Il n'est présent QUE
  //   lorsque le middleware vient de (re)calculer la langue autoritaire pour CETTE
  //   requête (première visite, ou réconciliation d'un cookie périmé pour un
  //   utilisateur connecté). Il prime donc sur le cookie, qui peut être « collé »
  //   sur une ancienne valeur — sinon le premier rendu resterait dans la mauvaise langue.
  // Priorité 2 : cookie brio_lang (visites suivantes, quand le middleware ne pose pas le header)
  // Priorité 3 : 'fr' par défaut
  const raw =
    headerStore.get('x-brio-lang') ??
    cookieStore.get('brio_lang')?.value ??
    undefined
  const locale: Locale = isLocale(raw) ? raw : 'fr'

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  }
})
