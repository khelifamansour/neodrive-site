-- Espace revendeur : fiche société du revendeur et bons de commande / bons de livraison de SES clients (vendeur = le revendeur, pas NeoDrive).
create table if not exists dealer_profiles (
  account_id bigint primary key references espace_accounts(id) on delete cascade,
  legal jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table dealer_profiles enable row level security;

create table if not exists dealer_client_orders (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  account_id bigint not null references espace_accounts(id) on delete cascade,
  status text not null default 'brouillon', -- brouillon | signé | livré | annulé
  seller jsonb not null default '{}'::jsonb,   -- société du revendeur, figée à la signature
  client jsonb not null default '{}'::jsonb,   -- prenom, nom, adresse, cp, ville, telephone, email
  vehicle jsonb not null default '{}'::jsonb,  -- modele, couleur, vin
  terms jsonb not null default '{}'::jsonb,    -- lignes de prix, acompte, paiement, date limite, lieu de signature
  total_ttc numeric,
  signed_at timestamptz, sign_ip text, sign_ua text, signature_path text, pdf_path text,
  delivered_at timestamptz, delivery jsonb, delivery_signature_path text, delivery_pdf_path text,
  notes text
);
create index if not exists dealer_client_orders_account_idx on dealer_client_orders(account_id, created_at desc);
alter table dealer_client_orders enable row level security;
