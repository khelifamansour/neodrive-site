-- « Ma voiture » (Mon espace) : le client active son véhicule livré en saisissant son numéro de châssis (VIN).
-- Le VIN doit correspondre à SA réservation (reservations.vin, ou VIN de la facture / du dossier carte grise rattachés à cette réservation).
create table if not exists public.espace_vehicles (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.espace_accounts(id) on delete cascade,
  reservation_id bigint not null unique references public.reservations(id) on delete cascade,
  vin text not null,
  activated_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists espace_vehicles_account_idx on public.espace_vehicles (account_id);
alter table public.espace_vehicles enable row level security;
