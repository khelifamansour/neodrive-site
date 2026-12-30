/**
 * Suivi automatique des dossiers carte grise (tâche planifiée) : pièces jamais envoyées demandées au client le lendemain,
 * rappels tous les 3 jours, puis passage à une personne (tâche dans l'agenda + e-mail au fondateur). Serveur uniquement.
 * Seuls les dossiers et demandes postérieurs à CG_SINCE sont suivis : aucun rattrapage des anciens dossiers.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "./integrations";
import { brevoReady, OWNER_EMAIL, sendEmail } from "./brevo";
import { CARTE_GRISE_FILE_LABEL, isPartnerDossier, pendingKeys, PREP_KEYS, PREP_STATUS_PENDING, PREP_STATUS_WAITING, requiredKeys } from "./carte-grise";
import { adminUrl, checkDocuments, requestMissing } from "./carte-grise-check";
import { findDossier, fullName, type CarteGriseDossier } from "./carte-grise-server";

export const CG_SINCE = "2026-12-30T00:00:00Z";
const CLIENT_DOCS: readonly string[] = ["cni", "justificatif_domicile", "mandat_carte_grise_signe"];
const EXCLUDED = ["676192234", "689781710", "628261446", "600000000"];
const DAY = 24 * 3600_000;
const REMIND_AFTER = 3 * DAY;
export const MAX_REMINDERS = 3;
const MAX_PER_RUN = 4;

const last9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);
type Job = { d: CarteGriseDossier; step: "première demande" | "rappel" | "à appeler" };

/** Pièces que le client n'a pas fournies ou doit refaire (dossier préparé avant livraison : identité et domicile seulement). */
function missingFromClient(d: CarteGriseDossier) {
  const prep = d.status === PREP_STATUS_PENDING || d.status === PREP_STATUS_WAITING;
  const wanted: readonly string[] = prep ? PREP_KEYS : CLIENT_DOCS;
  const required = requiredKeys(d);
  return wanted.filter(k => {
    const s = d.doc_check?.pieces?.[k]?.status;
    return required.includes(k) && (s ? s === "manquant" || s === "à refaire" : !(d.files || []).some(f => f.key === k && !f.superseded));
  });
}

