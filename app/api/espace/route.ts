import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "../../../lib/integrations";
import { brevoReady, sendEmail, sendSms } from "../../../lib/brevo";
import { PAY_LABEL, SELLER_FIELDS, cleanClient, cleanDelivery, cleanSeller, cleanTerms, cleanVehicle, defaultLines, deliveryNumber, deliveryPdf, orderNumber, orderPdf, sellerMissing, signatureBytes, totalOf, DELIVERY_CHECKS, type Client, type Seller, type Terms, type Vehicle } from "../../../lib/dealer-orders";
import {
  COOKIE, DOC_BUCKET, DOC_MAX, DOC_TYPES, EspaceError, audit, clean, cookieOpts, docLabel, endAllSessions, endSession, espaceDb, fileKind, founderOk,
  isKind, lookup, magicOk, reqMeta, requestCode, verifyCode, viewer, type Account, type Viewer,
} from "../../../lib/espace-auth";
import { normalizePhone } from "../../../lib/crm-agent";
import { ALERT_ENDPOINT, SAV_MEDIA_BUCKET } from "../../../lib/sav";
import { SAV_CATEGORIES } from "../../../lib/sav-center";
import { addEvent } from "../../../lib/sav-server";
import { PRO_OFFERS, RESALE, REGISTRATION_OPTION_TTC } from "../../../lib/pro-pricing";
import { DEALER_STOCK_DISCOUNT, DEALER_STOCK_MIN_TTC, DEALER_UNIT_DISCOUNT, round2 } from "../../../lib/parts-factory";
import { devisNumber } from "../../../lib/dealer-devis";
import { cleanVin } from "../../../lib/vin";
import { CONTENT_KINDS, EVENT_TYPES, NEWS_TYPES, activateVin, activatedVehicles, addVehicleEvent, newsFor, newsVisible, publishedContents, warranty } from "../../../lib/espace-content";

/**
 * API des espaces sécurisés : « NeoDrive — Mon espace » (kind=client) et « NeoDrive Pro » (kind=pro). Une action par appel.
 * Chaque action vérifie la session côté serveur et ne lit QUE les données du compte connecté (identifiants calculés en base par espace_lookup).
 * Aucun identifiant venant du navigateur n'est utilisé sans contrôle d'appartenance. Jamais de prix d'achat usine.
 * Seul envoi automatique : le SMS du code de connexion (transactionnel).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const STUDIO_BUCKET = "studio-video"; // bibliothèque vidéo (privée), voir lib/studio-video.ts
const ERP_BUCKET = "erp-documents"; // factures de vente (factures-ventes/…) et dossiers carte grise (carte-grise/…) : bucket privé existant
const SIGNED_TTL = 300; // liens de téléchargement valables 5 minutes
const NEUTRAL = "Si ce numéro est bien associé à votre compte NeoDrive, vous allez recevoir un code par SMS dans quelques instants. Rien reçu après quelques minutes ? Réessayez plus tard ou appelez-nous au 06 89 78 17 10.";

const ok = (o: Record<string, unknown> = {}) => NextResponse.json({ ok: true, ...o }, { headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => NextResponse.json({ ok: false, error, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const maskPhone = (p: string) => `0${p.slice(2, 3)} •• •• ${p.slice(-4, -2)} ${p.slice(-2)}`;
const sign = (s: string) => createHmac("sha256", process.env.CRON_SECRET || "espace").update("espace-sav:" + s).digest("base64url");
const safeName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);

const STATUT_CLIENT: Record<string, { label: string; step: number }> = {
  "Nouvelle": { label: "Commande reçue", step: 1 },
  "Confirmée": { label: "Commande confirmée", step: 2 },
  "Planifiée": { label: "Livraison planifiée", step: 3 },
  "Livrée": { label: "Livrée", step: 4 },
};
const CG_LABEL = (s: string | null) => {
  const v = String(s || "").toLowerCase();
  if (v.includes("envoy")) return "Dossier transmis pour l'immatriculation";
  if (v.includes("attente véhicule") || v.includes("attente vehicule")) return "Dossier préparé, en attente de votre véhicule";
  if (v.includes("prépar") || v.includes("prepar")) return "Dossier en préparation";
  if (v.includes("manqu") || v.includes("incomplet")) return "Il manque des documents : voir « Mes documents »";
  if (v.includes("termin") || v.includes("reçu") || v.includes("recu")) return "Carte grise reçue";
  return s ? "Dossier en cours de traitement" : "Pas encore de dossier";
};
const LIVRAISON_LABEL: Record<string, string> = { neodrive: "Livraison à domicile par NeoDrive", retrait: "Retrait sur place", transporteur: "Livraison par transporteur" };
const DOC_STATUS: Record<string, string> = { en_attente: "Envoi en cours", recu: "Reçu, en cours de vérification", valide: "Validé", refuse: "À renvoyer" };
const SAV_STATUS: Record<string, string> = { nouveau: "Demande reçue", en_cours: "En cours de traitement", attente_client: "En attente de votre réponse", attente_pieces: "En attente de pièces", resolu: "Résolu", cloture: "Clôturé" };

const publicAccount = (a: Account) => ({ id: a.id, kind: a.kind, name: a.name || "", company: a.company || "", phone: maskPhone(a.phone) });

async function signed(db: SupabaseClient, bucket: string, path: string, download?: string) {
  const { data, error } = await db.storage.from(bucket).createSignedUrl(path, SIGNED_TTL, download ? { download } : undefined);
  if (error || !data?.signedUrl) throw new EspaceError("Fichier momentanément indisponible.", 404);
  return data.signedUrl;
}

/** Premiers octets d'un fichier du stockage privé (contrôle du contenu). */
async function headBytes(db: SupabaseClient, bucket: string, path: string) {
  const { data } = await db.storage.from(bucket).createSignedUrl(path, 60);
  if (!data?.signedUrl) return null;
  const r = await fetch(data.signedUrl, { headers: { Range: "bytes=0-31" }, cache: "no-store" }).catch(() => null);
  if (!r || !(r.ok || r.status === 206)) return null;
  return new Uint8Array(await r.arrayBuffer()).slice(0, 32);
}

async function fileInfo(db: SupabaseClient, bucket: string, path: string) {
  const i = path.lastIndexOf("/");
  const { data } = await db.storage.from(bucket).list(path.slice(0, i), { search: path.slice(i + 1), limit: 5 });
  const f = (data || []).find(x => x.name === path.slice(i + 1));
  const meta = (f?.metadata || {}) as { size?: number; mimetype?: string };
  return f ? { size: Number(meta.size || 0), mime: String(meta.mimetype || "") } : null;
}

async function myDocs(db: SupabaseClient, v: Viewer) {
  const { data } = await db.from("espace_documents").select("id,doc_type,file_name,size,status,note,created_at,uploaded_at").eq("account_id", v.account.id).neq("status", "en_attente").order("created_at", { ascending: false }).limit(100);
  return (data || []).map(d => ({ id: d.id, type: d.doc_type, label: docLabel(v.account.kind, d.doc_type), file_name: d.file_name, size: d.size, status: d.status, status_label: DOC_STATUS[d.status] || d.status, note: d.status === "refuse" ? d.note : null, at: d.uploaded_at || d.created_at }));
}

