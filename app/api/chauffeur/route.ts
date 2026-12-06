import { NextResponse } from "next/server";
import { crmDatabase } from "../../../lib/crm-agent";
import { readJson, listJson } from "../../../lib/datastore";
import { checkDriverKey } from "../../../lib/driver-link";
import { PHOTO_BUCKET, PLAN_CLIENTS, PLAN_TOURS, clientName, matchVin, patchVehicle, readClient } from "../../../lib/fleet";
import { DEPOTS, isDepot, normVin, vehicleStage, vinDistance } from "../../../lib/shipments";
import { plannedSchedule, tourProgress } from "../../../lib/schedule";
import { CARRIER_KINDS, OFFICE_KINDS, addEvent, cleanGeo, deliverVehicle, isEventKind, listEvents, stopIndexOf } from "../../../lib/tour-live";
import type { PlanClient, PlanTour } from "../../../lib/planif";
import { readVinPhoto } from "../conteneurs/extract";
import { addTickets } from "../../../lib/driver-tickets";
import { DEFAULT_DRIVER_RATE, estimateHours, isExpenseType, isPaidBy } from "../../../lib/driver-hours";
import { AccuseError, accuseLink, sendAccuseLink, startReserve } from "../../../lib/accuse-link";
import { clientSigned, markPriseEnMainDue, noteRefusal, notifyCarrierEvent, saveClientPhoto } from "../../../lib/transport-mission";
import { offlineDeliver, offlinePack } from "../../../lib/offline-delivery";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const clean = (v: unknown, n = 120) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);

