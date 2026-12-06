/**
 * Livraison hors connexion (/chauffeur/livraison) : côté serveur. Serveur uniquement.
 *
 * - « offline_pack » : tout ce dont le téléphone a besoin pour livrer sans réseau (clients de la tournée, adresses,
 *   modèles, bon de livraison à montrer au client, valeur du véhicule pour la réserve de propriété).
 * - « offline_deliver » : envoi d'une livraison enregistrée sur le téléphone, dès que le réseau revient.
 *   Idempotent : la clé « op_key » créée sur le téléphone est enregistrée (table chauffeur_offline_ops), liée à la
 *   tournée et au client. Le même envoi reçu deux fois n'est traité qu'une fois.
 *   Traitement : les mêmes fonctions que la livraison en ligne — signature et finalisation du bon (signBon →
 *   finalizeDelivery : PDF, statut, stock, tournée, e-mail au client), véhicule livré (deliverVehicle), journal de tournée,
 *   et pour une mission transporteur, les mêmes suites que « livre » en ligne (prise en main, alerte NeoDrive).
 *   Le numéro de châssis n'est jamais bloquant : la voiture est déjà remise. Un VIN différent ou absent est noté sur la
 *   réservation et renvoyé au téléphone comme avertissement.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { listJson, readJson } from "./datastore";
import { PHOTO_BUCKET, PLAN_CLIENTS, clientName } from "./fleet";
import { normVin, vinDistance } from "./shipments";
import { addEvent, cleanGeo, deliverVehicle, listEvents, stopIndexOf } from "./tour-live";
import { markPriseEnMainDue, notifyCarrierEvent, saveClientPhoto } from "./transport-mission";
import { SignError, bonView, isSigned, montantOf, signBon, valeurOf } from "./accuse-sign";
import { readVinPhoto } from "../app/api/conteneurs/extract";
import type { PlanClient, PlanTour } from "./planif";

type DB = SupabaseClient;
const clean = (v: unknown, n = 120) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
export const OP_KEY = /^[A-Za-z0-9_-]{16,64}$/;
/** Modes de règlement (mêmes libellés que le suivi chauffeur). */
export const PAY_MODES: Record<string, string> = { especes: "Espèces remises au chauffeur", virement: "Virement", carte: "Carte bancaire", cheque: "Chèque", autre: "Autre", deja: "Déjà payé (rien à encaisser)" };
const eur = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;

/** Heure de la livraison donnée par le téléphone : acceptée si elle est passée de moins de 10 jours (sinon heure de réception). */
export function deviceAt(v: unknown): string | null {
  const t = Date.parse(String(v || ""));
  if (!Number.isFinite(t)) return null;
  const now = Date.now();
  if (t > now + 5 * 60_000 || t < now - 10 * 86400_000) return null;
  return new Date(Math.min(t, now)).toISOString();
}

// ── Idempotence ───────────────────────────────────────────────────────────────
type Claim = { state: "new" } | { state: "done"; response: Record<string, unknown> } | { state: "busy" } | { state: "foreign" };
export async function claimOp(db: DB, key: string, tour: string, clientId: string, action: string, at: string | null): Promise<Claim> {
  const ins = await db.from("chauffeur_offline_ops").insert({ op_key: key, tour_id: tour, client_id: clientId, action, device_at: at });
  if (!ins.error) return { state: "new" };
  if (ins.error.code !== "23505") { console.error("[LIVRAISON HORS LIGNE] table chauffeur_offline_ops", ins.error.message); return { state: "new" }; }
  const { data: row } = await db.from("chauffeur_offline_ops").select("*").eq("op_key", key).maybeSingle();
  if (!row) return { state: "busy" };
  // Une clé ne sert qu'à une livraison : jamais pour une autre tournée ou un autre client.
  if (row.tour_id !== tour || (row.client_id || "") !== clientId || row.action !== action) return { state: "foreign" };
  if (row.status === "done") return { state: "done", response: (row.response || { ok: true }) as Record<string, unknown> };
  if (Date.now() - Date.parse(row.claimed_at || row.created_at) < 120_000) return { state: "busy" };
  // Envoi interrompu (coupure pendant le traitement) : repris. Chaque étape vérifie elle-même ce qui est déjà fait.
  const { data: again } = await db.from("chauffeur_offline_ops").update({ claimed_at: new Date().toISOString(), attempts: (row.attempts || 1) + 1 }).eq("op_key", key).eq("status", "pending").eq("claimed_at", row.claimed_at).select("op_key");
  return again?.length ? { state: "new" } : { state: "busy" };
}
const finishOp = (db: DB, key: string, response: Record<string, unknown>) => db.from("chauffeur_offline_ops").update({ status: "done", response, done_at: new Date().toISOString() }).eq("op_key", key);
const releaseOp = (db: DB, key: string) => db.from("chauffeur_offline_ops").delete().eq("op_key", key).eq("status", "pending");

