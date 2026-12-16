/**
 * « 💬 Conversation WhatsApp (numéro NeoDrive) » dans l'espace équipe : le membre écrit au client depuis le CRM, le message part
 * du numéro officiel de NeoDrive (celui de l'agent IA, relais neodrive-wa-send) ; les réponses du client arrivent par l'agent
 * (whatsapp_ai_processed + /api/crm/wa-inbound) et s'affichent dans le fil. Le membre n'a pas besoin de WhatsApp.
 * Serveur uniquement, appelé par app/api/equipe/route.ts (actions wa_chat, wa_chat_send, wa_chat_resume, et l'ancienne « whatsapp »).
 *
 * Règles WhatsApp / fondateur :
 *  - Texte libre seulement dans les 24 h qui suivent le dernier message du client (règle Meta), contrôlé ici (lib/crm-wa-rules.ts : mots interdits,
 *    prix sous 3 990 €, 1 000 caractères au plus).
 *  - Hors 24 h (ou client qui n'a jamais écrit) : SEULEMENT un modèle Meta déjà approuvé et déjà utilisé par NeoDrive :
 *      · « neodrive_relance_prospect » (lib/prospect-relance.ts) si le client a déjà écrit sur WhatsApp ;
 *      · « neodrive_bienvenue_video » (lib/package-sender.ts, message de bienvenue des contacts Leboncoin) s'il vient de Leboncoin
 *        et ne l'a jamais reçu ;
 *      · sinon rien (on appelle). Statut vérifié chez Meta avant l'envoi : rien ne part s'il n'est pas APPROVED.
 *    1 message d'ouverture par client sur 7 jours, 30 par membre et par jour, lundi – samedi 9 h – 20 h (Paris),
 *    jamais à un client qui a une réservation pas encore livrée (statut ni « Livrée » ni « Annulée »).
 *  - Jamais : désinscrit (opted_out_at), liste noire WhatsApp, STOP écrit par le client, 06 76 19 22 34.
 *  - Quand un membre écrit, l'agent IA se tait pour ce client (hana_conversations.handed_over_at, comme le passage de relais de l'agent :
 *    silence de 24 h après le dernier message du membre) ; « 🤖 Rendre la main à l'agent IA » efface ce passage (comme /api/crm/hana-send resume).
 *  - Chaque envoi : crm_messages (sent_by = prénom du membre), historique de la fiche, team_activity « wa_chat ».
 * Test local : CONTACT_DRY_RUN=1 → rien n'est envoyé (ni appel à Meta), le reste se fait ; CONTACT_TEST_ANYTIME=1 lève la plage horaire.
 * Compte de test du fondateur (is_test) sans CONTACT_DRY_RUN : aperçu seulement, rien n'est envoyé ni noté.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePhone } from "./crm-agent";
import { applyStoredSecrets } from "./integrations";
import { PACKAGE_BODY, PACKAGE_TEMPLATE, PACKAGE_VIDEO, packageParams, relay, templateStatus } from "./package-sender";
import { RELANCE_BODY, RELANCE_TEMPLATE } from "./prospect-relance";
import { leadThread, phoneKeys, type ThreadItem } from "./team-conversations";
import { parisDayStart } from "./team-day";
import { logActivity } from "./team";
import { clientFirstName } from "./crm-templates";
import { waChatProblem, WA_CHAT_MAX } from "./crm-wa-rules";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Member = { id: number; name: string; is_test?: boolean | null };
type Res = { status: number; body: Row };

export const WA_CHAT_LIMITS = { templatePerLeadDays: 7, templatePerMemberDay: 30, fromHour: 9, toHour: 20, windowHours: 24 } as const;
const DAY = 86400e3;
const NEVER = "676192234";
const dry = () => process.env.CONTACT_DRY_RUN === "1";
const last9 = (p: unknown) => String(p || "").replace(/\D/g, "").slice(-9);
const first = (n: unknown) => String(n || "").trim().split(/\s+/)[0] || "";
const stampOf = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
const STOP = /(^\s*stop\b|\bstop\s*[.!]*\s*$|ne (plus|pas) me (contacter|recontacter|[ée]crire|d[ée]ranger|relancer)|ne me (contactez|recontactez|[ée]crivez|relancez) plus|d[ée]sinscri|d[ée]sabonn)/i;
/** Marque des envois de l'équipe dans le journal de l'agent IA (pour qu'il garde le fil sans les compter comme les siens). */
export const TEAM_MARK = "envoi équipe";

