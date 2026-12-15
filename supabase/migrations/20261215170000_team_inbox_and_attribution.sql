-- « 📬 Messagerie » de l'espace équipe : team_messages reçoit aussi les notifications Hana et système (source), avec un titre et la fiche liée.
alter table public.team_messages add column if not exists title text;
alter table public.team_messages add column if not exists lead_id bigint;
alter table public.team_messages add column if not exists source text; -- null / 'fondateur' : message du fondateur ; 'hana' ; 'systeme'
create index if not exists team_messages_member_created on public.team_messages (member_id, created_at desc);

-- Attribution des ventes à l'équipe (règle fondateur 15/12) : à chaque réservation créée (site, Hana, espace équipe, gestion),
-- le membre qui suit le client est notifié dans son espace (« 💬 Messages et rapports ») et la vente lui est attribuée
-- (team_activity « reservation_attributed », une seule fois par réservation). Jamais de message au client.
-- Membre retenu : celui qui a fait le dernier compte rendu d'appel sur la fiche dans les 30 derniers jours, sinon le titulaire (leads.assigned_to).
-- Fiche retrouvée par reservations.lead_id, sinon par les 9 derniers chiffres du téléphone. Réservations « Annulée » exclues.
-- Ne bloque jamais l'insertion : toute erreur est ignorée.
create or replace function public.reservation_attribution_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p9 text; v_lead bigint; v_member bigint; v_name text; v_who text;
begin
  begin
    if coalesce(new.statut, '') = 'Annulée' then return new; end if;
    if exists (select 1 from team_activity where action = 'reservation_attributed' and (detail->>'reservation_id')::bigint = new.id) then return new; end if;
    p9 := right(regexp_replace(coalesce(new.telephone, ''), '\D', '', 'g'), 9);
    -- 1) Dernier compte rendu d'appel (30 jours) sur une fiche de ce client, par un membre réel (pas un compte de test).
    select a.member_id, a.lead_id into v_member, v_lead
      from team_activity a join team_members m on m.id = a.member_id and not coalesce(m.is_test, false) and m.view_as is null
      join leads l on l.id = a.lead_id
     where a.action = 'call_result' and a.at > now() - interval '30 days'
       and (l.id = new.lead_id or (length(p9) = 9 and right(regexp_replace(coalesce(l.telephone, ''), '\D', '', 'g'), 9) = p9))
     order by a.at desc limit 1;
    -- 2) Sinon le titulaire de la fiche.
    if v_member is null then
      select m.id, l.id into v_member, v_lead
        from leads l join team_members m on m.id::text = l.assigned_to and not coalesce(m.is_test, false) and m.view_as is null
       where (l.id = new.lead_id or (length(p9) = 9 and right(regexp_replace(coalesce(l.telephone, ''), '\D', '', 'g'), 9) = p9))
       order by (l.id = new.lead_id) desc nulls last, l.created_at desc limit 1;
    end if;
    if v_member is null then return new; end if;
    select nullif(trim(coalesce(l.nom, '')), '') into v_name from leads l where l.id = v_lead;
    v_who := coalesce(nullif(trim(concat_ws(' ', new.prenom, new.nom)), ''), v_name, case when length(p9) = 9 then '…' || right(p9, 2) else 'client' end);
    insert into team_activity (member_id, action, lead_id, detail)
      values (v_member, 'reservation_attributed', v_lead, jsonb_build_object('reservation_id', new.id, 'lead_id', v_lead, 'statut', new.statut));
    insert into team_messages (member_id, direction, kind, source, title, lead_id, body)
      values (v_member, 'fondateur', 'message', 'systeme', '🎉 Vente attribuée : ' || v_who, v_lead, '🎉 Votre client ' || v_who || ' a réservé (' || coalesce(nullif(trim(new.ville), ''), 'ville non précisée') || ', '
        || to_char(coalesce(new.created_at, now()) at time zone 'Europe/Paris', 'DD/MM/YYYY') || '). Bravo !');
  exception when others then
    raise warning 'reservation_attribution_trg: %', sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists trg_reservations_attribution on public.reservations;
create trigger trg_reservations_attribution after insert on public.reservations
  for each row execute function public.reservation_attribution_trg();

-- Membre réel (actif, pas un compte de test) titulaire d'une fiche.
create or replace function public.team_member_of(p_assigned text) returns bigint
language sql stable security definer set search_path = public as $$
  select m.id from team_members m
   where p_assigned ~ '^\d+$' and m.id = p_assigned::bigint and m.active and m.revoked_at is null
     and not coalesce(m.is_test, false) and m.view_as is null
$$;

