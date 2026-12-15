-- Température des fiches clients : 🔥 chaud / 🌤 tiède / ❄️ froid, calculée à partir des conversations Hana (WhatsApp),
-- des messages entrants du CRM, du statut, des rappels demandés et des réservations. Déterministe et explicable :
-- leads.temperature ('chaud' | 'tiede' | 'froid'), leads.temperature_reason (« 4 messages, dernier il y a 1 j, a demandé : prix… »),
-- leads.temperature_score (points), leads.temperature_at (dernier calcul).
-- leads.temperature_hana garde l'avis de Hana (qualification IA) : Hana continue d'écrire leads.temperature, le déclencheur
-- range sa valeur dans temperature_hana et remet la température calculée (l'avis de Hana devient un signal parmi d'autres).
-- Règles détaillées : lib/lead-temperature.ts (TEMP_RULES). Recalcul : déclencheurs + public.refresh_lead_temperatures(owner, âge max).

alter table public.leads add column if not exists temperature text;
alter table public.leads add column if not exists temperature_reason text;
alter table public.leads add column if not exists temperature_at timestamptz;
alter table public.leads add column if not exists temperature_score integer;
alter table public.leads add column if not exists temperature_hana text;
create index if not exists leads_assigned_temperature_idx on public.leads (assigned_to, temperature);

-- Numéro au format des tables WhatsApp (33612345678).
create or replace function public.lead_phone_key(tel text) returns text language sql immutable as $$
  select case when d ~ '^0[1-9][0-9]{8}$' then '33' || substr(d, 2) when d ~ '^0033' then substr(d, 3) else d end
  from (select regexp_replace(coalesce(tel, ''), '\D', '', 'g') as d) x
$$;

create or replace function public.lead_temp_norm(t text) returns text language sql immutable as $$
  select case when t is null or btrim(t) = '' then null when lower(t) like 'ti%' then 'tiede' when lower(t) like 'ch%' then 'chaud' when lower(t) like 'fr%' then 'froid' else null end
$$;

create or replace function public.lead_temp_age(t timestamptz) returns text language sql stable as $$
  select case when t is null then '' when now() - t < interval '1 hour' then 'moins d''1 h'
    when now() - t < interval '24 hours' then floor(extract(epoch from now() - t) / 3600)::int || ' h'
    else floor(extract(epoch from now() - t) / 86400)::int || ' j' end
$$;

create or replace function public.lead_temperature_eval(p_id bigint, p_tel text, p_statut text, p_phase text, p_opted timestamptz, p_created timestamptz, p_hana text)
returns table (temperature text, score integer, reason text) language plpgsql stable as $$
declare
  k text := public.lead_phone_key(p_tel);
  n int := 0; last_in timestamptz; txt text := ''; recent text := ''; last_txt text := '';
  s int := 0; parts text[] := '{}'; asks text[] := '{}'; objs text[] := '{}';
  ask_pts int := 0; hana text := public.lead_temp_norm(p_hana); rappel_at timestamptz; hana_q text;
  resa_open boolean := false; resa_done boolean := false; t text; last_act timestamptz;