/* ------------------------------------------------------------------ modèle d'ouverture */
type Opening = { name: string; label: string; text: string; params: string[]; video?: string };
function openingFor(lead: Row, wroteOnWa: boolean): Opening | null {
  if (wroteOnWa) {
    const p = clientFirstName(lead.nom) || "à vous";
    return { name: RELANCE_TEMPLATE, label: "Message d'ouverture (relance)", text: RELANCE_BODY.replace("{{1}}", p), params: [p] };
  }
  if (/leboncoin/i.test(String(lead.source || ""))) {
    const p = packageParams(lead)[0];
    return { name: PACKAGE_TEMPLATE, label: "Message d'ouverture (bienvenue Leboncoin)", text: `🎬 [vidéo de présentation]\n${PACKAGE_BODY.replace("{{1}}", p)}`, params: [p], video: PACKAGE_VIDEO };
  }
  return null;
}
/** Statut Meta des modèles, gardé 10 minutes (lecture seule, aucun message envoyé). */
const tplCache = new Map<string, { at: number; status: string }>();
async function approved(name: string): Promise<string> {
  if (dry()) return "TEST";
  const c = tplCache.get(name); if (c && Date.now() - c.at < 10 * 60e3) return c.status;
  await applyStoredSecrets();
  const s = await templateStatus(name, false, []).then(t => String(t.status)).catch(() => "ERREUR");
  tplCache.set(name, { at: Date.now(), status: s });
  return s;
}

/* ------------------------------------------------------------------ état */
async function facts(db: SupabaseClient, lead: Row, memberId: number) {
  const tel = normalizePhone(lead.telephone); const keys = phoneKeys(lead.telephone); const k9 = last9(tel);
  const since7 = new Date(Date.now() - WA_CHAT_LIMITS.templatePerLeadDays * DAY).toISOString();
  const [ins, crmIn, conv, black, resas, tpls, today] = await Promise.all([
    keys.length ? db.from("whatsapp_ai_processed").select("user_text,created_at").in("phone", keys).not("user_text", "is", null).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] as Row[] }),
    db.from("crm_messages").select("body,created_at").eq("lead_id", lead.id).eq("direction", "inbound").eq("channel", "whatsapp").order("created_at", { ascending: false }).limit(5),
    tel ? db.from("hana_conversations").select("phone,handed_over_at,handover_reason").in("phone", [tel, `+${tel}`]).limit(1) : Promise.resolve({ data: [] as Row[] }),
    k9 ? db.from("whatsapp_blacklist").select("phone").ilike("phone", `*${k9}`).limit(5) : Promise.resolve({ data: [] as Row[] }),
    // Réservations pas encore livrées (table courte, numéros parfois saisis avec des espaces : comparaison sur les 9 derniers chiffres).
    db.from("reservations").select("id,statut,telephone,lead_id").or("statut.is.null,statut.not.in.(Livrée,Annulée)").limit(2000),
    db.from("crm_messages").select("created_at,template").eq("lead_id", lead.id).eq("direction", "outbound").eq("channel", "whatsapp").not("template", "is", null).gte("created_at", since7).order("created_at", { ascending: false }).limit(5),
    db.from("team_activity").select("detail").eq("member_id", memberId).eq("action", "wa_chat").gte("at", parisDayStart().toISOString()).limit(500),
  ]);
  const inRows = [...((ins.data || []) as Row[]).map(r => ({ at: String(r.created_at), text: String(r.user_text || "") })), ...((crmIn.data || []) as Row[]).map(r => ({ at: String(r.created_at), text: String(r.body || "") }))];
  const lastIn = [lead.last_inbound_at ? String(lead.last_inbound_at) : "", ...inRows.map(r => r.at)].filter(Boolean).sort().pop() || null;
  const wroteOnWa = inRows.length > 0 || Boolean(lead.last_inbound_at);
  const c = ((conv.data || []) as Row[])[0] || null;
  const hist = (Array.isArray(lead.history) ? lead.history : []) as Row[];
  // Autres messages d'ouverture (modèles) des 7 derniers jours : package, envoi groupé, relance, ou envoi d'un membre.
  const autoTpl = hist.filter(h => ["package", "wa_batch", "wa_chat"].includes(String(h?.type)) && h?.template && h?.channel !== "none" && h?.sent_at && new Date(h.sent_at).getTime() > Date.now() - WA_CHAT_LIMITS.templatePerLeadDays * DAY).map(h => String(h.sent_at))
    .concat(hist.filter(h => h?.type === "relance_prospect" && h?.mode !== "libre" && h?.channel === "whatsapp" && h?.sent_at && new Date(h.sent_at).getTime() > Date.now() - WA_CHAT_LIMITS.templatePerLeadDays * DAY).map(h => String(h.sent_at)));
  const lastTpl = [...((tpls.data || []) as Row[]).map(r => String(r.created_at)), ...autoTpl].sort().pop() || null;
  const hadPackage = hist.some(h => (h?.type === "package" && h?.template && h?.channel !== "none" && h?.channel !== "whatsapp_inbound") || (h?.type === "wa_chat" && h?.template === PACKAGE_TEMPLATE));
  const openResa = ((resas.data || []) as Row[]).filter(r => (Number(r.lead_id) === Number(lead.id) || (k9 && last9(r.telephone) === k9)) && !["Livrée", "Annulée"].includes(String(r.statut || "")));
  const templatesToday = ((today.data || []) as Row[]).filter(a => (a.detail as Row | null)?.kind === "template").length;
  return { tel, keys, lastIn, wroteOnWa, conv: c, blacklisted: ((black.data || []) as Row[]).some(b => last9(b.phone) === k9), openResa, lastTpl, hadPackage, templatesToday, stopAsked: inRows.some(r => STOP.test(r.text)) };
}
type Facts = Awaited<ReturnType<typeof facts>>;

