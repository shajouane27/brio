-- ════════════════════════════════════════════════════════════════════════════
-- Brio – Schema v10 : langue des questions flash (corrige le mélange FR/PT)
-- ════════════════════════════════════════════════════════════════════════════
-- À exécuter dans Supabase → SQL Editor. Idempotent.

-- Colonne langue sur les cartes flash (défaut 'fr' — toutes les cartes
-- existantes avaient été générées en français à cause d'un bug de save-cours).
ALTER TABLE public.flash_cards
  ADD COLUMN IF NOT EXISTS langue text NOT NULL DEFAULT 'fr';

-- Backfill intelligent : déduit 'pt' des cartes vrai/faux en portugais
-- (options "Verdadeiro"/"Falso"). Les autres restent 'fr'.
UPDATE public.flash_cards
  SET langue = 'pt'
  WHERE options::text ILIKE '%Verdadeiro%'
     OR options::text ILIKE '%Falso%';

-- Index pour filtrer le feed par langue
CREATE INDEX IF NOT EXISTS flash_cards_user_langue_idx
  ON public.flash_cards (user_id, langue);
