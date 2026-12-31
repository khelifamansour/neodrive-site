/**
 * CPI (certificat provisoire d'immatriculation) reçu après la carte grise : lecture de la plaque et du VIN, rattachement au dossier,
 * plaque enregistrée, puis lien de téléchargement envoyé au client.
 * Envoi automatique seulement si TOUT est sûr : VIN identique à celui du dossier, paiement confirmé, expéditeur de confiance.
 * Sinon le fondateur est prévenu et envoie lui-même depuis /carte-grise-admin. Serveur uniquement.
 */
import { randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "./integrations";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms, SITE } from "./brevo";
import { CARTE_GRISE_BUCKET, dossierPayState, findDossier, fullName, type CarteGriseDossier } from "./carte-grise-server";
import { visionModel } from "./vin-read";
import { cleanVin } from "./vin";

type DB = SupabaseClient;
const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nowFr = () => new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
const gsm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E\n]/g, "");
export const CPI_TYPES = /^(application\/pdf|image\/(jpeg|png|webp))$/;
export const cpiUrl = (token: string) => `${SITE}/api/carte-grise/cpi?t=${token}`;
const extOf = (type: string) => type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";

export type CpiRead = { cpi: boolean; immatriculation: string; vin: string; titulaire: string };

async function readCpi(bytes: Buffer, type: string): Promise<CpiRead> {
  await applyStoredSecrets();
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Lecture automatique indisponible (clé absente)");
  const data = `data:${type};base64,${bytes.toString("base64")}`;
  const part = type === "application/pdf" ? { type: "input_file", filename: "cpi.pdf", file_data: data } : { type: "input_image", image_url: data, detail: "high" };
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_DOC_MODEL || visionModel(),
      instructions: `Tu lis un document d'immatriculation français. Réponds uniquement en JSON : {"cpi": true|false, "immatriculation": "", "vin": "", "titulaire": ""}. "cpi" : true si c'est un certificat provisoire d'immatriculation (CPI), un certificat d'immatriculation ou un accusé d'enregistrement portant un numéro d'immatriculation. Recopie exactement, sans rien inventer ; champ vide si illisible.`,
      input: [{ role: "user", content: [{ type: "input_text", text: "Lis ce document et réponds en JSON." }, part] }],
      text: { format: { type: "json_object" } }, max_output_tokens: 300,
    }),
  });
  if (!r.ok) throw new Error(`Lecture impossible (${r.status})`);
  const j = await r.json() as { output_text?: string; output?: { content?: { text?: string }[] }[] };
  const txt = j.output_text || (j.output || []).flatMap(o => o.content || []).map(c => c.text || "").join("");
  const o = JSON.parse(txt || "{}") as Record<string, unknown>;
  const plate = String(o.immatriculation || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return {
    cpi: o.cpi === true || o.cpi === "true",
    immatriculation: /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(plate) ? `${plate.slice(0, 2)}-${plate.slice(2, 5)}-${plate.slice(5)}` : plate.slice(0, 12),
    vin: cleanVin(String(o.vin || "").toUpperCase()) || "",
    titulaire: String(o.titulaire || "").slice(0, 120),
  };
}

async function tellFounder(subject: string, lines: string[], dossierId?: number) {
  try {
    await applyStoredSecrets();
    if (!brevoReady()) return;
    const link = `${SITE}/carte-grise-admin${dossierId ? `?id=${dossierId}` : ""}`;
    await sendEmail(OWNER_EMAIL, "Mansour", subject, `${lines.map(l => `<p>${esc(l)}</p>`).join("")}<p><a href="${link}">Ouvrir les dossiers carte grise</a></p>`, undefined, { priority: true, label: "carte-grise-alerte" });
  } catch (e) { console.error("[cpi] e-mail fondateur", e); }
}

