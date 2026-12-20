import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, emailCreditsLeft, isEmailQuotaError, sendEmail, EMAIL_RESERVE, OWNER_EMAIL } from "../../../../lib/brevo";
import { buildEmail, RELANCE_AFTER_DAYS, type Prospect } from "../../../../lib/prospection";

/** Marques concurrentes elles-mêmes (jamais démarchées) ; leurs revendeurs, eux, sont des cibles (consigne du fondateur, 20/12). */
const BRAND_ITSELF = /voltango|simplici/i;

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Campagne e-mail revendeurs lancée par le fondateur, par jeton à usage unique (admin_once_tokens.purpose « pro-campaign »).
 * payload { limit?: 1–40, dry?: boolean, kinds?: string[], template?: "presentation" | "relance" } : envoie l'e-mail de présentation revendeur (lib/prospection buildEmail)
 * aux prospects « à qualifier » qui ont une adresse, ne sont pas concurrents et ne l'ont jamais reçu, par priorité.
 * Même traçabilité que l'envoi manuel de /prospection : pro_prospect_emails (un seul envoi par prospect et par modèle),
 * statut « contacté (e-mail) », relance possible après RELANCE_AFTER_DAYS jours, historique. Pas de copie au fondateur (100 envois par jour : la copie doublerait le crédit Brevo) ; les réponses lui arrivent directement.
 * template « relance » : une seule relance, au moins RELANCE_AFTER_DAYS jours après la présentation, aux prospects restés « contacté (e-mail) ».
 */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "pro-campaign").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  if (!data?.length) return NextResponse.json({ ok: false }, { status: 401 });
  const p = ((data[0] as { payload?: Record<string, unknown> }).payload || {}) as { limit?: number; dry?: boolean; kinds?: string[]; template?: string };
  const template = p.template === "relance" ? "relance" as const : "presentation" as const;
  const limit = Math.min(40, Math.max(1, Math.round(Number(p.limit) || 20)));
  await applyStoredSecrets();
  if (!brevoReady()) return NextResponse.json({ ok: false, error: "Brevo non connecté" }, { status: 503 });

  let q = db.from("pro_prospects").select("id,name,city,postal_code,department,email,status,competitor,brand_network,website,notes,next_action_at,priority").eq("status", template === "relance" ? "contacté (e-mail)" : "à qualifier").not("email", "is", null).neq("email", "").order("priority", { ascending: true }).order("id").limit(400);
  if (Array.isArray(p.kinds) && p.kinds.length) q = q.in("kind", p.kinds.map(String));
  const { data: rows, error } = await q;
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  const { data: done } = await db.from("pro_prospect_emails").select("prospect_id,template,sent_at").limit(10000);
  const already = new Set((done || []).filter(d => d.template === template).map(d => Number(d.prospect_id)));
  const firstAt = new Map((done || []).filter(d => d.template === "presentation").map(d => [Number(d.prospect_id), String(d.sent_at)]));
  const relanceOk = (id: number) => { const t = firstAt.get(id); return Boolean(t) && Date.now() - new Date(t!).getTime() >= RELANCE_AFTER_DAYS * 86400e3; };
  const seenMail = new Set<string>();
  const todo = (rows || []).filter(r => {
    const to = String(r.email || "").trim().toLowerCase();
    if (r.competitor || already.has(Number(r.id)) || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to) || seenMail.has(to) || BRAND_ITSELF.test(`${r.name} ${r.website || ""} ${to}`) || (template === "relance" && !relanceOk(Number(r.id)))) return false;
    seenMail.add(to); return true;
  }).slice(0, limit);
  if (p.dry) return NextResponse.json({ ok: true, dry: true, candidates: todo.length, sample: todo.slice(0, 5).map(r => `${r.name} (${r.city || "?"})`) });

  const sent: string[] = []; const failed: string[] = []; let stopped = "";
  for (const r of todo) {
    // La réserve d'e-mails du jour (réservations, livraisons) n'est jamais entamée par la prospection.
    const credits = await emailCreditsLeft();
    if (credits !== null && credits <= EMAIL_RESERVE + 4) { stopped = `crédit du jour presque épuisé (${credits} restants)`; break; }
    const to = String(r.email).trim().toLowerCase();
    let mail: ReturnType<typeof buildEmail>;
    try { mail = buildEmail(template, r as unknown as Prospect, firstAt.get(Number(r.id))); } catch (e) { failed.push(`${r.name} : ${(e as Error).message}`); continue; }
    const { data: claim, error: claimErr } = await db.from("pro_prospect_emails").insert({ prospect_id: r.id, member_id: null, actor: "Mansour (campagne)", template, to_email: to, subject: mail.subject }).select("id").single();
    if (claimErr || !claim) { failed.push(`${r.name} : déjà envoyé`); continue; }
    try {
      const mid = await sendEmail(to, String(r.name || ""), mail.subject, mail.html, undefined, { replyTo: OWNER_EMAIL, label: "prospection-revendeurs" });
      const at = new Date().toISOString();
      await db.from("pro_prospect_emails").update({ message_id: mid }).eq("id", claim.id);
      await db.from("pro_prospects").update({ contacted_at: at, updated_at: at, status: "contacté (e-mail)", ...(template === "presentation" && (!r.next_action_at || new Date(r.next_action_at).getTime() < Date.now()) ? { next_action_at: new Date(Date.now() + RELANCE_AFTER_DAYS * 86400e3).toISOString() } : {}) }).eq("id", r.id);
      await db.from("pro_prospect_actions").insert({ prospect_id: r.id, member_id: null, actor: "Mansour (campagne)", action: "e-mail", result: template, note: mail.subject });
      sent.push(`${r.name} (${r.city || "?"})`);
    } catch (e) {
      await db.from("pro_prospect_emails").delete().eq("id", claim.id);
      if (isEmailQuotaError(e)) { stopped = "crédit d'envoi du jour épuisé"; break; }
      failed.push(`${r.name} : ${(e as Error).message}`.slice(0, 160));
    }
  }
  return NextResponse.json({ ok: true, sent: sent.length, failed: failed.length, remaining: Math.max(0, (rows || []).length - already.size - sent.length), stopped: stopped || undefined, list: sent, errors: failed.slice(0, 10) });
}
export const GET = run;
export const POST = run;
