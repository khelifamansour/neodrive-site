/**
 * « Livraison sécurisée par transporteur » (parcours séparé du pack de livraison, serveur uniquement).
 * Le transporteur dépose la voiture à la personne qui a signé, après contrôle de sa pièce d'identité : il ne touche ni argent ni documents.
 * Voiture livrée sans chargeur ni documents (COC, carte grise), rétroviseurs montés, chargée à ~80 %.
 *
 * Étape 1 (/livraison-securisee/<jeton>, avant l'expédition) : récapitulatif, adresse, pièces carte grise (identité + domicile, via le lien
 * « préparer ma carte grise » existant), engagement + mandat d'immatriculation signés au doigt (horodatage, IP, navigateur, texte exact).
 * Étape 2 (/livraison-securisee/<jeton>/reception) : photo de la plaque VIN, bon du transporteur, capture du virement instantané ;
 * lecture automatique (VIN, virement) si disponible, VIN tapé sinon. Rien n'est débloqué automatiquement : le fondateur est prévenu.
 * Validation (reservations-admin, fondateur) : « Argent reçu sur le compte – valider » → paiement confirmé, dossier carte grise complété
 * (mandat + certificat de vente avec VIN, COC, cachet) puis e-mail « Carte grise à valider » au fondateur ; l'envoi à NK Services reste
 * le clic séparé existant (/carte-grise-admin). Chargeur à expédier.
 * État : reservations.secure_delivery (jsonb), notes de la réservation. Fichiers : stockage privé driver-docs/livraison-securisee/<id>/.
 */
import { createHash, randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms, SITE } from "./brevo";
import { applyStoredSecrets } from "./integrations";
import { avantJourJ, appendNote, euro, packLines, reference, RIB, type PackLine, type PackReservation } from "./delivery-pack";
import { GUIDE_URL, intlPhone } from "./delivery-finalize";
import { DRIVER_BUCKET } from "./driver-docs";
import { CARTE_GRISE_FILE_LABEL, PLATE_PHOTO_KEY, PLATE_PHOTO_LABEL, PREP_KEYS } from "./carte-grise";
import { CARTE_GRISE_BUCKET, findDossier, type CarteGriseDossier } from "./carte-grise-server";
import { stampMandat } from "./mandat-cachet";
import { certificatPdf, findCocByVin, prepDossier, prepLinks, RES_PREP_COLS, type PrepReservation } from "./carte-grise-prep";
import { CACHET_FILE, getCompanyDoc } from "./company-docs";
import { readVinFromImage, visionModel } from "./vin-read";
import { VIN_FORMAT, cleanVin, vinCheckOk } from "./vin";
import { onDelivered, analyseDossier } from "./stock";
import { writeMandat, type MandatClient, type MandatPdf } from "../app/reservation-carte-grise/mandat";

type DB = SupabaseClient;
export const SECURE_TOKEN = /^[a-f0-9]{32}$/;
export const SECURE_FOLDER = "livraison-securisee";
export const RECEPTION_KEYS = ["plaque", "bon_livraison", "virement"] as const;
export type ReceptionKey = (typeof RECEPTION_KEYS)[number];
export const RECEPTION_LABEL: Record<ReceptionKey, string> = { plaque: "Photo de la plaque VIN", bon_livraison: "Bon de livraison du transporteur", virement: "Capture du virement instantané" };
export const SECURE_MAX_FILE = 15 * 1024 * 1024;
const OWNER_SMS = () => process.env.OWNER_SMS_PHONE || "0689781710";
export const OWNER_PHONE = "06 89 78 17 10";