function hoursOk(now = new Date()) {
  if (process.env.CONTACT_TEST_ANYTIME === "1") return true;
  const h = Number(now.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false }));
  const wd = now.toLocaleDateString("en-GB", { timeZone: "Europe/Paris", weekday: "short" });
  return wd !== "Sun" && h >= WA_CHAT_LIMITS.fromHour && h < WA_CHAT_LIMITS.toHour;
}

/** Ce que le membre peut faire maintenant : texte libre, message d'ouverture, ou rien (et pourquoi). */
async function rules(db: SupabaseClient, lead: Row, member: Member, f: Facts) {
  const now = Date.now();
  const block = lead.opted_out_at ? "Ce client a demandé à ne plus recevoir de messages." : !f.tel ? "Pas de numéro sur la fiche." : last9(f.tel) === NEVER ? "Numéro NeoDrive : pas de message." : f.blacklisted ? "Ce numéro est sur la liste noire WhatsApp : pas de message." : f.stopAsked ? "Ce client a écrit STOP (ou ne plus être contacté) : pas de message." : lead.phase === "Mauvais numéro" ? "Numéro signalé comme mauvais." : !/^33[67]\d{8}$/.test(f.tel) && f.tel.startsWith("33") ? "Ce n'est pas un numéro de portable : WhatsApp impossible." : "";
  const open = Boolean(f.lastIn) && now - new Date(f.lastIn!).getTime() < WA_CHAT_LIMITS.windowHours * 3600e3;
  const until = open ? new Date(new Date(f.lastIn!).getTime() + WA_CHAT_LIMITS.windowHours * 3600e3).toISOString() : null;
  let tpl: (Opening & { ok: boolean; why: string }) | null = null;
  if (!block && !open) {
    const o = openingFor(lead, f.wroteOnWa);
    if (!o) tpl = { name: "", label: "", text: "", params: [], ok: false, why: f.wroteOnWa ? "" : "Ce client n'a jamais écrit sur WhatsApp et ne vient pas de Leboncoin : aucun message d'ouverture validé pour lui. Appelez-le." };
    else {
      const why = f.openResa.length ? "Ce client a une réservation pas encore livrée : pas de message d'ouverture (règle du fondateur). Appelez-le." :
        o.name === PACKAGE_TEMPLATE && f.hadPackage ? "Ce client a déjà reçu le message de bienvenue WhatsApp et n'a pas répondu : appelez-le plutôt." :
        f.lastTpl ? `Un message d'ouverture lui a déjà été envoyé le ${stampOf(new Date(f.lastTpl))} : un seul par ${WA_CHAT_LIMITS.templatePerLeadDays} jours. Appelez-le plutôt.` :
        f.templatesToday >= WA_CHAT_LIMITS.templatePerMemberDay ? `Vous avez déjà envoyé ${WA_CHAT_LIMITS.templatePerMemberDay} messages d'ouverture aujourd'hui : c'est le maximum. Reprenez demain.` :
        !hoursOk() ? `Le message d'ouverture part du lundi au samedi, de ${WA_CHAT_LIMITS.fromHour} h à ${WA_CHAT_LIMITS.toHour} h (heure de Paris).` : "";
      let status = ""; if (!why) status = await approved(o.name);
      tpl = { ...o, ok: !why && (status === "APPROVED" || status === "TEST"), why: why || (status === "APPROVED" || status === "TEST" ? "" : `Le modèle « ${o.name} » n'est pas validé par WhatsApp en ce moment (${status}) : appelez le client.`) };
    }
  }
  const paused = Boolean(f.conv?.handed_over_at) && now - new Date(f.conv!.handed_over_at).getTime() < 24 * 3600e3;
  const by = /^équipe : (\S+)/.exec(String(f.conv?.handover_reason || ""))?.[1] || "";
  return { block, open, until, last_in: f.lastIn, tpl, hana: { paused, since: paused ? f.conv!.handed_over_at : null, until: paused ? new Date(new Date(f.conv!.handed_over_at).getTime() + 24 * 3600e3).toISOString() : null, by, reason: paused ? String(f.conv?.handover_reason || "") : "" }, simulated: Boolean(member.is_test) && !dry(), dry_run: dry(), max: WA_CHAT_MAX, pro: /revendeur/i.test(String(lead.source || "")) };
}

