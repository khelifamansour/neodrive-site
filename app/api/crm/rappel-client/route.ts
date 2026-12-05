import { NextResponse } from "next/server";
import { crmDatabase, normalizePhone } from "../../../../lib/crm-agent";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { callbacksLastHour, flushPendingCallbacks, isMoment, readCallbackToken, requestCallback, upsertContact } from "../../../../lib/callback-request";

/**
 * « Je veux être rappelé » (public, sans calendrier).
 * GET ?l=<jeton>          → prénom et numéro masqué de la fiche (page /etre-rappele).
 * GET (tâche planifiée)   → envoie les alertes mises en attente (nuit 22 h – 8 h, ou rafale). ?dry=1 : simulation.
 * POST { l | phone/email, moment, question, ... } → fiche « Chaud / À rappeler » + alerte immédiate au fondateur.
 * Aucun message n'est envoyé au client.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_ALERTS_PER_HOUR = 10;
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const firstName = (n: unknown) => { const w = String(n ?? "").trim().split(/\s+/)[0] || ""; return /^(appel|contact|client|réservation|sans)$/i.test(w) || w.length < 2 ? "" : w[0].toUpperCase() + w.slice(1).toLowerCase(); };
const masked = (t: unknown) => { const d = String(t ?? "").replace(/\D/g, ""); return d.length >= 9 ? `0${d.slice(-9, -8)} •• •• •• ${d.slice(-2)}` : ""; };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const l = url.searchParams.get("l");
  if (l) {
    const id = readCallbackToken(l);
    if (!id) return fail("Lien invalide", 404);
    const { data } = await crmDatabase().from("leads").select("id,nom,telephone,opted_out_at").eq("id", id).maybeSingle();
    if (!data) return fail("Lien invalide", 404);
    return NextResponse.json({ ok: true, prenom: firstName(data.nom), tel: masked(data.telephone), hasPhone: !!data.telephone });
  }
  if (!isAuthorized(req, url.searchParams.get("passcode") || "")) return fail("Unauthorized", 401);
  await applyStoredSecrets();
  const r = await flushPendingCallbacks(crmDatabase(), new Date(), url.searchParams.get("dry") === "1");
  return NextResponse.json({ ok: true, ...r });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim()) return NextResponse.json({ ok: true }); // piège à robots
  const moment = isMoment(b.moment) ? b.moment : "indifferent";
  const question = typeof b.question === "string" ? b.question : "";
  const db = crmDatabase();
  let leadId: number | null = null; let via = "lien de rappel";

  if (b.l) {
    leadId = readCallbackToken(b.l);
    if (!leadId) return fail("Lien invalide ou expiré.", 404);
    const phone = normalizePhone(b.phone);
    if (phone) { // fiche sans numéro : le client l'indique sur la page
      const { data: cur } = await db.from("leads").select("telephone").eq("id", leadId).maybeSingle();
      if (cur && !cur.telephone) await db.from("leads").update({ telephone: phone }).eq("id", leadId);
    }
  } else {
    const r = await upsertContact(db, {
      phone: typeof b.phone === "string" ? b.phone : "", email: typeof b.email === "string" ? b.email : "",
      nom: String(b.nom ?? ""), ville: String(b.ville ?? ""), code_postal: String(b.code_postal ?? ""), modele: String(b.modele ?? ""),
      source: b.source === "site_rappel" ? "site_rappel" : "site_prix_livre", note: b.devis ? `Prix livré consulté : ${String(b.devis).slice(0, 200)}` : "",
    });
    if ("error" in r) return fail(r.error);
    if (!r.lead.telephone) return fail("Indiquez votre numéro de téléphone pour être rappelé.");
    leadId = r.lead.id; via = b.source === "site_rappel" ? "page être rappelé" : "page prix livré";
  }

  const { data: lead } = await db.from("leads").select("id,opted_out_at").eq("id", leadId).maybeSingle();
  if (!lead) return fail("Fiche introuvable.", 404);
  await applyStoredSecrets();
  const hold = (await callbacksLastHour(db)) >= MAX_ALERTS_PER_HOUR;
  const r = await requestCallback(db, lead.id, { moment, question, via, hold });
  if (!r.ok) return fail(r.error, 500);
  return NextResponse.json({ ok: true });
}
