/** Réservations clients : enregistrement en base + lien avec la fiche prospect. Serveur uniquement. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { normalizePhone } from "./crm-agent";
import { confirmReservation } from "./reservation-confirm";
import { sendProforma } from "./client-docs";

export const RES_STATUTS = ["Nouvelle", "Confirmée", "Planifiée", "Livrée", "Annulée"] as const;
export const RES_PRIORITES = ["Urgente", "Haute", "Normale", "Basse"] as const;

export type Reservation = {
  id: number; created_at: string; updated_at: string; source: string;
  nom: string; prenom: string; telephone: string; email: string;
  adresse: string; code_postal: string; ville: string; departement: string;
  modele: string; couleur: string; quantite: number; options: string;
  delivery_price: number | null; total: number | null; message: string;
  statut: string; date_promise: string | null; acompte: number | null; priorite: string; notes: string;
  lead_id: number | null; plan_client_id: string | null; confirm?: Record<string, unknown> | null;
  signature_at?: string | null; signature_path?: string | null;
};

/** Réservations faites par le client lui-même sur le site : elles déclenchent la confirmation automatique. */
const PUBLIC_SOURCES = new Set(["site_devis", "site_formulaire"]);

const s = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[^\d.,-]/g, "").replace(",", ".")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null; };
const dept = (cp: string) => (/^\d{5}$/.test(cp) ? (cp.startsWith("97") ? cp.slice(0, 3) : cp.slice(0, 2)) : "");

/** Nettoie les champs envoyés par un formulaire ou par la saisie manuelle. */
export function cleanReservation(b: Record<string, unknown>) {
  const code_postal = s(b.code_postal, 5).replace(/\D/g, "");
  const known = new Set(["nom", "prenom", "telephone", "email", "adresse", "code_postal", "ville", "modele", "couleur", "quantite", "options", "delivery_price", "total", "message", "statut", "date_promise", "acompte", "priorite", "notes", "source", "action", "passcode", "website"]);
  const raw: Record<string, string> = {};
  for (const [k, v] of Object.entries(b)) if (!known.has(k) && typeof v !== "object") raw[k.slice(0, 40)] = s(v, 300);
  const statut = RES_STATUTS.includes(s(b.statut) as never) ? s(b.statut) : "Nouvelle";
  const priorite = RES_PRIORITES.includes(s(b.priorite) as never) ? s(b.priorite) : "Normale";
  const date = s(b.date_promise, 10);
  return {
    nom: s(b.nom, 80), prenom: s(b.prenom, 80), telephone: s(b.telephone, 30), email: s(b.email, 120),
    adresse: s(b.adresse), code_postal, ville: s(b.ville, 80), departement: dept(code_postal),
    modele: s(b.modele, 80), couleur: s(b.couleur, 40), quantite: Math.max(1, Math.min(50, Math.round(num(b.quantite) || 1))),
    options: s(b.options, 300), delivery_price: num(b.delivery_price), total: num(b.total), message: s(b.message, 2000),
    statut, priorite, date_promise: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null, acompte: num(b.acompte), notes: s(b.notes, 2000),
    raw,
  };
}

/** Retrouve (ou crée) la fiche prospect par téléphone et la passe « Chaud » (sans rétrograder un client). */
async function linkLead(sb: SupabaseClient, r: ReturnType<typeof cleanReservation>, source: string): Promise<number | null> {
  const p = normalizePhone(r.telephone); if (!p) return null;
  const variants = [p, `+${p}`, p.startsWith("33") ? `0${p.slice(2)}` : p];
  const { data } = await sb.from("leads").select("id,statut,history").in("telephone", variants).order("id", { ascending: false }).limit(1);
  const ev = { type: "reservation", at: new Date().toISOString(), source, modele: r.modele, total: r.total };
  const lead = data?.[0];
  if (lead) {
    const statut = lead.statut === "Client" ? "Client" : "Chaud";
    await sb.from("leads").update({ statut, updated_at: new Date().toISOString(), history: [...(Array.isArray(lead.history) ? lead.history : []), ev] }).eq("id", lead.id);
    return lead.id;
  }
  const { data: ins } = await sb.from("leads").insert({ nom: `${r.prenom} ${r.nom}`.trim() || "Réservation", telephone: p, email: r.email || null, source: "reservation", statut: "Chaud", phase: "Réservation", ville: r.ville || null, departement: r.departement || null, modele_interesse: r.modele || null, history: [ev], lead_score: 90 }).select("id").single();
  return ins?.id ?? null;
}

