-- Journal des SMS envoyés : plafond d'un SMS par numéro (hors envois forcés : codes, livraison, envois demandés par le fondateur).
create table if not exists sms_log (id bigserial primary key, phone text not null, sent_at timestamptz not null default now(), forced boolean not null default false, preview text);
create index if not exists sms_log_phone_idx on sms_log(phone, sent_at desc);
alter table sms_log enable row level security;
