-- ════════════════════════════════════════════════════════════════════════════
-- Brio – Schema v9 : contrôle d'accès (beta sur invitation) + admin
-- ════════════════════════════════════════════════════════════════════════════
-- À exécuter dans Supabase → SQL Editor.
-- Idempotent : peut être relancé sans danger.

-- ── 1. Colonnes de contrôle d'accès sur profiles ────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS access_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS access_granted_at timestamptz,
  ADD COLUMN IF NOT EXISTS access_granted_by uuid REFERENCES auth.users;

-- Contrainte de valeurs (ajoutée séparément pour rester idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_access_status_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_access_status_check
      CHECK (access_status IN ('pending', 'active', 'blocked'));
  END IF;
END $$;

-- ── 2. Backfill : les comptes EXISTANTS gardent un accès complet ────────────
-- (on ne bloque personne qui utilisait déjà l'app ; seuls les NOUVEAUX
--  inscrits arriveront en 'pending' via le DEFAULT de la colonne)
UPDATE public.profiles SET access_status = 'active' WHERE access_status = 'pending';

-- ── 3. Fonction helper SECURITY DEFINER (évite la récursion RLS) ─────────────
-- Permet de tester is_admin sans déclencher les policies de la table profiles.
CREATE OR REPLACE FUNCTION public.is_admin(uid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT p.is_admin FROM public.profiles p WHERE p.id = uid), false);
$$;

-- ── 4. Policies RLS admin (s'ajoutent aux policies « own profile » existantes)
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ── 5. Index pour le tri du dashboard admin ─────────────────────────────────
CREATE INDEX IF NOT EXISTS profiles_created_at_idx ON public.profiles (created_at DESC);
CREATE INDEX IF NOT EXISTS profiles_access_status_idx ON public.profiles (access_status);

-- ════════════════════════════════════════════════════════════════════════════
-- 6. ⚠️ À FAIRE UNE SEULE FOIS : désigne-toi comme admin.
--    Remplace l'email ci-dessous par TON email de connexion Brio, puis exécute
--    cette ligne (décommentée) dans le SQL Editor. Ne commite PAS ton email.
-- ════════════════════════════════════════════════════════════════════════════
-- UPDATE public.profiles
--   SET is_admin = true, access_status = 'active'
--   WHERE email = 'ton-email@example.com';
