-- Tableau RH « Postes » (espace recrutement du fondateur) : postes pourvus, ouverts et à venir.
create table if not exists public.job_positions (
  id bigserial primary key,
  title text not null,
  poste_key text,
  status text not null check (status in ('pourvu', 'ouvert', 'à venir', 'en pause')),
  holder_member_id int null,
  holder_name text,
  start_date date,
  planned_for text,
  salary_range text,
  channel text default 'Emploitic',
  ad_until date,
  note text,
  position int default 0,
  created_at timestamptz default now()
);
alter table public.job_positions enable row level security;
create index if not exists job_positions_status_idx on public.job_positions (status, position);
