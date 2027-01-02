-- Échéance des tâches de l'équipe (demande du fondateur, 02/01/2027).
alter table public.team_suivis add column if not exists due_at timestamptz;
