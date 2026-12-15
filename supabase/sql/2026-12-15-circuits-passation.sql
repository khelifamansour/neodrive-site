-- Circuits particuliers / pros (organisation validée par le fondateur, 15/12) :
-- 1. « ➡️ Passer à… » une fiche client entre membres de l'équipe (Adam → Sandra, Djina → Adam…) : journal des passations.
create table if not exists lead_transfers (
  id bigserial primary key,
  lead_id bigint not null references leads(id) on delete cascade,
  from_member bigint references team_members(id) on delete set null,
  to_member bigint not null references team_members(id) on delete cascade,
  reason text not null check (reason in ('hesite','reserve','achat','autre')),
  note text,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists lead_transfers_to on lead_transfers(to_member, created_at desc);
create index if not exists lead_transfers_lead on lead_transfers(lead_id, created_at desc);
alter table lead_transfers enable row level security; -- aucune politique : accès serveur uniquement

-- 2. Prospection revendeurs : un prospect qualifié par Djina est passé à Chakib (origine « transfert » dans sa liste de la semaine).
alter table pro_prospect_assignments drop constraint if exists pro_prospect_assignments_origin_check;
alter table pro_prospect_assignments add constraint pro_prospect_assignments_origin_check check (origin in ('nouveau','suivi','manuel','transfert'));