/** Fil WhatsApp (client / agent IA / équipe / envois automatiques), du plus ancien au plus récent. */
function waItems(items: ThreadItem[]) { return items.filter(i => i.channel === "whatsapp" || (i.from === "info" && i.channel !== "telephone")).slice(-200); }

export async function waChatState(db: SupabaseClient, member: Member, lead: Row) {
  const [f, th] = await Promise.all([facts(db, lead, member.id), leadThread(db, lead)]);
  const r = await rules(db, lead, member, f);
  return { ...r, tpl: r.tpl ? { name: r.tpl.name, label: r.tpl.label, text: r.tpl.text, ok: r.tpl.ok, why: r.tpl.why } : null, items: waItems(th.items), resume: th.resume };
}

/** Passage de relais : l'agent IA se tait pour ce client (même colonne que son propre passage de relais à l'équipe). */
async function pauseAgent(db: SupabaseClient, f: Facts, lead: Row, member: Member, at: string) {
  const reason = `équipe : ${first(member.name)} écrit au client depuis l'espace équipe`;
  if (f.conv) { await db.from("hana_conversations").update({ handed_over_at: at, handover_reason: reason, updated_at: at }).eq("phone", f.conv.phone); return; }
  await db.from("hana_conversations").insert({ phone: f.tel, lead_id: Number(lead.id), mode: "prospect", qualif: {}, bot_streak: 0, handed_over_at: at, handover_reason: reason, created_at: at, updated_at: at });
}

