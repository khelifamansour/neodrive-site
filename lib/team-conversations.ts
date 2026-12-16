/** Espace équipe : fil de conversation complet d'un prospect (Hana, client, SMS, e-mails) en lecture seule, et alertes « nouveau depuis votre dernière visite ». Serveur uniquement. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePhone } from "./crm-agent";

export type ThreadItem = { at: string; channel: "whatsapp" | "sms" | "email" | "telephone" | "autre"; from: "client" | "hana" | "neodrive" | "equipe" | "info"; who: string; body: string; status?: string };
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const CH = (c: unknown): ThreadItem["channel"] => (["whatsapp", "sms", "email", "telephone"] as const).find(x => x === c) || "autre";
const SKIP_FR: Record<string, string> = { "message de clôture": "message de clôture du client" };
export const RECENT_DAYS = 14;

/** Numéros sous lesquels la fiche peut apparaître dans les tables WhatsApp / SMS. */
export function phoneKeys(tel: unknown): string[] {
  const n = normalizePhone(tel); if (!n) return [];
  const out = new Set([n, `+${n}`]);
  if (n.startsWith("33") && n.length === 11) out.add(`0${n.slice(2)}`);
  return [...out];
}

/** Fil complet d'une fiche, trié du plus ancien au plus récent (les 300 derniers éléments). */
export async function leadThread(db: SupabaseClient, lead: Row): Promise<{ items: ThreadItem[]; resume: string; mode: string }> {
  const keys = phoneKeys(lead.telephone);
  const [crm, hana, relances, sms, conv] = await Promise.all([
    db.from("crm_messages").select("direction,channel,body,status,ai_generated,created_at,sent_by,template").eq("lead_id", lead.id).neq("direction", "draft").order("created_at", { ascending: false }).limit(200),
    keys.length ? db.from("whatsapp_ai_processed").select("user_text,assistant_text,status,skip_reason,created_at").in("phone", keys).order("created_at", { ascending: false }).limit(200) : Promise.resolve({ data: [] as Row[] }),
    keys.length ? db.from("hana_relances").select("step,kind,template,sent_at").in("phone", keys).order("sent_at", { ascending: false }).limit(30) : Promise.resolve({ data: [] as Row[] }),
    keys.length ? db.from("sms_log").select("preview,sent_at").in("phone", keys).order("sent_at", { ascending: false }).limit(50) : Promise.resolve({ data: [] as Row[] }),
    keys.length ? db.from("hana_conversations").select("mode,resume,handed_over_at,handover_reason").in("phone", keys).limit(1) : Promise.resolve({ data: [] as Row[] }),
  ]);
  const items: ThreadItem[] = [];
  const hanaRows = (hana.data || []) as Row[];
  const near = (a: string, b: string, s: number) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) < s * 1000;
  const same = (a: unknown, b: unknown) => String(a || "").trim().slice(0, 200) === String(b || "").trim().slice(0, 200);

  for (const m of (crm.data || []) as Row[]) {
    const channel = CH(m.channel); const inbound = m.direction === "inbound";
    // Le message entrant WhatsApp est aussi archivé par Hana : on ne le garde qu'une fois.
    if (inbound && channel === "whatsapp" && hanaRows.some(h => same(h.user_text, m.body) && near(h.created_at, m.created_at, 600))) continue;
    // Message envoyé par un membre depuis « ✉️ Contacter » (lib/crm-contact.ts) : qui et quel modèle.
    if (!inbound && m.sent_by) { items.push({ at: m.created_at, channel, from: "equipe", who: `${m.sent_by} (équipe)${m.template ? ` · « ${m.template} »` : ""}${m.status === "opened" ? " · ouvert dans WhatsApp" : ""}`, body: String(m.body || ""), status: m.status === "failed" ? "échec d'envoi" : undefined }); continue; }
    const from: ThreadItem["from"] = inbound ? (channel === "telephone" ? "info" : "client") : m.ai_generated ? "hana" : channel === "whatsapp" ? "equipe" : "neodrive";
    const who = inbound && channel === "email" ? "Client (réponse par mail)" : inbound ? (channel === "telephone" ? "Appel (compte rendu automatique)" : "Client") : m.ai_generated ? "Hana (IA)" : channel === "whatsapp" ? "Équipe NeoDrive" : `NeoDrive (${channel === "sms" ? "SMS automatique" : channel === "email" ? "e-mail automatique" : "envoi"})`;
    items.push({ at: m.created_at, channel, from, who, body: String(m.body || ""), status: m.status === "failed" ? "échec d'envoi" : undefined });
  }
  for (const h of hanaRows) {
    // Message écrit par un membre (« 💬 Conversation WhatsApp ») : déjà affiché depuis crm_messages, avec son prénom.
    if (!h.user_text && /^envoi équipe/.test(String(h.skip_reason || ""))) continue;
    if (h.user_text) items.push({ at: h.created_at, channel: "whatsapp", from: "client", who: "Client", body: String(h.user_text) });
    if (h.assistant_text) items.push({ at: new Date(new Date(h.created_at).getTime() + 1000).toISOString(), channel: "whatsapp", from: "hana", who: "Hana (IA)", body: String(h.assistant_text), status: h.status === "sent" ? undefined : h.status === "failed" ? "échec d'envoi" : h.status });
    else if (h.status !== "sent") items.push({ at: new Date(new Date(h.created_at).getTime() + 1000).toISOString(), channel: "whatsapp", from: "info", who: "Hana", body: h.status === "skipped" ? `Pas de réponse de Hana${h.skip_reason ? ` (${SKIP_FR[h.skip_reason] || h.skip_reason})` : ""}` : `Réponse de Hana non envoyée${h.status ? ` (${h.status})` : ""}` });
  }
  for (const r of (relances.data || []) as Row[]) items.push({ at: r.sent_at, channel: "whatsapp", from: "hana", who: "Hana (relance automatique)", body: `Relance n° ${r.step ?? "?"}${r.kind ? ` – ${r.kind}` : ""}${r.template ? ` (modèle « ${r.template} »)` : ""}. Le texte exact n'est pas archivé.` });
  // SMS du journal d'envoi absents de crm_messages (aperçu tronqué).
  const crmSms = ((crm.data || []) as Row[]).filter(m => m.channel === "sms");
  for (const s of (sms.data || []) as Row[]) if (!crmSms.some(m => near(m.created_at, s.sent_at, 300))) items.push({ at: s.sent_at, channel: "sms", from: "neodrive", who: "NeoDrive (SMS automatique)", body: `${String(s.preview || "")}…` });

  items.sort((a, b) => a.at.localeCompare(b.at));
  const c = ((conv.data || []) as Row[])[0];
  return { items: items.slice(-300), resume: String(c?.resume || "").slice(0, 1500), mode: c?.handed_over_at ? `Conversation reprise par un humain${c.handover_reason ? ` (${c.handover_reason})` : ""}` : String(c?.mode || "") };
}