/** Bon de commande signé par le client sur le site (PDF généré dans son navigateur). */
export type SignedOrder = { pdf: Buffer; at: string; by: string };
export const SIGNED_ORDER_BUCKET = "erp-documents";
const MAX_PDF = 3 * 1024 * 1024;

/** Lit le PDF signé envoyé en base64 (champ devis_pdf_b64) et le retire du corps de la requête. */
export function takeSignedOrder(b: Record<string, unknown>): SignedOrder | null {
  const b64 = typeof b.devis_pdf_b64 === "string" ? b.devis_pdf_b64.replace(/^data:[^,]*,/, "") : "";
  const at0 = s(b.signature_at, 40), by = s(b.signature, 120);
  delete b.devis_pdf_b64; delete b.signature_at;
  if (!b64 || b64.length > MAX_PDF * 1.4) return null;
  const pdf = Buffer.from(b64, "base64");
  if (pdf.length < 500 || pdf.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
  const t = Date.parse(at0);
  return { pdf, at: Number.isFinite(t) && Math.abs(Date.now() - t) < 86400000 ? new Date(t).toISOString() : new Date().toISOString(), by };
}

/** Pièces facultatives envoyées avec la réservation (identité, domicile : JPEG ou PDF) et mandat carte grise accepté. */
export type ClientDocs = { cni?: { buf: Buffer; ext: string; mime: string }; domicile?: { buf: Buffer; ext: string; mime: string }; mandat?: boolean };
function readDoc(v: unknown) {
  const b64 = typeof v === "string" ? v.replace(/^data:[^,]*,/, "") : "";
  if (!b64 || b64.length > 3 * 1024 * 1024 * 1.4) return undefined;
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 2000) return undefined;
  if (buf[0] === 0xff && buf[1] === 0xd8) return { buf, ext: "jpg", mime: "image/jpeg" };
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return { buf, ext: "pdf", mime: "application/pdf" };
  return undefined;
}
export function takeClientDocs(b: Record<string, unknown>): ClientDocs {
  const docs: ClientDocs = { cni: readDoc(b.cni_b64), domicile: readDoc(b.domicile_b64), mandat: b.mandat_cg === true };
  delete b.cni_b64; delete b.domicile_b64; delete b.mandat_cg;
  return docs;
}

async function storeClientDocs(sb: SupabaseClient, r: Reservation, d: ClientDocs) {
  const lines: string[] = [];
  for (const [key, label] of [["cni", "Pièce d'identité"], ["domicile", "Justificatif de domicile"]] as const) {
    const doc = d[key]; if (!doc) continue;
    const path = `reservations/pieces-client/${r.id}-${key}-${Date.now()}.${doc.ext}`;
    const { error } = await sb.storage.from(SIGNED_ORDER_BUCKET).upload(path, doc.buf, { contentType: doc.mime, upsert: false });
    if (error) { console.error("[RESERVATIONS] pièce", key, error.message); continue; }
    lines.push(`${label} fourni(e) (${SIGNED_ORDER_BUCKET}/${path})`);
  }
  if (d.mandat) lines.push(`Mandat carte grise accepté sur le site le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}`);
  if (!lines.length) return;
  const notes = [r.notes, ...lines].filter(Boolean).join(" · ").slice(0, 2000);
  await sb.from("reservations").update({ notes }).eq("id", r.id);
  r.notes = notes;
}