export type SdFile = { key: string; path: string; name: string; type: string; size: number; at: string };
export type TransferCheck = {
  available: boolean; error?: string;
  montant?: number | null; beneficiaire?: string; iban?: string; date?: string; instantane?: boolean | null; statut?: string; libelle?: string;
  checks?: { montant: boolean | null; beneficiaire: boolean | null; date: boolean | null; iban: boolean | null };
  verdict?: "cohérent" | "à vérifier";
};
export type VinAi = { available: boolean; error?: string; vin?: string | null; raw?: string; check_ok?: boolean; doubt?: string };
export type SecureDelivery = {
  token: string; created_at: string; created_by?: string;
  engagement?: {
    signed_at: string; ip: string; ua: string; signer: string; version: string; text: string; total: number | null;
    signature_path: string; signature_w: number; signature_h: number; pdf_path: string; mandat_path: string;
    client: MandatClient; adresse_livraison: string; adresse_ok: boolean; adresse_correction?: string;
  };
  reception_pending?: { files: SdFile[]; ai?: { plate_path?: string; vin?: VinAi; transfer_path?: string; transfer?: TransferCheck } };
  reception?: {
    at: string; ip: string; ua: string; vin: string; vin_source: "saisi" | "lecture automatique"; vin_typed?: string | null;
    files: SdFile[]; ai: { vin: VinAi; transfer: TransferCheck }; flags: string[]; count?: number;
  };
  docs?: { vin: string; at: string; mandat_path?: string; certificat_path?: string; warnings: string[] };
  paiement_verifie?: { at: string; by: string; carte_grise?: string; dossier_id?: number };
  chargeur?: { a_expedier_at: string; adresse: string; expedie_at?: string };
};
export type SecureReservation = PackReservation & { secure_delivery?: SecureDelivery | null; cg_prep_token?: string | null; vin?: string | null };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const nowFr = () => new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
const dayFr = (iso?: string) => new Date(iso || Date.now()).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
const parisIsoDay = (iso?: string) => new Date(iso || Date.now()).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const safeName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-60) || "document";
const ascii = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
export const secureUrl = (token: string) => `${SITE}/livraison-securisee/${token}`;
export const receptionUrl = (token: string) => `${SITE}/livraison-securisee/${token}/reception`;
export const adminUrl = (id: number) => `${SITE}/reservations-admin?securise=${id}`;
export const HOW_URL = `${SITE}/livraison-securisee/comment-ca-marche`;
const sdOf = (r: SecureReservation): SecureDelivery | null => (r.secure_delivery && typeof r.secure_delivery === "object" && r.secure_delivery.token ? r.secure_delivery : null);
const fullAddress = (r: Pick<PackReservation, "adresse" | "code_postal" | "ville">) => [r.adresse, [r.code_postal, r.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ");
/** Prénom affiché (même règle que le pack de livraison). */
const prenomOf = (r: Pick<PackReservation, "prenom" | "nom">) => {
  const p = (r.prenom || r.nom || "").trim().split(/\s+/)[0] || "";
  return p.toLowerCase().replace(/(^|[-'])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).slice(0, 25);
};
const withTimeout = <T,>(p: Promise<T>, ms: number, msg: string) => Promise.race([p, new Promise<never>((_, ko) => setTimeout(() => ko(new Error(msg)), ms))]);

/* ───────────── Base ───────────── */

export async function reservationBySecureToken(sb: DB, token: string): Promise<SecureReservation | null> {
  if (!SECURE_TOKEN.test(token)) return null;
  const { data, error } = await sb.from("reservations").select("*").eq("secure_delivery->>token", token).maybeSingle();
  if (error) { console.error("[SECURE] jeton", error.message); return null; }
  return (data as SecureReservation) || null;
}

/** Écrit une partie de secure_delivery (relu juste avant, pour ne rien écraser). */
async function patchSd(sb: DB, id: number, patch: Partial<SecureDelivery> | ((sd: SecureDelivery) => Partial<SecureDelivery>), extra: Record<string, unknown> = {}) {
  const { data } = await sb.from("reservations").select("secure_delivery").eq("id", id).maybeSingle();
  const cur = (data?.secure_delivery || {}) as SecureDelivery;
  const next = { ...cur, ...(typeof patch === "function" ? patch(cur) : patch) };
  const { error } = await sb.from("reservations").update({ secure_delivery: next, updated_at: new Date().toISOString(), ...extra }).eq("id", id);
  if (error) throw new Error(error.message);
  return next;
}

/** Crée (ou reprend) le lien du client. N'envoie rien. */
export async function ensureSecureLink(sb: DB, id: number, by: string) {
  const { data: r, error } = await sb.from("reservations").select("id,prenom,nom,telephone,statut,secure_delivery").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!r) throw Object.assign(new Error("Réservation introuvable"), { status: 404 });
  if (r.statut === "Annulée") throw Object.assign(new Error("Réservation annulée"), { status: 409 });
  let sd = (r.secure_delivery || null) as SecureDelivery | null;
  if (!sd?.token) {
    sd = await patchSd(sb, id, { token: randomBytes(16).toString("hex"), created_at: new Date().toISOString(), created_by: by });
    await appendNote(sb, id, `🛡️ Lien « livraison sécurisée » créé par ${by} (non envoyé automatiquement)`);
  }
  return { token: sd.token, ...secureMessages(r as SecureReservation, sd.token) };
}

/** Textes prêts à envoyer (WhatsApp / SMS) : étape 1, étape 2, consigne au transporteur. */
export function secureMessages(r: Pick<PackReservation, "prenom" | "nom" | "telephone" | "adresse" | "code_postal" | "ville">, token: string) {
  const p = prenomOf(r as PackReservation);
  const hi = `Bonjour${p ? " " + p : ""},`;
  const url = secureUrl(token); const rec = receptionUrl(token);
  const step1 = `${hi} voici votre page de livraison NeoDrive : le récapitulatif de votre commande, vos documents pour la carte grise et votre engagement à signer au doigt (5 minutes) : ${url}\n\nComment se passe la livraison, et pourquoi le chargeur et la carte grise partent après le paiement : ${HOW_URL}\n\nÀ faire dès aujourd'hui : ajoutez notre RIB comme bénéficiaire dans votre application bancaire (certaines banques demandent jusqu'à 48 h).\n\nL'équipe NeoDrive`;
  const step2 = `${hi} à la réception de votre NeoDrive : prenez en photo la plaque du numéro de série et le bon du transporteur, faites le virement instantané puis envoyez la capture ici : ${rec}\n\nL'équipe NeoDrive`;
  const name = `${r.prenom || ""} ${r.nom || ""}`.trim();
  const transporteur = `Livraison NeoDrive pour ${name || "le client"} – ${fullAddress(r as PackReservation)}${r.telephone ? ` – tél. ${r.telephone}` : ""}.\nRemettre la voiture UNIQUEMENT à ${name || "la personne qui a commandé"}, après contrôle de sa pièce d'identité (nom identique).\nAucun encaissement, aucun document à remettre. Voiture livrée sans chargeur. Faire signer le bon de livraison.\nEn cas de doute : appeler NeoDrive au ${OWNER_PHONE}.`;
  const wa = (t: string) => r.telephone ? `https://wa.me/${intlPhone(r.telephone)}?text=${encodeURIComponent(t)}` : null;
  const sms = (t: string) => r.telephone ? `sms:+${intlPhone(r.telephone)}?&body=${encodeURIComponent(t)}` : null;
  return { url, reception_url: rec, step1, step2, transporteur, whatsapp1: wa(step1), whatsapp2: wa(step2), sms1: sms(step1), sms2: sms(step2) };
}

/* ───────────── Texte de l'engagement ───────────── */

export function engagementParagraphs(x: { signer: string; modele: string; couleur: string; total: number | null; ref: string; adresse: string }) {
  const total = x.total == null ? "à confirmer" : `${euro(x.total)} TTC`;
  return [
    `Je soussigné(e) ${x.signer} passe commande ferme auprès de MK HOLDING SAS (NeoDrive, SIREN 908 645 393) du véhicule ${x.modele}${x.couleur ? ` (${x.couleur})` : ""}, pour un montant total de ${total} (référence ${x.ref}), livré à l'adresse suivante : ${x.adresse || "à préciser"}.`,
    `Je m'engage à payer l'intégralité de ce montant par virement instantané le jour de la livraison, à la remise du véhicule, sur le compte de MK HOLDING (IBAN ${RIB.iban}, BIC ${RIB.bic}), avec le libellé ${x.ref}.`,
    `Le véhicule reste la propriété de MK HOLDING SAS jusqu'au paiement intégral du prix (réserve de propriété, articles 2367 et suivants du Code civil). Jusqu'à ce paiement, je m'engage à ne pas le vendre, le prêter ni le céder.`,
    `Le véhicule est livré par un transporteur partenaire, rétroviseurs montés et batterie chargée à environ 80 %, sans son chargeur et sans ses documents (certificat de conformité et carte grise). Le chargeur et les documents me sont envoyés dès que le paiement est reçu sur le compte de MK HOLDING ; la demande de carte grise est alors lancée.`,
    `Le transporteur remet le véhicule uniquement à la personne qui a signé ce document, après vérification de sa pièce d'identité. Il n'encaisse aucun paiement et ne remet aucun document.`,
    `Je confirme mon identité et certifie que la pièce d'identité transmise sur cette page est la mienne.`,
    `Si le prix n'est pas payé après la remise du véhicule, MK HOLDING SAS pourra demander la restitution du véhicule au titre de la réserve de propriété et engager une action en justice pour obtenir le paiement ou la restitution.`,
    `Je signe également le mandat d'immatriculation, qui autorise MK HOLDING (NeoDrive) à faire la carte grise à mon nom ; le numéro de série (VIN) du véhicule y sera ajouté à sa réception.`,
    `Vente à distance : je dispose d'un droit de rétractation de 14 jours à compter de la réception du véhicule, sans avoir à me justifier (articles L221-18 et suivants du Code de la consommation). Pour l'exercer, je préviens MK HOLDING SAS par écrit (e-mail ou courrier) ; le véhicule doit être restitué dans l'état où je l'ai reçu, les frais de retour sont à ma charge, et les sommes versées me sont remboursées dans les délais légaux après la restitution du véhicule.`,
    `Mes pièces d'identité et de domicile servent uniquement à vérifier mon identité à la livraison et à faire ma carte grise ; elles sont conservées le temps nécessaire à ces démarches et aux obligations légales de MK HOLDING SAS, puis supprimées (RGPD : droit d'accès et de suppression sur simple demande).`,
    `J'ai lu et j'accepte ces conditions ainsi que les conditions générales de vente (easydrive-auto.fr/cgv).`,
  ];
}
/** Version du modèle de texte : à changer à chaque modification des paragraphes (v2 : rétractation 14 jours + RGPD). */
export const ENGAGEMENT_TEXT_VERSION = "v2";
const versionOf = (paras: string[]) => `${ENGAGEMENT_TEXT_VERSION}-${createHash("sha256").update(`${ENGAGEMENT_TEXT_VERSION}\n${paras.join("\n")}`).digest("hex").slice(0, 16)}`;

/** Titulaire (carte grise) : coordonnées du dossier carte grise si le client les a données, sinon celles de la réservation. */
function holderOf(r: SecureReservation, d: CarteGriseDossier | null): MandatClient {
  const s = (d || r) as unknown as Record<string, unknown>;
  const v = (k: keyof MandatClient) => String(s[k] ?? (r as unknown as Record<string, unknown>)[k] ?? "").trim();
  return { prenom: v("prenom"), nom: v("nom"), adresse: v("adresse"), code_postal: v("code_postal"), ville: v("ville"), telephone: v("telephone"), email: v("email") };
}
function engagementFor(r: SecureReservation, d: CarteGriseDossier | null, total: number | null) {
  const h = holderOf(r, d);
  const signer = `${h.prenom} ${h.nom}`.trim() || `${r.prenom || ""} ${r.nom || ""}`.trim();
  const paragraphs = engagementParagraphs({ signer, modele: r.modele || "NeoDrive", couleur: r.couleur || "", total, ref: reference(r), adresse: fullAddress(r) });
  return { signer, paragraphs, version: versionOf(paragraphs), holder: h };
}

/* ───────────── Vue client ───────────── */

const piecesOf = (d: CarteGriseDossier | null) => Object.fromEntries(PREP_KEYS.map(k => {
  const n = (d?.files || []).filter(f => f.key === k && !f.superseded).length;
  const p = d?.doc_check?.pieces?.[k];
  return [k, { files: n, status: n ? (p && p.files ? p.status : "reçu") : "manquant", reason: p?.status === "à refaire" ? p.reason : "" }];
})) as Record<(typeof PREP_KEYS)[number], { files: number; status: string; reason: string }>;

export async function publicSecureView(sb: DB, r: SecureReservation) {
  const sd = sdOf(r)!;
  const { lines, total } = packLines(r);
  // Lien « préparer ma carte grise » de la réservation (jeton créé au besoin) : les pièces passent par le circuit carte grise existant.
  let cgToken = r.cg_prep_token || "";
  if (!cgToken) { const l = await prepLinks(sb, [r.id]).catch(() => []); cgToken = (l[0]?.link || "").split("/").pop() || ""; }
  const d = await prepDossier(sb, r.id);
  const e = engagementFor(r, d, total);
  return {
    ok: true, reference: reference(r), prenom: prenomOf(r), modele: r.modele || "NeoDrive", couleur: r.couleur || "",
    lines: lines as PackLine[], total, adresse: fullAddress(r), client: e.holder, cgToken, pieces: piecesOf(d),
    rib: RIB, avantJourJ: avantJourJ(total), phone: OWNER_PHONE,
    engagement: { paragraphs: e.paragraphs, version: e.version, signer: e.signer },
    signed: sd.engagement ? { at: sd.engagement.signed_at, signer: sd.engagement.signer } : null,
    reception: sd.reception ? { at: sd.reception.at, vin_tail: sd.reception.vin.slice(-6) } : null,
    paid: !!r.paiement_confirme_at || !!sd.paiement_verifie, cancelled: r.statut === "Annulée",
  };
}
export type SecureView = Awaited<ReturnType<typeof publicSecureView>>;

/* ───────────── PDF (pdf-lib) ───────────── */

const MM = 72 / 25.4;
const safeFor = (font: PDFFont) => (t: string) => { const s = t.replace(/[  ]/g, " "); try { font.encodeText(s); return s; } catch { return [...s].map(ch => { try { font.encodeText(ch); return ch; } catch { return ch.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7E]/g, "-"); } }).join(""); } };
function wrapText(font: PDFFont, size: number, t: string, max: number) {
  const out: string[] = []; let line = "";
  for (const w of t.split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && font.widthOfTextAtSize(next, size) > max) { out.push(line); line = w; } else line = next; }
  if (line) out.push(line);
  return out;
}
const pngOf = (dataUrl: string) => Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64");

/** Adaptateur pdf-lib des méthodes jsPDF du mandat (mm, origine en haut à gauche), images PNG intégrées à l'avance. */
function mandatAdapter(pdf: PDFDocument, page: PDFPage, font: PDFFont, images: Map<string, PDFImage>): MandatPdf {
  let size = 16; const H = page.getHeight(); const safe = safeFor(font);
  const wrap = (t: string, max?: number) => max ? wrapText(font, size, safe(t), max * MM) : [safe(t)];
  return {
    setFontSize: n => { size = n; },
    text: (t, x, y, o) => wrap(t, o?.maxWidth).forEach((l, i) => page.drawText(l, { x: x * MM, y: H - (y * MM + i * size * 1.15), size, font, color: rgb(0, 0, 0) })),
    line: (x1, y1, x2, y2) => page.drawLine({ start: { x: x1 * MM, y: H - y1 * MM }, end: { x: x2 * MM, y: H - y2 * MM }, thickness: 0.57, color: rgb(0, 0, 0) }),
    addImage: (data, _f, x, y, w, h) => { const img = images.get(data); if (img) page.drawImage(img, { x: x * MM, y: H - (y + h) * MM, width: w * MM, height: h * MM }); },
    setProperties: p => { if (p.subject) pdf.setSubject(p.subject); },
  };
}

/** Mandat d'immatriculation (même texte et mise en page que le formulaire du site), signé au doigt, VIN si connu. */
export async function mandatPdf(client: MandatClient, date: string, sig: { png: Uint8Array; w: number; h: number }, vin?: string) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const img = await pdf.embedPng(sig.png);
  const key = "signature";
  pdf.setTitle("Mandat d'immatriculation"); pdf.setAuthor("MK HOLDING SAS – NeoDrive");
  writeMandat(mandatAdapter(pdf, page, font, new Map([[key, img]])), client, date, { png: key, w: sig.w, h: sig.h }, vin || undefined);
  return pdf.save();
}