-- 🤖 Hana signale quelque chose sur un client d'un membre (rappel demandé, client chaud, client qui attend l'équipe, commande, à reprendre) :
-- notification dans la messagerie du membre. Ne modifie pas l'alerte de Hana ; toute erreur est ignorée.
create or replace function public.hana_alert_team_notify_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p9 text; v_lead record; v_member bigint; v_role text; v_name text; v_title text; v_text text;
begin
  begin
    if new.kind not in ('rappel', 'chaud', 'escalade_client', 'client_commande', 'transfert') then return new; end if;
    p9 := right(regexp_replace(coalesce(new.phone, new.payload->>'phone', ''), '\D', '', 'g'), 9);
    if length(p9) < 9 then return new; end if;
    select l.id, l.nom, l.assigned_to into v_lead from leads l
     where right(regexp_replace(coalesce(l.telephone, ''), '\D', '', 'g'), 9) = p9 and l.assigned_to is not null
     order by l.created_at desc limit 1;
    if v_lead.id is null then return new; end if;
    v_member := team_member_of(v_lead.assigned_to);
    if v_member is null then return new; end if;
    -- Pas de doublon : même fiche, même signal, dans les 6 dernières heures.
    if exists (select 1 from team_messages where member_id = v_member and lead_id = v_lead.id and source = 'hana' and title like '%' || new.kind || '%' and created_at > now() - interval '6 hours') then return new; end if;
    select role into v_role from team_members where id = v_member;
    v_name := coalesce(nullif(trim(new.payload->>'name'), ''), nullif(trim(v_lead.nom), ''), '…' || right(p9, 2));
    v_title := case new.kind
      when 'rappel' then '🤖 Hana : ' || v_name || ' veut être rappelé'
      when 'chaud' then '🤖 Hana : ' || v_name || ' est un client chaud 🔥'
      when 'escalade_client' then '🤖 Hana : ' || v_name || ' attend une réponse de l''équipe'
      when 'client_commande' then '🤖 Hana : ' || v_name || ' (commande en cours) a une question'
      else '🤖 Hana : ' || v_name || ' est à reprendre' end;
    -- Texte du client seulement pour les rôles commerciaux (jamais d'adresse pour la logistique).
    v_text := case when coalesce(v_role, '') <> 'logistique' then left(coalesce(new.payload->>'text', ''), 280) else '' end;
    insert into team_messages (member_id, direction, kind, source, title, lead_id, body)
      values (v_member, 'fondateur', 'message', 'hana', v_title || ' [' || new.kind || ']', v_lead.id,
        case when v_text <> '' then 'Dernier message du client : « ' || v_text || ' »' else 'Ouvrez la fiche pour voir la conversation.' end
        || case when new.payload->>'reason' is not null then E'\nRaison : ' || (new.payload->>'reason') else '' end);
  exception when others then
    raise warning 'hana_alert_team_notify_trg: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists trg_hana_alerts_team_notify on public.hana_alerts;
create trigger trg_hana_alerts_team_notify after insert on public.hana_alerts
  for each row execute function public.hana_alert_team_notify_trg();

-- 🆕 Nouveau client attribué / 📥 fiche reçue d'un collègue : notification au membre (au plus 30 par heure, pour les attributions en masse).
create or replace function public.lead_assigned_team_notify_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_member bigint; v_from text; v_name text; v_n int; v_prev record; v_cnt int;
begin
  begin
    if new.assigned_to is null or (tg_op = 'UPDATE' and new.assigned_to is not distinct from old.assigned_to) then return new; end if;
    v_member := team_member_of(new.assigned_to);
    if v_member is null then return new; end if;
    select count(*) into v_n from team_messages where member_id = v_member and source = 'systeme' and created_at > now() - interval '1 hour';
    if v_n >= 30 then return new; end if;
    v_name := coalesce(nullif(trim(new.nom), ''), case when new.source = 'appel_fondateur' then 'client transmis par Mansour' end,
      '…' || right(regexp_replace(coalesce(new.telephone, ''), '\D', '', 'g'), 2));
    select split_part(coalesce(m.name, 'Mansour'), ' ', 1) into v_from from lead_transfers t left join team_members m on m.id = t.from_member
     where t.lead_id = new.id and t.to_member = v_member and t.created_at > now() - interval '5 minutes' order by t.created_at desc limit 1;
    if found then
      insert into team_messages (member_id, direction, kind, source, title, lead_id, body)
        values (v_member, 'fondateur', 'message', 'systeme', '📥 Fiche reçue de ' || coalesce(v_from, 'un collègue') || ' : ' || v_name, new.id, 'Elle est dans « 📥 Reçues ». Ouvrez la fiche pour voir la raison et la note.');
    elsif new.source <> 'appel_fondateur' and exists (select 1 from team_messages where member_id = v_member and source = 'systeme' and title like '🆕%' and read_at is null and created_at > now() - interval '15 minutes') then
      -- Plusieurs nouveaux clients d'un coup (import) : un seul message groupé, pas une notification par fiche.
      select id, title, body into v_prev from team_messages where member_id = v_member and source = 'systeme' and title like '🆕%' and read_at is null and created_at > now() - interval '15 minutes' order by id desc limit 1;
      v_cnt := coalesce(nullif(substring(v_prev.title from '^🆕 (\d+) nouveaux'), '')::int, 1) + 1;
      update team_messages set lead_id = null, created_at = now(),
        title = '🆕 ' || v_cnt || ' nouveaux clients',
        body = case when v_cnt = 2 then 'Nouveaux clients dans votre liste (« 🆕 Nouveaux ») : ' || substring(v_prev.title from '^🆕 Nouveau client : (.*)$') || ', ' || v_name
                    else v_prev.body || ', ' || v_name end
       where id = v_prev.id;
    else
      insert into team_messages (member_id, direction, kind, source, title, lead_id, body)
        values (v_member, 'fondateur', 'message', 'systeme',
          case when new.source = 'appel_fondateur' then '📞 Transmis par Mansour : ' else '🆕 Nouveau client : ' end || v_name, new.id,
          case when new.source = 'appel_fondateur' then 'Ce client a appelé Mansour : rappelez-le et notez le résultat.' else 'Nouveau client dans votre liste (« 🆕 Nouveaux »).' end);
    end if;
  exception when others then
    raise warning 'lead_assigned_team_notify_trg: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists trg_leads_team_notify on public.leads;
create trigger trg_leads_team_notify after insert or update of assigned_to on public.leads
  for each row execute function public.lead_assigned_team_notify_trg();
