-- NeoDrive Academy : révisions espacées (méthode Pimsleur / Leitner) et exercices IA. Ajouts uniquement, rien n'est supprimé.

-- Une ligne par membre et par question à réviser. question_id = "<module_key>#<index de la question>".
-- box : 0 à 4 (intervalles J+1, J+3, J+7, J+14, J+30) ; une mauvaise réponse renvoie la question en box 0.
create table if not exists academy_review (
  member_id bigint not null references team_members(id) on delete cascade,
  question_id text not null,
  module_key text not null,
  box integer not null default 0,
  due_at timestamptz not null default now(),
  last_at timestamptz,
  right_count integer not null default 0,
  wrong_count integer not null default 0,
  primary key (member_id, question_id)
);
create index if not exists academy_review_due on academy_review (member_id, due_at);
alter table academy_review enable row level security;

-- Résultats des exercices IA (« Écris ton script », « Entraînement aux objections »). Aucune donnée client.
create table if not exists academy_ai (
  id bigserial primary key,
  member_id bigint references team_members(id) on delete cascade,
  kind text not null,
  scenario text,
  score integer,
  feedback jsonb,
  created_at timestamptz not null default now()
);
create index if not exists academy_ai_member on academy_ai (member_id, created_at desc);
alter table academy_ai enable row level security;

-- Compteur d'appels IA par membre et par jour (limite de coût). member_id 0 = fondateur.
create table if not exists academy_ai_usage (
  member_id bigint not null,
  day date not null,
  calls integer not null default 0,
  primary key (member_id, day)
);
alter table academy_ai_usage enable row level security;