export type LeadAlert = { id: number; client: number; hana: number; last_at: string; last_from: "client" | "hana"; preview: string };

/** Fiches (parmi celles données) avec un message client ou un échange Hana plus récent que la dernière consultation du membre. Fenêtre : RECENT_DAYS jours. */
export async function leadAlerts(db: SupabaseClient, memberId: number, leads: Row[]): Promise<LeadAlert[]> {
  if (!leads.length) return [];
  const since = new Date(Date.now() - RECENT_DAYS * 86400e3).toISOString();
  const ids = leads.map(l => Number(l.id));
  const byKey = new Map<string, number>();
  for (const l of leads) for (const k of phoneKeys(l.telephone)) byKey.set(k, Number(l.id));
  const keys = [...byKey.keys()];
  const chunks = <T,>(a: T[], n = 150) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  const [seenR, crmR, hanaR, relR] = await Promise.all([
    db.from("team_lead_seen").select("lead_id,seen_at").eq("member_id", memberId).limit(5000),
    Promise.all(chunks(ids, 200).map(k => db.from("crm_messages").select("lead_id,body,created_at,ai_generated,direction,channel").in("lead_id", k).gte("created_at", since).or("direction.eq.inbound,ai_generated.eq.true").limit(2000))),
    Promise.all(chunks(keys).map(k => db.from("whatsapp_ai_processed").select("phone,user_text,assistant_text,created_at,skip_reason").in("phone", k).gte("created_at", since).limit(2000))),
    Promise.all(chunks(keys).map(k => db.from("hana_relances").select("phone,sent_at").in("phone", k).gte("sent_at", since).limit(500))),
  ]);
  const seen = new Map(((seenR.data || []) as Row[]).map(s => [Number(s.lead_id), new Date(s.seen_at).getTime()]));
  const acc = new Map<number, LeadAlert>();
  const add = (id: number | undefined, at: string, from: "client" | "hana", body: string) => {
    if (!id || new Date(at).getTime() <= (seen.get(id) || 0)) return;
    const a = acc.get(id) || { id, client: 0, hana: 0, last_at: at, last_from: from, preview: "" };
    a[from]++;
    if (at >= a.last_at || !a.preview) { a.last_at = at; a.last_from = from; a.preview = body.replace(/\s+/g, " ").slice(0, 140); }
    acc.set(id, a);
  };
  const archived = new Set<string>();
  for (const r of hanaR.flatMap(x => (x.data || []) as Row[])) {
    const id = byKey.get(r.phone);
    if (r.user_text) { add(id, r.created_at, "client", String(r.user_text)); archived.add(`${id}|${String(r.user_text).trim().slice(0, 200)}`); }
    if (r.assistant_text && !/^envoi équipe/.test(String(r.skip_reason || ""))) add(id, new Date(new Date(r.created_at).getTime() + 1000).toISOString(), "hana", String(r.assistant_text));
  }
  for (const m of crmR.flatMap(x => (x.data || []) as Row[])) {
    if (m.direction === "inbound" && (m.channel === "telephone" || archived.has(`${m.lead_id}|${String(m.body || "").trim().slice(0, 200)}`))) continue;
    add(Number(m.lead_id), m.created_at, m.direction === "inbound" ? "client" : "hana", String(m.body || ""));
  }
  for (const r of relR.flatMap(x => (x.data || []) as Row[])) add(byKey.get(r.phone), r.sent_at, "hana", "Relance automatique de Hana");
  return [...acc.values()].sort((a, b) => (b.client > 0 ? 1 : 0) - (a.client > 0 ? 1 : 0) || b.last_at.localeCompare(a.last_at));
}

/** Enregistre que le membre a consulté la conversation (ou toutes les fiches données). */
export async function markSeen(db: SupabaseClient, memberId: number, leadIds: number[]) {
  if (!leadIds.length) return;
  const at = new Date().toISOString();
  await db.from("team_lead_seen").upsert(leadIds.map(lead_id => ({ member_id: memberId, lead_id, seen_at: at })), { onConflict: "member_id,lead_id" });
}