/** Cachet et signature MK HOLDING (entreprise/cachet-et-signature.png) en bas du certificat de vente. null si le cachet manque. */
async function stampCertificat(sb: DB, buf: Uint8Array) {
  const stamp = await getCompanyDoc(sb, CACHET_FILE);
  if (!stamp) return null;
  const pdf = await PDFDocument.load(buf);
  const page = pdf.getPage(0); const H = page.getHeight();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const img = stamp[0] === 0x89 && stamp[1] === 0x50 ? await pdf.embedPng(stamp) : await pdf.embedJpg(stamp);
  const k = Math.min((50 * MM) / img.width, (34 * MM) / img.height);
  const x = 128 * MM, top = H - 222 * MM;
  page.drawText("Le vendeur – MK HOLDING SAS", { x, y: top + 12, size: 8.5, font });
  page.drawText("Cachet et signature", { x, y: top + 2, size: 8.5, font });
  page.drawImage(img, { x, y: top - img.height * k - 6, width: img.width * k, height: img.height * k });
  page.drawText(`Fait à Muret, le ${dayFr()}`, { x, y: top - img.height * k - 18, size: 8.5, font });
  return pdf.save();
}

/** Engagement signé : texte exact, signature, horodatage, IP et navigateur. */
export async function engagementPdf(x: { ref: string; paragraphs: string[]; signer: string; at: string; ip: string; ua: string; version: string; adresseOk: boolean; correction?: string }, sig: Uint8Array) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const safe = safeFor(font); const W = 595.28, Hh = 841.89, M = 50, max = W - 2 * M;
  let page = pdf.addPage([W, Hh]); let y = Hh - M;
  const write = (t: string, o: { size?: number; f?: PDFFont; gap?: number; color?: [number, number, number] } = {}) => {
    const size = o.size || 10; const f = o.f || font;
    for (const l of wrapText(f, size, safe(t), max)) {
      if (y < M + 20) { page = pdf.addPage([W, Hh]); y = Hh - M; }
      page.drawText(l, { x: M, y, size, font: f, color: rgb(...(o.color || [0.09, 0.13, 0.18])) }); y -= size * 1.35;
    }
    y -= o.gap ?? 6;
  };
  pdf.setTitle(`Engagement livraison sécurisée ${x.ref}`); pdf.setAuthor("MK HOLDING SAS – NeoDrive");
  write("NeoDrive – MK HOLDING SAS, 31 rue Jean Nougaro, 31600 Muret – SIREN 908 645 393", { size: 8.5, color: [0.36, 0.4, 0.45] });
  write("ENGAGEMENT DE COMMANDE – LIVRAISON SÉCURISÉE", { size: 15, f: bold, gap: 2 });
  write(`Référence ${x.ref}`, { size: 10, gap: 12 });
  x.paragraphs.forEach((p, i) => write(`${i + 1}. ${p}`, { gap: 7 }));
  write(x.adresseOk ? "Adresse de livraison confirmée par le client." : `Adresse de livraison signalée comme inexacte par le client${x.correction ? ` : « ${x.correction} »` : ""}.`, { gap: 12 });
  const img = await pdf.embedPng(sig);
  const k = Math.min(200 / img.width, 70 / img.height);
  if (y < M + 150) { page = pdf.addPage([W, Hh]); y = Hh - M; }
  write(`Signé au doigt par ${x.signer}, mention « Lu et approuvé », le ${new Date(x.at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} (heure de Paris).`, { f: bold });
  page.drawImage(img, { x: M, y: y - img.height * k, width: img.width * k, height: img.height * k }); y -= img.height * k + 14;
  write(`Preuve technique : adresse IP ${x.ip || "inconnue"} · navigateur ${x.ua || "inconnu"} · version du texte ${x.version} · horodatage ${x.at}`, { size: 7.5, color: [0.36, 0.4, 0.45] });
  return pdf.save();
}

