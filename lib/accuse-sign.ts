/**
 * Signature du bon de livraison unique : partagée par le lien personnel du client (/api/accuse-confirmer)
 * et la livraison hors connexion du chauffeur ou du transporteur (/api/chauffeur, action « offline_deliver »).
 * Même document, mêmes contrôles, même finalisation (PDF, statut, stock, tournée, e-mail) : finalizeDelivery.
 * Serveur uniquement.
 */
import { crmDatabase } from "./crm-agent";
import { CHECKS, driverDisplay, receiptVehicle, type ReceiptData } from "./delivery-receipt";
import { listJson } from "./datastore";
import { PLAN_TOURS } from "./fleet";
import type { PlanTour } from "./planif";
import { finalizeDelivery } from "./delivery-finalize";
import { VIN_TODO, bonClauses, vehicleNoVin } from "./reserve-text";

/**
 * Valeur du véhicule écrite dans la réserve de propriété du bon signé hors connexion : prix TTC de la commande
 * (montant total de la réservation). Utilisée seulement si la réservation n'a pas de prix.
 */
export const VALEUR_VEHICULE_DEFAUT = 6000;

const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i;
export class SignError extends Error { constructor(msg: string, public status = 400, public extra: Record<string, unknown> = {}) { super(msg); } }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Res = any;
export const montantOf = (r: Res) => r.montant_du != null ? Number(r.montant_du) : r.total != null ? Number(r.total) : null;
/** Valeur du véhicule (prix TTC de la commande), sinon VALEUR_VEHICULE_DEFAUT. */
export const valeurOf = (r: Res) => { const n = Number(r?.total); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : VALEUR_VEHICULE_DEFAUT; };
export const lieuOf = (r: Res) => [r.adresse, `${r.code_postal || ""} ${r.ville || ""}`.trim()].filter(Boolean).join(", ");
const signedAtOf = (d: Res, fallback: string | null) => (d && typeof d === "object" && typeof d.signed_at === "string" ? d.signed_at : null) || fallback;
export const isSigned = (r: Res) => !!(r.accuse_token || r.reserve_token);

/** Chauffeur de la tournée qui contient ce client (pour le nom « remis par »). */
export async function tourDriver(r: Res): Promise<string> {
  if (!r?.plan_client_id) return "";
  try {
    const tours = await listJson<PlanTour>(crmDatabase(), PLAN_TOURS);
    const t = tours.filter(x => x.clientIds?.includes(r.plan_client_id)).sort((a, z) => String(z.date).localeCompare(String(a.date)))[0];
    return driverDisplay((t as { driver?: string } | undefined)?.driver || "");
  } catch { return ""; }
}

/** Contenu du bon à montrer au client avant qu'il signe (aucun montant ni statut de paiement). */
export function bonView(r: Res) {
  const tok = r.accuse_token || r.reserve_token || null;
  return {
    done: isSigned(r),
    pdf_url: tok ? `/api/accuse/${tok}` : null,
    signed_at: r.accuse_token ? signedAtOf(r.accuse_data, r.livre_at) : r.reserve_token ? signedAtOf(r.reserve_data, r.livre_at) : null,
    has_email: !!r.email, clauses: bonClauses(r.vin || ""),
    client: `${r.prenom || ""} ${r.nom || ""}`.replace(/\(.*?\)/g, "").trim(), ...receiptVehicle(r),
    designation: r.vin ? null : vehicleNoVin(r.modele), vin_todo: VIN_TODO,
    lieu: lieuOf(r), date: new Date().toISOString(), checks: CHECKS.map(c => ({ id: c.id, label: c.label })),
  };
}

export type SignInput = { accept?: unknown; name?: unknown; remarks?: unknown; checks?: unknown; signature?: unknown; email?: unknown; plaque?: unknown; coc?: unknown; driver_name?: unknown };
export type SignOpts = {
  ip: string | null; ua: string;
  /**
   * Signature sur le téléphone du chauffeur, enregistrée hors connexion : heure réelle de la signature (heure du
   * téléphone, contrôlée), position GPS éventuelle, valeur du véhicule dans la réserve de propriété.
   */
  offline?: { at: string; received_at: string; lat?: number | null; lng?: number | null; valeur: number; driver?: string };
};

/**
 * Enregistre la signature du client puis finalise la livraison (finalizeDelivery), exactement comme le lien personnel.
 * Lève SignError (message pour l'écran) ; renvoie { already: true } si le bon était déjà signé.
 */