/** Envoie au client le lien de téléchargement de son CPI (SMS + e-mail) et passe le dossier « traité ». */
export async function sendCpiToClient(sb: DB, id: number) {
  const d = await findDossier(sb, { id });
  if (!d) throw new Error("Dossier introuvable");
  const f = (d.fields || {}) as Record<string, string>;
  if (!f.cpi_path) throw new Error("Aucun CPI enregistré sur ce dossier");
  const token = f.cpi_token || randomBytes(24).toString("hex");
  const url = cpiUrl(token);
  const plate = f.immatriculation || "";
  // Le jeton est enregistré avant l'envoi : le lien reçu doit déjà fonctionner.
  const save = async (fields: Record<string, string>, extra: Record<string, unknown> = {}) => {
    const { error } = await sb.from("carte_grise_dossiers").update({ fields, updated_at: new Date().toISOString(), ...extra }).eq("id", id);
    if (error) throw new Error(error.message);
  };
  await save({ ...f, cpi_token: token });
  await applyStoredSecrets();
  if (!brevoReady()) throw new Error("Brevo non connecté");
  const out = { sms: "non envoyé", email: "non envoyé" };
  if (d.telephone) {
    try { await sendSms(d.telephone, gsm(`Bonjour${d.prenom ? " " + d.prenom.trim() : ""}, votre certificat provisoire d'immatriculation${plate ? ` (${plate})` : ""} est disponible. Telechargez-le ici : ${url} . L'equipe NeoDrive`), "transactional"); out.sms = "envoyé"; }
    catch (e) { out.sms = `échec : ${(e as Error).message}`; }
  }
  if (d.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#141414">
<p>Bonjour ${esc(d.prenom || "")},</p>
<p>Votre certificat provisoire d’immatriculation${plate ? ` (<b>${esc(plate)}</b>)` : ""} est disponible.</p>
<p><a href="${esc(url)}" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Télécharger mon certificat</a></p>
<p>Imprimez-le et gardez-le dans le véhicule en attendant la carte grise définitive, envoyée par courrier.</p>
<p>Merci,<br>L’équipe NeoDrive</p></div>`;
    try { await sendEmail(d.email, fullName(d), "Votre certificat provisoire d’immatriculation NeoDrive", html, undefined, { priority: true, label: "carte-grise-cpi" }); out.email = "envoyé"; }
    catch (e) { out.email = `échec : ${(e as Error).message}`; }
  }
  if (out.sms !== "envoyé" && out.email !== "envoyé") throw new Error(`CPI non envoyé au client (SMS ${out.sms}, e-mail ${out.email})`);
  const fresh = await findDossier(sb, { id });
  await save({ ...f, cpi_token: token, cpi_sent_at: new Date().toISOString() },
    { status: "traité", notes: [fresh?.notes, `📄 ${nowFr()} : CPI envoyé au client – SMS ${out.sms}, e-mail ${out.email}`].filter(Boolean).join("\n") });
  return { url, ...out };
}

/**
 * Traite un CPI reçu. dossierId : rattachement choisi à la main (admin). trusted : reçu du fondateur ou de NK Services.
 */
export async function receiveCpi(sb: DB, input: { bytes: Buffer; type: string; name: string; dossierId?: number; trusted: boolean; source: string }) {
  if (!CPI_TYPES.test(input.type)) throw new Error("Envoyez le CPI en PDF ou en photo");
  const read = await readCpi(input.bytes, input.type);
  if (!read.cpi) return { ok: false as const, reason: "Ce document n'est pas un CPI", read };
  let d: CarteGriseDossier | null = input.dossierId ? await findDossier(sb, { id: input.dossierId }) : null;
  if (!d && !input.dossierId && read.vin) {
    const { data } = await sb.from("carte_grise_dossiers").select("*").eq("vin", read.vin).neq("status", "annulé").order("created_at", { ascending: false }).limit(1);
    d = ((data || [])[0] as CarteGriseDossier | undefined) || null;
  }
  const file = `cpi-${crypto.randomUUID().slice(0, 8)}.${extOf(input.type)}`;
  const path = d ? `carte-grise/${d.folder}/${file}` : `carte-grise/cpi-a-classer/${file}`;
  const { error: up } = await sb.storage.from(CARTE_GRISE_BUCKET).upload(path, input.bytes, { contentType: input.type });
  if (up) throw new Error(up.message);
  const what = `Plaque ${read.immatriculation || "non lue"} · VIN ${read.vin || "non lu"} · ${read.titulaire || "titulaire non lu"} (reçu par ${input.source})`;
  if (!d) {
    await tellFounder("CPI reçu – dossier introuvable", [what, "Aucun dossier avec ce numéro de série : déposez le fichier sur le bon dossier."]);
    return { ok: false as const, reason: "Dossier introuvable pour ce CPI", read, path };
  }
  const fields = { ...((d.fields || {}) as Record<string, string>), cpi_path: path, cpi_at: new Date().toISOString(), ...(read.immatriculation ? { immatriculation: read.immatriculation } : {}) };
  delete (fields as Record<string, string>).cpi_sent_at;
  const sameVin = !!read.vin && !!d.vin && read.vin === cleanVin(String(d.vin).toUpperCase());
  const pay = await dossierPayState(sb, d);
  const hold = !input.trusted ? "expéditeur inconnu" : !sameVin ? "numéro de série non confirmé" : pay.state !== "payé" ? `paiement ${pay.state}` : "";
  const { error } = await sb.from("carte_grise_dossiers").update({
    fields, updated_at: new Date().toISOString(),
    notes: [d.notes, `📄 ${nowFr()} : CPI reçu. ${what}${hold ? ` – pas envoyé au client : ${hold}` : ""}`].filter(Boolean).join("\n"),
  }).eq("id", d.id);
  if (error) throw new Error(error.message);
  if (hold) {
    await tellFounder(`CPI reçu à valider – ${fullName(d)}`, [what, `Pas envoyé au client : ${hold}. Vérifiez puis touchez « Envoyer le CPI au client ».`], d.id);
    return { ok: true as const, sent: false, hold, dossier_id: d.id, read };
  }
  try {
    const sent = await sendCpiToClient(sb, d.id);
    await tellFounder(`CPI envoyé au client – ${fullName(d)}`, [what, `SMS ${sent.sms}, e-mail ${sent.email}.`], d.id);
    return { ok: true as const, sent: true, dossier_id: d.id, read };
  } catch (e) {
    await tellFounder(`CPI reçu – envoi au client en échec – ${fullName(d)}`, [what, (e as Error).message], d.id);
    return { ok: true as const, sent: false, hold: (e as Error).message, dossier_id: d.id, read };
  }
}
