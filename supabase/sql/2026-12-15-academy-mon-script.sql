-- NeoDrive Academy : « ✍️ Mon script ». Le commercial écrit SES propres phrases (accroche, objection Leboncoin, « pourquoi moins cher »,
-- closing…), les enregistre, les rouvre et les améliore ; l'IA peut les corriger. Ajouts uniquement, rien n'est supprimé.
-- member_id = propriétaire (team_members.id, ou view_as pour un compte de test du fondateur ; 0 = fondateur connecté par code).
-- Aucune donnée client : ce sont des textes d'entraînement.

create table if not exists team_scripts (
  id bigserial primary key,
  member_id bigint not null,
  exercise_key text not null,
  body text not null default '',
  ai_feedback jsonb,
  ai_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (member_id, exercise_key)
);
create index if not exists team_scripts_member on team_scripts (member_id, updated_at desc);
alter table team_scripts enable row level security;

-- Historique : une ligne à chaque enregistrement d'un texte modifié (et la correction IA qui lui correspond).
create table if not exists team_script_versions (
  id bigserial primary key,
  script_id bigint not null references team_scripts(id) on delete cascade,
  member_id bigint not null,
  exercise_key text not null,
  body text not null,
  ai_feedback jsonb,
  created_at timestamptz not null default now()
);
create index if not exists team_script_versions_script on team_script_versions (script_id, created_at desc);
alter table team_script_versions enable row level security;
