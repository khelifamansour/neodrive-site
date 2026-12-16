/**
 * « ✉️ Contacter » (espace équipe) : état des canaux d'un client et envoi d'un message type (lib/crm-templates.ts).
 * Serveur uniquement, appelé par app/api/equipe/route.ts (actions contact_templates, contact_send, et agenda_save avec confirm_sms).
 * Le texte vient TOUJOURS d'un modèle (id) rempli ici : jamais de texte envoyé par l'écran.
 * Garde-fous : client désinscrit, numéro NeoDrive (06 76 19 22 34), SMS seulement vers un portable, 8 h – 20 h (Paris, pas le dimanche),
 * 40 mails et 30 SMS par membre et par jour, 1 mail et 1 SMS par client sur 24 h, réserve Brevo de 50 e-mails.
 * Pas de copie au fondateur : tout est noté (crm_messages, historique de la fiche, team_activity « contact_send »).
 * Test local : CONTACT_DRY_RUN=1 → rien n'est envoyé, le reste (contrôles, journal) se fait normalement ; CONTACT_TEST_ANYTIME=1 lève la plage horaire des SMS.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "crypto";
import { normalizePhone } from "./crm-agent";
import { emailCreditsLeft, isEmailQuotaError, sendEmail, sendSms, unsubscribeUrl } from "./brevo";
import { applyStoredSecrets } from "./integrations";
import { INBOUND_DOMAIN } from "./compta-server";
import { parisDayStart } from "./team-day";
import { logActivity } from "./team";
import { CHANNEL_EMOJI, CHANNEL_LABEL, CONTACT_LIMITS, clientFirstName, NEODRIVE_PHONE, contactTemplate, renderTemplate, type ContactChannel } from "./crm-templates";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Member = { id: number; name: string; phone?: string | null; ringover_number?: string | null; can_see_numbers?: boolean | null; is_test?: boolean | null; view_as?: number | null };
type Res = { status: number; body: Row };

const validEmail = (e: unknown) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || "").trim()) && !/leboncoin/i.test(String(e));
const isMobile = (p: string) => /^33[67]\d{8}$/.test(p);
const fr = (p: string) => { const d = normalizePhone(p); return /^33\d{9}$/.test(d) ? `0${d.slice(2)}`.replace(/(\d{2})(?=\d)/g, "$1 ") : ""; };
const first = (n: unknown) => String(n || "").trim().split(/\s+/)[0] || "";
const dry = () => process.env.CONTACT_DRY_RUN === "1";
const pDay = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
const stampOf = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

/** Numéro à rappeler donné au client : ligne pro du membre (Ringover), sinon son numéro, sinon celui de NeoDrive. */
export const callbackPhone = (m: Member) => fr(String(m.ringover_number || "")) || fr(String(m.phone || "")) || NEODRIVE_PHONE;