/** Page chauffeur (lien signé, sans code) : chargement au dépôt avec photo de la plaque VIN, puis livraison. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  const tour = checkDriverKey(b.k);
  if (!tour) return NextResponse.json({ ok: false, error: "Lien chauffeur invalide." }, { status: 401 });
  const db = crmDatabase();
  const t = tour === "libre" ? null : await readJson<PlanTour>(db, `${PLAN_TOURS}/${tour}.json`);
  if (tour !== "libre" && !t) return NextResponse.json({ ok: false, error: "Tournée introuvable (supprimée ?)." }, { status: 404 });
  const driver = clean(b.driver, 60) || t?.driver || "chauffeur";
  /** Réservation liée à un client de la tournée (planificateur ↔ réservations). */
  const resOf = async (clientId: string) => {
    if (!t || !t.clientIds.includes(clientId)) return null;
    const { data } = await db.from("reservations").select("id,vin,accuse_token").eq("plan_client_id", clientId).order("id", { ascending: false }).limit(1).maybeSingle();
    return data;
  };
  /** Sans appareil photo : le chauffeur retape les 4 derniers caractères du VIN chargé (contrôle de la bonne voiture). */
  const vinTyped = (vin: string, typed: unknown) => { const x = String(typed || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return x.length >= 4 && vin.toUpperCase().endsWith(x.slice(-4)) && x.length <= 17 && vin.toUpperCase().endsWith(x); };
  /** Mission transporteur (Transports Rabouin) : page simplifiée, sans heures, frais ni montants. */
  const carrier = !!t?.transporteur;
  const photoOk = (p: unknown) => typeof p === "string" && p.startsWith(`vehicles/${tour}/`) && !p.includes("..");

  try {
    // Livraison hors connexion (/chauffeur/livraison) : données de la tournée pour le téléphone, puis envoi idempotent.
    if (b.action === "offline_pack" || b.action === "offline_deliver") {
      if (!t) return NextResponse.json({ ok: false, error: "Ce lien n'est pas lié à une tournée." }, { status: 400 });
      if (b.action === "offline_pack") return NextResponse.json({ ok: true, ...(await offlinePack(db, t)) });
      const o = await offlineDeliver(db, t, tour, b, driver, req);
      return NextResponse.json(o.body, { status: o.status });
    }
    if (b.action === "get") {
      const all = await listJson<PlanClient>(db, PLAN_CLIENTS);
      const clients = (t ? all.filter(c => t.clientIds.includes(c.id)) : all.filter(c => c.status !== "livre"))
        .sort((a, z) => (t ? t.clientIds.indexOf(a.id) - t.clientIds.indexOf(z.id) : String(a.ville).localeCompare(String(z.ville))))
        .map(c => ({ id: c.id, name: clientName(c), adresse: `${c.adresse ? c.adresse + ", " : ""}${c.code_postal} ${c.ville}`, telephone: c.telephone, modele: c.modele, couleur: c.couleur, status: c.status, received_at: c.received_at || null, reception: c.token ? `/reception?id=${encodeURIComponent(c.id)}&t=${encodeURIComponent(c.token)}` : null }));
      let q = db.from("shipment_vehicles").select("id,vin,container,status,depot,client_id,client_name,tour_id,picked_at,delivered_at,plate_photo,shipments(name,status,eta,arrived_at,depot)").order("picked_at", { ascending: false });
      q = t ? q.eq("tour_id", tour) : q.eq("status", "chargée");
      const { data: veh } = await q;
      const events = t ? await listEvents(db, [tour]) : [];
      // Suivi par client : VIN, remise signée, paiement arrivé, lien envoyé, accusé signé (et règlement déclaré)
      const res: Record<string, unknown> = {};
      if (t && t.clientIds.length) {
        const { data: rs } = await db.from("reservations").select("id,plan_client_id,vin,email,telephone,paiement_confirme_at,paiement_en_attente,confirm_sent_at,accuse_token,accuse_data,livre_at,total,montant_du,reserve_token,reserve_due,reserve_data").in("plan_client_id", t.clientIds);
        for (const r of rs || []) {
          const d = (r.accuse_data || {}) as { signed_at?: string; reglement?: { mode: string; amount: number }[] | null; driver_name?: string | null };
          res[String(r.plan_client_id)] = { id: r.id, vin: r.vin, has_email: !!r.email, has_phone: !!r.telephone, paid: r.paiement_confirme_at, pending: !!r.paiement_en_attente, sent_at: r.confirm_sent_at, signed_at: r.accuse_token ? (d.signed_at || r.livre_at) : r.reserve_token ? ((r.reserve_data as { signed_at?: string } | null)?.signed_at || r.livre_at) : null, reglement: d.reglement || null, driver_name: d.driver_name || null, pdf: r.accuse_token ? `/api/accuse/${r.accuse_token}` : r.reserve_token ? `/api/accuse/${r.reserve_token}` : null, total: r.total == null ? null : Number(r.total), montant_du: r.montant_du == null ? null : Number(r.montant_du), reserve_at: r.reserve_token ? ((r.reserve_data as { signed_at?: string } | null)?.signed_at || r.livre_at) : null, reserve_pdf: r.reserve_token && r.accuse_token ? `/api/accuse/${r.reserve_token}` : null, reserve_due: r.reserve_due || null };
        }
      }
      // Mission transporteur : jamais de montant, de taux horaire ni d'heures (le transporteur ne voit que la livraison).
      if (carrier) for (const k of Object.keys(res)) { const x = res[k] as Record<string, unknown>; res[k] = { id: x.id, vin: x.vin, has_email: x.has_email, has_phone: x.has_phone, paid: x.paid ? "oui" : null, pending: false, sent_at: x.sent_at, signed_at: x.signed_at, reglement: null, driver_name: null, pdf: null, reserve_at: x.reserve_at, reserve_pdf: null }; }
      const tourView = !t ? null : carrier
        ? { id: t.id, name: t.name, date: t.date, driver: t.driver, hubId: t.hubId, status: t.status, departTime: t.departTime || "", stops: t.stops || [], transporteur: true, carrier: { name: t.carrier?.name || t.driver, driverName: t.carrier?.driverName || "" }, closed_at: null, en_route: [] }
        : { id: t.id, name: t.name, date: t.date, driver: t.driver, hubId: t.hubId, status: t.status, departTime: t.departTime || "", stops: t.stops || [], km: t.km || 0, rate: t.driverRate || DEFAULT_DRIVER_RATE, estH: estimateHours(t), closed_at: t.closed_at || null, en_route: t.en_route || [] };
      return NextResponse.json({ ok: true, tour: tourView, res, clients: carrier ? clients.map(c => ({ ...c, reception: null })) : clients, depots: DEPOTS, events: carrier ? events.filter(e => e.kind !== "position") : events, vehicles: (veh || []).map((v: any) => ({ ...v, has_plate: !!v.plate_photo, plate_photo: undefined, shipment: v.shipments?.name || "", stage: vehicleStage(v, v.shipments), shipments: undefined })) });
    }
    // Journal de tournée : départ, pause, reprise, arrivée, livraison, problème, position GPS
    if (b.action === "event") {
      if (!t) return NextResponse.json({ ok: false, error: "Ce lien n'est pas lié à une tournée." }, { status: 400 });
      const kind = b.kind;
      if (!isEventKind(kind) || (OFFICE_KINDS as readonly string[]).includes(kind) || kind === "charge") return NextResponse.json({ ok: false, error: "Événement inconnu" }, { status: 400 });
      if (carrier && !(CARRIER_KINDS as readonly string[]).includes(kind)) return NextResponse.json({ ok: false, error: "Action non disponible pour une mission transporteur." }, { status: 400 });
      if (!carrier && (kind === "photo_client" || kind === "refus")) return NextResponse.json({ ok: false, error: "Événement inconnu" }, { status: 400 });
      const geo = cleanGeo(b);
      const stops = t.stops || [];
      const events = await listEvents(db, [tour]);
      if (kind === "position") {
        // Vie privée : positions acceptées seulement pendant une tournée en cours
        const prog = tourProgress(stops, plannedSchedule(stops, t.date, t.departTime), events);
        if (!prog.started || prog.finished || geo.lat == null) return NextResponse.json({ ok: true, skipped: true });
        const last = [...events].reverse().find(e => e.kind === "position");
        if (last && Date.now() - Date.parse(last.created_at) < 60000) return NextResponse.json({ ok: true, skipped: true });
      }
      const si = Number(b.stop_index); const stop_index = Number.isInteger(si) && stops[si] ? si : null;
      const cid = clean(b.client_id, 80); const client_id = cid && t.clientIds.includes(cid) ? cid : null;
      const base = { tour_id: tour, kind, client_id, stop_index, ...geo, author: driver, note: clean(b.note, 500) || null };
      // Heures et frais du chauffeur indépendant
      const isDay = (d: unknown) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
      if (kind === "frais") {
        const type = b.type, amount = Math.round(Number(String(b.amount ?? "").replace(",", ".")) * 100) / 100;
        if (!isExpenseType(type)) return NextResponse.json({ ok: false, error: "Type de frais inconnu." }, { status: 400 });
        if (!(amount >= 0 && amount <= 2000)) return NextResponse.json({ ok: false, error: "Montant invalide." }, { status: 400 });
        const photo = photoOk(b.path) ? String(b.path) : null;
        if (!photo) return NextResponse.json({ ok: false, error: "Photo du ticket obligatoire." }, { status: 400 });
        const paid = isPaidBy(b.paid) ? b.paid : "carte";
        const event = await addEvent(db, { ...base, photo_path: photo, data: { type, amount, paid, date: isDay(b.date) ? b.date : new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) } });
        return NextResponse.json({ ok: true, event });
      }
      if (kind === "correction") {
        const minutes = Math.round(Number(b.minutes));
        if (!isDay(b.date)) return NextResponse.json({ ok: false, error: "Choisissez le jour à corriger." }, { status: 400 });
        if (!Number.isFinite(minutes) || !minutes || Math.abs(minutes) > 720) return NextResponse.json({ ok: false, error: "Durée de correction invalide (12 h maximum)." }, { status: 400 });
        if (String(base.note || "").length < 5) return NextResponse.json({ ok: false, error: "Expliquez la correction (ex. « oublié de cliquer Fin de journée, fini à 19h »)." }, { status: 400 });
        const event = await addEvent(db, { ...base, data: { date: b.date, minutes } });
        return NextResponse.json({ ok: true, event });
      }
      // ── Mission transporteur : photo de remise, refus du client, fin de livraison
      if (carrier && kind === "photo_client") {
        if (!client_id) return NextResponse.json({ ok: false, error: "Client inconnu." }, { status: 400 });
        const photo = photoOk(b.path) ? String(b.path) : null;
        if (!photo) return NextResponse.json({ ok: false, error: "Photo du client à côté de la voiture obligatoire." }, { status: 400 });
        await saveClientPhoto(db, client_id, photo);
        const event = await addEvent(db, { ...base, stop_index: stop_index ?? stopIndexOf(t, client_id), photo_path: photo });
        return NextResponse.json({ ok: true, event });
      }
      if (carrier && kind === "refus") {
        if (!client_id) return NextResponse.json({ ok: false, error: "Client inconnu." }, { status: 400 });
        const { signed } = await clientSigned(db, client_id);
        if (signed) return NextResponse.json({ ok: false, error: "Le client a déjà signé : appelez NeoDrive." }, { status: 409 });
        const event = await addEvent(db, { ...base, stop_index: stop_index ?? stopIndexOf(t, client_id) });
        await noteRefusal(db, client_id, t.carrier?.name || t.driver, base.note || "");
        await notifyCarrierEvent(db, t, "refus", { clientId: client_id, note: base.note });
        return NextResponse.json({ ok: true, event });
      }
      if (carrier && kind === "livre") {
        if (!client_id) return NextResponse.json({ ok: false, error: "Choisissez le client livré." }, { status: 400 });
        if (!events.some(e => e.kind === "photo_client" && e.client_id === client_id)) return NextResponse.json({ ok: false, error: "Prenez d'abord la photo du client à côté de la voiture." }, { status: 400 });
        const { signed } = await clientSigned(db, client_id);
        if (!signed) return NextResponse.json({ ok: false, error: "Faites d'abord signer la remise au client sur votre téléphone." }, { status: 400 });
        if (events.some(e => e.kind === "livre" && e.client_id === client_id)) return NextResponse.json({ ok: true, already: true });
        const { data: vs } = await db.from("shipment_vehicles").select("id,vin,status,client_id,client_name,tour_id,plate_photo").eq("client_id", client_id).order("picked_at", { ascending: false });
        const v = (vs || [])[0];
        const photo = [...events].reverse().find(e => e.kind === "photo_client" && e.client_id === client_id)?.photo_path || null;
        if (v) await deliverVehicle(db, v, { driver, photo, note: `livré par ${t.carrier?.name || t.driver} (remise signée)` });
        const event = await addEvent(db, { ...base, stop_index: stop_index ?? stopIndexOf(t, client_id), photo_path: photo });
        await markPriseEnMainDue(db, client_id, t.carrier?.name || t.driver);
        await notifyCarrierEvent(db, t, "livre", { clientId: client_id, vin: v?.vin || null, note: base.note });
        return NextResponse.json({ ok: true, event, vin: v?.vin || null });
      }
      if (kind === "livre") {
        if (!client_id) return NextResponse.json({ ok: false, error: "Choisissez le client livré." }, { status: 400 });
        const { data: vs } = await db.from("shipment_vehicles").select("id,vin,status,client_id,client_name,tour_id,plate_photo").eq("client_id", client_id).order("picked_at", { ascending: false });
        const v = (vs || []).find(x => x.status !== "livrée");
        if (!v) return NextResponse.json({ ok: false, error: (vs || []).length ? "Ce client est déjà marqué livré." : "Aucune voiture chargée pour ce client : faites d'abord le chargement avec la photo de la plaque VIN (« Charger un véhicule »)." }, { status: 400 });
        const plate = photoOk(b.plate_path) ? String(b.plate_path) : null;
        const manual = !v.plate_photo && !plate && vinTyped(v.vin, b.vin_confirm);
        if (!v.plate_photo && !plate && !manual) return NextResponse.json({ ok: false, needPlate: true, error: b.vin_confirm ? `Les caractères tapés ne correspondent pas au VIN prévu (${v.vin}). Vérifiez la plaque.` : "Photographiez la plaque VIN, ou retapez ses 4 derniers caractères, avant « Livré »." }, { status: 400 });
        let note = manual ? "sans photo : VIN confirmé à la main (4 derniers caractères)" : "";
        if (plate) {
          const { data: blob } = await db.storage.from(PHOTO_BUCKET).download(plate);
          const read = blob ? await readVinPhoto(Buffer.from(await blob.arrayBuffer()), "image/jpeg").catch(() => null) : null;
          const reads = read ? [read.vin, ...read.candidates].map(normVin).filter(x => x.length === 17) : [];
          if (reads.length && Math.min(...reads.map(x => vinDistance(x, v.vin))) > 2) return NextResponse.json({ ok: false, needPlate: true, error: `Le VIN lu (${reads[0]}) n'est pas celui de la voiture prévue pour ce client (${v.vin}). Vérifiez la voiture et reprenez la photo.` }, { status: 400 });
          note = reads.length ? "plaque VIN vérifiée à la livraison" : "plaque VIN photographiée (lecture automatique impossible)";
        }
        const photo = photoOk(b.path) ? String(b.path) : null;
        const r = await deliverVehicle(db, v, { driver, photo, plate, note });
        let event = null;
        try { event = await addEvent(db, { ...base, stop_index: stop_index ?? stopIndexOf(t, client_id), photo_path: photo || plate, note: base.note || note || null }); } catch (e) { console.error("[CHAUFFEUR] event", e); }
        return NextResponse.json({ ok: true, reception: r.reception, event, vin: v.vin });
      }
      const event = await addEvent(db, base);
      if (carrier && (kind === "arrive" || kind === "probleme")) await notifyCarrierEvent(db, t, kind, { clientId: client_id, note: base.note });
      return NextResponse.json({ ok: true, event });
    }
    // Tickets : photos seules, triées ensuite par l'IA (catégorie, montant, date)
    if (b.action === "tickets") {
      if (carrier) return NextResponse.json({ ok: false, error: "Action non disponible pour une mission transporteur." }, { status: 400 });
      if (!t) return NextResponse.json({ ok: false, error: "Ce lien n'est pas lié à une tournée." }, { status: 400 });
      const paths = (Array.isArray(b.paths) ? b.paths : []).filter(photoOk).map(String);
      if (!paths.length) return NextResponse.json({ ok: false, error: "Aucune photo reçue." }, { status: 400 });
      return NextResponse.json({ ok: true, ...(await addTickets(db, tour, driver, paths)) });
    }
    if (b.action === "upload_url") {
      const path = `vehicles/${tour}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { data, error } = await db.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
      if (error || !data) return NextResponse.json({ ok: false, error: "Stockage indisponible" }, { status: 502 });
      return NextResponse.json({ ok: true, bucket: PHOTO_BUCKET, path: data.path, token: data.token });
    }
    if (b.action === "read_vin") {
      if (!photoOk(b.path)) return NextResponse.json({ ok: false, error: "Photo invalide" }, { status: 400 });
      const { data: blob } = await db.storage.from(PHOTO_BUCKET).download(String(b.path));
      if (!blob) return NextResponse.json({ ok: false, error: "Photo non reçue, reprenez-la." }, { status: 400 });
      const read = await readVinPhoto(Buffer.from(await blob.arrayBuffer()), "image/jpeg");
      if (!read) return NextResponse.json({ ok: true, read: null, match: null });
      return NextResponse.json({ ok: true, read, match: await matchVin(db, read.vin, read.candidates) });
    }
    // Recherche par les derniers caractères du VIN (appareil photo en panne) : stock du dépôt d'abord, puis tous les VIN connus
    if (b.action === "search_vin") {
      const q = String(b.q || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-8);
      if (q.length < 3) return NextResponse.json({ ok: true, results: [] });
      const depot = isDepot(b.depot) ? b.depot : (t?.hubId && isDepot(t.hubId) ? t.hubId : null);
      const [{ data: sv }, { data: rv }] = await Promise.all([
        db.from("shipment_vehicles").select("vin,status,depot,client_name,shipments(name)").ilike("vin", `%${q}`).limit(40),
        db.from("reservations").select("vin,prenom,nom").ilike("vin", `%${q}`).limit(20),
      ]);
      const seen = new Set<string>(); const out: { vin: string; label: string; here: boolean }[] = [];
      for (const v of (sv || []) as unknown as { vin: string; status: string; depot: string | null; client_name: string | null; shipments?: { name?: string } | null }[]) { if (seen.has(v.vin)) continue; seen.add(v.vin); out.push({ vin: v.vin, here: !!depot && v.depot === depot && v.status !== "livrée", label: [v.status, v.depot ? `dépôt ${v.depot}` : "", v.client_name ? `pour ${v.client_name}` : "", v.shipments?.name || ""].filter(Boolean).join(" · ") }); }
      for (const r of rv || []) { if (!r.vin || seen.has(r.vin)) continue; seen.add(r.vin); out.push({ vin: r.vin, here: false, label: `réservation ${`${r.prenom || ""} ${r.nom || ""}`.trim()} (hors stock)` }); }
      out.sort((a, z) => Number(z.here) - Number(a.here) || a.vin.localeCompare(z.vin));
      return NextResponse.json({ ok: true, results: out.slice(0, 12) });
    }
    if (b.action === "match") return NextResponse.json({ ok: true, match: await matchVin(db, String(b.vin || "")) });
    // Véhicule hors conteneur (ancien stock, véhicule déjà au dépôt) : ajouté au stock pour pouvoir le charger.
    if (b.action === "add_vehicle") {
      const vin = normVin(String(b.vin || ""));
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return NextResponse.json({ ok: false, error: "VIN invalide (17 caractères, sans I, O ni Q)." }, { status: 400 });
      const { data: ex } = await db.from("shipment_vehicles").select("id").eq("vin", vin).limit(1);
      if (ex?.length) return NextResponse.json({ ok: true, match: await matchVin(db, vin) });
      const name = "Stock dépôt (hors conteneur)";
      let { data: sh } = await db.from("shipments").select("id").eq("name", name).limit(1).maybeSingle();
      if (!sh) { const ins = await db.from("shipments").insert({ name, status: "dédouané", pipeline: "en stock", auto_send: false, arrived_at: new Date().toISOString(), notes: "Véhicules ajoutés depuis la page chauffeur (ancien stock, hors conteneur). Pas de dossier transitaire." }).select("id").single(); if (ins.error) throw new Error(ins.error.message); sh = ins.data; }
      const test = tour.startsWith("test-");
      const depot = isDepot(b.depot) ? b.depot : (t?.hubId && isDepot(t.hubId) ? t.hubId : null);
      const { error } = await db.from("shipment_vehicles").insert({ shipment_id: sh!.id, vin, status: "au dépôt", depot, depot_at: new Date().toISOString(), note: test ? "TEST – ajouté pendant la démo" : `ajouté par ${driver} (hors conteneur)`, history: [{ at: new Date().toISOString(), stage: "au dépôt", by: driver, note: "ajouté depuis la page chauffeur" }] });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, match: await matchVin(db, vin) });
    }
    // Bon de livraison : lien de signature envoyé au client (SMS + e-mail) ou ouvert sur ce téléphone.
    // Paiement pas encore reçu : montant dû + échéance notés pour le suivi interne (le bon ne change pas pour le client).
    if (b.action === "reserve_start") {
      if (carrier) return NextResponse.json({ ok: false, error: "Action réservée à NeoDrive." }, { status: 403 });
      const r = await resOf(clean(b.client_id, 80));
      if (!r) return NextResponse.json({ ok: false, error: "Pas de réservation liée à ce client : appelez Mansour." }, { status: 404 });
      try { return NextResponse.json({ ok: true, ...(await startReserve(db, r.id, { montant: b.montant_du, due: b.due, by: driver })) }); }
      catch (e) { if (e instanceof AccuseError) return NextResponse.json({ ok: false, error: e.message }, { status: e.status }); throw e; }
    }
    if (b.action === "accuse_send" || b.action === "accuse_link") {
      const r = await resOf(clean(b.client_id, 80));
      if (!r) return NextResponse.json({ ok: false, error: "Pas de réservation liée à ce client : appelez Mansour." }, { status: 404 });
      try {
        if (b.action === "accuse_link") return NextResponse.json({ ok: true, url: await accuseLink(db, r.id) });
        const sent = await sendAccuseLink(db, r.id);
        return NextResponse.json({ ok: true, sent });
      } catch (e) { if (e instanceof AccuseError) return NextResponse.json({ ok: false, error: e.message }, { status: e.status }); throw e; }
    }

    const id = Number(b.vehicle_id);
    const { data: v } = id ? await db.from("shipment_vehicles").select("*").eq("id", id).single() : { data: null };
    if (!v) return NextResponse.json({ ok: false, error: "Véhicule introuvable" }, { status: 404 });

    if (b.action === "load") {
      if (v.status === "livrée") return NextResponse.json({ ok: false, error: "Ce véhicule est déjà marqué livré." }, { status: 400 });
      const patch: Record<string, unknown> = { status: "chargée", picked_at: new Date().toISOString(), tour_id: t ? tour : null, driver };
      if (photoOk(b.path)) patch.plate_photo = b.path;
      if (isDepot(b.depot)) patch.depot = b.depot;
      let note = "";
      if (b.client_id) {
        const c = await readClient(db, clean(b.client_id, 80));
        if (!c) return NextResponse.json({ ok: false, error: "Client introuvable" }, { status: 404 });
        const { data: other } = await db.from("shipment_vehicles").select("id,vin").eq("client_id", c.id).neq("id", id).neq("status", "livrée");
        if (other?.length && !b.force) return NextResponse.json({ ok: false, conflict: other[0].vin, error: `Ce client est déjà lié au VIN ${other[0].vin}. Confirmez pour le remplacer par ce véhicule.` }, { status: 409 });
        for (const o of other || []) await patchVehicle(db, o.id, { client_id: null, client_name: null, reservation_id: null }, { by: driver, note: `client ${clientName(c)} réattribué au VIN ${v.vin}` });
        patch.client_id = c.id; patch.client_name = clientName(c); note = `pour ${clientName(c)}`;
        // Même VIN sur la réservation (espace livreur, accusé de réception)
        const r = await resOf(c.id);
        if (r) patch.reservation_id = r.id; // stock et facturation : lien VIN ↔ réservation
        if (r && !r.accuse_token && r.vin !== v.vin) await db.from("reservations").update({ vin: v.vin, updated_at: new Date().toISOString() }).eq("id", r.id);
      }
      await patchVehicle(db, id, patch, { stage: "chargée", by: driver, note: [t ? `tournée ${t.name || t.id}` : "", note].filter(Boolean).join(" · ") });
      // Mission transporteur : « chargé » noté au journal et signalé au fondateur et au coordinateur
      if (t && carrier && patch.client_id) {
        const cid = String(patch.client_id);
        try { await addEvent(db, { tour_id: tour, kind: "charge", client_id: cid, stop_index: stopIndexOf(t, cid), photo_path: photoOk(b.path) ? String(b.path) : null, author: driver, note: `VIN ${v.vin}` }); } catch (e) { console.error("[CHAUFFEUR] event charge", e); }
        await notifyCarrierEvent(db, t, "charge", { clientId: cid, vin: v.vin });
      }
      return NextResponse.json({ ok: true });
    }
    if (b.action === "deliver") {
      if (t && v.tour_id !== tour) return NextResponse.json({ ok: false, error: "Ce véhicule n'est pas sur cette tournée." }, { status: 400 });
      // Sur une tournée : la photo de la plaque VIN est obligatoire avant « Livré »
      const plate = photoOk(b.plate_path) ? String(b.plate_path) : null;
      const manual = !v.plate_photo && !plate && vinTyped(v.vin, b.vin_confirm);
      if (t && !v.plate_photo && !plate && !manual) return NextResponse.json({ ok: false, needPlate: true, error: b.vin_confirm ? `Les caractères tapés ne correspondent pas au VIN prévu (${v.vin}).` : "Photographiez la plaque VIN, ou retapez ses 4 derniers caractères, avant « Livré »." }, { status: 400 });
      const photo = photoOk(b.path) ? String(b.path) : null;
      const note = manual ? "sans photo : VIN confirmé à la main (4 derniers caractères)" : undefined;
      // Véhicule « livrée » + réservation « livré » dans le planificateur (l'accusé de réception client reste à signer)
      const { reception } = await deliverVehicle(db, v, { driver, photo, plate, note });
      if (t) { const geo = cleanGeo(b); try { await addEvent(db, { tour_id: tour, kind: "livre", client_id: v.client_id || null, stop_index: stopIndexOf(t, v.client_id), ...geo, photo_path: photo || plate, author: driver, note: note || null }); } catch (e) { console.error("[CHAUFFEUR] event", e); } }
      return NextResponse.json({ ok: true, reception });
    }
    if (b.action === "undo") {
      if (v.status !== "chargée" || (t && v.tour_id !== tour)) return NextResponse.json({ ok: false, error: "Rien à annuler." }, { status: 400 });
      await patchVehicle(db, id, { status: "au dépôt", tour_id: null, picked_at: null }, { stage: "au dépôt", by: driver, note: "chargement annulé" });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  } catch (e) {
    console.error("[CHAUFFEUR]", b.action, e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Erreur serveur" }, { status: 500 });
  }
}
