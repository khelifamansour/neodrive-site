-- Espaces sécurisés « NeoDrive — Mon espace » (clients, /mon-espace) et « NeoDrive Pro » (revendeurs, /espace-revendeur).
-- Comptes, codes SMS et sessions DÉDIÉS (aucun lien avec les rôles internes de /app).
-- Le serveur utilise la clé service : RLS activé sans aucune politique = aucun accès public.

create table if not exists public.espace_accounts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('client', 'pro')),
  phone text not null,                       -- format normalisé 33…
  name text,
  company text,
  active boolean not null default true,
  source text,                               -- reservation, dealers, pro_quotes, partner_applications, leads, manuel…
  notes text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  unique (kind, phone)
);

create table if not exists public.espace_login_codes (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.espace_accounts(id) on delete cascade,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists espace_login_codes_account_idx on public.espace_login_codes (account_id, created_at desc);

create table if not exists public.espace_sessions (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.espace_accounts(id) on delete cascade,
  token_hash text not null unique,
  ip text,
  ua text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists espace_sessions_account_idx on public.espace_sessions (account_id);

-- Documents envoyés par les clients / revendeurs (fichiers dans le bucket PRIVÉ « espace-documents »).
create table if not exists public.espace_documents (
  id uuid primary key default gen_random_uuid(),
  account_id bigint not null references public.espace_accounts(id) on delete cascade,
  doc_type text not null,
  file_name text,
  mime text,
  size bigint,
  storage_path text not null unique,
  status text not null default 'en_attente' check (status in ('en_attente', 'recu', 'valide', 'refuse')),
  note text,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz,
  reviewed_at timestamptz
);
create index if not exists espace_documents_account_idx on public.espace_documents (account_id, created_at desc);

-- Demandes SAV créées depuis les espaces (le ticket lui-même est dans sav_tickets, visible dans /sav/admin).
create table if not exists public.espace_sav (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.espace_accounts(id) on delete cascade,
  ticket_id uuid references public.sav_tickets(id) on delete set null,
  reference text,
  created_at timestamptz not null default now()
);
create index if not exists espace_sav_account_idx on public.espace_sav (account_id);

-- Journal (connexions, envois, accès support du fondateur).
create table if not exists public.espace_audit (
  id bigint generated always as identity primary key,
  account_id bigint references public.espace_accounts(id) on delete set null,
  actor text not null,
  action text not null,
  detail jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists espace_audit_account_idx on public.espace_audit (account_id, created_at desc);

alter table public.espace_accounts enable row level security;
alter table public.espace_login_codes enable row level security;
alter table public.espace_sessions enable row level security;
alter table public.espace_documents enable row level security;
alter table public.espace_sav enable row level security;
alter table public.espace_audit enable row level security;

-- Téléphone normalisé, identique à normalizePhone() (lib/crm-agent.ts) : chiffres seuls, 00 → rien, 0 → 33.
create or replace function public.espace_norm_phone(p text) returns text
language sql immutable as $$
  with a as (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') v),
       b as (select case when v like '00%' then substr(v, 3) else v end v from a)
  select case when v like '0%' then '33' || substr(v, 2) else v end from b
$$;

-- Tout ce qui appartient à un numéro (identifiants seulement). Seul le serveur (clé service) peut l'appeler.
create or replace function public.espace_lookup(p_kind text, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  with r as (
    select id from reservations
    where espace_norm_phone(telephone) = p_phone and coalesce(statut, '') not in ('Annulée', 'Annulee') and coalesce(source, '') <> 'test'
  )
  select case when p_kind = 'client' then jsonb_build_object(
    'reservations', coalesce((select jsonb_agg(id order by id desc) from r), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(id order by id desc) from sales_invoices s where s.status <> 'brouillon' and (s.reservation_id in (select id from r) or espace_norm_phone(s.client_phone) = p_phone)), '[]'::jsonb),
    'carte_grise', coalesce((select jsonb_agg(id order by id desc) from carte_grise_dossiers c where c.reservation_id in (select id from r) or espace_norm_phone(c.telephone) = p_phone), '[]'::jsonb)
  ) else jsonb_build_object(
    'dealers', coalesce((select jsonb_agg(id order by id desc) from dealers where espace_norm_phone(phone) = p_phone), '[]'::jsonb),
    'pro_quotes', coalesce((select jsonb_agg(id order by id desc) from pro_quotes where espace_norm_phone(phone) = p_phone), '[]'::jsonb),
    'parts_requests', coalesce((select jsonb_agg(id order by id desc) from dealer_parts_requests where espace_norm_phone(phone) = p_phone), '[]'::jsonb),
    'applications', coalesce((select jsonb_agg(id order by id desc) from partner_applications where espace_norm_phone(phone) = p_phone), '[]'::jsonb),
    'leads', coalesce((select jsonb_agg(id order by id desc) from leads where source = 'revendeur' and espace_norm_phone(telephone) = p_phone), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(id order by id desc) from sales_invoices s where s.status <> 'brouillon' and espace_norm_phone(s.client_phone) = p_phone), '[]'::jsonb)
  ) end
$$;

revoke all on function public.espace_lookup(text, text) from public, anon, authenticated;
grant execute on function public.espace_lookup(text, text) to service_role;

-- Bucket privé : 15 Mo maximum, PDF / JPG / PNG / HEIC seulement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('espace-documents', 'espace-documents', false, 15728640, array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
