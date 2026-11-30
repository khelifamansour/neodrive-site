import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { brevoReady, sendEmail, sendSms, OWNER_EMAIL } from "../../../../lib/brevo";
import { exclusivityFor, proQuote, validSiren } from "../../../../lib/pro-pricing";

export const dynamic = "force-dynamic";
const clean = (v: unknown, max = 200) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);
const eur = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

/** Demande de commande professionnelle : le devis est recalculé côté serveur, enregistré, et le fondateur est prévenu. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ ok: false, error: "Demande invalide." }, { status: 400 });
  if (clean(b.website)) return NextResponse.json({ ok: true });
  const company = clean(b.company, 120), contact = clean(b.contact_name, 120), phone = clean(b.phone, 30), email = clean(b.email, 160), siren = clean(b.siren, 20).replace(/\s/g, ""), postal = clean(b.postal_code, 5);
  if (!company || phone.replace(/\D/g, "").length < 9) return NextResponse.json({ ok: false, error: "Indiquez votre société et votre téléphone." }, { status: 400 });
  if (siren && !validSiren(siren)) return NextResponse.json({ ok: false, error: "Numéro SIRET ou SIREN invalide." }, { status: 400 });
  const q = proQuote(clean(b.offer, 20), postal, b.pickup === true);
  if (!q.ok) return NextResponse.json({ ok: false, error: q.reason }, { status: 400 });
  const ex = b.exclusivity === true && q.offer.key === "lot13" ? exclusivityFor(q.department) : null;
  if (ex) {
    const { data: t } = await crmDatabase().from("pro_exclusivities").select("status").eq("department", ex.dept).maybeSingle();
    if (t && ["réservé", "attribué"].includes(String(t.status))) return NextResponse.json({ ok: false, error: `L'exclusivité ${ex.name} n'est plus disponible.` }, { status: 409 });
    await crmDatabase().from("pro_exclusivities").upsert({ department: ex.dept, company, status: "demandé", annual_target: ex.annualTarget, updated_at: new Date().toISOString() }, { onConflict: "department" });
  }
  const row = { company, siren, contact_name: contact, phone, email, postal_code: postal, department: q.department, zone: q.zone?.key ?? (q.pickup ? "enlèvement" : null), offer: q.offer.key, quantity: q.offer.qty, total_ht: q.totalHT, total_ttc: q.totalTTC, details: { ...q, exclusivity: ex }, message: clean(b.message, 1500) };
  const { data, error } = await crmDatabase().from("pro_quotes").insert(row).select("id").single();
  if (error) return NextResponse.json({ ok: false, error: "Enregistrement impossible, réessayez." }, { status: 502 });
  if (brevoReady()) {
    const resume = `${company}${siren ? ` (SIREN ${siren})` : " (SIREN à demander)"}, ${contact || "contact ?"}, ${phone}${email ? ", " + email : ""}, dept ${q.department}. ${q.offer.label} : ${eur(q.totalHT)} HT / ${eur(q.totalTTC)} TTC.${ex ? ` DEMANDE D'EXCLUSIVITÉ ${ex.name} (objectif ${ex.annualTarget}/an).` : ""}`;
    try { await sendSms(process.env.OWNER_SMS_PHONE || "0689781710", `Demande de commande PRO NeoDrive : ${resume}`.slice(0, 300)); } catch (e) { console.error("[PRO] sms", e); }
    try { await sendEmail(OWNER_EMAIL, "Mansour", `Commande pro : ${company} – ${q.offer.label} (${eur(q.totalHT)} HT)`, `<p>${resume}</p><p>Par voiture : ${eur(q.perCar.totalHT)} HT (véhicule ${eur(q.perCar.vehicleHT)} + ${q.pickup ? "enlèvement au dépôt" : `transport estimé ${eur(q.perCar.transportHT)}, payé au transporteur`}).<br>Acompte 30 % : ${eur(q.depositTTC)} TTC.</p><p>Message : ${row.message || "—"}</p><p>Demande n°${data?.id}</p>`); } catch (e) { console.error("[PRO] email", e); }
    if (email) { try { await sendEmail(email, contact || company, `Votre devis NeoDrive Pro – ${q.offer.label}`, `<p>Bonjour${contact ? ` ${contact}` : ""},</p><p>Merci pour votre demande. Voici le récapitulatif de votre devis :</p><p><b>${q.offer.label} – NeoDrive Confort</b><br>Total : <b>${eur(q.totalHT)} HT</b> (${eur(q.totalTTC)} TTC)<br>Acompte de 30 % à la commande : ${eur(q.depositTTC)} TTC, solde par virement avant le départ du camion ou l'enlèvement.</p><p>Prix de revente conseillé, clé en main : <b>${eur(q.resale.lowTTC)} à ${eur(q.resale.highTTC)} TTC</b>. Votre marge : environ ${eur(q.marginLowHT)} à ${eur(q.marginHighHT)} HT par voiture.</p><p>Transport : enlèvement gratuit à notre dépôt de Gennevilliers (95), ou livraison par notre transporteur, à votre charge. Vendu sans garantie constructeur. Garantie pièces : pièces défectueuses remplacées à −50 % pendant 2 ans après la vente à votre client (numéro de série et photo de la pièce), toutes les autres pièces à −40 %, et un accompagnement technique en visio.</p><p>Notre équipe vous rappelle sous 48 h pour confirmer la commande.</p><p>L'équipe NeoDrive</p>`); } catch (e) { console.error("[PRO] email client", e); } }
  }
  return NextResponse.json({ ok: true, id: data?.id });
}
