-- Prospection revendeurs (/prospection) : listes hebdomadaires de prospects pros pour les membres de l'équipe,
-- résultats d'appel, historique et e-mails de présentation / relance. Tout est additif.

alter table pro_prospects add column if not exists competitor boolean not null default false;
alter table pro_prospects add column if not exists competitor_reason text;
-- true : le fondateur a tranché à la main (la détection automatique ne change plus le marquage).
alter table pro_prospects add column if not exists competitor_checked boolean not null default false;
alter table pro_prospects add column if not exists next_action_at timestamptz;
alter table pro_prospects add column if not exists last_result text;
alter table pro_prospects add column if not exists updated_at timestamptz;
alter table pro_prospects add column if not exists added_by text;

-- Liste de la semaine : une ligne par prospect attribué à un membre pour une semaine ISO (« 2026-W50 »).
-- Un prospect n'est jamais dans la liste de deux membres la même semaine.
create table if not exists pro_prospect_assignments (
  id bigserial primary key,
  member_id bigint not null references team_members(id) on delete cascade,
  prospect_id bigint not null references pro_prospects(id) on delete cascade,
  week text not null,
  origin text not null default 'nouveau' check (origin in ('nouveau','suivi','manuel')),
  rank integer,
  assigned_at timestamptz not null default now(),
  unique (week, prospect_id)
);
create index if not exists pro_prospect_assignments_member on pro_prospect_assignments (member_id, week);
alter table pro_prospect_assignments enable row level security;

-- Historique : appels, résultats, notes, e-mails, imports, marquage concurrent.
create table if not exists pro_prospect_actions (
  id bigserial primary key,
  prospect_id bigint not null references pro_prospects(id) on delete cascade,
  member_id bigint references team_members(id) on delete set null,
  actor text not null,
  action text not null,
  result text,
  note text,
  next_action_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists pro_prospect_actions_prospect on pro_prospect_actions (prospect_id, created_at desc);
create index if not exists pro_prospect_actions_member on pro_prospect_actions (member_id, created_at desc);
alter table pro_prospect_actions enable row level security;

-- E-mails envoyés : jamais deux fois le même modèle au même prospect.
create table if not exists pro_prospect_emails (
  id bigserial primary key,
  prospect_id bigint not null references pro_prospects(id) on delete cascade,
  member_id bigint references team_members(id) on delete set null,
  actor text not null,
  template text not null check (template in ('presentation','relance')),
  to_email text not null,
  subject text not null,
  message_id text,
  sent_at timestamptz not null default now(),
  unique (prospect_id, template)
);
create index if not exists pro_prospect_emails_member on pro_prospect_emails (member_id, sent_at desc);
alter table pro_prospect_emails enable row level security;

-- Concurrents (réseaux et revendeurs de voitures sans permis d'autres marques) : jamais dans les listes.
-- Même règle que lib/prospection.ts (competitorReason) ; le statut d'un prospect déjà en discussion n'est pas modifié.
update pro_prospects set competitor = true,
  competitor_reason = 'Mot-clé concurrent : ' || coalesce(substring(lower(coalesce(name,'') || ' ' || coalesce(brand_network,'') || ' ' || coalesce(website,'') || ' ' || coalesce(notes,'')) from '(aixam|ligier|microcar|chatenet|bellier|casalini|jdm|topolino|citro[eë]n ami|minauto|grecav)'), 'sans permis')
where not competitor_checked and (
  lower(coalesce(name,'') || ' ' || coalesce(brand_network,'') || ' ' || coalesce(website,'') || ' ' || coalesce(notes,'')) ~ '(aixam|ligier|microcar|chatenet|bellier|casalini|\mjdm\M|topolino|citro[eë]n ami|minauto|grecav)'
  or lower(coalesce(name,'') || ' ' || coalesce(brand_network,'') || ' ' || coalesce(website,'')) ~ '(sans.?permis|\mvsp\M|\mami\M)'
);
update pro_prospects set status = 'concurrent' where competitor and status = 'à qualifier';

-- Membre 5 : sections « prospection » et « crm » (garde les autres).
update team_members set sections = array_append(sections, 'prospection') where id = 5 and not ('prospection' = any(sections));
update team_members set sections = array_append(sections, 'crm') where id = 5 and not ('crm' = any(sections));