/* ───────────── Étape 1 : signature ───────────── */

export async function signEngagement(sb: DB, r: SecureReservation, b: { png?: unknown; w?: unknown; h?: unknown; version?: unknown; accept?: unknown; mandat?: unknown; adresse_ok?: unknown; adresse_correction?: unknown }, meta: { ip: string; ua: string }) {
  const sd = sdOf(r)!;
  if (sd.engagement) return { ok: true, already: true };
  if (r.statut === "Annulée") throw Object.assign(new Error("Réservation annulée"), { status: 409 });
  const { total } = packLines(r);
  if (total == null) throw Object.assign(new Error("Le montant de votre commande n'est pas encore confirmé : appelez-nous."), { status: 409 });
  const d = await prepDossier(sb, r.id);
  const p = piecesOf(d);
  if (!p.cni.files) throw Object.assign(new Error("Ajoutez d'abord votre pièce d'identité."), { status: 400 });
  if (!p.justificatif_domicile.files) throw Object.assign(new Error("Ajoutez d'abord votre justificatif de domicile."), { status: 400 });
  const e = engagementFor(r, d, total);
  if (String(b.version || "") !== e.version) throw Object.assign(new Error("Les informations ont changé : rechargez la page et relisez l'engagement."), { status: 409 });
  if (b.accept !== true || b.mandat !== true) throw Object.assign(new Error("Cochez les deux cases pour signer."), { status: 400 });
  const png = String(b.png || "");
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(png) || png.length > 800_000) throw Object.assign(new Error("Signature invalide : signez à nouveau."), { status: 400 });
  const sig = pngOf(png);
  const adresseOk = b.adresse_ok === true;
  const correction = String(b.adresse_correction || "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (!adresseOk && !correction) throw Object.assign(new Error("Confirmez l'adresse de livraison ou indiquez la bonne adresse."), { status: 400 });
  const at = new Date().toISOString();
  const base = `${SECURE_FOLDER}/${r.id}/engagement-${Date.now()}`;
  const date = dayFr(at);
  const [epdf, mpdf] = await Promise.all([
    engagementPdf({ ref: reference(r), paragraphs: e.paragraphs, signer: e.signer, at, ip: meta.ip, ua: meta.ua, version: e.version, adresseOk, correction }, sig),
    mandatPdf(e.holder, date, { png: sig, w: Number(b.w) || 600, h: Number(b.h) || 200 }),
  ]);
  const store = async (path: string, buf: Uint8Array, type: string) => { const { error } = await sb.storage.from(DRIVER_BUCKET).upload(path, buf, { contentType: type, upsert: false }); if (error) throw new Error(`Enregistrement impossible : ${error.message}`); };
  await store(`${base}-signature.png`, sig, "image/png");
  await store(`${base}.pdf`, epdf, "application/pdf");
  await store(`${base}-mandat-sans-vin.pdf`, mpdf, "application/pdf");
  const engagement: NonNullable<SecureDelivery["engagement"]> = {
    signed_at: at, ip: meta.ip, ua: meta.ua.slice(0, 400), signer: e.signer, version: e.version, text: e.paragraphs.map((t, i) => `${i + 1}. ${t}`).join("\n"), total,
    signature_path: `${base}-signature.png`, signature_w: Number(b.w) || 600, signature_h: Number(b.h) || 200, pdf_path: `${base}.pdf`, mandat_path: `${base}-mandat-sans-vin.pdf`,
    client: e.holder, adresse_livraison: fullAddress(r), adresse_ok: adresseOk, ...(correction ? { adresse_correction: correction } : {}),
  };
  // Une seule signature : écriture conditionnelle (aucune autre signature enregistrée entre-temps).
  const { data: cur } = await sb.from("reservations").select("secure_delivery").eq("id", r.id).maybeSingle();
  const curSd = (cur?.secure_delivery || null) as SecureDelivery | null;
  if (!curSd?.token || curSd.token !== sd.token) throw Object.assign(new Error("Lien invalide"), { status: 404 });
  if (curSd.engagement) return { ok: true, already: true };
  const { data: won, error: werr } = await sb.from("reservations").update({ secure_delivery: { ...curSd, engagement }, updated_at: new Date().toISOString() })
    .eq("id", r.id).filter("secure_delivery->engagement", "is", null).select("id");
  if (werr) throw new Error(werr.message);
  if (!won?.length) return { ok: true, already: true };
  await appendNote(sb, r.id, `🛡️ Livraison sécurisée : engagement + mandat signés au doigt par ${e.signer} (${euro(total)}, IP ${meta.ip || "?"})${adresseOk ? "" : ` · ⚠️ adresse à corriger : « ${correction} »`}`);
  // Copie au client (et au fondateur) : ce qu'il a signé.
  try {
    await applyStoredSecrets().catch(() => {});
    if (brevoReady()) {
      const att = [{ name: `engagement-neodrive-${reference(r)}.pdf`, content: Buffer.from(epdf).toString("base64") }];
      const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#16202e;max-width:580px"><p>Bonjour ${esc(prenomOf(r))},</p><p>Merci, votre engagement de commande et votre mandat d'immatriculation sont bien signés. Vous trouverez votre engagement en pièce jointe.</p><p><b>À faire dès aujourd'hui :</b> ajoutez notre RIB comme bénéficiaire dans votre application bancaire (titulaire ${RIB.titulaire}, IBAN <span style="font-family:Consolas,monospace">${RIB.ibanCompact}</span>).</p><p>Le jour de la livraison, gardez cette page : ${secureUrl(sd.token).replace("https://", "")}/reception</p><p>Tout le déroulé expliqué simplement : <a href="${HOW_URL}">${HOW_URL.replace("https://", "")}</a></p><p>À très bientôt,<br>L'équipe NeoDrive</p></div>`;
      if (/@/.test(r.email || "")) await sendEmail(r.email, e.signer, `Votre engagement de commande NeoDrive (${reference(r)})`, html, att, { cc: [OWNER_EMAIL], replyTo: OWNER_EMAIL });
      else await sendEmail(OWNER_EMAIL, "Mansour", `🛡️ Engagement signé : ${e.signer} (${reference(r)})`, `<p>${esc(e.signer)} a signé l'engagement et le mandat (pas d'e-mail client connu).</p><p><a href="${adminUrl(r.id)}">Voir le dossier</a></p>`, att);
    }
  } catch (err) { console.error("[SECURE] e-mail engagement", err); }
  return { ok: true };
}

/* ───────────── Étape 2 : lecture automatique ───────────── */

