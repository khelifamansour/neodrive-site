-- Recrutement automatique : invitations, relances, décisions, résumé quotidien, import depuis l'appli Android.
-- Colonnes « auto » : false pour les lignes existantes (l'ancien stock n'est JAMAIS contacté automatiquement),
-- puis true par défaut pour les nouvelles lignes.
alter table public.job_invitations add column if not exists auto boolean not null default false;
alter table public.job_invitations alter column auto set default true;
alter table public.job_invitations
  add column if not exists auto_paused boolean not null default false,
  add column if not exists auto_invited_at timestamptz,
  add column if not exists auto_reminders integer not null default 0,
  add column if not exists auto_last_at timestamptz,
  add column if not exists auto_rejected_at timestamptz,
  add column if not exists source text;

alter table public.job_applications add column if not exists auto boolean not null default false;
alter table public.job_applications alter column auto set default true;
alter table public.job_applications
  add column if not exists auto_paused boolean not null default false,
  add column if not exists auto_decision text,
  add column if not exists auto_note integer,
  add column if not exists auto_decided_at timestamptz,
  add column if not exists auto_top_at timestamptz,
  add column if not exists auto_rejected_at timestamptz,
  add column if not exists auto_digest_at timestamptz,
  add column if not exists auto_slots jsonb;

create table if not exists public.recruit_auto_settings (
  id integer primary key default 1 check (id = 1),
  enabled boolean not null default true,
  whatsapp boolean not null default false,
  invite_min integer not null default 45,
  top_min integer not null default 65,
  reject_below integer not null default 45,
  max_per_run integer not null default 15,
  contact_wa text,
  hana_recruiter boolean not null default false,
  last_digest_on date,
  updated_at timestamptz not null default now()
);
insert into public.recruit_auto_settings (id) values (1) on conflict (id) do nothing;
alter table public.recruit_auto_settings enable row level security;

create table if not exists public.recruit_import_jobs (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  path text not null,
  name text,
  poste text,
  next integer not null default 0,
  total integer,
  imported integer not null default 0,
  status text not null default 'en attente',
  error text
);
alter table public.recruit_import_jobs enable row level security;
