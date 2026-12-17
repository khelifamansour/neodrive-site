-- Tableau des réservations de l'espace équipe (logistique et suivi client).
alter table public.reservations add column if not exists logi jsonb not null default '{}'::jsonb;
comment on column public.reservations.logi is 'Tableau logistique de l''équipe : enlevement, depart (dates), docs {identite, domicile, mandat}, fiabilite, appel {at, by, by_id, result}, confirme {at, by, by_id}';
