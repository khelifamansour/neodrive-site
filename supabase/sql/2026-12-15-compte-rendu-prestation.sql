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