/** Range le bon de commande signé et note la signature sur la réservation. Ne bloque jamais. */
async function storeSignedOrder(sb: SupabaseClient, r: Reservation, so: SignedOrder) {
  const path = `reservations/bons-de-commande/${r.id}-${Date.now()}.pdf`;
  const { error } = await sb.storage.from(SIGNED_ORDER_BUCKET).upload(path, so.pdf, { contentType: "application/pdf", upsert: false });
  if (error) { console.error("[RESERVATIONS] pdf signé", error.message); return null; }
  const when = new Date(so.at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
  const notes = [r.notes, `Bon de commande signé au doigt par ${so.by || `${r.prenom} ${r.nom}`.trim()} le ${when} (${SIGNED_ORDER_BUCKET}/${path})`].filter(Boolean).join(" · ").slice(0, 2000);
  const { error: e2 } = await sb.from("reservations").update({ signature_at: so.at, signature_path: path, notes }).eq("id", r.id);
  // Colonnes pas encore créées (migration non passée) : la trace reste dans les notes.
  if (e2) { console.error("[RESERVATIONS] signature cols", e2.message); await sb.from("reservations").update({ notes }).eq("id", r.id); }
  r.notes = notes;
  return path;
}

/** Enregistre une réservation et la relie au prospect. */
export async function saveReservation(sb: SupabaseClient, b: Record<string, unknown>, source: string, extra: { plan_client_id?: string | null; signed?: SignedOrder | null; docs?: ClientDocs | null; reprise?: boolean } = {}) {
  const r = cleanReservation(b);
  const parrain = s(r.raw.parrain, 120);
  if (parrain) r.notes = `${r.notes ? r.notes + "\n" : ""}[${new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}] PARRAINAGE : recommandé par « ${parrain} » — 150 € à verser au parrain après livraison et paiement.`;
  let lead_id: number | null = null;
  try { lead_id = await linkLead(sb, r, source); } catch (e) { console.error("[RESERVATIONS] lead", e); }
  // Code de remise (promo_codes) saisi par le client : la remise, déjà déduite du total par le formulaire, est tracée sur la réservation.
  const remise: { remise?: number; remise_motif?: string } = {};
  try {
    const code = String(r.raw.code_promo ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    if (code.length >= 4) {
      const { data: pc } = await sb.from("promo_codes").select("discount,label").eq("code", code).eq("active", true).maybeSingle();
      if (pc && Number(pc.discount) > 0) { remise.remise = Number(pc.discount); remise.remise_motif = `code ${code}${pc.label ? ` – ${pc.label}` : ""}`.slice(0, 200); }
    }
  } catch (e) { console.error("[RESERVATIONS] code de remise", e); }
  const { data, error } = await sb.from("reservations").insert({ ...r, ...remise, source, lead_id, plan_client_id: extra.plan_client_id ?? null }).select().single();
  if (error) throw new Error(error.message);
  if (extra.signed) { try { await storeSignedOrder(sb, data as Reservation, extra.signed); } catch (e) { console.error("[RESERVATIONS] pdf signé", e); } }
  if (extra.docs) { try { await storeClientDocs(sb, data as Reservation, extra.docs); } catch (e) { console.error("[RESERVATIONS] pièces client", e); } }
  // Confirmation immédiate au client (SMS, e-mail, WhatsApp) + alerte fondateur, après la réponse : ne bloque jamais la réservation.
  // Puis le bon de commande / facture pro forma, aussi pour une réservation saisie à la main (jamais pour une reprise d'anciennes fiches).
  const confirme = PUBLIC_SOURCES.has(source);
  if (confirme || (source === "manuel" && !extra.reprise)) {
    const run = async () => {
      if (confirme) await confirmReservation(sb, data as Reservation, { signed: extra.signed }).catch(e => console.error("[RESERVATIONS] confirmation", e));
      if (!extra.reprise) await sendProforma(sb, Number((data as Reservation).id)).catch(e => console.error("[RESERVATIONS] pro forma", e));
    };
    try { after(run); } catch { await run(); }
  }
  return data as Reservation;
}

/** Message entrant d'un client (WhatsApp, appel…) : met à jour last_client_reply_at de ses réservations en cours. Ne bloque jamais. */
export async function markClientReply(sb: SupabaseClient, phone: unknown, at = new Date().toISOString()) {
  try {
    const p = normalizePhone(phone); if (!p) return;
    const { data, error } = await sb.from("reservations").select("id,telephone").in("statut", ["Nouvelle", "Confirmée", "Planifiée"]).limit(1000);
    if (error) return;
    const ids = (data || []).filter(r => normalizePhone(r.telephone) === p).map(r => r.id);
    if (ids.length) await sb.from("reservations").update({ last_client_reply_at: at }).in("id", ids);
  } catch (e) { console.warn("[RESERVATIONS] markClientReply", (e as Error).message); }
}
