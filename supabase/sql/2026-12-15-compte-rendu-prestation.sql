-- Compte rendu de prestation quotidien (espace équipe) : un par jour ouvré et par membre.
-- day = jour ouvré couvert ; kind « matin » = envoyé le jour suivant (sur la veille), « soir » = envoyé le jour même.
alter table team_reports
  add column if not exists kind text check (kind in ('matin','soir')),
  add column if not exists done text,
  add column if not exists objectives text,
  add column if not exists improve text,
  add column if not exists question text,
  add column if not exists ai_feedback text,
  add column if not exists ai_module text;
create index if not exists team_reports_member_day on team_reports(member_id, day);

-- Suggestions pour améliorer la plateforme / le CRM (5e champ facultatif du compte rendu).
alter table team_reports add column if not exists suggestion text;
-- Alertes envoyées au fondateur (inactivité à 11 h…) : une par membre, jour et type.
create table if not exists team_alerts (id bigserial primary key, member_id bigint not null, day date not null, kind text not null, channel text, text text, created_at timestamptz default now(), unique(member_id, day, kind));
alter table team_alerts enable row level security;

-- Retours et suggestions de l'équipe (boîte permanente) et avis sur l'entreprise (à 30 jours puis tous les 3 mois).
create table if not exists team_feedback (id bigserial primary key, member_id bigint not null, category text not null check (category in ('plateforme','entreprise','avis_entreprise')), body text not null, rating smallint check (rating between 1 and 5), answers jsonb, created_at timestamptz not null default now(), read_at timestamptz);
alter table team_feedback enable row level security;
create index if not exists team_feedback_member on team_feedback(member_id, created_at desc);
