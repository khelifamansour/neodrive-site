-- Onglet « 📋 Suivi des réservations » de l'espace équipe : étapes cochées à la main par l'équipe.
-- Format : { "<étape>": { "at": "2026-12-16T10:00:00Z", "by": "Sandra", "by_id": 7 } }
-- Étapes manuelles : appel, cg_lien, rib, transport, planif, cg_lance, avis (les autres se lisent dans la réservation).
alter table public.reservations add column if not exists suivi jsonb not null default '{}'::jsonb;
