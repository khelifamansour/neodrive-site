-- Espace équipe (/equipe) : conversations Hana / client visibles par le closer (lecture seule).
-- Marqueur « vu » par membre et par fiche : sert aux alertes (nouveaux messages client ou échanges Hana depuis la dernière consultation).
create table if not exists team_lead_seen (
  member_id bigint not null references team_members(id) on delete cascade,
  lead_id bigint not null,
  seen_at timestamptz not null default now(),
  primary key (member_id, lead_id)
);
alter table team_lead_seen enable row level security;
-- Lecture des conversations Hana par numéro (déjà présent en pratique, ajouté par sécurité).
create index if not exists whatsapp_ai_processed_phone_created_idx on whatsapp_ai_processed (phone, created_at desc);
create index if not exists crm_messages_lead_created_idx on crm_messages (lead_id, created_at);