export async function runCarteGriseFollowup(sb: SupabaseClient, opts: { dry?: boolean } = {}) {
  const now = new Date();
  const paris = (o: Intl.DateTimeFormatOptions) => now.toLocaleString("en-GB", { ...o, timeZone: "Europe/Paris" });
  const hour = Number(paris({ hour: "2-digit", hour12: false }));
  if (!opts.dry && (hour < 10 || hour >= 19 || paris({ weekday: "short" }) === "Sun")) return { skipped: "hors créneau (10 h - 19 h, sauf dimanche)", done: [] as string[] };

  const [{ data: rows, error }, { data: bl }, { data: out }, { data: sms }] = await Promise.all([
    sb.from("carte_grise_dossiers").select("*").in("status", ["reçu", PREP_STATUS_PENDING, PREP_STATUS_WAITING, "envoyé"]).order("id", { ascending: false }).limit(1000),
    sb.from("whatsapp_blacklist").select("phone").limit(5000),
    sb.from("leads").select("telephone").not("opted_out_at", "is", null).limit(5000),
    sb.from("sms_log").select("phone").gt("sent_at", new Date(now.getTime() - 20 * 3600_000).toISOString()).limit(5000),
  ]);
  if (error) throw new Error(error.message);
  const blocked = new Set([...EXCLUDED, ...(bl || []).map(x => last9((x as { phone: string }).phone)), ...(out || []).map(x => last9((x as { telephone: string }).telephone))]);
  const smsToday = new Set((sms || []).map(x => last9((x as { phone: string }).phone)));

  const jobs: Job[] = [];
  for (const d of (rows || []) as (CarteGriseDossier & { reservation_id?: number | null })[]) {
    const phone = last9(d.telephone);
    if (isPartnerDossier(d) || /\b(test|essai)\b/i.test(fullName(d)) || (phone && (blocked.has(phone) || smsToday.has(phone)))) continue;
    const req = d.missing_request;
    if (req) {
      if (req.done_at || req.escalated_at || req.at < CG_SINCE || !pendingKeys(req, d.doc_check).length) continue;
      if (now.getTime() - new Date(req.at).getTime() < REMIND_AFTER) continue;
      jobs.push({ d, step: (req.reminders || 0) < MAX_REMINDERS ? "rappel" : "à appeler" });
    } else if (!d.sent_to_provider_at && d.status !== "envoyé" && d.created_at >= CG_SINCE && now.getTime() - new Date(d.created_at).getTime() > DAY && missingFromClient(d).length) {
      jobs.push({ d, step: "première demande" });
    }
  }

  const done: string[] = [];
  for (const { d, step } of jobs) {
    // Les dossiers écartés plus bas ne prennent pas la place des suivants.
    if (!opts.dry && done.length >= MAX_PER_RUN) break;
    const label = `${step} : ${fullName(d)} (${d.ref})`;
    if (opts.dry) { done.push(label); continue; }
    await applyStoredSecrets();
    if (!brevoReady()) break;
    // Dossier annulé, réservation annulée ou dossier sensible laissé au fondateur : rien ne part.
    if (d.reservation_id) {
      const { data: r } = await sb.from("reservations").select("statut,raw").eq("id", d.reservation_id).maybeSingle();
      const note = String((r as { raw?: { docs?: { livraison?: { sms?: string } } } } | null)?.raw?.docs?.livraison?.sms || "");
      if (String((r as { statut?: string } | null)?.statut || "").startsWith("Annul") || note.includes("sensible")) continue;
    }
    try {
      if (step === "à appeler") { await escalate(sb, d); done.push(label); continue; }
      if (step === "première demande") {
        if (!d.doc_check) await checkDocuments(sb, d.id);
        const fresh = await findDossier(sb, { id: d.id });
        if (!fresh || fresh.missing_request) continue;
        const keys = missingFromClient(fresh);
        if (!keys.length) continue;
        await requestMissing(sb, fresh, { keys, by: "suivi automatique" });
      } else {
        const req = d.missing_request!;
        await requestMissing(sb, d, { keys: pendingKeys(req, d.doc_check), note: req.note, by: "rappel automatique", auto: req.auto, reminders: (req.reminders || 0) + 1, auto_resend: d.auto_resend ?? undefined });
      }
      done.push(label);
    } catch (e) { console.error("[carte-grise] suivi", d.id, e); }
  }
  return { done, waiting: Math.max(0, jobs.length - done.length) };
}

/** Après les rappels sans réponse : une personne appelle (agenda du membre chargé de la logistique) et le fondateur est prévenu. */
async function escalate(sb: SupabaseClient, d: CarteGriseDossier) {
  const req = d.missing_request!;
  const labels = pendingKeys(req, d.doc_check).map(k => CARTE_GRISE_FILE_LABEL[k] || k).join(", ");
  const { error } = await sb.from("carte_grise_dossiers").update({ missing_request: { ...req, escalated_at: new Date().toISOString() } }).eq("id", d.id);
  if (error) throw new Error(error.message);
  const { data: team } = await sb.from("team_members").select("id,sections,is_test").eq("active", true);
  const member = (team || []).find(m => !(m as { is_test?: boolean }).is_test && ((m as { sections?: string[] }).sections || []).includes("logistique")) as { id: number } | undefined;
  const who = fullName(d);
  if (member) await sb.from("team_agenda").insert({
    member_id: member.id, title: `Carte grise : appeler ${who}`, starts_at: new Date().toISOString(), reminder: true,
    note: `Pas de réponse après ${MAX_REMINDERS} rappels. Il manque : ${labels}. Téléphone : ${d.telephone || "non renseigné"}. Aidez-le à envoyer ses documents par le lien reçu par SMS, ou demandez-lui de vous rappeler au 06 89 78 17 10.`,
  });
  await sendEmail(OWNER_EMAIL, "Mansour", `Carte grise : ${who} ne répond pas`, `<p><b>${who.replace(/[<>&]/g, "")}</b> (${d.ref}) n'a pas envoyé : ${labels}, après ${MAX_REMINDERS} rappels.</p><p>${member ? "Une tâche « à appeler » a été ajoutée à l'agenda de l'équipe." : "Aucun membre chargé de la logistique : à appeler par vous."}</p><p><a href="${adminUrl(d.id)}">Ouvrir le dossier</a></p>`, undefined, { priority: true, label: "carte-grise-alerte" });
}
