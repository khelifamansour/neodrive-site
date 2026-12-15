-- Agenda de l'espace équipe : rendez-vous et rappels personnels d'un membre (les rappels clients restent dans leads.next_followup_at).
create table if not exists team_agenda (
  id bigserial primary key,
  member_id int not null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  note text,
  lead_id bigint,
  reminder boolean not null default true,
  done_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists team_agenda_member_idx on team_agenda(member_id, starts_at);
alter table team_agenda enable row level security;