begin
  -- 1. Messages du client : WhatsApp archivés par Hana + entrants du CRM (SMS, e-mail, WhatsApp hors Hana ; pas les comptes rendus d'appel).
  with msgs as (
    select w.user_text as body, w.created_at from public.whatsapp_ai_processed w
     where k <> '' and w.phone = k and w.user_text is not null and length(btrim(w.user_text)) > 1
    union all
    select m.body, m.created_at from public.crm_messages m
     where m.lead_id = p_id and m.direction = 'inbound' and coalesce(m.channel, '') <> 'telephone' and coalesce(m.body, '') <> ''
       and not (m.channel = 'whatsapp' and exists (select 1 from public.whatsapp_ai_processed w2 where k <> '' and w2.phone = k))
  )
  select count(*), max(created_at), coalesce(lower(string_agg(body, ' ¶ ')), ''),
         coalesce(lower((select string_agg(b, ' ¶ ') from (select body as b from msgs order by created_at desc limit 4) r)), ''),
         coalesce(lower((select body from msgs order by created_at desc limit 1)), '')
    into n, last_in, txt, recent, last_txt from msgs;

  -- 2. Hana : avis de qualification et rappel demandé.
  select h.qualif ->> 'temperature', h.rappel_demande_at into hana_q, rappel_at
    from public.hana_conversations h where (k <> '' and h.phone = k) or h.lead_id = p_id order by h.updated_at desc nulls last limit 1;
  hana := coalesce(hana, public.lead_temp_norm(hana_q));

  -- 3. Réservation liée.
  select bool_or(r.statut in ('Nouvelle', 'Confirmée', 'Planifiée') and r.created_at > now() - interval '90 days'), bool_or(r.statut = 'Livrée')
    into resa_open, resa_done from public.reservations r where r.lead_id = p_id;

  -- Cas tranchés.
  if p_opted is not null then return query select 'froid', -10, 'a demandé à ne plus être contacté'; return; end if;
  if coalesce(resa_open, false) then return query select 'chaud', 20, 'réservation en cours : confirmer et accompagner'; return; end if;
  if p_statut = 'Client' or coalesce(resa_done, false) or p_phase in ('Livré', 'Terminé') then return query select 'froid', 0, 'déjà client'; return; end if;
  if p_statut = 'Perdu' then return query select 'froid', -10, 'fiche perdue' || coalesce(' (' || nullif(p_phase, '') || ')', ''); return; end if;
  if p_phase in ('Pas intéressé', 'Déjà acheté ailleurs', 'Mauvais numéro') then return query select 'froid', -10, lower(p_phase); return; end if;
  if btrim(last_txt) ~ '^(stop|stop\.|arr[eê]t|arr[eê]tez)$' then return query select 'froid', -10, 'dernier message du client : STOP'; return; end if;

  -- Messages : nombre et fraîcheur.
  if n > 0 then
    s := s + case when n >= 8 then 4 when n >= 4 then 3 when n >= 2 then 2 else 1 end;
    s := s + case when last_in > now() - interval '3 days' then 3 when last_in > now() - interval '7 days' then 2 when last_in > now() - interval '21 days' then 1 else 0 end;
    parts := parts || (n || ' message' || case when n > 1 then 's' else '' end || ', dernier il y a ' || public.lead_temp_age(last_in));
  else
    parts := parts || 'aucun message du client'::text;
  end if;

  -- Intentions d'achat (+1 chacune, +2 pour réserver / payer / financer ; plafond 6).
  if txt ~ '(prix|tarif|combien|co[uû]te|co[uû]t |€|euros?\M)' then asks := asks || 'le prix'::text; ask_pts := ask_pts + 1; end if;
  if txt ~ '(livr|d[ée]lai|\mquand\M)' then asks := asks || 'la livraison / le délai'::text; ask_pts := ask_pts + 1; end if;
  if txt ~ '(disponib|\mdispo\M|en stock)' then asks := asks || 'la disponibilité'::text; ask_pts := ask_pts + 1; end if;
  if txt ~ '(r[ée]serv|command|je (la |le )?prends|\machet|\machat|acompte)' then asks := asks || 'réserver / acheter'::text; ask_pts := ask_pts + 2; end if;
  if txt ~ '(couleur|coloris)' then asks := asks || 'la couleur'::text; ask_pts := ask_pts + 1; end if;
  if txt ~ '(financ|cr[ée]dit|mensualit|plusieurs fois|[ée]chelonn|\mpr[eê]t\M|leasing|\mloa\M|\mlld\M)' then asks := asks || 'le financement'::text; ask_pts := ask_pts + 2; end if;
  if txt ~ '(comptant|virement|\mrib\M|ch[eè]que|esp[eè]ces|\mpayer|paiement|carte bancaire)' then asks := asks || 'le paiement'::text; ask_pts := ask_pts + 2; end if;
  if txt ~ '(adresse|code postal|\m[0-9]{5}\M)' then asks := asks || 'a donné son adresse / code postal'::text; ask_pts := ask_pts + 1; end if;
  if txt ~ '(essai|essayer|\mtester|venir voir|voir la voiture|showroom)' then asks := asks || 'un essai'::text; ask_pts := ask_pts + 1; end if;
  s := s + least(ask_pts, 6);
  if array_length(asks, 1) > 0 then parts := parts || ('a demandé : ' || array_to_string(asks, ', ')); end if;

  -- Hana et rappel.
  if hana = 'chaud' then s := s + 3; parts := parts || 'Hana : chaud'::text;
  elsif hana = 'tiede' then s := s + 1; parts := parts || 'Hana : tiède'::text;
  elsif hana = 'froid' then s := s - 2; parts := parts || 'Hana : froid'::text; end if;
  if rappel_at is not null and rappel_at > now() - interval '21 days' then s := s + 3; parts := parts || ('rappel demandé il y a ' || public.lead_temp_age(rappel_at)); end if;
  if p_phase in ('Rappel demandé', 'À rappeler') and not (rappel_at is not null and rappel_at > now() - interval '21 days') then s := s + 2; parts := parts || lower(p_phase); end if;

  -- Statut CRM.
  if p_statut = 'Chaud' then s := s + 2; parts := parts || 'statut Chaud'::text;
  elsif p_statut = 'Réfléchit' or p_phase = 'Réfléchit' then s := s + 1; parts := parts || 'réfléchit'::text; end if;

  -- Fiche toute neuve (< 3 jours).
  if p_created is not null and p_created > now() - interval '3 days' then s := s + 2; parts := parts || ('nouveau (arrivé il y a ' || public.lead_temp_age(p_created) || ')'); end if;

  -- Objections (4 derniers messages).
  if recent ~ '(trop cher|pas les moyens|hors budget|trop [ée]lev|pas dans mon budget)' then s := s - 2; objs := objs || 'trop cher'::text; end if;
  if recent ~ '(plus tard|pas pour (le moment|l.instant|maintenant|tout de suite)|pas press|l.ann[ée]e prochaine|dans (quelques|plusieurs|[0-9]+) mois)' then s := s - 2; objs := objs || 'plus tard'::text; end if;
  if recent ~ '(pas int[ée]ress|ne m.int[ée]resse|plus besoin|pas besoin|non merci)' then s := s - 5; objs := objs || 'pas intéressé'::text; end if;
  if recent ~ '(erreur|arnaque|pas moi|faux num|mauvais num)' then s := s - 4; objs := objs || 'erreur / méfiance'::text; end if;
  if recent ~ '(d[ée]j[aà] (achet|trouv|command|pris|une voiture)|achet[ée] ailleurs)' then s := s - 8; objs := objs || 'déjà acheté'::text; end if;
  if recent ~ '(^|¶)\s*stop\s*($|¶)|d[ée]sabonn|d[ée]sinscri|arr[eê]tez' then s := s - 10; objs := objs || 'STOP'::text; end if;
  if array_length(objs, 1) > 0 then parts := parts || ('objection : ' || array_to_string(objs, ', ')); end if;

  t := case when s >= 8 then 'chaud' when s >= 3 then 'tiede' else 'froid' end;
  -- Pas de « chaud » sans signe de vie depuis 10 jours.
  last_act := greatest(last_in, rappel_at, p_created);
  if t = 'chaud' and (last_act is null or last_act < now() - interval '10 days') then
    t := 'tiede'; parts := parts || ('silencieux depuis ' || public.lead_temp_age(last_act));
  end if;
  return query select t, s, array_to_string(parts, ', ');
end $$;

-- Déclencheur sur leads : capte l'avis de Hana et recalcule quand un signal change.
create or replace function public.leads_temperature_trg() returns trigger language plpgsql as $$
declare r record;
begin
  if tg_op = 'INSERT' then
    if new.temperature is not null then new.temperature_hana := coalesce(public.lead_temp_norm(new.temperature), new.temperature_hana); end if;
  else
    if new.temperature is distinct from old.temperature and new.temperature is not null then
      new.temperature_hana := coalesce(public.lead_temp_norm(new.temperature), new.temperature_hana);
    end if;
    if not (new.temperature is distinct from old.temperature or new.temperature_at is distinct from old.temperature_at
      or new.temperature_hana is distinct from old.temperature_hana or new.statut is distinct from old.statut
      or new.phase is distinct from old.phase or new.opted_out_at is distinct from old.opted_out_at
      or new.telephone is distinct from old.telephone or new.last_inbound_at is distinct from old.last_inbound_at) then
      return new;
    end if;
  end if;
  begin
    select * into r from public.lead_temperature_eval(new.id, new.telephone, new.statut, new.phase, new.opted_out_at, new.created_at::timestamptz, new.temperature_hana);
    new.temperature := r.temperature; new.temperature_score := r.score; new.temperature_reason := r.reason; new.temperature_at := now();
  exception when others then
    new.temperature := coalesce(public.lead_temp_norm(new.temperature), new.temperature); -- jamais bloquer l'écriture d'une fiche
  end;
  -- Simple recalcul (pas une vraie modification de la fiche) : updated_at inchangé.
  if tg_op = 'UPDATE' and current_setting('neodrive.temp_recompute', true) = '1' then new.updated_at := old.updated_at; end if;
  return new;
end $$;
-- « zz » : passe après trg_leads_updated_at (ordre alphabétique) pour pouvoir garder updated_at lors d'un recalcul.
drop trigger if exists trg_leads_zz_temperature on public.leads;
create trigger trg_leads_zz_temperature before insert or update on public.leads for each row execute function public.leads_temperature_trg();

-- Recalcul d'une fiche (sans toucher updated_at).
create or replace function public.recompute_lead_temperature(p_lead_id bigint) returns text language plpgsql as $$
declare t text;
begin
  perform set_config('neodrive.temp_recompute', '1', true);
  update public.leads set temperature_at = clock_timestamp() where id = p_lead_id returning temperature into t;
  perform set_config('neodrive.temp_recompute', '0', true);
  return t;
end $$;

-- Recalcul des fiches d'un membre (ou de toutes) dont la température a plus de p_max_age : la fraîcheur des messages vieillit.
create or replace function public.refresh_lead_temperatures(p_owner text default null, p_max_age interval default interval '6 hours', p_limit integer default 2000) returns integer language plpgsql as $$
declare c int := 0; i bigint;
begin
  perform set_config('neodrive.temp_recompute', '1', true);
  for i in select id from public.leads where (p_owner is null or assigned_to = p_owner) and (temperature_at is null or temperature_at < now() - p_max_age) order by temperature_at asc nulls first limit p_limit loop
    update public.leads set temperature_at = clock_timestamp() where id = i; c := c + 1;
  end loop;
  perform set_config('neodrive.temp_recompute', '0', true);
  return c;
end $$;

-- Nouveau message client archivé par Hana → recalcul des fiches de ce numéro.
create or replace function public.wa_processed_temperature_trg() returns trigger language plpgsql as $$
declare i bigint;
begin
  if new.user_text is null then return new; end if;
  begin
    for i in select id from public.leads where telephone in (new.phone, '+' || new.phone, case when new.phone like '33%' then '0' || substr(new.phone, 3) end) loop
      perform public.recompute_lead_temperature(i);
    end loop;
  exception when others then null; -- ne jamais bloquer Hana
  end;
  return new;
end $$;
drop trigger if exists trg_wa_processed_temperature on public.whatsapp_ai_processed;
create trigger trg_wa_processed_temperature after insert or update of user_text on public.whatsapp_ai_processed for each row execute function public.wa_processed_temperature_trg();

-- Message entrant du CRM (SMS, e-mail…) → recalcul.
create or replace function public.crm_messages_temperature_trg() returns trigger language plpgsql as $$
begin
  if new.lead_id is not null then begin perform public.recompute_lead_temperature(new.lead_id); exception when others then null; end; end if;
  return new;
end $$;
drop trigger if exists trg_crm_messages_temperature on public.crm_messages;
create trigger trg_crm_messages_temperature after insert on public.crm_messages for each row when (new.direction = 'inbound') execute function public.crm_messages_temperature_trg();

-- Qualification Hana (avis, rappel demandé) → avis rangé dans temperature_hana + recalcul.
create or replace function public.hana_conv_temperature_trg() returns trigger language plpgsql as $$
declare i bigint; h text := public.lead_temp_norm(new.qualif ->> 'temperature');
begin
  if tg_op = 'UPDATE' and (new.qualif ->> 'temperature') is not distinct from (old.qualif ->> 'temperature') and new.rappel_demande_at is not distinct from old.rappel_demande_at and new.lead_id is not distinct from old.lead_id then return new; end if;
  begin
    perform set_config('neodrive.temp_recompute', '1', true);
    for i in select id from public.leads where id = new.lead_id or telephone in (new.phone, '+' || new.phone, case when new.phone like '33%' then '0' || substr(new.phone, 3) end) loop
      update public.leads set temperature_hana = coalesce(h, temperature_hana), temperature_at = clock_timestamp() where id = i;
    end loop;
    perform set_config('neodrive.temp_recompute', '0', true);
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists trg_hana_conv_temperature on public.hana_conversations;
create trigger trg_hana_conv_temperature after insert or update on public.hana_conversations for each row execute function public.hana_conv_temperature_trg();

-- Réservation créée / changée → recalcul de la fiche liée.
create or replace function public.reservations_temperature_trg() returns trigger language plpgsql as $$
begin
  if new.lead_id is not null then begin perform public.recompute_lead_temperature(new.lead_id); exception when others then null; end; end if;
  return new;
end $$;
drop trigger if exists trg_reservations_temperature on public.reservations;
create trigger trg_reservations_temperature after insert or update of statut, lead_id on public.reservations for each row execute function public.reservations_temperature_trg();

-- Reprise : l'avis actuel de Hana (leads.temperature et hana_conversations.qualif) puis calcul de toutes les fiches.
do $$ begin
  perform set_config('neodrive.temp_recompute', '1', true);
  update public.leads l set temperature_hana = public.lead_temp_norm(l.temperature) where l.temperature is not null and l.temperature_hana is null and l.temperature_reason is null;
  update public.leads l set temperature_hana = public.lead_temp_norm(h.qualif ->> 'temperature') from public.hana_conversations h
   where h.lead_id = l.id and public.lead_temp_norm(h.qualif ->> 'temperature') is not null and l.temperature_hana is distinct from public.lead_temp_norm(h.qualif ->> 'temperature');
  perform set_config('neodrive.temp_recompute', '0', true);
end $$;
-- Puis : select public.refresh_lead_temperatures(null, interval '0 seconds', 5000);