async function toJpeg(buf: Uint8Array, mime: string) {
  try { const sharp = (await import("sharp")).default; return { buf: new Uint8Array(await sharp(buf, { failOn: "none" }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()), mime: "image/jpeg" }; }
  catch { return { buf, mime }; }
}
async function download(sb: DB, path: string) {
  const { data } = await sb.storage.from(DRIVER_BUCKET).download(path);
  return data ? { buf: new Uint8Array(await data.arrayBuffer()), type: data.type } : null;
}

/** VIN lu sur la photo de la plaque (lib/vin-read). Ne lève jamais d'erreur : « non disponible » si la lecture échoue. */
async function aiVin(sb: DB, f: SdFile): Promise<VinAi> {
  try {
    await applyStoredSecrets().catch(() => {});
    const got = await download(sb, f.path);
    if (!got) return { available: false, error: "photo introuvable" };
    const j = await toJpeg(got.buf, f.type || got.type || "image/jpeg");
    const out = await withTimeout(readVinFromImage(j.buf, j.mime), 30_000, "lecture trop longue");
    return { available: true, vin: out.vin, raw: out.raw, check_ok: out.check_ok, doubt: out.doubt };
  } catch (e) { return { available: false, error: (e as Error).message.slice(0, 200) }; }
}

/** IBAN lu sur la capture comparé à celui de MK HOLDING (null : rien de lisible). */
export function ibanCheck(raw: string): boolean | null {
  const s = String(raw || "").toUpperCase().replace(/\s/g, "");
  const tail = s.replace(/[^A-Z0-9]/g, "").slice(-4);
  if (tail.length < 4) return null;
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return s === RIB.ibanCompact;
  return RIB.ibanCompact.endsWith(tail);
}
const TRANSFER_INSTRUCTIONS = `Tu lis une capture d'écran de confirmation de virement bancaire (application bancaire française).
Extrais uniquement ce qui est écrit, sans rien inventer. Réponds uniquement en JSON :
{"montant": <nombre en euros ou null>, "beneficiaire": "<nom du bénéficiaire ou vide>", "iban": "<IBAN du bénéficiaire, même partiel, ou vide>", "date": "<AAAA-MM-JJ ou vide>", "instantane": <true si virement instantané indiqué, false si non, null si inconnu>, "statut": "<statut affiché (effectué, en cours, programmé...) ou vide>", "libelle": "<libellé/référence ou vide>"}`;

/** Contrôle de la capture du virement (montant, bénéficiaire MK HOLDING, date). Indicatif : ne remplace jamais la vérification sur le compte. */
async function aiTransfer(sb: DB, f: SdFile, expected: { total: number | null; day: string }): Promise<TransferCheck> {
  try {
    await applyStoredSecrets().catch(() => {});
    const key = process.env.OPENAI_API_KEY; if (!key) return { available: false, error: "lecture automatique non configurée" };
    const got = await download(sb, f.path);
    if (!got) return { available: false, error: "capture introuvable" };
    const isPdf = (f.type || got.type) === "application/pdf";
    const j = isPdf ? { buf: got.buf, mime: "application/pdf" } : await toJpeg(got.buf, f.type || got.type || "image/jpeg");
    const b64 = Buffer.from(j.buf).toString("base64");
    const part = isPdf ? { type: "input_file", filename: "virement.pdf", file_data: `data:application/pdf;base64,${b64}` } : { type: "input_image", image_url: `data:${/^image\/(jpeg|png|webp|gif)$/.test(j.mime) ? j.mime : "image/jpeg"};base64,${b64}`, detail: "high" };
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30_000);
    let txt = "";
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST", signal: ctl.signal, headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ model: visionModel(), instructions: TRANSFER_INSTRUCTIONS, input: [{ role: "user", content: [{ type: "input_text", text: "Lis cette confirmation de virement. Réponds en json." }, part] }], text: { format: { type: "json_object" } }, max_output_tokens: 300 }),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) return { available: false, error: `lecture impossible (${res.status})` };
      txt = (out?.output || []).flatMap((x: { content?: unknown[] }) => x.content || []).filter((x: { type?: string }) => x.type === "output_text").map((x: { text?: string }) => x.text || "").join("");
    } finally { clearTimeout(t); }
    let o: Record<string, unknown> = {};
    try { o = JSON.parse(txt); } catch { return { available: false, error: "réponse illisible" }; }
    const montant = o.montant == null || o.montant === "" ? null : Number(String(o.montant).replace(/\s/g, "").replace(",", "."));
    const beneficiaire = String(o.beneficiaire || "").slice(0, 120); const iban = String(o.iban || "").replace(/\s/g, "").toUpperCase().slice(0, 40);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(o.date || "")) ? String(o.date) : "";
    const checks = {
      montant: montant == null || !Number.isFinite(montant) || expected.total == null ? null : Math.abs(montant - expected.total) < 1,
      beneficiaire: beneficiaire ? /mk\s*holding/i.test(beneficiaire) : null,
      date: date ? date === expected.day : null,
      // IBAN souvent masqué (« FR76 •••• 1008 ») : 4 derniers caractères ; IBAN complet : égalité stricte.
      iban: ibanCheck(iban),
    };
    const verdict = checks.montant === true && checks.beneficiaire === true && checks.date !== false && checks.iban !== false ? "cohérent" : "à vérifier";
    return { available: true, montant: Number.isFinite(montant as number) ? montant : null, beneficiaire, iban, date, instantane: typeof o.instantane === "boolean" ? o.instantane : null, statut: String(o.statut || "").slice(0, 60), libelle: String(o.libelle || "").slice(0, 120), checks, verdict };
  } catch (e) { return { available: false, error: ((e as Error).name === "AbortError" ? "lecture trop longue" : (e as Error).message).slice(0, 200) }; }
}

/* ───────────── Étape 2 : réception ───────────── */

