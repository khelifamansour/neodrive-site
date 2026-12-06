-- Livraison hors connexion (/chauffeur/livraison) : chaque envoi du téléphone porte une clé unique (op_key) créée
-- sur le téléphone. Le même envoi reçu deux fois (réseau coupé pendant la réponse, deux onglets, synchronisation en
-- arrière-plan) n'est traité qu'une fois : la deuxième fois, la réponse enregistrée est renvoyée.
-- La clé est liée à la tournée et au client : elle ne peut jamais servir pour une autre livraison.
create table if not exists public.chauffeur_offline_ops (
  op_key text primary key,
  tour_id text not null,
  client_id text,
  action text not null,
  status text not null default 'pending',      -- pending | done
  response jsonb,
  device_at timestamptz,                       -- heure du téléphone au moment de la livraison (hors connexion)
  attempts integer not null default 1,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists chauffeur_offline_ops_tour_idx on public.chauffeur_offline_ops (tour_id, created_at desc);
alter table public.chauffeur_offline_ops enable row level security;
-- Dernière prise en charge (un envoi « pending » depuis plus de 2 minutes est considéré comme interrompu et peut être repris).
alter table public.chauffeur_offline_ops add column if not exists claimed_at timestamptz not null default now();