async function mySav(db: SupabaseClient, v: Viewer) {
  const { data: links } = await db.from("espace_sav").select("ticket_id,reference,created_at").eq("account_id", v.account.id).order("created_at", { ascending: false }).limit(50);
  const ids = (links || []).map(l => l.ticket_id).filter(Boolean) as string[];
  if (!ids.length) return [];
  const { data } = await db.from("sav_tickets").select("id,public_reference,category,description,sav_status,created_at,updated_at,customer_name").in("id", ids);
  return (data || []).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(t => ({ reference: t.public_reference, category: t.category, description: String(t.description || "").slice(0, 300), status: SAV_STATUS[t.sav_status || "nouveau"] || "En cours de traitement", created_at: t.created_at, for_customer: v.account.kind === "pro" ? (t.customer_name || "") : undefined }));
}

async function clientOverview(db: SupabaseClient, v: Viewer) {
  const l = await lookup(db, "client", v.account.phone);
  const resIds = l.reservations || [], invIds = l.invoices || [], cgIds = l.carte_grise || [];
  const [{ data: res }, { data: inv }, { data: cg }, vehicles] = await Promise.all([
    resIds.length ? db.from("reservations").select("id,created_at,modele,couleur,options,quantite,statut,date_promise,creneau,livraison_mode,ville,code_postal,livre_at,prenom").in("id", resIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    invIds.length ? db.from("sales_invoices").select("id,number,issued_at,total_ttc,status,pdf_path,reservation_id").in("id", invIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    cgIds.length ? db.from("carte_grise_dossiers").select("id,ref,status,created_at,updated_at,files,reservation_id,vin").in("id", cgIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    activatedVehicles(db, v.account.id),
  ]);
  const orders = (res || []).map(r => {
    const s = STATUT_CLIENT[String(r.statut)] || { label: "Commande en cours", step: 1 };
    return { id: r.id, created_at: r.created_at, model: r.modele || "NeoDrive", color: r.couleur || "", options: r.options || "", quantity: r.quantite || 1, status: s.label, step: s.step, promised: r.date_promise || null, slot: r.creneau || null, delivery: LIVRAISON_LABEL[String(r.livraison_mode)] || "Livraison à domicile", city: [r.code_postal, r.ville].filter(Boolean).join(" "), delivered_at: r.livre_at || null, activated: vehicles.some(x => x.reservation_id === r.id) };
  });
  // Factures et certificat de conformité : seulement pour une voiture ACTIVÉE par son VIN.
  const activeIds = new Set(vehicles.map(x => x.reservation_id));
  const invoices = (inv || []).filter(i => i.pdf_path && activeIds.has(Number(i.reservation_id))).map(i => ({ id: i.id, number: i.number, issued_at: i.issued_at, total_ttc: i.total_ttc, reservation_id: i.reservation_id }));
  const cartes = (cg || []).map(c => {
    const files = Array.isArray(c.files) ? c.files as { key?: string }[] : [];
    return { id: c.id, ref: c.ref, status: CG_LABEL(c.status as string), updated_at: c.updated_at || c.created_at, coc: files.some(f => f.key === "coc") && activeIds.has(Number(c.reservation_id)), reservation_id: c.reservation_id };
  });
  const vins = vehicles.map(x => x.vin);
  const { data: ev } = vins.length ? await db.from("espace_vehicle_events").select("id,vin,type,title,note,event_date").in("vin", vins).order("event_date", { ascending: false }).limit(200) : { data: [] };
  const cars = vehicles.map(x => {
    const r = (res || []).find(o => o.id === x.reservation_id);
    const invoice = invoices.find(i => Number(i.reservation_id) === x.reservation_id) || null;
    const carte = cartes.find(c => Number(c.reservation_id) === x.reservation_id) || null;
    return { reservation_id: x.reservation_id, vin: x.vin, model: r?.modele || "NeoDrive", color: r?.couleur || "", activated_at: x.activated_at, delivered_at: x.delivered_at, warranty: warranty(x), invoice, invoice_pending: !invoice, carte, events: (ev || []).filter(e => e.vin === x.vin).map(e => ({ id: e.id, type: e.type, type_label: EVENT_TYPES[e.type] || e.type, title: e.title, note: e.note, date: e.event_date })) };
  });
  const news = await newsFor(db, v.account, vins, (res || []).map(r => String(r.modele || "")));
  return { orders, invoices, cartes, cars, activable: orders.some(o => o.delivered_at && !o.activated) || (res || []).some(r => r.statut === "Livrée" && !activeIds.has(Number(r.id))), news_unread: news.filter(n => !n.read).length, first_name: String((res || [])[0]?.prenom || v.account.name || "").split(" ")[0] };
}

/** VIN et modèles du client (voitures activées + VIN connus sur ses réservations), pour cibler les rappels. */
async function clientVins(db: SupabaseClient, v: Viewer) {
  if (v.account.kind !== "client") return { vins: [] as string[], models: [] as string[] };
  const l = await lookup(db, "client", v.account.phone);
  const [{ data: res }, cars] = await Promise.all([(l.reservations || []).length ? db.from("reservations").select("id,vin,modele").in("id", l.reservations!) : Promise.resolve({ data: [] as { id: number; vin: string | null; modele: string | null }[] }), activatedVehicles(db, v.account.id)]);
  const vins = [...new Set([...cars.map(c => c.vin), ...(res || []).map(r => cleanVin(r.vin)).filter(x => x.length === 17)])];
  return { vins, models: (res || []).map(r => String(r.modele || "")), cars };
}

async function partsCatalogue(db: SupabaseClient) {
  // Seulement le prix public : jamais purchase_price / purchase_usd.
  const { data } = await db.from("parts").select("sku,name,category,image_url,sale_price,sort_order").eq("active", true).not("sale_price", "is", null).order("category").order("sort_order", { nullsFirst: false });
  return (data || []).map(p => { const pub = Number(p.sale_price); return { sku: p.sku, name: p.name, category: p.category || "Autres", image_url: p.image_url, public_ttc: pub, rapide_ttc: round2(pub * (1 - DEALER_UNIT_DISCOUNT)), stock_ttc: round2(pub * (1 - DEALER_STOCK_DISCOUNT)) }; });
}

async function proOverview(db: SupabaseClient, v: Viewer) {
  const l = await lookup(db, "pro", v.account.phone);
  const [{ data: q }, { data: pr }, { data: inv }, { data: dl }] = await Promise.all([
    (l.pro_quotes || []).length ? db.from("pro_quotes").select("id,created_at,offer,quantity,total_ht,total_ttc,status").in("id", l.pro_quotes!) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    (l.parts_requests || []).length ? db.from("dealer_parts_requests").select("id,created_at,total_ttc,total_ht,status,mode,lines,packs").in("id", l.parts_requests!) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    (l.invoices || []).length ? db.from("sales_invoices").select("id,number,issued_at,total_ttc,pdf_path").in("id", l.invoices!) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    (l.dealers || []).length ? db.from("dealers").select("id,company_name,contract_signed,created_at").in("id", l.dealers!) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
  ]);
  const offerLabel = (k: unknown) => PRO_OFFERS.find(o => o.key === k)?.label || String(k || "Commande");
  return {
    quotes: (q || []).map(x => ({ id: x.id, created_at: x.created_at, label: `${offerLabel(x.offer)} · ${x.quantity || "?"} voiture(s)`, total_ht: x.total_ht, total_ttc: x.total_ttc, status: x.status || "envoyé" })),
    parts_requests: (pr || []).map(x => ({ id: x.id, number: devisNumber(Number(x.id), String(x.created_at)), created_at: x.created_at, total_ttc: x.total_ttc, total_ht: x.total_ht, status: x.status || "nouvelle", mode: x.mode === "rapide" ? "Envoi rapide" : "Avec vos voitures", count: (Array.isArray(x.lines) ? x.lines.length : 0) + (Array.isArray(x.packs) ? x.packs.length : 0) })),
    invoices: (inv || []).filter(i => i.pdf_path).map(i => ({ id: i.id, number: i.number, issued_at: i.issued_at, total_ttc: i.total_ttc })),
    contracts: (dl || []).map(d => ({ id: d.id, company: d.company_name, signed: !!d.contract_signed, created_at: d.created_at })),
    offers: PRO_OFFERS.map(o => ({ key: o.key, label: o.label, qty: o.qty, priceHT: o.priceHT, note: o.note })),
    resale: RESALE, registration_option_ttc: REGISTRATION_OPTION_TTC,
    parts_discount: { rapide: DEALER_UNIT_DISCOUNT, stock: DEALER_STOCK_DISCOUNT, stock_min_ttc: DEALER_STOCK_MIN_TTC },
    news_unread: (await newsFor(db, v.account, [], [])).filter(n => !n.read).length,
  };
}

/** Espace de gestion du revendeur : fiche société, bons de commande et bons de livraison de ses clients. Tout est filtré sur le compte connecté. */
async function dealerSpace(db: SupabaseClient, v: Viewer, b: Record<string, unknown>, meta: { ip: string; ua: string }) {
  const acc = v.account.id; const folder = `revendeurs/${acc}`;
  const profile = async () => { const { data } = await db.from("dealer_profiles").select("legal").eq("account_id", acc).maybeSingle(); return cleanSeller(data?.legal || { company: v.account.company || "" }); };
  const one = async (id: unknown) => {
    const { data } = await db.from("dealer_client_orders").select("*").eq("id", Number(id) || 0).eq("account_id", acc).maybeSingle();
    if (!data) throw new EspaceError("Bon introuvable.", 404);
    return data as Record<string, unknown>;
  };
  const view = (o: Record<string, unknown>) => {
    const t = cleanTerms(o.terms);
    return { id: o.id, number: orderNumber(Number(o.id), String(o.created_at)), created_at: o.created_at, status: o.status, client: cleanClient(o.client), vehicle: cleanVehicle(o.vehicle), terms: t, total_ttc: totalOf(t), signed_at: o.signed_at, delivered_at: o.delivered_at, has_pdf: !!o.pdf_path, has_delivery_pdf: !!o.delivery_pdf_path };
  };
  const put = async (path: string, bytes: Buffer, type: string) => { const { error } = await db.storage.from(DOC_BUCKET).upload(path, bytes, { contentType: type, upsert: true }); if (error) throw new Error(error.message); };
  const mail = async (to: string, name: string, subject: string, lines: string[], file: { name: string; bytes: Buffer }, replyTo?: string) => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return false;
    try { await sendEmail(to, name, subject, lines.map(l => `<p>${l}</p>`).join(""), [{ name: file.name, content: file.bytes.toString("base64") }], { replyTo: replyTo || undefined, priority: true, label: "revendeur-bon" }); return true; }
    catch (e) { console.error("[ESPACE] mail bon revendeur", e); return false; }
  };

  if (b.action === "dealer_space") {
    const { data } = await db.from("dealer_client_orders").select("*").eq("account_id", acc).order("created_at", { ascending: false }).limit(300);
    const seller = await profile();
    return ok({ seller, seller_fields: SELLER_FIELDS, seller_missing: sellerMissing(seller), orders: (data || []).map(view), defaults: { lines: defaultLines() }, pay: PAY_LABEL, checks: DELIVERY_CHECKS });
  }
  if (b.action === "dealer_doc_url") {
    const o = await one(b.id); const which = b.doc === "livraison" ? "delivery_pdf_path" : "pdf_path";
    if (!o[which]) return fail("Document pas encore disponible.", 404);
    await audit(db, acc, v.support ? "fondateur" : "titulaire", "revendeur_bon_ouvert", { id: o.id, doc: which }, meta.ip);
    return ok({ url: await signed(db, DOC_BUCKET, String(o[which]), `${which === "pdf_path" ? orderNumber(Number(o.id), String(o.created_at)) : deliveryNumber(Number(o.id), String(o.created_at))}.pdf`) });
  }
  if (v.support) return fail("Mode support : modification désactivée.", 403);

  if (b.action === "dealer_profile_save") {
    const legal = cleanSeller(b.seller);
    const { error } = await db.from("dealer_profiles").upsert({ account_id: acc, legal, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return ok({ seller: legal, seller_missing: sellerMissing(legal) });
  }
  if (b.action === "dealer_order_save") {
    const client: Client = cleanClient(b.client); const vehicle: Vehicle = cleanVehicle(b.vehicle); const terms: Terms = cleanTerms(b.terms);
    if (!client.nom) return fail("Indiquez au moins le nom du client.");
    const row = { client, vehicle, terms, total_ttc: totalOf(terms), updated_at: new Date().toISOString() };
    if (b.id) {
      const o = await one(b.id);
      if (o.status !== "brouillon") return fail("Ce bon est déjà signé : il ne peut plus être modifié. Annulez-le et refaites-en un si besoin.");
      const { error } = await db.from("dealer_client_orders").update(row).eq("id", o.id).eq("account_id", acc);
      if (error) throw new Error(error.message);
      return ok({ order: view({ ...o, ...row }) });
    }
    const { data, error } = await db.from("dealer_client_orders").insert({ ...row, account_id: acc, status: "brouillon" }).select("*").single();
    if (error || !data) throw new Error(error?.message || "insert");
    await audit(db, acc, "titulaire", "revendeur_bon_cree", { id: data.id }, meta.ip);
    return ok({ order: view(data) });
  }
  if (b.action === "dealer_order_sign") {
    const o = await one(b.id);
    if (o.status !== "brouillon") return fail("Ce bon est déjà signé.");
    const seller: Seller = await profile(); const miss = sellerMissing(seller);
    if (miss.length) return fail(`Complétez d'abord la fiche de votre société : ${miss.join(", ")}.`);
    const client = cleanClient(o.client); const vehicle = cleanVehicle(o.vehicle); const terms = cleanTerms(o.terms);
    if (!client.nom || !client.adresse || !client.cp || !client.ville) return fail("Le nom et l'adresse complète du client sont obligatoires sur un bon de commande.");
    if (!terms.delivery_limit) return fail("La date limite de livraison est obligatoire.");
    if (totalOf(terms) <= 0) return fail("Le prix total doit être supérieur à zéro.");
    if (terms.acompte > totalOf(terms)) return fail("L'acompte ne peut pas dépasser le prix total.");
    if (b.accept !== true) return fail("Le client doit cocher qu'il a lu le bon et les conditions générales.");
    const png = signatureBytes(b.signature);
    if (!png) return fail("La signature du client est obligatoire.");
    const at = new Date().toISOString(); const num = orderNumber(Number(o.id), String(o.created_at));
    const bytes = await orderPdf({ id: Number(o.id), created_at: String(o.created_at), seller, client, vehicle, terms, signed_at: at, sign_ip: meta.ip, signature: png });
    const sigPath = `${folder}/signatures/${num}.png`; const pdfPath = `${folder}/commandes/${num}.pdf`;
    await put(sigPath, png, "image/png"); await put(pdfPath, bytes, "application/pdf");
    const { error } = await db.from("dealer_client_orders").update({ status: "signé", seller, signed_at: at, sign_ip: meta.ip || null, sign_ua: meta.ua || null, signature_path: sigPath, pdf_path: pdfPath, total_ttc: totalOf(terms), updated_at: at }).eq("id", o.id).eq("account_id", acc).eq("status", "brouillon");
    if (error) throw new Error(error.message);
    await audit(db, acc, "titulaire", "revendeur_bon_signe", { id: o.id, total: totalOf(terms) }, meta.ip);
    const file = { name: `${num}.pdf`, bytes };
    const toClient = await mail(client.email, `${client.prenom} ${client.nom}`.trim(), `Votre bon de commande ${num} – ${seller.company}`, [`Bonjour ${client.prenom || ""},`.replace(" ,", ","), `Vous trouverez en pièce jointe votre bon de commande signé chez ${seller.company}, avec les conditions générales de vente.`, `Pour toute question, contactez ${seller.company}${seller.phone ? ` au ${seller.phone}` : ""}.`, "Cordialement,", seller.company], file, seller.email);
    const toSeller = await mail(seller.email, seller.company, `Bon de commande ${num} signé – ${client.prenom} ${client.nom}`.trim(), [`Le bon de commande ${num} vient d'être signé par ${client.prenom} ${client.nom}.`, "Il est en pièce jointe et reste disponible dans votre espace NeoDrive Pro, onglet « Mes clients »."], file);
    return ok({ order: view({ ...o, status: "signé", signed_at: at, pdf_path: pdfPath }), mailed: { client: toClient, seller: toSeller } });
  }
  if (b.action === "dealer_order_deliver") {
    const o = await one(b.id);
    if (o.status !== "signé") return fail(o.status === "livré" ? "Ce véhicule est déjà livré." : "Faites d'abord signer le bon de commande.");
    const seller = cleanSeller(o.seller); const client = cleanClient(o.client); const terms = cleanTerms(o.terms);
    const vehicle = cleanVehicle({ ...(o.vehicle as object), vin: b.vin });
    if (vehicle.vin.length !== 17) return fail("Le numéro de série (VIN) fait 17 caractères : recopiez-le depuis la plaque du véhicule.");
    const delivery = cleanDelivery(b.delivery);
    if (!delivery.checks.conforme || !delivery.checks.etat) return fail("Le client doit confirmer que le véhicule correspond à sa commande et qu'il en a fait le tour.");
    const png = signatureBytes(b.signature);
    if (!png) return fail("La signature du client est obligatoire.");
    const at = new Date().toISOString(); const num = deliveryNumber(Number(o.id), String(o.created_at));
    const bytes = await deliveryPdf({ id: Number(o.id), created_at: String(o.created_at), seller, client, vehicle, total: totalOf(terms), delivery, delivered_at: at, sign_ip: meta.ip, signature: png });
    const sigPath = `${folder}/signatures/${num}.png`; const pdfPath = `${folder}/livraisons/${num}.pdf`;
    await put(sigPath, png, "image/png"); await put(pdfPath, bytes, "application/pdf");
    const { error } = await db.from("dealer_client_orders").update({ status: "livré", vehicle, delivery, delivered_at: at, delivery_signature_path: sigPath, delivery_pdf_path: pdfPath, updated_at: at }).eq("id", o.id).eq("account_id", acc).eq("status", "signé");
    if (error) throw new Error(error.message);
    await audit(db, acc, "titulaire", "revendeur_livraison_signee", { id: o.id, vin: vehicle.vin }, meta.ip);
    const file = { name: `${num}.pdf`, bytes };
    const toClient = await mail(client.email, `${client.prenom} ${client.nom}`.trim(), `Votre bon de livraison ${num} – ${seller.company}`, [`Bonjour ${client.prenom || ""},`.replace(" ,", ","), `Vous trouverez en pièce jointe le bon de livraison de votre véhicule, signé ce jour chez ${seller.company}.`, "Bonne route,", seller.company], file, seller.email);
    const toSeller = await mail(seller.email, seller.company, `Bon de livraison ${num} signé – ${client.prenom} ${client.nom}`.trim(), [`Le véhicule ${vehicle.vin} a été remis à ${client.prenom} ${client.nom}. Le bon de livraison signé est en pièce jointe.`], file);
    return ok({ order: view({ ...o, status: "livré", vehicle, delivered_at: at, delivery_pdf_path: pdfPath }), mailed: { client: toClient, seller: toSeller } });
  }
  if (b.action === "dealer_order_cancel") {
    const o = await one(b.id);
    if (o.status === "brouillon") { await db.from("dealer_client_orders").delete().eq("id", o.id).eq("account_id", acc); return ok({ deleted: true }); }
    if (o.status === "livré") return fail("Un véhicule livré ne peut pas être annulé ici.");
    await db.from("dealer_client_orders").update({ status: "annulé", updated_at: new Date().toISOString() }).eq("id", o.id).eq("account_id", acc);
    await audit(db, acc, "titulaire", "revendeur_bon_annule", { id: o.id }, meta.ip);
    return ok({ order: view({ ...o, status: "annulé" }) });
  }
  return fail("Action inconnue.");
}

/** Alerte interne NeoDrive (même canal que le formulaire SAV du site). Rien n'est envoyé au client. */
async function savAlert(fields: Record<string, string>) {
  try { await fetch(ALERT_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(fields) }); } catch { /* non bloquant */ }
}

// ───────────────────────── Administration (fondateur)
async function admin(req: Request, db: SupabaseClient, b: Record<string, unknown>) {
  if (!founderOk(req, b.passcode)) return fail("Code incorrect.", 401);
  const { ip } = reqMeta(req);
  if (b.action === "admin_list") {
    const [{ data: accounts }, { data: docs }, { data: sav }] = await Promise.all([
      db.from("espace_accounts").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("espace_documents").select("id,account_id,doc_type,file_name,size,status,note,created_at,uploaded_at").neq("status", "en_attente").order("created_at", { ascending: false }).limit(300),
      db.from("espace_sav").select("id,account_id,ticket_id,reference,created_at").order("created_at", { ascending: false }).limit(200),
    ]);
    const accById = new Map((accounts || []).map(a => [a.id, a]));
    const ticketIds = (sav || []).map(s => s.ticket_id).filter(Boolean) as string[];
    const { data: tickets } = ticketIds.length ? await db.from("sav_tickets").select("id,public_reference,category,description,sav_status,customer_name").in("id", ticketIds) : { data: [] };
    const tById = new Map((tickets || []).map(t => [t.id, t]));
    return ok({
      accounts: (accounts || []).map(a => ({ id: a.id, kind: a.kind, phone: String(a.phone).replace(/^33/, "0"), name: a.name || "", company: a.company || "", active: a.active, source: a.source || "", created_at: a.created_at, last_login_at: a.last_login_at })),
      documents: (docs || []).map(d => { const a = accById.get(d.account_id); return { ...d, label: docLabel(a?.kind || "client", d.doc_type), account: a ? `${a.name || ""}${a.company ? ` · ${a.company}` : ""}`.trim() || String(a.phone).replace(/^33/, "0") : "?", kind: a?.kind || "" }; }),
      sav: (sav || []).map(s => { const a = accById.get(s.account_id); const t = s.ticket_id ? tById.get(s.ticket_id) : null; return { id: s.id, reference: s.reference, created_at: s.created_at, kind: a?.kind || "", account: a ? `${a.name || ""}${a.company ? ` · ${a.company}` : ""}`.trim() : "?", category: t?.category || "", description: String(t?.description || "").slice(0, 400), status: SAV_STATUS[t?.sav_status || "nouveau"] || "", customer: t?.customer_name || "" }; }),
    });
  }
  if (b.action === "admin_doc_url") {
    const { data: d } = await db.from("espace_documents").select("id,account_id,storage_path,file_name").eq("id", clean(b.id, 40)).maybeSingle();
    if (!d) return fail("Document introuvable.", 404);
    await audit(db, d.account_id, "fondateur", "document_ouvert", { id: d.id }, ip);
    return ok({ url: await signed(db, DOC_BUCKET, d.storage_path) });
  }
  if (b.action === "admin_doc_status") {
    const status = String(b.status);
    if (!["recu", "valide", "refuse"].includes(status)) return fail("Statut inconnu.");
    const { error } = await db.from("espace_documents").update({ status, note: clean(b.note, 300) || null, reviewed_at: new Date().toISOString() }).eq("id", clean(b.id, 40));
    if (error) return fail(error.message, 500);
    return ok();
  }
  // ── Voitures activées par VIN : facture manquante signalée (la facture reste créée et validée par le fondateur).
  if (b.action === "admin_vehicles") {
    const { data: cars } = await db.from("espace_vehicles").select("id,account_id,reservation_id,vin,activated_at,delivered_at").order("activated_at", { ascending: false }).limit(500);
    const rids = (cars || []).map(c => c.reservation_id);
    const [{ data: inv }, { data: acc }, { data: res }] = await Promise.all([
      rids.length ? db.from("sales_invoices").select("reservation_id,number,status,pdf_path").in("reservation_id", rids) : Promise.resolve({ data: [] as { reservation_id: number; number: string | null; status: string; pdf_path: string | null }[] }),
      db.from("espace_accounts").select("id,name,phone").in("id", [...new Set((cars || []).map(c => c.account_id))]),
      rids.length ? db.from("reservations").select("id,prenom,nom,modele,ville").in("id", rids) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    ]);
    return ok({ vehicles: (cars || []).map(c => {
      const i = (inv || []).find(x => x.reservation_id === c.reservation_id && x.status !== "brouillon" && x.pdf_path);
      const draft = (inv || []).find(x => x.reservation_id === c.reservation_id && x.status === "brouillon");
      const r = (res || []).find(x => x.id === c.reservation_id); const a = (acc || []).find(x => x.id === c.account_id);
      return { ...c, client: r ? `${r.prenom || ""} ${r.nom || ""}`.trim() : a?.name || "", model: r?.modele || "", ville: r?.ville || "", invoice: i ? i.number : null, invoice_missing: !i, invoice_draft: !!draft, warranty_end: warranty(c).end };
    }) });
  }

  // ── Contenus (guide, vidéos, FAQ, documents) : liste, création, modification, suppression.
  if (b.action === "admin_contents") {
    const [{ data: items }, { data: vids }] = await Promise.all([
      db.from("espace_contents").select("*").order("kind").order("sort").order("id"),
      db.from("video_library").select("id,name,has_client,consent,status,created_at").order("created_at", { ascending: false }).limit(300),
    ]);
    // Vidéo avec un client sans accord : jamais proposée.
    return ok({ items: items || [], videos: (vids || []).filter(x => !(x.has_client && !x.consent)).map(x => ({ id: x.id, name: x.name, created_at: x.created_at })) });
  }
  if (b.action === "admin_content_save") {
    const kindC = String(b.content_kind); const aud = String(b.audience || "both");
    if (!(CONTENT_KINDS as readonly string[]).includes(kindC)) return fail("Type de contenu inconnu.");
    if (!["client", "pro", "both"].includes(aud)) return fail("Public inconnu.");
    const title = clean(b.title, 160); if (!title) return fail("Titre obligatoire.");
    const url = clean(b.url, 500); if (url && !/^(https:\/\/|\/)/.test(url)) return fail("Lien : https://… ou /chemin du site.");
    const video_id = clean(b.video_id, 40) || null;
    if (video_id) { const { data: vid } = await db.from("video_library").select("has_client,consent").eq("id", video_id).maybeSingle(); if (!vid || (vid.has_client && !vid.consent)) return fail("Vidéo indisponible (client sans accord)."); }
    const row = { kind: kindC, audience: aud, icon: clean(b.icon, 8) || null, title, body: String(b.body ?? "").replace(/[<>]/g, "").slice(0, 6000) || null, url: url || null, video_id, sort: Math.round(Number(b.sort) || 100), published: b.published !== false, updated_at: new Date().toISOString() };
    const id = Number(b.id) || 0;
    const { error } = id ? await db.from("espace_contents").update(row).eq("id", id) : await db.from("espace_contents").insert(row);
    if (error) return fail(error.message, 500);
    return ok();
  }
  if (b.action === "admin_content_delete") { await db.from("espace_contents").delete().eq("id", Number(b.id) || 0); return ok(); }

  // ── Actualités / rappels : publication dans les applications (aucun SMS ni e-mail).
  if (b.action === "admin_news") {
    const { data: items } = await db.from("espace_news").select("*").order("created_at", { ascending: false }).limit(200);
    const ids = (items || []).map(n => n.id);
    const { data: reads } = ids.length ? await db.from("espace_news_reads").select("news_id,account_id,read_at,ack_status,ack_at").in("news_id", ids) : { data: [] };
    const accIds = [...new Set((reads || []).map(r => r.account_id))];
    const { data: accs } = accIds.length ? await db.from("espace_accounts").select("id,name,company,phone").in("id", accIds) : { data: [] };
    const who = (id: number) => { const a = (accs || []).find(x => x.id === id); return a ? `${a.name || ""}${a.company ? ` · ${a.company}` : ""}`.trim() || String(a.phone).replace(/^33/, "0") : "?"; };
    return ok({ types: NEWS_TYPES, items: (items || []).map(n => { const r = (reads || []).filter(x => x.news_id === n.id); return { ...n, reads: r.length, acks: r.filter(x => x.ack_status).map(x => ({ account: who(x.account_id), status: x.ack_status, at: x.ack_at })) }; }) });
  }
  if (b.action === "admin_news_save") {
    const type = String(b.type || "info"); if (!NEWS_TYPES[type]) return fail("Type inconnu.");
    const audience = String(b.audience || "all"); if (!["all", "client", "pro", "account", "vin"].includes(audience)) return fail("Public inconnu.");
    const title = clean(b.title, 160); if (!title) return fail("Titre obligatoire.");
    const url = clean(b.url, 500); if (url && !/^(https:\/\/|\/)/.test(url)) return fail("Lien : https://… ou /chemin du site.");
    const account_id = audience === "account" ? Number(b.account_id) || null : null;
    if (audience === "account" && !account_id) return fail("Choisissez le compte.");
    const vin_prefix = audience === "vin" ? cleanVin(b.vin_prefix).slice(0, 17) || null : null; const model = audience === "vin" ? clean(b.model, 60) || null : null;
    if (audience === "vin" && !vin_prefix && !model) return fail("Indiquez le début des VIN concernés et/ou le modèle.");
    const row = { type, title, body: String(b.body ?? "").replace(/[<>]/g, "").slice(0, 4000) || null, url: url || null, audience, account_id, vin_prefix, model, requires_ack: type === "rappel" || b.requires_ack === true, published: b.published !== false };
    const id = Number(b.id) || 0;
    const { error } = id ? await db.from("espace_news").update(row).eq("id", id) : await db.from("espace_news").insert(row);
    if (error) return fail(error.message, 500);
    return ok();
  }
  if (b.action === "admin_news_delete") { await db.from("espace_news").delete().eq("id", Number(b.id) || 0); return ok(); }

  // ── Carnet d'entretien par VIN : lecture, ajout, suppression.
  if (b.action === "admin_events") {
    const vin = cleanVin(b.vin);
    const q = db.from("espace_vehicle_events").select("*").order("event_date", { ascending: false }).limit(200);
    const { data } = vin ? await q.eq("vin", vin) : await q;
    return ok({ items: data || [], types: EVENT_TYPES });
  }
  if (b.action === "admin_event_save") {
    const vin = cleanVin(b.vin); if (vin.length !== 17) return fail("VIN de 17 caractères.");
    const title = clean(b.title, 160); if (!title) return fail("Titre obligatoire.");
    const { data: car } = await db.from("espace_vehicles").select("reservation_id").eq("vin", vin).maybeSingle();
    await addVehicleEvent(db, { vin, reservation_id: car?.reservation_id ?? null, type: String(b.type || "entretien"), title, note: clean(b.note, 1000) || null, event_date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.date)) ? String(b.date) : undefined, created_by: "fondateur" });
    return ok();
  }
  if (b.action === "admin_event_delete") { await db.from("espace_vehicle_events").delete().eq("id", Number(b.id) || 0); return ok(); }

  if (b.action === "admin_account_save") {
    const id = Number(b.id) || 0;
    if (id) {
      const upd: Record<string, unknown> = {};
      if (typeof b.active === "boolean") upd.active = b.active;
      if (typeof b.name === "string") upd.name = clean(b.name, 80) || null;
      if (typeof b.company === "string") upd.company = clean(b.company, 80) || null;
      const { error } = await db.from("espace_accounts").update(upd).eq("id", id);
      if (error) return fail(error.message, 500);
      if (upd.active === false) await endAllSessions(db, id);
      await audit(db, id, "fondateur", "compte_modifie", upd, ip);
      return ok();
    }
    // Création manuelle : seulement un compte revendeur (un client est reconnu par sa réservation).
    const phone = normalizePhone(clean(b.phone, 40));
    if (!/^33[67]\d{8}$/.test(phone)) return fail("Portable français (06 ou 07) attendu.");
    const { data, error } = await db.from("espace_accounts").insert({ kind: "pro", phone, name: clean(b.name, 80) || null, company: clean(b.company, 80) || null, source: "manuel" }).select("id").single();
    if (error) return fail(/duplicate|unique/i.test(error.message) ? "Ce numéro a déjà un compte revendeur." : error.message);
    await audit(db, data.id, "fondateur", "compte_cree", null, ip);
    return ok({ id: data.id });
  }
  return fail("Action inconnue.");
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const meta = reqMeta(req);
  try {
    const db = espaceDb();
    if (typeof b.action === "string" && b.action.startsWith("admin_")) return await admin(req, db, b);
    const kind = b.kind;
    if (!isKind(kind)) return fail("Espace inconnu.");

    // ── Connexion : même réponse que le numéro existe ou non.
    if (b.action === "request_code") {
      const started = Date.now();
      const r = await requestCode(db, kind, b.phone, meta.ip);
      if (r) {
        await applyStoredSecrets().catch(() => null);
        if (!brevoReady()) return fail("Envoi des codes momentanément indisponible. Appelez-nous au 06 89 78 17 10.", 503);
        await sendSms(r.phone, `NeoDrive : votre code de connexion est ${r.code} (valable 10 minutes). Ne le communiquez a personne. L'equipe NeoDrive`, "transactional", { force: true });
        await audit(db, r.account.id, "titulaire", "code_envoye", null, meta.ip);
      }
      const spent = Date.now() - started; if (spent < 900) await sleep(900 - spent + Math.floor(Math.random() * 300));
      return ok({ message: NEUTRAL });
    }
    if (b.action === "verify") {
      const { token, account } = await verifyCode(db, kind, b.phone, b.code, meta);
      const res = ok({ account: publicAccount(account) });
      res.cookies.set(COOKIE[kind], token, cookieOpts);
      return res;
    }
    if (b.action === "logout") {
      await endSession(req, db, kind);
      const res = ok(); res.cookies.set(COOKIE[kind], "", { ...cookieOpts, maxAge: 0 }); return res;
    }

    const v = await viewer(req, db, kind, b);
    if (b.action === "me") return ok({ account: v ? publicAccount(v.account) : null, support: !!v?.support });
    if (!v) return fail("Session expirée : reconnectez-vous.", 401, { logout: true });
    if (v.support && b.action === "overview") await audit(db, v.account.id, "fondateur", "support_ouverture", null, meta.ip);

    if (b.action === "overview") {
      const [docs, sav] = await Promise.all([myDocs(db, v), mySav(db, v)]);
      const base = { account: publicAccount(v.account), support: v.support, docs, sav, doc_types: DOC_TYPES[kind] };
      return ok({ ...base, ...(kind === "client" ? await clientOverview(db, v) : await proOverview(db, v)) });
    }

    // ── Fichiers en lecture : contrôle d'appartenance puis lien signé de 5 minutes.
    if (b.action === "invoice_url") {
      const id = Number(b.id); const l = await lookup(db, kind, v.account.phone);
      if (!id || !(l.invoices || []).includes(id)) return fail("Facture introuvable.", 404);
      const { data } = await db.from("sales_invoices").select("number,pdf_path,reservation_id").eq("id", id).maybeSingle();
      if (!data?.pdf_path) return fail("Facture pas encore disponible.", 404);
      if (kind === "client" && !(await activatedVehicles(db, v.account.id)).some(x => x.reservation_id === Number(data.reservation_id))) return fail("Activez d'abord votre voiture dans « Ma voiture ».", 403);
      return ok({ url: await signed(db, ERP_BUCKET, data.pdf_path, `Facture-${data.number || id}.pdf`) });
    }
    if (b.action === "coc_url" && kind === "client") {
      const id = Number(b.id); const l = await lookup(db, kind, v.account.phone);
      if (!id || !(l.carte_grise || []).includes(id)) return fail("Document introuvable.", 404);
      const { data } = await db.from("carte_grise_dossiers").select("files,reservation_id").eq("id", id).maybeSingle();
      if (!(await activatedVehicles(db, v.account.id)).some(x => x.reservation_id === Number(data?.reservation_id))) return fail("Activez d'abord votre voiture dans « Ma voiture ».", 403);
      const f = (Array.isArray(data?.files) ? data!.files as { key?: string; path?: string; name?: string }[] : []).find(x => x.key === "coc" && x.path);
      if (!f?.path) return fail("Certificat de conformité pas encore disponible.", 404);
      return ok({ url: await signed(db, ERP_BUCKET, f.path) });
    }
    // ── Ma voiture : activation par le numéro de châssis (VIN) d'une voiture livrée à ce client.
    if (b.action === "vin_activate" && kind === "client") {
      if (v.support) return fail("Mode support : activation désactivée.", 403);
      const r = await activateVin(db, v.account, await lookup(db, "client", v.account.phone), b.vin, meta.ip);
      if (!r.ok) return fail(r.error, r.status);
      return ok({ vin: r.vin });
    }

    // ── Actualités, mises à jour et rappels (dans l'application seulement, aucun envoi).
    if (b.action === "news") {
      const { vins, models } = await clientVins(db, v);
      const items = await newsFor(db, v.account, vins, models);
      if (!v.support && b.mark_read !== false) {
        const unread = items.filter(n => !n.read).map(n => ({ news_id: n.id, account_id: v.account.id }));
        if (unread.length) await db.from("espace_news_reads").upsert(unread, { onConflict: "news_id,account_id", ignoreDuplicates: true });
      }
      return ok({ items });
    }
    if (b.action === "news_ack") {
      if (v.support) return fail("Mode support : réponse désactivée.", 403);
      const id = Number(b.id); const status = b.status === "fait" ? "fait" : b.status === "rdv" ? "rdv" : "";
      if (!status) return fail("Réponse inconnue.");
      const cv = await clientVins(db, v);
      const n = await newsVisible(db, v.account, cv.vins, cv.models, id);
      if (!n || !n.requires_ack) return fail("Message introuvable.", 404);
      const now = new Date().toISOString();
      await db.from("espace_news_reads").upsert({ news_id: id, account_id: v.account.id, read_at: now, ack_status: status, ack_at: now }, { onConflict: "news_id,account_id" });
      if (status === "fait") for (const c of cv.cars || []) await addVehicleEvent(db, { vin: c.vin, reservation_id: c.reservation_id, type: "rappel", title: `Rappel effectué : ${n.title}`, created_by: "client", ref: `rappel:${id}` });
      await audit(db, v.account.id, "titulaire", "rappel_reponse", { id, status }, meta.ip);
      return ok();
    }

    // ── Contenus (guide, vidéos, FAQ, documents) : gérés par le fondateur dans /espaces-admin.
    if (b.action === "contents") return ok({ items: await publishedContents(db, kind) });
    if (b.action === "video_url") {
      const { data: c } = await db.from("espace_contents").select("video_id,audience,published").eq("id", Number(b.id) || 0).maybeSingle();
      if (!c?.video_id || !c.published || (c.audience !== "both" && c.audience !== kind)) return fail("Vidéo introuvable.", 404);
      const { data: vid } = await db.from("video_library").select("path,has_client,consent").eq("id", c.video_id).maybeSingle();
      if (!vid?.path || (vid.has_client && !vid.consent)) return fail("Vidéo indisponible.", 404);
      const { data: su } = await db.storage.from(STUDIO_BUCKET).createSignedUrl(vid.path, 3600);
      if (!su?.signedUrl) return fail("Vidéo indisponible.", 404);
      return ok({ url: su.signedUrl });
    }

    if (b.action === "doc_url") {
      const { data: d } = await db.from("espace_documents").select("storage_path,status").eq("id", clean(b.id, 40)).eq("account_id", v.account.id).maybeSingle();
      if (!d || d.status === "en_attente") return fail("Document introuvable.", 404);
      return ok({ url: await signed(db, DOC_BUCKET, d.storage_path) });
    }

    // ── Envoi de documents : URL d'envoi signée vers le bucket privé, puis contrôle (taille, type réel).
    if (b.action === "doc_upload_url") {
      if (v.support) return fail("Mode support : envoi désactivé.", 403);
      const type = clean(b.doc_type, 40);
      if (!DOC_TYPES[kind].some(d => d.key === type)) return fail("Choisissez le type de document.");
      const name = clean(b.name, 160), size = Number(b.size) || 0;
      const fk = fileKind(name, clean(b.mime, 60));
      if (!fk) return fail("Format accepté : PDF, JPG, PNG ou HEIC.");
      if (size <= 0 || size > DOC_MAX) return fail("Fichier trop lourd : 15 Mo maximum.");
      const since = new Date(Date.now() - 86400e3).toISOString();
      const { count } = await db.from("espace_documents").select("id", { count: "exact", head: true }).eq("account_id", v.account.id).gte("created_at", since);
      if ((count || 0) >= 40) return fail("Trop d'envois aujourd'hui : réessayez demain ou appelez-nous.", 429);
      const path = `${kind}/${v.account.id}/${type}-${crypto.randomUUID()}.${fk.ext}`;
      const { data: row, error } = await db.from("espace_documents").insert({ account_id: v.account.id, doc_type: type, file_name: safeName(name), mime: fk.mime, size, storage_path: path }).select("id").single();
      if (error || !row) throw new Error(error?.message || "insert");
      const { data: up, error: upErr } = await db.storage.from(DOC_BUCKET).createSignedUploadUrl(path);
      if (upErr || !up) return fail("Stockage indisponible, réessayez.", 502);
      return ok({ id: row.id, bucket: DOC_BUCKET, path: up.path, token: up.token, content_type: fk.mime });
    }
    if (b.action === "doc_confirm") {
      const { data: d } = await db.from("espace_documents").select("id,storage_path,status,doc_type").eq("id", clean(b.id, 40)).eq("account_id", v.account.id).maybeSingle();
      if (!d) return fail("Document introuvable.", 404);
      if (d.status !== "en_attente") return ok();
      const info = await fileInfo(db, DOC_BUCKET, d.storage_path);
      const ext = d.storage_path.split(".").pop() || "";
      const head = info ? await headBytes(db, DOC_BUCKET, d.storage_path) : null;
      if (!info || !head || info.size > DOC_MAX || !magicOk(head, ext)) {
        await db.storage.from(DOC_BUCKET).remove([d.storage_path]).catch(() => null);
        await db.from("espace_documents").delete().eq("id", d.id);
        return fail(info ? "Ce fichier n'est pas un PDF ou une photo valide." : "Le fichier n'est pas arrivé : réessayez.", 400);
      }
      await db.from("espace_documents").update({ status: "recu", size: info.size, uploaded_at: new Date().toISOString() }).eq("id", d.id);
      await audit(db, v.account.id, "titulaire", "document_envoye", { id: d.id, type: d.doc_type }, meta.ip);
      return ok();
    }
    if (b.action === "doc_delete") {
      if (v.support) return fail("Mode support : suppression désactivée.", 403);
      const { data: d } = await db.from("espace_documents").select("id,storage_path,status").eq("id", clean(b.id, 40)).eq("account_id", v.account.id).maybeSingle();
      if (!d) return fail("Document introuvable.", 404);
      if (d.status === "valide") return fail("Document déjà validé : appelez-nous pour le remplacer.", 409);
      await db.storage.from(DOC_BUCKET).remove([d.storage_path]).catch(() => null);
      await db.from("espace_documents").delete().eq("id", d.id);
      await audit(db, v.account.id, "titulaire", "document_supprime", { id: d.id }, meta.ip);
      return ok();
    }

    // ── SAV : photos vers le stockage SAV privé, ticket dans sav_tickets (visible dans /sav/admin), rattaché au compte.
    if (b.action === "sav_upload_url") {
      if (v.support) return fail("Mode support : envoi désactivé.", 403);
      const files = Array.isArray(b.files) ? (b.files as { name?: string; type?: string; size?: number }[]).slice(0, 7) : [];
      if (files.length > 6) return fail("6 photos maximum.");
      for (const f of files) {
        const fk = fileKind(String(f.name || ""), String(f.type || ""));
        if (!fk || fk.ext === "pdf") return fail(`${clean(f.name, 60)} : envoyez une photo (JPG, PNG ou HEIC).`);
        if (!(Number(f.size) > 0) || Number(f.size) > DOC_MAX) return fail(`${clean(f.name, 60)} dépasse 15 Mo.`);
      }
      const ref = `SAV-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;
      const folder = `sav/${ref}-${crypto.randomUUID()}`;
      const uploads = [];
      for (const [i, f] of files.entries()) {
        const fk = fileKind(String(f.name || ""), String(f.type || ""))!;
        const { data, error } = await db.storage.from(SAV_MEDIA_BUCKET).createSignedUploadUrl(`${folder}/${String(i + 1).padStart(2, "0")}-photo.${fk.ext}`);
        if (error || !data) return fail("Stockage indisponible, réessayez.", 502);
        uploads.push({ index: i, path: data.path, token: data.token, content_type: fk.mime });
      }
      return ok({ ref, folder, sig: sign(`${v.account.id}:${folder}`), bucket: SAV_MEDIA_BUCKET, uploads });
    }
    if (b.action === "sav_create") {
      if (v.support) return fail("Mode support : envoi désactivé.", 403);
      const ref = clean(b.ref, 40), folder = clean(b.folder, 120), sig = clean(b.sig, 80);
      if (!/^SAV-\d{4}-\d{7}$/.test(ref) || !/^sav\/SAV-\d{4}-\d{7}-[0-9a-f-]{36}$/.test(folder) || !folder.startsWith(`sav/${ref}-`) || sig !== sign(`${v.account.id}:${folder}`)) return fail("Demande invalide : rechargez la page.");
      const description = clean(b.description, 4000);
      if (description.length < 10) return fail("Décrivez le problème en quelques mots.");
      const category = SAV_CATEGORIES.includes(String(b.category)) ? String(b.category) : "Autre";
      const vin = clean(b.vin, 30).replace(/\s+/g, "").toUpperCase();
      const endCustomer = kind === "pro" ? clean(b.customer, 120) : "";
      const { data: exists } = await db.from("sav_tickets").select("id").eq("public_reference", ref).maybeSingle();
      if (exists) return fail("Cette demande a déjà été envoyée.", 409);
      const { data: listed } = await db.storage.from(SAV_MEDIA_BUCKET).list(folder, { limit: 20 });
      const attachments = (listed || []).filter(f => f.name && !f.name.startsWith(".")).map(f => ({ name: f.name, type: (f.metadata as { mimetype?: string } | null)?.mimetype || "", size: (f.metadata as { size?: number } | null)?.size || 0, path: `${folder}/${f.name}`, bucket: SAV_MEDIA_BUCKET }));
      const who = kind === "pro" ? `${v.account.company || v.account.name || "Revendeur"} (revendeur)` : (v.account.name || "Client");
      const now = new Date().toISOString();
      const phone = "0" + v.account.phone.slice(2);
      const { data: t, error } = await db.from("sav_tickets").insert({
        ticket_number: ref, public_reference: ref, customer_name: endCustomer ? `${endCustomer} · via ${who}` : who, customer_phone: phone, customer_email: null,
        vin: vin || null, category, description, symptom: description, status: "open", sav_status: "nouveau", priority: "normal", attachments, requested_parts: [],
        status_changed_at: now, last_customer_message_at: now, legacy_imported_at: now,
      }).select("id").single();
      if (error || !t) throw new Error(error?.message || "insert sav");
      await db.from("espace_sav").insert({ account_id: v.account.id, ticket_id: t.id, reference: ref });
      await addEvent(db, t.id, { kind: "created", to: "nouveau", author: who, note: kind === "pro" ? "Demande créée depuis NeoDrive Pro" : "Demande créée depuis Mon espace" }).catch(() => null);
      await audit(db, v.account.id, "titulaire", "sav_cree", { ref }, meta.ip);
      if (kind === "client") { const cars = await activatedVehicles(db, v.account.id); const car = cars.find(c => c.vin === cleanVin(vin)) || (cars.length === 1 && !vin ? cars[0] : null); if (car) await addVehicleEvent(db, { vin: car.vin, reservation_id: car.reservation_id, type: "sav", title: `Demande SAV ${ref} : ${category}`, note: description.slice(0, 300), created_by: "client", ref: `sav:${ref}` }); }
      await savAlert({ _subject: `🔧 SAV ${ref} — ${who} (${kind === "pro" ? "NeoDrive Pro" : "Mon espace"})`, reference: ref, client: who, client_final: endCustomer || "", telephone: phone, vin: vin || "non renseigné", categorie: category, description, photos: String(attachments.length), suivi_admin: "https://www.easydrive-auto.fr/sav/admin" });
      return ok({ reference: ref });
    }

    // ── Pro : catalogue des pièces aux prix revendeur (derrière la connexion), demande de devis pièces.
    if (kind === "pro" && b.action === "parts") return ok({ parts: await partsCatalogue(db), discount: { rapide: DEALER_UNIT_DISCOUNT, stock: DEALER_STOCK_DISCOUNT, stock_min_ttc: DEALER_STOCK_MIN_TTC } });
    if (kind === "pro" && b.action === "parts_request") {
      if (v.support) return fail("Mode support : envoi désactivé.", 403);
      const mode = b.mode === "stock" ? "stock" : "rapide";
      const parts = await partsCatalogue(db); const map = new Map(parts.map(p => [p.sku, p]));
      const qty = (b.qty && typeof b.qty === "object" ? b.qty : {}) as Record<string, unknown>;
      const lines = Object.entries(qty).map(([sku, n]) => ({ p: map.get(sku), n: Math.min(999, Math.round(Number(n) || 0)) })).filter(x => x.p && x.n > 0)
        .map(({ p, n }) => ({ sku: p!.sku, name: p!.name, qty: n, unit_ttc: mode === "stock" ? p!.stock_ttc : p!.rapide_ttc }));
      if (!lines.length) return fail("Choisissez au moins une pièce.");
      const totalTtc = round2(lines.reduce((a, l) => a + l.unit_ttc * l.qty, 0));
      if (mode === "stock" && totalTtc < DEALER_STOCK_MIN_TTC) return fail(`Commande avec vos voitures : minimum ${DEALER_STOCK_MIN_TTC} € TTC de pièces.`);
      const { data, error } = await db.from("dealer_parts_requests").insert({
        code: "espace-revendeur", contact_name: v.account.name || null, garage: v.account.company || v.account.name || "Revendeur", phone: "0" + v.account.phone.slice(2),
        lines, packs: [], total_ttc: totalTtc, total_ht: round2(totalTtc / 1.2), note: [clean(b.note, 1500), "Demande envoyée depuis NeoDrive Pro (espace revendeur)."].filter(Boolean).join("\n"), mode,
      }).select("id,created_at").single();
      if (error || !data) throw new Error(error?.message || "insert");
      await audit(db, v.account.id, "titulaire", "devis_pieces", { id: data.id }, meta.ip);
      return ok({ number: devisNumber(data.id, data.created_at), total_ttc: totalTtc });
    }
    // ── Pro : « Mes clients » — le revendeur fait signer SON bon de commande et SON bon de livraison (vendeur = sa société).
    if (kind === "pro" && typeof b.action === "string" && b.action.startsWith("dealer_")) return await dealerSpace(db, v, b, meta);
    return fail("Action inconnue.");
  } catch (e) {
    if (e instanceof EspaceError) return fail(e.message, e.status);
    console.error("[ESPACE]", b.action, e);
    return fail("Erreur serveur, réessayez ou appelez le 06 89 78 17 10.", 500);
  }
}