export async function receptionUploads(sb: DB, r: SecureReservation, files: { key?: unknown; name?: unknown; type?: unknown; size?: unknown }[]) {
  const sd = sdOf(r)!;
  if (!sd.engagement) throw Object.assign(new Error("Signez d'abord votre engagement sur la page de livraison."), { status: 409 });
  if (sd.paiement_verifie) throw Object.assign(new Error("Votre paiement est déjà confirmé, merci !"), { status: 409 });
  if (!files.length || files.length > 3) throw Object.assign(new Error("Ajoutez vos photos"), { status: 400 });
  const out: { key: string; path: string; token: string }[] = [];
  for (const f of files) {
    const key = String(f.key || ""); const type = String(f.type || ""); const size = Number(f.size);
    if (!(RECEPTION_KEYS as readonly string[]).includes(key)) throw Object.assign(new Error("Document inconnu"), { status: 400 });
    if (!(size > 0) || size > SECURE_MAX_FILE) throw Object.assign(new Error("Fichier trop lourd (15 Mo maximum)"), { status: 400 });
    if (!/^(image\/[a-z0-9.+-]+|application\/pdf)?$/i.test(type) || (key === "plaque" && type === "application/pdf")) throw Object.assign(new Error(key === "plaque" ? "La plaque doit être une photo" : "Envoyez une photo ou un PDF"), { status: 400 });
    const path = `${SECURE_FOLDER}/${r.id}/reception-${key}-${randomBytes(4).toString("hex")}-${safeName(String(f.name || key))}`;
    const { data, error } = await sb.storage.from(DRIVER_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw Object.assign(new Error("Envoi momentanément indisponible"), { status: 502 });
    out.push({ key, path: data.path, token: data.token });
  }
  return { ok: true, bucket: DRIVER_BUCKET, uploads: out };
}

/**
 * Fichiers déposés + VIN tapé → lecture automatique (VIN sur la plaque, capture du virement), VIN retenu (tapé, sinon lu).
 * Sans VIN (lecture non disponible, rien de tapé) : demande au client de le taper, ses fichiers restent enregistrés.
 * Ensuite : VIN relié à la réservation, documents du dossier carte grise complétés, fondateur prévenu. Aucun déblocage automatique.
 */
export async function receptionComplete(sb: DB, r: SecureReservation, b: { files?: unknown; vin?: unknown }, meta: { ip: string; ua: string }, later: (fn: () => Promise<void>) => void) {
  const sd = sdOf(r)!;
  if (!sd.engagement) throw Object.assign(new Error("Signez d'abord votre engagement sur la page de livraison."), { status: 409 });
  if (sd.paiement_verifie) return { ok: true, done: true };
  const folder = `${SECURE_FOLDER}/${r.id}`;
  const { data: listed, error } = await sb.storage.from(DRIVER_BUCKET).list(folder, { limit: 500 });
  if (error) throw Object.assign(new Error("Envoi momentanément indisponible"), { status: 502 });
  const sizes = new Map((listed || []).map(f => [`${folder}/${f.name}`, Number((f.metadata as { size?: number } | null)?.size) || 0]));
  const at = new Date().toISOString();
  const incoming: SdFile[] = (Array.isArray(b.files) ? b.files : []).slice(0, 3).map(x => x as Record<string, unknown>).filter(x => {
    const key = String(x.key || ""); const path = String(x.path || "");
    const size = sizes.get(path) || 0;
    return (RECEPTION_KEYS as readonly string[]).includes(key) && path.startsWith(`${folder}/reception-${key}-`) && sizes.has(path) && size <= SECURE_MAX_FILE;
  }).map(x => ({ key: String(x.key), path: String(x.path), name: safeName(String(x.name || x.key)), type: String(x.type || ""), size: sizes.get(String(x.path)) || 0, at }));
  // Double envoi (double clic, réseau) : réception déjà enregistrée, aucun nouveau fichier ni VIN différent → rien à refaire.
  if (sd.reception && !sd.reception_pending && !incoming.length && (!cleanVin(b.vin) || cleanVin(b.vin) === sd.reception.vin)) return { ok: true, already: true };
  if (sd.reception && incoming.length && incoming.every(f => sd.reception!.files.some(x => x.path === f.path))) return { ok: true, already: true };
  // Fichiers déjà reçus (envoi précédent sans VIN) + nouveaux.
  const prev = sd.reception_pending?.files || sd.reception?.files || [];
  const files = RECEPTION_KEYS.map(k => incoming.find(f => f.key === k) || prev.find(f => f.key === k)).filter(Boolean) as SdFile[];
  const missing = RECEPTION_KEYS.filter(k => !files.some(f => f.key === k));
  if (missing.length) {
    if (incoming.length) await patchSd(sb, r.id, { reception_pending: { files, ai: sd.reception_pending?.ai } });
    throw Object.assign(new Error(`Il manque : ${missing.map(k => RECEPTION_LABEL[k].toLowerCase()).join(", ")}`), { status: 400 });
  }
  const plate = files.find(f => f.key === "plaque")!; const transfer = files.find(f => f.key === "virement")!;
  const { total } = packLines(r);
  const ai = { ...(sd.reception_pending?.ai || {}) };
  await Promise.all([
    ai.plate_path === plate.path && ai.vin ? null : aiVin(sb, plate).then(v => { ai.vin = v; ai.plate_path = plate.path; }),
    ai.transfer_path === transfer.path && ai.transfer ? null : aiTransfer(sb, transfer, { total, day: parisIsoDay(at) }).then(t => { ai.transfer = t; ai.transfer_path = transfer.path; }),
  ]);
  const vinAi: VinAi = ai.vin || { available: false, error: "non disponible" };
  const transferAi: TransferCheck = ai.transfer || { available: false, error: "non disponible" };
  const typed = cleanVin(b.vin);
  if (typed && !VIN_FORMAT.test(typed)) {
    await patchSd(sb, r.id, { reception_pending: { files, ai } });
    return { ok: false, need_vin: true, ai_vin: vinAi.vin || null, error: "Le numéro de série doit faire 17 caractères (lettres et chiffres, sans I, O ni Q)." };
  }
  const vin = typed || vinAi.vin || "";
  if (!vin) {
    await patchSd(sb, r.id, { reception_pending: { files, ai } });
    return { ok: false, need_vin: true, ai_vin: null, error: vinAi.available ? "Le numéro n'a pas pu être lu sur la photo : tapez-le (17 caractères)." : "Lecture automatique non disponible : tapez le numéro de série (17 caractères)." };
  }
  const flags: string[] = [];
  if (!vinCheckOk(vin)) flags.push(`clé de contrôle du VIN ${vin} incorrecte (faute de frappe possible ou constructeur qui ne l'utilise pas)`);
  if (typed && vinAi.vin && typed !== vinAi.vin) flags.push(`VIN tapé (${typed}) différent du VIN lu sur la photo (${vinAi.vin})`);
  if (r.vin && r.vin !== vin) flags.push(`VIN de la réservation (${r.vin}) différent du VIN reçu (${vin})`);
  const { data: other } = await sb.from("reservations").select("id").eq("vin", vin).neq("id", r.id).limit(1);
  if (other?.length) flags.push(`VIN ${vin} déjà relié à la réservation n° ${other[0].id}`);
  if (transferAi.available && transferAi.verdict !== "cohérent") flags.push("capture du virement à vérifier (voir l'analyse)");
  const reception: NonNullable<SecureDelivery["reception"]> = {
    at, ip: meta.ip, ua: meta.ua.slice(0, 400), vin, vin_source: typed ? "saisi" : "lecture automatique", vin_typed: typed || null,
    files, ai: { vin: vinAi, transfer: transferAi }, flags, count: (sd.reception?.count || 0) + 1,
  };
  // VIN relié à la réservation (sans écraser un VIN déjà scanné ni prendre celui d'une autre réservation).
  const setVin = !r.vin && !other?.length;
  await patchSd(sb, r.id, { reception, reception_pending: undefined }, setVin ? { vin } : {});
  await appendNote(sb, r.id, `🛡️ Livraison sécurisée : réception déclarée par le client (VIN ${vin}, ${reception.vin_source}) + bon du transporteur + capture du virement. Paiement À VÉRIFIER sur le compte avant de valider.${flags.length ? ` ⚠️ ${flags.join(" ; ")}` : ""}`);
  later(async () => {
    let warn: string[] = [];
    try { warn = await fillDossier(sb, r.id, setVin || r.vin === vin ? vin : r.vin || vin); } catch (e) { warn = [`dossier carte grise : ${(e as Error).message}`]; }
    await notifyReception(sb, r, reception, warn).catch(e => console.error("[SECURE] alerte réception", e));
  });
  return { ok: true };
}

async function notifyReception(sb: DB, r: SecureReservation, rec: NonNullable<SecureDelivery["reception"]>, warn: string[]) {
  await applyStoredSecrets().catch(() => {});
  if (!brevoReady()) return;
  const who = `${r.prenom || ""} ${r.nom || ""}`.trim() || "Client";
  const { total } = packLines(r);
  const t = rec.ai.transfer;
  const tLine = t.available ? `Montant lu ${t.montant != null ? euro(t.montant) : "?"} (${t.checks?.montant ? "✅" : "⚠️"}), bénéficiaire « ${t.beneficiaire || "?"} » (${t.checks?.beneficiaire ? "✅" : "⚠️"}), date ${t.date || "?"} (${t.checks?.date ? "✅" : t.checks?.date === false ? "⚠️" : "?"}) : ${t.verdict}` : `analyse non disponible (${t.error || "?"})`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5"><p><b>${esc(who)}</b> (${reference(r)}) a déclaré la réception de sa voiture et envoyé la capture du virement.</p>
<p style="background:#fde8e7;border-radius:10px;padding:10px 12px"><b>Rien n'est débloqué automatiquement.</b> Une capture peut être fausse : vérifiez l'arrivée de ${total != null ? euro(total) : "la somme"} sur le compte, puis validez.</p>
<ul><li>VIN : <b>${esc(rec.vin)}</b> (${esc(rec.vin_source)}${rec.ai.vin.available ? `, lu : ${esc(rec.ai.vin.vin || "illisible")}` : ", lecture automatique non disponible"})</li><li>Virement : ${esc(tLine)}</li>${[...rec.flags, ...warn].map(f => `<li>⚠️ ${esc(f)}</li>`).join("")}</ul>
<p><a href="${adminUrl(r.id)}" style="display:inline-block;background:#e8592a;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Voir le dossier et valider</a></p></div>`;
  try { await sendEmail(OWNER_EMAIL, "Mansour", `🛡️ À vérifier : virement de ${who} (${total != null ? euro(total) : "?"})`, html); } catch (e) { console.error("[SECURE] e-mail fondateur", e); }
  try { await sendSms(OWNER_SMS(), `NeoDrive : ${who} a recu sa voiture (livraison securisee) et envoye la capture du virement${total != null ? ` de ${Math.round(total)} EUR` : ""}. Verifiez le compte avant de valider : ${adminUrl(r.id)}`, "transactional"); } catch (e) { console.error("[SECURE] SMS fondateur", e); }
}

/* ───────────── Dossier carte grise complet ───────────── */

/**
 * Complète le dossier carte grise de la réservation avec le VIN : mandat signé à l'étape 1 (régénéré avec le VIN), certificat de vente
 * (cachet MK HOLDING), photo de la plaque, COC par VIN. Les versions précédentes de ces pièces sont remplacées. Renvoie les remarques.
 */
export async function fillDossier(sb: DB, id: number, vin: string): Promise<string[]> {
  const warn: string[] = []; const lines: string[] = [];
  const { data: row } = await sb.from("reservations").select(`${RES_PREP_COLS},secure_delivery`).eq("id", id).maybeSingle();
  const r = row as (PrepReservation & { secure_delivery: SecureDelivery | null }) | null;
  const e = r?.secure_delivery?.engagement;
  if (!r || !e) return ["engagement non signé : dossier non complété"];
  const d = await prepDossier(sb, id);
  if (!d) return ["aucun dossier carte grise (pièces d'identité et de domicile absentes)"];
  const folder = `carte-grise/${d.folder}`;
  const add: { key: string; label: string; path: string; name: string; size: number; type: string }[] = [];
  const put = async (key: string, name: string, buf: Uint8Array, type: string) => {
    const path = `${folder}/${key}-securise-${randomBytes(4).toString("hex")}-${name}`;
    const { error } = await sb.storage.from(CARTE_GRISE_BUCKET).upload(path, buf, { contentType: type, upsert: false });
    if (error) throw new Error(error.message);
    add.push({ key, label: key === PLATE_PHOTO_KEY ? PLATE_PHOTO_LABEL : CARTE_GRISE_FILE_LABEL[key] || key, path, name, size: buf.length, type });
    return path;
  };
  const nom = ascii(e.client.nom || "client") || "client";
  let mandatPath: string | undefined; let certPath: string | undefined;
  // 1. Mandat signé à l'étape 1, avec le VIN.
  try {
    const sig = await download(sb, e.signature_path);
    if (!sig) throw new Error("signature introuvable");
    mandatPath = await put("mandat_carte_grise_signe", `mandat-carte-grise-${nom}.pdf`, await mandatPdf(e.client, dayFr(e.signed_at), { png: sig.buf, w: e.signature_w, h: e.signature_h }, vin), "application/pdf");
    lines.push(`✍️ Mandat signé au doigt le ${dayFr(e.signed_at)} (livraison sécurisée), VIN ${vin} ajouté`);
  } catch (err) { warn.push(`mandat non généré : ${(err as Error).message}`); }
  // 2. Certificat de vente au nom du titulaire (réserve de propriété tant que le paiement n'est pas confirmé), cachet MK HOLDING.
  try {
    const raw = await certificatPdf(r, d, vin);
    const stamped = await stampCertificat(sb, raw);
    if (!stamped) warn.push("cachet MK HOLDING absent (entreprise/cachet-et-signature.png) : certificat de vente non tamponné");
    certPath = await put("certificat_vente", `certificat-vente-${nom}.pdf`, stamped || raw, "application/pdf");
    lines.push(`📄 Certificat de vente généré${stamped ? " (cachet MK HOLDING)" : ""}`);
  } catch (err) { warn.push(`certificat de vente non généré : ${(err as Error).message}`); }
  // 3. Photo de la plaque.
  const plate = r.secure_delivery?.reception?.files.find(f => f.key === "plaque");
  if (plate && !(d.files || []).some(f => f.key === PLATE_PHOTO_KEY && !f.superseded && f.name === plate.name)) {
    try { const got = await download(sb, plate.path); if (got) await put(PLATE_PHOTO_KEY, plate.name, got.buf, plate.type || got.type || "image/jpeg"); } catch (err) { warn.push(`photo de la plaque non copiée : ${(err as Error).message}`); }
  }
  // 4. COC par VIN (jamais demandé au client).
  if (!(d.files || []).some(f => f.key === "coc" && !f.superseded)) {
    try { const coc = await findCocByVin(sb, vin, d.id); if (coc.buf) { await put("coc", `COC-${vin}.${coc.ext}`, coc.buf, coc.type); lines.push(`📎 ${coc.note}`); } else warn.push(coc.note); }
    catch (err) { warn.push(`COC non joint : ${(err as Error).message}`); }
  }
  const { data: fresh } = await sb.from("carte_grise_dossiers").select("files,fields,notes,vin").eq("id", d.id).maybeSingle();
  const replaced = new Set(add.map(f => f.key));
  const files = [...((fresh?.files || d.files || []) as CarteGriseDossier["files"]).map(f => replaced.has(f.key) && !f.superseded ? { ...f, superseded: true } : f), ...add];
  const fields = { ...((fresh?.fields || d.fields || {}) as Record<string, string>), prep_signed_at: e.signed_at, livraison_securisee: "1", mandat_carte_grise_signe_mode: `signé à l’écran au doigt le ${dayFr(e.signed_at)}, mention « Lu et approuvé » (livraison sécurisée)` };
  const notes = [fresh?.notes ?? d.notes, ...[...lines, ...warn.map(w => `⚠️ ${w}`)].map(l => `🛡️ ${nowFr()} : ${l}`)].filter(Boolean).join("\n");
  const { error } = await sb.from("carte_grise_dossiers").update({ files, fields, notes, ...(!fresh?.vin || fresh.vin !== vin ? { vin, vin_source: "livraison sécurisée (plaque client)" } : {}), updated_at: new Date().toISOString() }).eq("id", d.id);
  if (error) throw new Error(error.message);
  await patchSd(sb, id, { docs: { vin, at: new Date().toISOString(), mandat_path: mandatPath, certificat_path: certPath, warnings: warn } });
  return warn;
}

/* ───────────── Validation par le fondateur ───────────── */

/**
 * « Argent reçu sur le compte – valider » (fondateur, après vérification de sa banque) : paiement confirmé, voiture livrée, VIN relié,
 * stock et brouillon de facture, dossier carte grise complété (certificat « vendu », cachet) et « Carte grise à valider » au fondateur
 * (l'envoi à NK Services reste son clic séparé), tâche « chargeur à expédier », SMS et e-mail au client.
 */
export async function validatePayment(sb: DB, id: number, by: string) {
  const { data } = await sb.from("reservations").select("*").eq("id", id).maybeSingle();
  const r = data as SecureReservation | null;
  if (!r) throw Object.assign(new Error("Réservation introuvable"), { status: 404 });
  const sd = sdOf(r);
  if (!sd?.engagement) throw Object.assign(new Error("Engagement pas encore signé par le client."), { status: 409 });
  if (sd.paiement_verifie) return { ok: true, already: true };
  const vin = r.vin || sd.reception?.vin || "";
  if (!VIN_FORMAT.test(vin)) throw Object.assign(new Error("Numéro de série inconnu : la réception n'est pas encore déclarée (ou ajoutez le VIN dans le registre)."), { status: 409 });
  const at = new Date().toISOString();
  const livre = r.livre_at || sd.reception?.at || at;
  const adresse = fullAddress(r);
  const notes = [r.notes,
    `[${dayFr(at)}] 💶 Livraison sécurisée : argent reçu sur le compte, vérifié et validé par ${by}. Réserve de propriété levée, voiture livrée (VIN ${vin}).`,
    `[${dayFr(at)}] 📦 CHARGEUR À EXPÉDIER à ${`${r.prenom || ""} ${r.nom || ""}`.trim()}, ${adresse || "adresse à vérifier"} (livraison sécurisée).`,
  ].filter(Boolean).join("\n").slice(-4000);
  const { data: upd, error } = await sb.from("reservations").update({
    paiement_confirme_at: r.paiement_confirme_at || at, paiement_en_attente: false, statut: "Livrée", livre_at: livre, vin, notes, updated_at: at,
    secure_delivery: { ...sd, paiement_verifie: { at, by }, chargeur: { a_expedier_at: at, adresse } },
  }).eq("id", id).filter("secure_delivery->paiement_verifie", "is", null).select("id");
  if (error) throw new Error(error.message);
  if (!upd?.length) return { ok: true, already: true };
  await sb.from("shipment_vehicles").update({ status: "livrée", client_name: `${r.prenom || ""} ${r.nom || ""}`.trim(), delivered_at: livre, driver: "Transporteur (livraison sécurisée)", updated_at: at }).eq("vin", vin);
  await onDelivered(sb, { ...r, vin, livre_at: livre, statut: "Livrée", paiement_confirme_at: at }, "Transporteur (livraison sécurisée)", livre);
  // Dossier carte grise : pièces régénérées avec le VIN définitif et le paiement confirmé, puis envoi par le chemin existant.
  let warn: string[] = [];
  try { warn = await fillDossier(sb, id, vin); } catch (e) { warn = [`dossier carte grise : ${(e as Error).message}`]; }
  // Jamais d'envoi à NK Services ici : cachet sur le mandat, contrôle du dossier et e-mail « Carte grise à valider » au fondateur,
  // qui envoie ensuite le dossier par le bouton existant de /carte-grise-admin (clic séparé).
  let cg = "";
  const d = await prepDossier(sb, id);
  if (!d) cg = "aucun dossier carte grise";
  else {
    try {
      const x = await findDossier(sb, { id: d.id });
      if (x) { const st = await stampMandat(sb, x); if (st.status === "missing_stamp" || st.status === "error") warn.push(`cachet du mandat : ${st.message}`); }
    } catch (e) { warn.push(`cachet du mandat : ${(e as Error).message}`); }
    try { await analyseDossier(sb, d.id, { notify: true, extra: warn.map(w => `⚠️ ${w}`) }); cg = "dossier complété et contrôlé (« Carte grise à valider ») : envoi à NK Services par clic séparé dans /carte-grise-admin"; }
    catch (e) { cg = `dossier complété, contrôle impossible : ${(e as Error).message}`; }
  }
  await patchSd(sb, id, s => ({ paiement_verifie: { ...(s.paiement_verifie || { at, by }), carte_grise: cg, ...(d ? { dossier_id: d.id } : {}) } }));
  await appendNote(sb, id, `🪪 Carte grise (livraison sécurisée) : ${cg}${warn.length ? ` · ⚠️ ${warn.join(" ; ")}` : ""}`);
  // Messages.
  const sent = { client_sms: false, client_email: false, owner_sms: false };
  try {
    await applyStoredSecrets().catch(() => {});
    if (brevoReady()) {
      const p = prenomOf(r);
      if (r.telephone) { try { sent.client_sms = !!(await sendSms(r.telephone, `Bonjour${p ? " " + p : ""}, NeoDrive : paiement bien recu, merci ! Votre voiture vous appartient. Votre carte grise est lancee et votre chargeur part tres vite a votre adresse. Avant la 1re recharge, lisez notre guide batterie : easydrive-auto.fr/guide-batterie L'equipe NeoDrive`, "transactional")); } catch (e) { console.error("[SECURE] SMS client", e); } }
      if (/@/.test(r.email || "")) {
        try { sent.client_email = !!(await sendEmail(r.email, `${r.prenom || ""} ${r.nom || ""}`.trim(), "Paiement reçu : votre NeoDrive vous appartient", `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#16202e;max-width:580px"><p>Bonjour ${esc(p)},</p><p>Nous avons bien reçu votre paiement, merci ! Votre voiture vous appartient désormais.</p><ul><li>Votre <b>carte grise</b> est lancée : nous vous tenons informé(e).</li><li>Votre <b>chargeur</b> part très vite à votre adresse (${esc(adresse)}).</li></ul><p style="background:#fff1ea;border:1px solid #f8c9b4;border-radius:10px;padding:10px 12px"><b>🔋 Très important :</b> avant votre première recharge, lisez notre guide batterie pour préserver vos batteries et votre garantie : <a href="${GUIDE_URL}">${GUIDE_URL}</a></p><p>Une question ? Répondez à cet e-mail ou appelez-nous au ${OWNER_PHONE}.</p><p>Bonne route !<br>L'équipe NeoDrive</p></div>`, undefined, { cc: [OWNER_EMAIL], replyTo: OWNER_EMAIL })); } catch (e) { console.error("[SECURE] e-mail client", e); }
      }
      try { sent.owner_sms = !!(await sendSms(OWNER_SMS(), `NeoDrive : paiement de ${`${r.prenom || ""} ${r.nom || ""}`.trim()} valide (livraison securisee). CHARGEUR A EXPEDIER : ${adresse || "adresse a verifier"}. Dossier carte grise a valider puis envoyer a NK depuis carte-grise-admin.`, "transactional")); } catch (e) { console.error("[SECURE] SMS fondateur", e); }
    }
  } catch (e) { console.error("[SECURE] messages validation", e); }
  return { ok: true, vin, carte_grise: cg, dossier_id: d?.id || null, warnings: warn, sent };
}

export async function markChargerSent(sb: DB, id: number, by: string) {
  const { data } = await sb.from("reservations").select("id,secure_delivery").eq("id", id).maybeSingle();
  const sd = data?.secure_delivery as SecureDelivery | null;
  if (!sd?.chargeur) throw Object.assign(new Error("Aucun chargeur à expédier pour cette réservation."), { status: 409 });
  if (sd.chargeur.expedie_at) return { ok: true, already: true };
  await patchSd(sb, id, s => ({ chargeur: { ...s.chargeur!, expedie_at: new Date().toISOString() } }));
  await appendNote(sb, id, `📦 Chargeur expédié (noté par ${by})`);
  return { ok: true };
}

/* ───────────── Vue du fondateur ───────────── */

export async function adminSecureStatus(sb: DB, id: number) {
  const { data } = await sb.from("reservations").select("*").eq("id", id).maybeSingle();
  const r = data as SecureReservation | null;
  if (!r) throw Object.assign(new Error("Réservation introuvable"), { status: 404 });
  const sd = sdOf(r);
  if (!sd) return { ok: true, exists: false };
  const sign = async (bucket: string, path?: string, name?: string) => path ? (await sb.storage.from(bucket).createSignedUrl(path, 3600, name ? { download: name } : undefined)).data?.signedUrl || null : null;
  const view = async (bucket: string, path?: string) => path ? (await sb.storage.from(bucket).createSignedUrl(path, 3600)).data?.signedUrl || null : null;
  const d = await prepDossier(sb, id);
  const dossier = d ? await Promise.all((d.files || []).filter(f => !f.superseded).map(async f => ({ key: f.key, label: f.label, name: f.name, url: await view(CARTE_GRISE_BUCKET, f.path) }))) : [];
  const { total } = packLines(r);
  const e = sd.engagement;
  return {
    ok: true, exists: true, total, ...secureMessages(r, sd.token),
    engagement: e ? { signed_at: e.signed_at, ip: e.ip, ua: e.ua, signer: e.signer, text: e.text, adresse_ok: e.adresse_ok, adresse_correction: e.adresse_correction || "", pdf: await view(DRIVER_BUCKET, e.pdf_path), signature: await view(DRIVER_BUCKET, e.signature_path), mandat_sans_vin: await view(DRIVER_BUCKET, e.mandat_path) } : null,
    reception: sd.reception ? { ...sd.reception, files: await Promise.all(sd.reception.files.map(async f => ({ key: f.key, label: RECEPTION_LABEL[f.key as ReceptionKey] || f.key, name: f.name, url: await view(DRIVER_BUCKET, f.path) }))) } : null,
    pending_files: (sd.reception_pending?.files || []).length,
    dossier: d ? { id: d.id, admin_url: `/carte-grise-admin?id=${d.id}`, ref: d.ref, status: d.status, vin: d.vin || null, sent_to_provider_at: d.sent_to_provider_at, files: dossier } : null,
    docs: sd.docs || null, paiement_verifie: sd.paiement_verifie || null, chargeur: sd.chargeur || null,
    paid: !!r.paiement_confirme_at, vin: r.vin || null,
    download: { engagement: e ? await sign(DRIVER_BUCKET, e.pdf_path, `engagement-${reference(r)}.pdf`) : null },
  };
}
