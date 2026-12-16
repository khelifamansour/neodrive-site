-- Alerte « 🚨 URGENT » posée par le fondateur sur une fiche : en tête du CRM du membre, effacée au premier compte rendu d'appel.
alter table public.leads add column if not exists urgent_at timestamptz;
alter table public.leads add column if not exists urgent_note text;
create index if not exists leads_urgent_idx on public.leads (assigned_to) where urgent_at is not null;
