import { NextResponse } from "next/server";
import { crmDatabase } from "../../../lib/crm-agent";
import { brevoReady, sendSms } from "../../../lib/brevo";
import { applyStoredSecrets } from "../../../lib/integrations";
import { sendPartnerWelcome } from "../../../lib/partner-followup";

export const dynamic = "force-dynamic";
const clean = (v: unknown, max = 200) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);

/** Candidature « Devenir partenaire » : enregistrée, e-mail de bienvenue au candidat (relances J+4 / J+10 par /api/partenaires/relances), fondateur prévenu par e-mail et SMS. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ ok: false, error: "Formulaire invalide." }, { status: 400 });
  if (clean(b.website)) return NextResponse.json({ ok: true }); // pot de miel anti-robots
  const row = {
    company: clean(b.company, 120), contact_name: clean(b.contact_name, 120), phone: clean(b.phone, 30), email: clean(b.email, 160),
    city: clean(b.city, 80), postal_code: clean(b.postal_code, 10), activity: clean(b.activity, 80),
    formula: ["exposant", "revendeur", "les deux"].includes(clean(b.formula)) ? clean(b.formula) : "à définir",
    has_showroom: b.has_showroom === true, message: clean(b.message, 1500),
  };
  if (!row.company || !row.contact_name || row.phone.replace(/\D/g, "").length < 9) return NextResponse.json({ ok: false, error: "Indiquez au moins la société, votre nom et votre téléphone." }, { status: 400 });
  if (!b.consent) return NextResponse.json({ ok: false, error: "Merci d'accepter d'être recontacté." }, { status: 400 });
  await applyStoredSecrets().catch(() => undefined);
  const { data, error } = await crmDatabase().from("partner_applications").insert(row).select("id").single();
  if (error) return NextResponse.json({ ok: false, error: "Enregistrement impossible, réessayez." }, { status: 502 });
  // Le candidat entre aussi dans le CRM (source « revendeur »), pour que l'équipe le voie et l'appelle.
  try {
    const db = crmDatabase();
    const digits = row.phone.replace(/\D/g, "");
    const tel = digits.startsWith("0") && digits.length === 10 ? "33" + digits.slice(1) : digits.replace(/^00/, "");
    const jour = new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
    const line = `[${jour}] Candidature partenaire n°${data?.id} (formulaire « Devenir partenaire ») : ${row.company}, ${row.activity || "activité ?"}, ${row.city} ${row.postal_code}. Formule : ${row.formula}. Showroom : ${row.has_showroom ? "oui" : "non"}.${row.message ? " Message : " + row.message : ""} À rappeler.`;
    const { data: ex } = await db.from("leads").select("id,notes").eq("telephone", tel).maybeSingle();
    if (ex) await db.from("leads").update({ source: "revendeur", statut: "Chaud", phase: "À rappeler", notes: [ex.notes, line].filter(Boolean).join("\n").slice(-4000), updated_at: new Date().toISOString() }).eq("id", ex.id);
    else await db.from("leads").insert({ nom: `${row.contact_name} – ${row.company}`.slice(0, 160), telephone: tel, email: row.email || null, ville: row.city || null, departement: row.postal_code.slice(0, 2) || null, source: "revendeur", statut: "Chaud", phase: "À rappeler", whatsapp_opt_in: false, ai_enabled: true, lead_score: 70, notes: line });
  } catch (e) { console.error("[PARTENAIRE] crm", e); }
  if (brevoReady()) {
    const resume = `${row.company} (${row.activity || "activité ?"}) à ${row.city || "?"} ${row.postal_code} — ${row.contact_name}, ${row.phone}${row.email ? ", " + row.email : ""}. Formule : ${row.formula}. Showroom : ${row.has_showroom ? "oui" : "non"}.`;
    try { await sendSms(process.env.OWNER_SMS_PHONE || "0689781710", `Nouvelle candidature partenaire NeoDrive : ${resume}`.slice(0, 300)); } catch (e) { console.error("[PARTENAIRE] sms", e); }
    try { await sendPartnerWelcome({ ...row, id: Number(data?.id), created_at: new Date().toISOString(), status: "Nouveau", followup: null }, { notifyOwner: true }); } catch (e) { console.error("[PARTENAIRE] suivi", e); }
  }
  return NextResponse.json({ ok: true, id: data?.id });
}