async function appendNotes(db: DB, id: number, lines: string[]) {
  if (!lines.length) return;
  const { data } = await db.from("reservations").select("notes").eq("id", id).maybeSingle();
  const day = new Date().toISOString().slice(0, 10);
  await db.from("reservations").update({ notes: [data?.notes, ...lines.map(l => `[${day}] ${l}`)].filter(Boolean).join("\n") }).eq("id", id);
}
const resOfClient = async (db: DB, cid: string) => (await db.from("reservations").select("*").eq("plan_client_id", cid).order("id", { ascending: false }).limit(1).maybeSingle()).data;

// ── Données pour livrer sans réseau ──────────────────────────────────────────
export async function offlinePack(db: DB, t: PlanTour) {
  const carrier = !!t.transporteur;
  const all = await listJson<PlanClient>(db, PLAN_CLIENTS);
  const clients = all.filter(c => t.clientIds.includes(c.id)).sort((a, z) => t.clientIds.indexOf(a.id) - t.clientIds.indexOf(z.id));
  const ids = clients.map(c => c.id);
  const { data: rs } = ids.length ? await db.from("reservations").select("*").in("plan_client_id", ids).order("id", { ascending: false }) : { data: [] };
  const { data: vs } = ids.length ? await db.from("shipment_vehicles").select("id,vin,status,client_id,plate_photo,picked_at").in("client_id", ids).order("picked_at", { ascending: false }) : { data: [] };
  const stops = t.stops || [];
  const out = clients.map(c => {
    const r = (rs || []).find(x => String(x.plan_client_id) === c.id) || null;
    const v = (vs || []).find(x => x.client_id === c.id && x.status !== "livrée") || (vs || []).find(x => x.client_id === c.id) || null;
    const p = stops.find(s => s.kind === "client" && s.id === c.id);
    const bon = r ? { ...bonView(r), valeur: valeurOf(r) } : null;
    const paid = !!r?.paiement_confirme_at;
    return {
      id: c.id, name: clientName(c), adresse: `${c.adresse ? c.adresse + ", " : ""}${c.code_postal} ${c.ville}`.trim(), ville: c.ville || "",
      telephone: c.telephone || p?.phone || "", modele: c.modele || "", couleur: c.couleur || "",
      lat: p?.lat ?? null, lng: p?.lng ?? null, label: p?.label || "", slot: p?.slot || "",
      vin: v?.vin || r?.vin || "", has_reservation: !!r,
      delivered: c.status === "livre" || v?.status === "livrée", signed: r ? isSigned(r) : false,
      // Transporteur : jamais de montant à encaisser ni de statut de paiement.
      pay: carrier || !r ? null : { paid, montant_du: paid ? null : montantOf(r) },
      bon,
    };
  });
  return {
    tour: { id: t.id, name: t.name || "", date: t.date || "", transporteur: carrier, carrier: carrier ? (t.carrier?.name || t.driver || "") : "", driver: carrier ? (t.carrier?.driverName || "") : (t.driver || "") },
    clients: out, at: new Date().toISOString(),
  };
}