/* ------------------------------------------------------------------ envoi */
export async function waChatSend(db: SupabaseClient, member: Member, lead: Row, b: Row): Promise<Res> {
  const kind = b.kind === "template" ? "template" : "text";
  const f = await facts(db, lead, member.id);
  const r = await rules(db, lead, member, f);
  if (r.block) return { status: 409, body: { ok: false, error: r.block } };
  let text = ""; let tpl: Opening | null = null;
  if (kind === "text") {
    if (!r.open) return { status: 409, body: { ok: false, error: "Le client n'a pas écrit depuis 24 h : vous pouvez seulement lui envoyer le message d'ouverture. Dès qu'il répond, vous pourrez écrire librement." } };
    text = String(b.text ?? "").replace(/\r\n/g, "\n").replace(/[<>]/g, "").trim();
    const bad = waChatProblem(text, r.pro); if (bad) return { status: 400, body: { ok: false, error: bad } };
  } else {
    if (r.open) return { status: 409, body: { ok: false, error: "Le client vous a écrit il y a moins de 24 h : répondez-lui directement avec votre message." } };
    if (!r.tpl?.ok) return { status: 409, body: { ok: false, error: r.tpl?.why || "Pas de message d'ouverture possible pour ce client : appelez-le." } };
    tpl = r.tpl; text = r.tpl.text;
  }
  if (r.simulated) return { status: 200, body: { ok: true, simulated: true, line: "", preview: text } };

  let pid: string | null = null;
  if (dry()) pid = `dry-run-${Date.now()}`;
  else {
    await applyStoredSecrets();
    try {
      const res = tpl
        ? await relay("send-template", { to: f.tel, name: tpl.name, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params: tpl.params, ...(tpl.video ? { headerVideo: tpl.video } : {}) })
        : await relay("send-text", { to: f.tel, text });
      if (!res.ok) {
        const code = Number(res.j?.error?.code || 0);
        const msg = code === 131047 ? "La fenêtre de 24 h vient de se fermer : envoyez le message d'ouverture." : code === 131026 ? "Ce numéro n'a pas WhatsApp : appelez le client ou envoyez un SMS." : `${res.j?.error?.message || res.j?.error || "refusé par WhatsApp"}${code ? ` (code ${code})` : ""}`;
        return { status: 502, body: { ok: false, error: `Message non envoyé : ${msg}` } };
      }
      pid = res.j?.messages?.[0]?.id || null;
    } catch (e) { return { status: 502, body: { ok: false, error: `Message non envoyé : ${(e as Error).message || "erreur"}` } }; }
  }

  const now = new Date(); const at = now.toISOString();
  const who = first(member.name);
  await db.from("crm_messages").insert({ lead_id: lead.id, direction: "outbound", channel: "whatsapp", body: text, provider_message_id: pid, status: "sent", ai_generated: false, sent_by: who, template: tpl ? tpl.label : null });
  // Texte libre : aussi dans le journal de l'agent IA, pour qu'il garde le fil s'il reprend la main (comme /api/crm/hana-send).
  if (!tpl) await db.from("whatsapp_ai_processed").insert({ message_id: `out-${pid || `equipe-${Date.now()}`}`, phone: f.tel, status: "sent", user_text: null, assistant_text: text, skip_reason: `${TEAM_MARK} : ${who}` });
  await pauseAgent(db, f, lead, member, at);
  const line = `[${stampOf(now)}] ${member.name} – 💬 WhatsApp (numéro NeoDrive)${tpl ? ` : ${tpl.label.charAt(0).toLowerCase()}${tpl.label.slice(1)} envoyé` : ` : « ${text.replace(/\s+/g, " ").slice(0, 300)}${text.length > 300 ? "…" : ""} »`}`;
  const hist = (Array.isArray(lead.history) ? lead.history : []) as Row[];
  await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, last_contact_at: at, operateur: member.name, updated_at: at, ...(tpl ? { history: [...hist, { type: "wa_chat", channel: "whatsapp", template: tpl.name, by: who, sent_at: at, message_id: pid }].slice(-60), derniere_relance: at } : {}) }).eq("id", lead.id);
  await logActivity(member.id, "wa_chat", Number(lead.id), { kind: tpl ? "template" : "text", ...(tpl ? { template: tpl.name } : { text: text.slice(0, 500) }), ...(dry() ? { dry_run: true } : {}) });
  return { status: 200, body: { ok: true, line, dry_run: dry() || undefined } };
}

/** « 🤖 Rendre la main à l'agent IA » : fin du passage de relais (comme /api/crm/hana-send avec resume). */
export async function waChatResume(db: SupabaseClient, member: Member, lead: Row): Promise<Res> {
  const tel = normalizePhone(lead.telephone); if (!tel) return { status: 400, body: { ok: false, error: "Pas de numéro sur la fiche." } };
  if (member.is_test && !dry()) return { status: 200, body: { ok: true, simulated: true, line: "" } };
  const now = new Date(); const at = now.toISOString();
  await db.from("hana_conversations").update({ handed_over_at: null, handover_reason: null, updated_at: at }).in("phone", [tel, `+${tel}`]);
  const line = `[${stampOf(now)}] ${member.name} – 🤖 Main rendue à l'agent IA sur WhatsApp`;
  await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, operateur: member.name, updated_at: at }).eq("id", lead.id);
  await logActivity(member.id, "wa_chat_resume", Number(lead.id));
  return { status: 200, body: { ok: true, line } };
}