export async function signBon(r: Res, b: SignInput, o: SignOpts) {
  const db = crmDatabase();
  if (isSigned(r)) return { already: true as const, pdf_url: `/api/accuse/${r.accuse_token || r.reserve_token}`, emailed: false };
  const signer = clean(b.name, 120);
  if (!b.accept) throw new SignError("Cochez « J'ai bien reçu mon véhicule et j'accepte la réserve de propriété ».");
  if (signer.length < 3) throw new SignError("Écrivez votre nom et prénom.");
  // Signature manuscrite tracée au doigt par le client (PNG en data URL).
  const sigM = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.signature || ""));
  const signature = sigM ? Buffer.from(sigM[1], "base64") : null;
  if (!signature || signature.length < 1500) throw new SignError("Signez avec le doigt dans le cadre.");
  if (signature.length > 1_500_000) throw new SignError("Signature trop lourde, effacez et recommencez.");
  const paid = !!r.paiement_confirme_at;
  const off = o.offline;
  const driverName = (await tourDriver(r)) || driverDisplay(clean(b.driver_name, 80)) || driverDisplay(off?.driver || "");
  const checksIn = (b.checks || {}) as Record<string, unknown>;
  const checks = Object.fromEntries(CHECKS.map(c => [c.id, !!checksIn[c.id]]));
  const now = new Date().toISOString();
  const at = off?.at || now;
  // E-mail facultatif donné par le client pour recevoir son PDF : enregistré sur la réservation.
  const email = clean(b.email, 160).toLowerCase();
  if (!r.email && email && EMAIL.test(email)) { await db.from("reservations").update({ email, updated_at: now }).eq("id", r.id); r.email = email; }
  // Photos facultatives prises à la livraison (plaque du numéro de série, COC) : rangées avec la réservation, notées dans la fiche.
  const notes: string[] = [];
  const photos = (k: "plaque" | "coc") => (Array.isArray(b[k]) ? b[k] as unknown[] : []).slice(0, 2).map(x => /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(x))?.[1]).filter(Boolean) as string[];
  for (const [kind, label] of [["plaque", "Plaque numéro de série"], ["coc", "COC"]] as const) {
    for (const [i, c] of photos(kind).entries()) {
      const buf = Buffer.from(c, "base64"); if (buf.length < 2000 || buf.length > 3_000_000) continue;
      const path = `reservations/livraison-photos/${r.id}-${kind}-${i + 1}-${Date.now()}.jpg`;
      const { error } = await db.storage.from("erp-documents").upload(path, buf, { contentType: "image/jpeg", upsert: true });
      if (!error) notes.push(`${label} (photo ${i + 1}) reçue à la livraison : erp-documents/${path}`);
    }
  }
  if (notes.length) { r.notes = [r.notes, ...notes.map(n => `[${now.slice(0, 10)}] ${n}`)].filter(Boolean).join("\n"); await db.from("reservations").update({ notes: r.notes }).eq("id", r.id); }

  // Paiement pas encore confirmé : suivi interne uniquement (montant dû pour l'administration), rien ne change pour le client.
  const montantDu = paid ? null : montantOf(r);
  if (!paid) {
    const fill: Record<string, unknown> = { paiement_en_attente: true };
    if (r.montant_du == null && montantDu != null) fill.montant_du = montantDu;
    await db.from("reservations").update(fill).eq("id", r.id);
    Object.assign(r, fill);
  }
  const data: ReceiptData = {
    numero: `LIV-${at.slice(0, 4)}-${String(r.id).padStart(6, "0")}`,
    client: `${r.prenom || ""} ${r.nom || ""}`.trim(), adresse: lieuOf(r),
    telephone: r.telephone || "", email: r.email || "", ...receiptVehicle(r),
    checks, reserves: clean(b.remarks, 600), signer, signed_at: at, livreur: driverName || "NeoDrive", paiement_confirme_at: r.paiement_confirme_at,
    ...(off
      ? { mode: "signature" as const, remote: null, lat: off.lat ?? null, lng: off.lng ?? null, valeur: off.valeur, offline: { signed_at: off.at, received_at: off.received_at } }
      : { mode: "distance" as const, remote: { at, ip: o.ip, phone: r.telephone || "", ua: o.ua } }),
    pending: paid ? null : { montant_du: montantDu },
    reglement: null, driver_name: driverName || null, kept: null, declaration: null,
  };
  if (!off) await db.from("reservations").update({ remote_confirm: { name: signer, at, ip: o.ip, ua: o.ua, phone: r.telephone || "", remarks: data.reserves, signed: true } }).eq("id", r.id);
  const out = await finalizeDelivery(db, r, data, signature);
  return { already: false as const, pdf_url: out.url.replace(/^https?:\/\/[^/]+/, ""), emailed: out.emailed };
}
