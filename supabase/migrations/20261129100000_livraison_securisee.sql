-- Livraison sécurisée par transporteur (/livraison-securisee/<jeton>) : état du parcours dans une seule colonne jsonb.
-- { token, created_at, engagement: { signed_at, ip, ua, text, signature_path, pdf_path, ... }, reception: { at, vin, plate_path, transfer_path, ... },
--   paiement_verifie: { at, by }, chargeur: { a_expedier_at, expedie_at } }
alter table public.reservations add column if not exists secure_delivery jsonb;
create unique index if not exists reservations_secure_delivery_token_key on public.reservations ((secure_delivery->>'token')) where secure_delivery ? 'token';
