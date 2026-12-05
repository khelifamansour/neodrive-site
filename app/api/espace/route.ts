import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "../../../lib/integrations";
import { brevoReady, sendSms } from "../../../lib/brevo";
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

/**
 * API des espaces sécurisés : « NeoDrive — Mon espace » (kind=client) et « NeoDrive Pro » (kind=pro). Une action par appel.
 * Chaque action vérifie la session côté serveur et ne lit QUE les données du compte connecté (identifiants calculés en base par espace_lookup).
 * Aucun identifiant venant du navigateur n'est utilisé sans contrôle d'appartenance. Jamais de prix d'achat usine.
 * Seul envoi automatique : le SMS du code de connexion (transactionnel).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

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
  const [{ data: res }, { data: inv }, { data: cg }] = await Promise.all([
    resIds.length ? db.from("reservations").select("id,created_at,modele,couleur,options,quantite,statut,date_promise,creneau,livraison_mode,ville,code_postal,livre_at,prenom").in("id", resIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    invIds.length ? db.from("sales_invoices").select("id,number,issued_at,total_ttc,status,pdf_path,reservation_id").in("id", invIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    cgIds.length ? db.from("carte_grise_dossiers").select("id,ref,status,created_at,updated_at,files,reservation_id").in("id", cgIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
  ]);
  const orders = (res || []).map(r => {
    const s = STATUT_CLIENT[String(r.statut)] || { label: "Commande en cours", step: 1 };
    return { id: r.id, created_at: r.created_at, model: r.modele || "NeoDrive", color: r.couleur || "", options: r.options || "", quantity: r.quantite || 1, status: s.label, step: s.step, promised: r.date_promise || null, slot: r.creneau || null, delivery: LIVRAISON_LABEL[String(r.livraison_mode)] || "Livraison à domicile", city: [r.code_postal, r.ville].filter(Boolean).join(" "), delivered_at: r.livre_at || null };
  });
  const invoices = (inv || []).filter(i => i.pdf_path).map(i => ({ id: i.id, number: i.number, issued_at: i.issued_at, total_ttc: i.total_ttc }));
  const cartes = (cg || []).map(c => {
    const files = Array.isArray(c.files) ? c.files as { key?: string }[] : [];
    return { id: c.id, ref: c.ref, status: CG_LABEL(c.status as string), updated_at: c.updated_at || c.created_at, coc: files.some(f => f.key === "coc") };
  });
  return { orders, invoices, cartes, first_name: String((res || [])[0]?.prenom || v.account.name || "").split(" ")[0] };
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
  };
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
        await sendSms(r.phone, `NeoDrive : votre code de connexion est ${r.code} (valable 10 minutes). Ne le communiquez a personne. L'equipe NeoDrive`, "transactional");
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
      const { data } = await db.from("sales_invoices").select("number,pdf_path").eq("id", id).maybeSingle();
      if (!data?.pdf_path) return fail("Facture pas encore disponible.", 404);
      return ok({ url: await signed(db, ERP_BUCKET, data.pdf_path, `Facture-${data.number || id}.pdf`) });
    }
    if (b.action === "coc_url" && kind === "client") {
      const id = Number(b.id); const l = await lookup(db, kind, v.account.phone);
      if (!id || !(l.carte_grise || []).includes(id)) return fail("Document introuvable.", 404);
      const { data } = await db.from("carte_grise_dossiers").select("files").eq("id", id).maybeSingle();
      const f = (Array.isArray(data?.files) ? data!.files as { key?: string; path?: string; name?: string }[] : []).find(x => x.key === "coc" && x.path);
      if (!f?.path) return fail("Certificat de conformité pas encore disponible.", 404);
      return ok({ url: await signed(db, ERP_BUCKET, f.path) });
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
    return fail("Action inconnue.");
  } catch (e) {
    if (e instanceof EspaceError) return fail(e.message, e.status);
    console.error("[ESPACE]", b.action, e);
    return fail("Erreur serveur, réessayez ou appelez le 06 89 78 17 10.", 500);
  }
}
