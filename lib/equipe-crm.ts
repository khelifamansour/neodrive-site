/**
 * Espace équipe, onglet CRM du closer : file « 🎯 À appeler maintenant », filtres de température, tableau de bord ludique
 * et « 📩 Messages types ». Serveur uniquement (appelé par app/api/equipe/route.ts). Rien ici ne modifie Hana.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePhone, sendWhatsApp } from "./crm-agent";
import { sendSms } from "./brevo";
import { applyStoredSecrets } from "./integrations";
import { phoneKeys } from "./team-conversations";
import { parisDate, parisDayStart } from "./team-day";
import { logActivity } from "./team";
import { reservedIndex } from "./team-reserved";
import { QUEUE_KINDS, TEMP_KEYS, isPhoneSource, type QueueKind } from "./lead-temperature";
import { gameStats, type GameAct } from "./team-gamification";
import { MESSAGE_TYPES, MSG_TYPE_BLOCKED_PHASES, MSG_TYPE_LIMITS, isMessageType } from "./team-message-types";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const PER = 15;
const TRANSFER_DAYS = 14;
const LIGHT = "id,telephone,created_at,temperature,temperature_score,next_followup_at,rappel,phase,source,statut,opted_out_at,temperature_reason,qualif";
export const CRM_FILTERS = new Set(["file", "chauds", "tiedes", "froids"]);
// Les clients sans budget sortent de la liste d'appels (relance par e-mail à 3 puis 6 mois).
const closed = (l: Row) => Boolean(l.opted_out_at) || l.statut === "Perdu" || l.statut === "Client" || Boolean(l.qualif?.non_solvable);

/** Fiches ayant déjà un compte rendu d'appel (aujourd'hui, et ces 3 derniers jours) par le membre ou le propriétaire. */
async function calledSets(db: SupabaseClient, memberIds: number[]) {
  const { data } = await db.from("team_activity").select("lead_id,at").in("member_id", memberIds).eq("action", "call_result").gte("at", new Date(Date.now() - 3 * 86400e3).toISOString()).limit(3000);
  const start = parisDayStart().getTime();
  const today = new Set<number>(); const recent = new Set<number>();
  for (const a of data || []) { const id = Number(a.lead_id); if (!id) continue; recent.add(id); if (new Date(a.at).getTime() >= start) today.add(id); }
  return { today, recent };
}

/** File « 🎯 À appeler maintenant » : NOUVEAUX d'abord (les plus frais), puis rappels demandés / appels manqués, reçues, 🔥, rappels prévus, 🌤.
 * Sans plafond : dès qu'un compte rendu est noté, la fiche sort et la suivante prend sa place. Jamais une personne qui a réservé. */
