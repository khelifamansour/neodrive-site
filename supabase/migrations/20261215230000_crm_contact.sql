-- « ✉️ Contacter » (espace équipe) : qui a envoyé le message et quel modèle (crm_messages), pour le fil du client.
-- Réponses des clients aux mails (adresse client-<id>-<sig>@domaine inbound) : enregistrées en crm_messages (direction inbound, channel email).
alter table public.crm_messages add column if not exists sent_by text;
alter table public.crm_messages add column if not exists template text;
create index if not exists crm_messages_inbound_email on public.crm_messages (created_at desc) where direction = 'inbound' and channel = 'email';