// ── Envoi d'une livraison enregistrée sur le téléphone ────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function offlineDeliver(db: DB, t: PlanTour, tour: string, b: Record<string, any>, driver: string, req: Request) {
  const cid = clean(b.client_id, 80);
  if (!cid || !t.clientIds.includes(cid)) return { status: 400, body: { ok: false, error: "Ce client n'est pas sur cette tournée." } };
  const key = String(b.op_key || "");
  if (!OP_KEY.test(key)) return { status: 400, body: { ok: false, error: "Envoi invalide (clé manquante)." } };
  const at = deviceAt(b.device_at);
  const claim = await claimOp(db, key, tour, cid, "offline_deliver", at);
  if (claim.state === "done") return { status: 200, body: { ...claim.response, replay: true } };
  if (claim.state === "busy") return { status: 409, body: { ok: false, busy: true, error: "Envoi déjà en cours : nouvel essai dans un instant." } };
  if (claim.state === "foreign") return { status: 409, body: { ok: false, error: "Clé d'envoi déjà utilisée pour une autre livraison." } };
  try {
    const body = await run(db, t, tour, cid, b, driver, at, req);
    await finishOp(db, key, body);
    return { status: 200, body };
  } catch (e) {
    await releaseOp(db, key);
    if (e instanceof SignError) return { status: e.status, body: { ok: false, error: e.message } };
    throw e;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function run(db: DB, t: PlanTour, tour: string, cid: string, b: Record<string, any>, driver: string, deviceTime: string | null, req: Request) {
  const carrier = !!t.transporteur;
  const r = await resOfClient(db, cid);
  if (!r) throw new SignError("Pas de réservation liée à ce client : appelez NeoDrive.", 404);
  const receivedAt = new Date().toISOString();
  const at = deviceTime || receivedAt;
  const photoOk = (p: unknown): p is string => typeof p === "string" && p.startsWith(`vehicles/${tour}/`) && !p.includes("..");
  const list = (x: unknown) => (Array.isArray(x) ? x : []).filter(photoOk).slice(0, 4);
  const vinPhoto = photoOk(b.vin?.photo) ? b.vin.photo as string : null;
  const typed = normVin(String(b.vin?.typed || "")).slice(0, 17);
  const photos = { vehicule: list(b.photos?.vehicule), identite: list(b.photos?.identite), paiement: list(b.photos?.paiement) };
  const geo = cleanGeo(b);

  // Voiture de ce client (avant la signature : la finalisation la passe aussi « livrée »).
  const { data: vs } = await db.from("shipment_vehicles").select("id,vin,status,client_id,client_name,tour_id,plate_photo").eq("client_id", cid).order("picked_at", { ascending: false });
  const v = (vs || []).find(x => x.status !== "livrée") || null;
  const expected = normVin(v?.vin || (vs || [])[0]?.vin || r.vin || "");

  // 1. Numéro de châssis : contrôlé, jamais bloquant.
  const warnings: string[] = []; let vinNote = ""; let vinRead: string | null = null;
  if (vinPhoto) {
    const { data: blob } = await db.storage.from(PHOTO_BUCKET).download(vinPhoto);
    const read = blob ? await readVinPhoto(Buffer.from(await blob.arrayBuffer()), "image/jpeg").catch(() => null) : null;
    const reads = read ? [read.vin, ...read.candidates].map(normVin).filter(x => x.length === 17) : [];
    vinRead = reads[0] || null;
    if (!reads.length) vinNote = "plaque VIN photographiée (lecture automatique impossible)";
    else if (expected && Math.min(...reads.map(x => vinDistance(x, expected))) > 2) warnings.push(`VIN lu sur la photo (${reads[0]}) différent du VIN prévu (${expected})`);
    else vinNote = expected ? "plaque VIN vérifiée à la livraison" : `VIN lu sur la photo : ${reads[0]}`;
  } else if (typed.length >= 4) {
    if (expected && expected.endsWith(typed)) vinNote = "sans photo : VIN confirmé à la main";
    else warnings.push(`VIN tapé (${typed}) ${expected ? `différent du VIN prévu (${expected})` : "à vérifier (aucun VIN prévu)"}`);
  } else warnings.push("Numéro de châssis non photographié");

  // 2. Bon de livraison signé : même finalisation que le lien personnel (PDF, statut, stock, tournée, e-mail).
  const signed = await signBon(r, { ...(b.sign || {}), plaque: [], coc: [] }, {
    ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null, ua: clean(req.headers.get("user-agent"), 200),
    offline: { at, received_at: receivedAt, lat: geo.lat ?? null, lng: geo.lng ?? null, valeur: valeurOf(r), driver: carrier ? (t.carrier?.driverName || t.carrier?.name || driver) : driver },
  });

  // 3. Voiture livrée + journal de tournée (comme « Livré » en ligne), sauf si déjà fait.
  const note = [vinNote, ...warnings.map(w => "⚠️ " + w), "livraison enregistrée hors connexion"].filter(Boolean).join(" · ");
  if (v) await deliverVehicle(db, v, { driver, photo: photos.vehicule[0] || null, plate: vinPhoto, note });
  else { const c = await readJson<PlanClient>(db, `${PLAN_CLIENTS}/${cid}.json`); if (c && c.status !== "livre") warnings.push("Aucune voiture chargée pour ce client dans le stock"); }
  if (carrier && photos.vehicule[0]) await saveClientPhoto(db, cid, photos.vehicule[0]);
  const events = await listEvents(db, [tour]);
  const firstTime = !events.some(e => e.kind === "livre" && e.client_id === cid);
  if (firstTime) {
    try { await addEvent(db, { tour_id: tour, kind: "livre", client_id: cid, stop_index: stopIndexOf(t, cid), ...geo, photo_path: photos.vehicule[0] || vinPhoto, author: driver, note, created_at: at, data: { offline: true, device_at: at, received_at: receivedAt } }); }
    catch (e) { console.error("[LIVRAISON HORS LIGNE] event", e); }
    if (carrier) {
      await markPriseEnMainDue(db, cid, t.carrier?.name || t.driver);
      await notifyCarrierEvent(db, t, "livre", { clientId: cid, vin: v?.vin || null, note: null });
    }
  }

  // 4. Fiche de la réservation : photos, numéro de châssis, règlement déclaré (suivi interne, aucun statut de paiement modifié).
  const lines: string[] = [`Livraison enregistrée hors connexion par ${carrier ? (t.carrier?.name || t.driver) : driver} (téléphone : ${new Date(at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}, reçue le ${new Date(receivedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })})${note ? " : " + note : ""}`];
  if (typed && !vinPhoto) lines.push(`Numéro de châssis tapé par le chauffeur : ${typed}`);
  if (vinRead) lines.push(`Numéro de châssis lu sur la photo : ${vinRead}`);
  if (vinPhoto) lines.push(`Photo plaque numéro de série : ${PHOTO_BUCKET}/${vinPhoto}`);
  for (const [k, label] of [["vehicule", "Photo du véhicule livré"], ["identite", "Photo pièce d'identité"], ["paiement", "Photo preuve de paiement"]] as const)
    photos[k].forEach((p, i) => lines.push(`${label}${photos[k].length > 1 ? ` (${i + 1})` : ""} : ${PHOTO_BUCKET}/${p}`));
  if (!carrier && b.payment && PAY_MODES[b.payment.mode]) {
    const amount = Math.round(Number(String(b.payment.amount ?? "").replace(",", ".")) * 100) / 100;
    lines.push(`Règlement noté par le chauffeur à la livraison (déclaratif, à vérifier) : ${PAY_MODES[b.payment.mode]}${b.payment.mode !== "deja" && amount > 0 && amount < 100000 ? ` ${eur(amount)}` : ""}`);
  }
  if (!signed.already || firstTime) await appendNotes(db, Number(r.id), lines);

  return { ok: true, done: true, already: signed.already, pdf_url: carrier ? null : signed.pdf_url, warnings, vin_read: vinRead };
}
