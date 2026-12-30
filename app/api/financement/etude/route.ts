import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, OWNER_EMAIL, sendEmail } from "../../../../lib/brevo";
import { VEHICLES, calculateQuote, type VehicleKey } from "../../../../lib/neodrive-pricing";
import { randomBytes } from "node:crypto";

export const dynamic = "force-dynamic";
const SB = "https://tzlsdjzcxdjaatcpwqwn.supabase.co";
const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/**
 * Devis téléchargé depuis /financement : le client fait sa demande de crédit auprès de la Macif.
 * Enregistré à part (table financement_etudes, statut « En étude Macif »), jamais comme réservation.
 */
export async function POST(req: Request) {
  const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sk) return NextResponse.json({ ok: false }, { status: 503 });
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ ok: false }, { status: 400 });
  const model = String(b.model || "") as VehicleKey;
  if (!VEHICLES[model]) return NextResponse.json({ ok: false, error: "Modèle inconnu." }, { status: 400 });
  const a = { prenom: clean(b.prenom, 80), nom: clean(b.nom, 80), email: clean(b.email, 120), telephone: clean(b.telephone, 30), adresse: clean(b.adresse), code_postal: clean(b.code_postal, 5), ville: clean(b.ville, 80) };
  if (!a.prenom || !a.nom || !a.telephone || !/^\d{5}$/.test(a.code_postal)) return NextResponse.json({ ok: false, error: "Coordonnées incomplètes." }, { status: 400 });
  const q = calculateQuote(model, a.code_postal, true);
  const ref = "DEV-" + new Date().getFullYear() + "-" + String(Date.now()).slice(-7);
  const row = { ref, ...a, modele: VEHICLES[model].label, prix_vehicule: q.vehiclePrice, carte_grise: q.registrationPrice, livraison: q.delivery.status === "estimated" ? q.delivery.price : null, total: q.total };
  const db = createClient(SB, sk, { auth: { persistSession: false } });
  // Même personne (téléphone, nom, code postal) dans les dernières 24 h : mise à jour au lieu d'un doublon.
  // Le lien du dossier n'est jamais redonné sur un simple numéro de téléphone.
  const since = new Date(Date.now() - 864e5).toISOString();
  const { data: prev } = await db.from("financement_etudes").select("id,ref,token,nom,code_postal").eq("telephone", a.telephone).gt("created_at", since).order("created_at", { ascending: false }).limit(5);
  const same = prev?.find(p => String(p.nom).toLowerCase() === a.nom.toLowerCase() && p.code_postal === a.code_postal);
  if (same) {
    const token = same.token || randomBytes(24).toString("hex");
    await db.from("financement_etudes").update({ ...row, ref: same.ref, token }).eq("id", same.id);
    return NextResponse.json({ ok: true, ref: same.ref, token });
  }
  const token = randomBytes(24).toString("hex");
  const { error } = await db.from("financement_etudes").insert({ ...row, token });
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  await applyStoredSecrets();
  if (brevoReady()) {
    const html = `<p><b>Devis téléchargé pour une demande de crédit Macif</b> (étude de financement, pas une réservation).</p>
<p>${esc(a.prenom)} ${esc(a.nom)} · ${esc(a.telephone)} · ${esc(a.email)}<br/>${esc(a.adresse)}, ${esc(a.code_postal)} ${esc(a.ville)}</p>
<p>${esc(row.modele)} · total ${row.total ?? "sur devis"} € · réf. ${ref}</p>
<p><a href="https://www.easydrive-auto.fr/credit">Suivre ce dossier</a></p>`;
    await sendEmail(OWNER_EMAIL, "NeoDrive", `Étude financement Macif : ${a.prenom} ${a.nom} (${a.code_postal})`, html, undefined, { label: "financement", replyTo: a.email || OWNER_EMAIL }).catch(() => null);
  }
  return NextResponse.json({ ok: true, ref, token });
}