export async function buildQueue(db: SupabaseClient, owner: string, memberId: number) {
  const now = Date.now(); const soon = new Date(now + 30 * 60e3).toISOString();
  const mine = () => db.from("leads").select(LIGHT).eq("assigned_to", owner).is("opted_out_at", null);
  const ids = [...new Set([memberId, Number(owner)])];
  const [reserved, called, rapPhase, rapMissed, rapHana, tr, neu, hot, due, warm] = await Promise.all([
    reservedIndex(db),
    calledSets(db, ids),
    mine().in("phase", ["À rappeler", "Rappel demandé"]).limit(300),
    mine().ilike("source", "%appel%").eq("statut", "Nouveau").order("created_at", { ascending: false }).limit(200),
    mine().ilike("temperature_reason", "%rappel demandé il y a%").limit(200),
    db.from("lead_transfers").select("lead_id,created_at").eq("to_member", Number(owner)).is("seen_at", null).gte("created_at", new Date(now - TRANSFER_DAYS * 86400e3).toISOString()).order("created_at", { ascending: false }).limit(100),
    mine().or("statut.is.null,statut.eq.Nouveau").gte("created_at", new Date(now - 3 * 86400e3).toISOString()).order("created_at", { ascending: false }).limit(200),
    mine().eq("temperature", "chaud").order("temperature_score", { ascending: false, nullsFirst: false }).limit(300),
    mine().lte("next_followup_at", new Date(now).toISOString()).neq("temperature", "froid").order("next_followup_at", { ascending: true }).limit(300),
    mine().eq("temperature", "tiede").order("temperature_score", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(300),
  ]);
  const out: { id: number; kind: QueueKind }[] = []; const seen = new Set<number>();
  const push = (id: number, kind: QueueKind) => { if (!id || seen.has(id) || reserved.lead(id)) return; seen.add(id); out.push({ id, kind }); };
  const fresh = (l: Row) => !closed(l) && !called.today.has(Number(l.id)) && !reserved.has(l);
  // 0. Nouveaux contacts jamais appelés (3 derniers jours), le plus récent en premier.
  for (const l of (neu.data || []) as Row[]) if (fresh(l) && !called.recent.has(Number(l.id))) push(Number(l.id), "nouveau");
  // 1. Rappels demandés (phase, demande via Hana) et appels manqués jamais rappelés.
  for (const l of [...(rapMissed.data || []), ...(rapPhase.data || []), ...(rapHana.data || [])] as Row[]) {
    if (!fresh(l)) continue;
    const missed = isPhoneSource(l.source) && l.statut === "Nouveau";
    const when = l.next_followup_at || l.rappel; const t = when ? new Date(when).getTime() : NaN;
    const asked = ["À rappeler", "Rappel demandé"].includes(l.phase) && (!when || isNaN(t) || when <= soon);
    const viaHana = /rappel demandé il y a/.test(String(l.temperature_reason || "")) && !called.recent.has(Number(l.id));
    if (missed || asked || viaHana) push(Number(l.id), "rappel");
  }
  // 2. Fiches reçues d'un collègue, pas encore ouvertes.
  for (const t of tr.data || []) push(Number(t.lead_id), "recue");
  // 4. 🔥 pas encore appelés aujourd'hui.
  for (const l of (hot.data || []) as Row[]) if (fresh(l)) push(Number(l.id), "chaud");
  // 5. Rappels prévus (hors ❄️ : les relances automatiques des fiches froides restent dans « ⏰ À rappeler »).
  for (const l of (due.data || []) as Row[]) if (fresh(l)) push(Number(l.id), "du");
  // 6. 🌤 tièdes, les plus prometteurs d'abord.
  for (const l of (warm.data || []) as Row[]) if (fresh(l)) push(Number(l.id), "tiede");
  return out;
}

/** Liste paginée pour les filtres « file », « chauds », « tiedes », « froids ». Renvoie les fiches complètes (à passer à card()). */
export async function crmFilterList(db: SupabaseClient, owner: string, memberId: number, filter: string, page: number) {
  const mine = () => db.from("leads").select("*").eq("assigned_to", owner);
  if (filter === "file") {
    const q = await buildQueue(db, owner, memberId);
    const slice = q.slice(page * PER, page * PER + PER);
    const rows = slice.length ? ((await mine().in("id", slice.map(x => x.id))).data || []) as Row[] : [];
    const byId = new Map(rows.map(l => [Number(l.id), l]));
    const leads = slice.map(x => { const l = byId.get(x.id); return l ? { row: l, file: { kind: x.kind, ...QUEUE_KINDS[x.kind] } } : null; }).filter(Boolean) as { row: Row; file: { kind: QueueKind; rank: number; emoji: string; label: string } }[];
    return { leads, more: q.length > page * PER + PER, total: q.length };
  }
  let x = mine();
  if (filter === "chauds") x = x.or("temperature.eq.chaud,statut.eq.Chaud");
  else x = x.eq("temperature", filter === "tiedes" ? "tiede" : "froid");
  const { data } = await x.order("temperature_score", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * PER, page * PER + PER - 1);
  const rows = (data || []) as Row[];
  return { leads: rows.map(row => ({ row, file: null })), more: rows.length === PER, total: null as number | null };
}

/** Action « dashboard » : compteurs de la file et des températures + progression ludique du jour. */
export async function crmDashboard(db: SupabaseClient, owner: string, memberId: number, isWorkday?: (s: string) => boolean) {
  // La fraîcheur des messages vieillit : recalcul des fiches dont la température a plus de 6 h (rapide, en base).
  await db.rpc("refresh_lead_temperatures", { p_owner: owner, p_max_age: "6 hours", p_limit: 800 }).then(() => null, () => null);
  const count = (t: string) => db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", owner).eq("temperature", t);
  const since = new Date(Date.now() - 120 * 86400e3).toISOString();
  const [queue, c1, c2, c3, acts] = await Promise.all([
    buildQueue(db, owner, memberId),
    count("chaud"), count("tiede"), count("froid"),
    db.from("team_activity").select("action,at,detail,lead_id").eq("member_id", memberId).in("action", ["call_result", "reservation_confirmed"]).gte("at", since).order("at", { ascending: false }).limit(5000),
  ]);
  const byKind: Record<string, number> = {};
  for (const q of queue) byKind[q.kind] = (byKind[q.kind] || 0) + 1;
  const temps = Object.fromEntries(TEMP_KEYS.map((k, i) => [k, [c1, c2, c3][i].count || 0])) as Record<string, number>;
  return { queue: { total: queue.length, byKind, next: queue[0] ? { id: queue[0].id, kind: queue[0].kind } : null }, temps, game: gameStats((acts.data || []) as GameAct[], parisDate(), isWorkday) };
}

/** Dernier message WhatsApp du client (archivé par Hana ou CRM) : fenêtre de 24 h pour un message libre. */
async function lastClientMessageAt(db: SupabaseClient, lead: Row) {
  const keys = phoneKeys(lead.telephone);
  const [w, c] = await Promise.all([
    keys.length ? db.from("whatsapp_ai_processed").select("created_at").in("phone", keys).not("user_text", "is", null).order("created_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] as Row[] }),
    db.from("crm_messages").select("created_at").eq("lead_id", lead.id).eq("direction", "inbound").eq("channel", "whatsapp").order("created_at", { ascending: false }).limit(1),
  ]);
  const ts = [w.data?.[0]?.created_at, c.data?.[0]?.created_at, lead.last_inbound_at].filter(Boolean).map(x => new Date(String(x)).getTime());
  return ts.length ? Math.max(...ts) : 0;
}

/** Ce que l'écran peut proposer pour cette fiche (sans rien envoyer). */
export async function messageTypeState(db: SupabaseClient, lead: Row, memberId: number) {
  const blocked = msgBlocked(lead);
  const since = new Date(Date.now() - MSG_TYPE_LIMITS.perLeadDays * 86400e3).toISOString();
  const [{ data: last }, lastWa, { data: lastCall }] = await Promise.all([
    db.from("team_activity").select("at,detail").eq("action", "message_type").eq("lead_id", lead.id).gte("at", since).order("at", { ascending: false }).limit(1),
    lastClientMessageAt(db, lead),
    db.from("team_activity").select("at,detail").eq("action", "call_result").eq("lead_id", lead.id).eq("member_id", memberId).gte("at", new Date(Date.now() - 24 * 3600e3).toISOString()).order("at", { ascending: false }).limit(1),
  ]);
  return {
    blocked, sent_at: last?.[0]?.at || null, whatsapp: Date.now() - lastWa < 24 * 3600e3,
    last_result: (lastCall?.[0]?.detail as { result?: string } | null)?.result || null, called: Boolean(lastCall?.length),
  };
}

function msgBlocked(lead: Row): string | null {
  if (lead.opted_out_at) return "Ce client a demandé à ne plus recevoir de messages.";
  if (lead.statut === "Client" || lead.converted_at) return "Client déjà réservé ou livré : pas de message type.";
  if (lead.statut === "Perdu" || MSG_TYPE_BLOCKED_PHASES.includes(String(lead.phase || ""))) return `Fiche « ${lead.phase || lead.statut} » : pas de message.`;
  if (normalizePhone(lead.telephone).endsWith("676192234")) return "Numéro NeoDrive : pas de message.";
  if (!normalizePhone(lead.telephone)) return "Numéro manquant.";
  return null;
}

/** Action « message_type » : envoi d'un message prédéfini (SMS, ou WhatsApp si le client a écrit il y a moins de 24 h). */
export async function sendMessageType(db: SupabaseClient, member: { id: number; name: string }, lead: Row, b: Row): Promise<{ status: number; body: Row }> {
  const key = b.type; if (!isMessageType(key)) return { status: 400, body: { ok: false, error: "Choisissez un message." } };
  const channel = b.channel === "whatsapp" ? "whatsapp" : "sms";
  const no = msgBlocked(lead); if (no) return { status: 409, body: { ok: false, error: no } };
  // Règle fondateur 15/12 : jamais de message aux clients qui ont réservé (réservation non annulée).
  const p9 = normalizePhone(lead.telephone).slice(-9);
  const { data: resa } = await db.from("reservations").select("telephone").or("statut.is.null,statut.neq.Annulée").limit(5000);
  if ((resa || []).some(r => normalizePhone(r.telephone).endsWith(p9))) return { status: 409, body: { ok: false, error: "Ce client a réservé : pas de message type." } };
  const now = new Date();
  const h = Number(now.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false }));
  const wd = now.toLocaleDateString("en-GB", { timeZone: "Europe/Paris", weekday: "short" });
  if (wd === "Sun" || h < MSG_TYPE_LIMITS.fromHour || h >= MSG_TYPE_LIMITS.toHour) return { status: 409, body: { ok: false, error: `Messages types : du lundi au samedi, de ${MSG_TYPE_LIMITS.fromHour} h à ${MSG_TYPE_LIMITS.toHour} h.` } };
  const st = await messageTypeState(db, lead, member.id);
  if (!st.called) return { status: 409, body: { ok: false, error: "Enregistrez d'abord le compte rendu de l'appel, puis envoyez le message." } };
  if (st.sent_at) return { status: 409, body: { ok: false, error: `Un message type a déjà été envoyé à ce client le ${new Date(st.sent_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} : un seul tous les ${MSG_TYPE_LIMITS.perLeadDays} jours.` } };
  const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("action", "message_type").gte("at", parisDayStart().toISOString());
  if ((count || 0) >= MSG_TYPE_LIMITS.perMemberDay) return { status: 429, body: { ok: false, error: `Limite de ${MSG_TYPE_LIMITS.perMemberDay} messages types par jour atteinte.` } };
  if (channel === "whatsapp" && !st.whatsapp) return { status: 409, body: { ok: false, error: "Le client n'a pas écrit sur WhatsApp depuis plus de 24 h : envoyez le SMS." } };
  const text = MESSAGE_TYPES[key].text;
  await applyStoredSecrets();
  let pid: string | null = null;
  try {
    // SMS demandé par le fondateur (règle « messages types ») : passe le plafond général des SMS automatiques ; nos propres garde-fous ci-dessus s'appliquent.
    pid = channel === "whatsapp" ? await sendWhatsApp(lead.telephone, text) : await sendSms(lead.telephone, text, "transactional", { force: true });
  } catch (e) { return { status: 502, body: { ok: false, error: (e as Error).message || "Envoi impossible" } }; }
  const at = now.toISOString();
  const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
  const line = `[${stamp}] ${member.name} – 📩 ${channel === "whatsapp" ? "WhatsApp" : "SMS"} « ${MESSAGE_TYPES[key].label} » envoyé`;
  await db.from("crm_messages").insert({ lead_id: lead.id, direction: "outbound", channel, body: text, provider_message_id: pid, status: "sent", ai_generated: false });
  await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, last_contact_at: at, operateur: member.name, updated_at: at }).eq("id", lead.id);
  await logActivity(member.id, "message_type", Number(lead.id), { type: key, channel });
  return { status: 200, body: { ok: true, line, channel } };
}
