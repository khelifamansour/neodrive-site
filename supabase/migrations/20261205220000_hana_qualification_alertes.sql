-- Hana (assistante WhatsApp) : fiche de qualification par conversation, alertes au fondateur, journal des erreurs.

-- État de chaque conversation WhatsApp (une ligne par numéro).
create table if not exists public.hana_conversations (
  phone text primary key,                       -- numéro WhatsApp (ex. 33612345678)
  lead_id bigint,
  mode text not null default 'prospect',        -- prospect | client (a commandé ou a été livré) | candidat
  name text,
  qualif jsonb not null default '{}'::jsonb,    -- ville, code_postal, budget, paiement_comptant, conducteur, age_conducteur, permis_am, delai, modele, budget_ok, delai_moins_1_mois
  resume text,                                  -- résumé d'une ligne (dernier calculé par Hana)
  bot_streak integer not null default 0,        -- réponses consécutives de Hana sans information nouvelle
  handed_over_at timestamptz,                   -- « je transmets à l'équipe » : Hana se tait 24 h
  handover_reason text,
  rappel_propose_at timestamptz,                -- « Souhaitez-vous être rappelé ? » déjà posée
  rappel_demande_at timestamptz,
  rappel_creneau text,                          -- matin | après-midi | soir (+ jour éventuel)
  rappel_alert_at timestamptz,
  chaud_alert_at timestamptz,
  escalade_at timestamptz,
  last_user_at timestamptz,
  last_bot_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.hana_conversations enable row level security;

-- File d'attente des alertes au fondateur (SMS transactionnel aux 2 numéros + e-mail URGENT).
-- De 22 h à 8 h (Paris) due_at est reporté à 8 h ; /api/crm/hana-alerts envoie ce qui est dû.
create table if not exists public.hana_alerts (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  phone text,
  kind text not null,                           -- rappel | chaud | escalade_client | transfert | panne | recrutement | digest
  payload jsonb not null default '{}'::jsonb,
  due_at timestamptz not null default now(),
  status text not null default 'pending',       -- pending | sending | sent | failed
  sent_at timestamptz,
  attempts integer not null default 0,
  error text
);
create index if not exists hana_alerts_pending_idx on public.hana_alerts (due_at) where status = 'pending';
create index if not exists hana_alerts_kind_created_idx on public.hana_alerts (kind, created_at desc);
alter table public.hana_alerts enable row level security;

-- Journal : pourquoi un message n'a pas reçu de réponse (clôture, regroupé, transfert…) ou a échoué.
alter table public.whatsapp_ai_processed add column if not exists skip_reason text;
alter table public.whatsapp_ai_processed add column if not exists error text;
create index if not exists whatsapp_ai_processed_phone_created_idx on public.whatsapp_ai_processed (phone, created_at desc);

-- Mode recruteur de Hana : branché dans la fonction WhatsApp (accord du fondateur « Déploie HANA »).
update public.recruit_auto_settings set hana_recruiter = true, updated_at = now() where id = 1;

-- Température du prospect évaluée par Hana (chaud / tiède / froid).
alter table public.leads add column if not exists temperature text;