/* ------------------------------------------------------------------ réponses des clients aux mails */
const replySecret = () => process.env.CRON_SECRET || "";
const replySig = (leadId: number) => createHmac("sha256", replySecret()).update(`crm-reply:${leadId}`).digest("hex").slice(0, 10);
/** Adresse de réponse d'un mail envoyé depuis l'espace équipe : client-<id>-<signature>@domaine inbound Brevo. */
export function replyAddress(leadId: number) { return replySecret() ? `client-${leadId}-${replySig(leadId)}@${INBOUND_DOMAIN()}` : null; }
/** Fiche visée par une adresse client-<id>-<sig>@… (signature vérifiée), sinon null. */
export function replyLeadId(address: string): number | null {
  const m = String(address || "").toLowerCase().match(/client-(\d{1,12})-([a-f0-9]{10})@/); if (!m || !replySecret()) return null;
  const id = Number(m[1]); const a = Buffer.from(m[2]), b = Buffer.from(replySig(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

/* ------------------------------------------------------------------ état des canaux */
type ChState = { ok: boolean; why: string };
function channelState(lead: Row, member: Member): Record<ContactChannel, ChState> & { email_hint: string } {
  const tel = normalizePhone(lead.telephone);
  const out = (why: string): ChState => ({ ok: !why, why });
  const common = lead.opted_out_at ? "Ce client a demandé à ne plus recevoir de messages." : "";
  const phoneNo = common || (!tel ? "Pas de numéro sur la fiche." : tel.endsWith("676192234") ? "Numéro NeoDrive : pas de message." : lead.phase === "Mauvais numéro" ? "Numéro signalé comme mauvais." : "");
  const em = String(lead.email || "").trim();
  return {
    mail: out(common || (!em ? "Pas d'e-mail sur la fiche." : !validEmail(em) ? "E-mail non valable (adresse Leboncoin ou incomplète)." : "")),
    sms: out(phoneNo || (!isMobile(tel) ? "Ce n'est pas un numéro de portable : SMS impossible." : "")),
    whatsapp: out(phoneNo || (tel.startsWith("33") && !isMobile(tel) ? "Ce n'est pas un numéro de portable : WhatsApp impossible." : member.can_see_numbers === false ? "Votre compte ne montre pas les numéros : WhatsApp indisponible." : "")),
    email_hint: em ? `${em.slice(0, 1)}•••@${em.split("@")[1] || ""}` : "",
  };
}

/** Prochain rendez-vous / rappel du client (pour pré-remplir la confirmation). */
async function nextRdv(db: SupabaseClient, lead: Row, memberId: number) {
  const { data } = await db.from("team_agenda").select("starts_at").eq("lead_id", lead.id).eq("member_id", memberId).is("done_at", null).gte("starts_at", new Date().toISOString()).order("starts_at", { ascending: true }).limit(1);
  if (data?.[0]?.starts_at) return String(data[0].starts_at);
  return lead.next_followup_at && new Date(lead.next_followup_at).getTime() > Date.now() ? String(lead.next_followup_at) : null;
}

/** Envois récents (7 jours) à ce client, tous membres confondus, et compteurs du membre pour aujourd'hui. */
async function history(db: SupabaseClient, leadId: number, memberId: number) {
  const [{ data: lead }, { data: mine }] = await Promise.all([
    db.from("team_activity").select("member_id,action,at,detail").eq("lead_id", leadId).in("action", ["contact_send", "message_type"]).gte("at", new Date(Date.now() - 7 * 86400e3).toISOString()).order("at", { ascending: false }).limit(50),
    db.from("team_activity").select("detail").eq("member_id", memberId).eq("action", "contact_send").gte("at", parisDayStart().toISOString()).limit(500),
  ]);
  const ch = (a: Row) => String((a.detail as Row | null)?.channel || "");
  return { rows: (lead || []) as Row[], ch, today: { mail: (mine || []).filter(a => ch(a) === "mail").length, sms: (mine || []).filter(a => ch(a) === "sms").length } };
}

export async function contactState(db: SupabaseClient, member: Member, lead: Row) {
  const st = channelState(lead, member);
  const [rdv, h, names] = await Promise.all([nextRdv(db, lead, member.id), history(db, Number(lead.id), member.id), db.from("team_members").select("id,name")]);
  const nm = new Map(((names.data || []) as Row[]).map(m => [Number(m.id), first(m.name)]));
  const sent = h.rows.filter(a => a.action === "contact_send").map(a => ({ at: a.at, channel: h.ch(a), label: String((a.detail as Row | null)?.label || ""), who: nm.get(Number(a.member_id)) || "" }));
  return {
    client: clientFirstName(lead.nom), conseiller: first(member.name), tel: callbackPhone(member), next_rdv: rdv,
    channels: { mail: st.mail, sms: st.sms, whatsapp: st.whatsapp }, email_hint: st.email_hint, sent,
    today: h.today, limits: CONTACT_LIMITS, dry_run: dry(), simulated: Boolean(member.is_test) && !dry(),
  };
}

/* ------------------------------------------------------------------ envoi */
export async function contactSend(db: SupabaseClient, member: Member, lead: Row, b: Row): Promise<Res> {
  const t = contactTemplate(b.template); if (!t) return { status: 400, body: { ok: false, error: "Choisissez un message." } };
  const channel = (["mail", "sms", "whatsapp"] as const).find(c => c === b.channel); if (!channel || !t.channels.includes(channel)) return { status: 400, body: { ok: false, error: "Ce message n'existe pas pour ce canal." } };
  const st = channelState(lead, member)[channel]; if (!st.ok) return { status: 409, body: { ok: false, error: st.why } };
  let when: string | null = null;
  if (t.needsDate) {
    const d = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(b.at || "")) ? new Date(String(b.at)) : null;
    if (!d || isNaN(d.getTime())) return { status: 400, body: { ok: false, error: "Indiquez la date et l'heure du rendez-vous." } };
    if (d.getTime() < Date.now() - 5 * 60e3) return { status: 400, body: { ok: false, error: "Ce rendez-vous est déjà passé : choisissez une date à venir." } };
    if (d.getTime() > Date.now() + 90 * 86400e3) return { status: 400, body: { ok: false, error: "Rendez-vous trop lointain (3 mois au plus)." } };
    when = d.toISOString();
  }
  const now = new Date();
  if (channel === "sms" && process.env.CONTACT_TEST_ANYTIME !== "1") {
    const h = Number(now.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false }));
    const wd = now.toLocaleDateString("en-GB", { timeZone: "Europe/Paris", weekday: "short" });
    if (wd === "Sun" || h < 8 || h >= 20) return { status: 409, body: { ok: false, error: "Les SMS partent du lundi au samedi, de 8 h à 20 h. Envoyez-le demain matin, ou par mail." } };
  }
  // Limites : 1 mail et 1 SMS par client sur 24 h (tous membres), 40 mails / 30 SMS par membre et par jour.
  if (channel !== "whatsapp") {
    const h = await history(db, Number(lead.id), member.id);
    const since = Date.now() - CONTACT_LIMITS.perLeadHours * 3600e3;
    const last = h.rows.find(a => h.ch(a) === channel && new Date(a.at).getTime() >= since);
    if (last) return { status: 429, body: { ok: false, error: `Ce client a déjà reçu un ${channel === "mail" ? "mail" : "SMS"} de NeoDrive ${pDay(new Date(last.at)) === pDay(now) ? "aujourd'hui" : "hier"} à ${new Date(last.at).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" })}. Un seul par 24 h : appelez-le plutôt.` } };
    const max = channel === "mail" ? CONTACT_LIMITS.mailPerDay : CONTACT_LIMITS.smsPerDay;
    if (h.today[channel] >= max) return { status: 429, body: { ok: false, error: `Vous avez déjà envoyé ${max} ${channel === "mail" ? "mails" : "SMS"} aujourd'hui : c'est le maximum par jour. Reprenez demain.` } };
  }
  const r = renderTemplate(t, channel, { client: clientFirstName(lead.nom), conseiller: first(member.name), tel: callbackPhone(member), when }, unsubscribeUrl(Number(lead.id)));
  if (!r) return { status: 400, body: { ok: false, error: "Indiquez la date et l'heure du rendez-vous." } };
  // Compte de test du fondateur (« vue Adam ») : aperçu seulement, rien n'est envoyé ni noté dans la fiche du vrai client.
  if (member.is_test && !dry()) return { status: 200, body: { ok: true, line: "", channel, url: null, simulated: true, preview: { subject: r.subject, text: r.text } } };
  let pid: string | null = null; let url: string | null = null;
  if (channel === "whatsapp") url = `https://wa.me/${normalizePhone(lead.telephone)}?text=${encodeURIComponent(r.text)}`;
  else if (dry()) pid = "dry-run";
  else {
    await applyStoredSecrets();
    try {
      if (channel === "mail") {
        const left = await emailCreditsLeft();
        if (left !== null && left < CONTACT_LIMITS.emailReserve) return { status: 503, body: { ok: false, error: "Plus assez de crédit d'envoi de mails aujourd'hui (réserve NeoDrive protégée). Envoyez un SMS ou réessayez demain." } };
        pid = await sendEmail(String(lead.email).trim(), String(lead.nom || "").trim(), r.subject, r.html, undefined, { label: `contact-${t.id}`, ...(replyAddress(Number(lead.id)) ? { replyTo: replyAddress(Number(lead.id))! } : {}) });
      } else {
        // SMS demandé par un membre, à partir d'un modèle validé : nos propres limites ci-dessus remplacent le plafond des SMS automatiques.
        pid = await sendSms(lead.telephone, r.text, "transactional", { force: true });
      }
    } catch (e) {
      const msg = isEmailQuotaError(e) ? "Plus assez de crédit d'envoi de mails aujourd'hui. Envoyez un SMS ou réessayez demain." : (e as Error).message || "Envoi impossible";
      return { status: 502, body: { ok: false, error: `Message non envoyé : ${msg}` } };
    }
  }
  const at = now.toISOString();
  const verb = channel === "whatsapp" ? "ouvert dans WhatsApp" : "envoyé";
  const line = `[${stampOf(now)}] ${member.name} – ${CHANNEL_EMOJI[channel]} ${CHANNEL_LABEL[channel]} « ${t.label} » ${verb}${when ? ` (rdv ${stampOf(new Date(when))})` : ""}`;
  await db.from("crm_messages").insert({ lead_id: lead.id, direction: "outbound", channel: channel === "mail" ? "email" : channel, body: channel === "mail" ? `${r.subject}\n\n${r.text}` : r.text, provider_message_id: pid, status: channel === "whatsapp" ? "opened" : "sent", ai_generated: false, sent_by: first(member.name), template: t.label });
  await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, last_contact_at: at, operateur: member.name, updated_at: at }).eq("id", lead.id);
  lead.historique = `${lead.historique ? lead.historique + "\n" : ""}${line}`;
  await logActivity(member.id, "contact_send", Number(lead.id), { channel, template: t.id, label: t.label, ...(when ? { at: when } : {}), ...(dry() ? { dry_run: true } : {}) });
  return { status: 200, body: { ok: true, line, channel, url, dry_run: dry() || undefined, preview: { subject: r.subject, text: r.text } } };
}
