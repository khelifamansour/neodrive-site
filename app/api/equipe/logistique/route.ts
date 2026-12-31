import { NextResponse } from "next/server";
import OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, isEmailQuotaError, sendEmail, OWNER_EMAIL } from "../../../../lib/brevo";
import { recordTransportQuote, QUOTE_KINDS, QUOTE_MUST_START, isCarrier, parseNeed, quoteEmail, quoteHtml, quoteReplyAddress, type QuoteNeed } from "../../../../lib/quote-requests";
import { parisDayStart } from "../../../../lib/team-day";
import { INBOUND_DOMAIN } from "../../../../lib/compta-server";
import { TEAM_COOKIE, logActivity, teamSession } from "../../../../lib/team";
import { HUBS, deptCenter, deptFromCp, nearestHub, type LatLng } from "../../../../lib/geo-france";

/**
 * Espace équipe – onglet « 🚚 Logistique » (section « logistique » ou compte de test view_as).
 * Carte (niveau ville uniquement, jamais d'adresse ni de nom complet de client), prestataires, tarifs, journal,
 * conteneurs et stock, pièces détachées, e-mails de demande de devis aux prestataires (envoi Brevo après clic, copie au fondateur).
 * Ce que le membre ajoute est marqué « à valider par Mansour ».
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type DB = SupabaseClient;
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const VALIDATION = "à valider par Mansour";
const EMAIL_DAILY_LIMIT = 10;
/** Demandes de cotation groupées : prestataires par demande et lignes envoyées par jour et par membre (chaque envoi compte 2 crédits Brevo avec la copie). */
const QUOTE_MAX_PARTNERS = 25;
/** Demande d'entraînement (formation) : rien ne part, les réponses sont des exemples, seul son auteur la voit. */
const PRACTICE = "entraînement";
const QUOTE_DAILY_LIMIT = 60;
const MUST_START = "MERCI DE RÉPONDRE À TOUS";
/** Prestataires affichés par défaut (les autres sont des pistes « à contacter » ou des doublons). */
const ACTIVE = ["partenaire", "retenu", "contacté", "a répondu", VALIDATION];
/** Pas d'e-mail depuis l'espace logistique vers ces catégories (fournisseur véhicules, carte grise : réservés au fondateur). */
const NO_EMAIL_CATEGORY = ["fournisseur", "carte grise"];
const NO_QUOTE_CATEGORY = [...NO_EMAIL_CATEGORY, "financement"];
const DEPOT_LABEL: Record<string, string> = { lamasquere: "Toulouse / Muret (Lamasquère)", boran: "Boran-sur-Oise", dls: "Gennevilliers (DLS)", gennevilliers: "Gennevilliers (Ansquer)", fos: "Fos-sur-Mer (CMS)" };

const clean = (v: unknown, n = 500) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const validEmail = (e: string) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e);
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const deny = () => { const r = NextResponse.json({ ok: false, error: "Session expirée : reconnectez-vous.", logout: true }, { status: 401 }); r.cookies.set(TEAM_COOKIE, "", { path: "/", maxAge: 0 }); return r; };
const firstNameOnly = (prenom: unknown, nom: unknown) => { const p = String(prenom || "").trim().split(/\s+/)[0]; if (p) return p; return String(nom || "").trim().split(/\s+/)[0] || "Client"; };

/* ───────────── Confidentialité : noms de famille des clients masqués dans les textes ───────────── */

const STOP = new Set(["les", "des", "del", "van", "von", "der", "den", "une", "sur", "the", "and"]);
async function makeScrubber(db: DB, keepNames: string[]) {
  const { data } = await db.from("reservations").select("nom,prenom").limit(3000);
  const keep = new Set(keepNames.flatMap(n => fold(n).split(/[^a-z]+/)).filter(Boolean));
  const toks = new Set<string>();
  for (const r of data || []) {
    const first = new Set(fold(String(r.prenom || "")).split(/\s+/));
    for (const t of String(r.nom || "").split(/[\s,]+/)) { const f = fold(t); if (f.length >= 3 && !STOP.has(f) && !first.has(f) && !keep.has(f)) toks.add(t.replace(/[^\p{L}'-]/gu, "")); }
  }
  const list = [...toks].filter(t => t.length >= 3).sort((a, b) => b.length - a.length).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // En mode « u », « \- » et « \' » sont des échappements invalides : un nom avec tiret ou apostrophe faisait planter toute la page.
  let re: RegExp | null = null;
  try { re = list.length ? new RegExp(`(?<![\\p{L}])(${list.join("|")})(?![\\p{L}])`, "giu") : null; } catch { re = null; }
  return (s: unknown) => {
    let t = String(s ?? "");
    if (!t) return t;
    t = t.replace(/\b(M\.|Mme|Mlle|Monsieur|Madame)\s+([A-ZÀ-Ý][\p{L}'-]+)/gu, (_, c: string, n: string) => `${c} ${n[0]}.`);
    if (re) t = t.replace(re, (m: string) => `${m[0].toUpperCase()}.`);
    // Coordonnées éventuelles de clients dans les notes : jamais affichées ici (les contacts prestataires sont dans leur fiche).
    t = t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[e-mail]").replace(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g, "[tél.]");
    return t;
  };
}

/* ───────────── Géocodage au niveau de la commune (cache geo_cache) ───────────── */

type Geo = LatLng & { approx: boolean };
async function geocoder(db: DB) {
  const { data } = await db.from("geo_cache").select("key,lat,lng").limit(5000);
  const cache = new Map<string, LatLng>((data || []).map(r => [r.key, { lat: r.lat, lng: r.lng }]));
  let budget = 25; // nouveaux appels à l'API adresse par requête (les suivants passent au centre du département, puis au cache)
  const fetchCity = async (key: string, q: string, cp: string): Promise<LatLng | null> => {
    if (cache.has(key)) return cache.get(key)!;
    if (budget <= 0) return null; budget--;
    try {
      const url = `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&type=municipality&limit=1${/^\d{5}$/.test(cp) ? `&postcode=${cp}` : ""}`;
      const f = (await (await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(3500) })).json())?.features?.[0];
      if (!f) return null;
      const p = { lng: Number(f.geometry.coordinates[0]), lat: Number(f.geometry.coordinates[1]) };
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return null;
      cache.set(key, p);
      await db.from("geo_cache").upsert({ key, label: String(f.properties?.label || q).slice(0, 120), lat: p.lat, lng: p.lng, source: "api-adresse" });
      return p;
    } catch { return null; }
  };
  /** Commune (code postal + nom) → coordonnées ; repli : centre du département (approx = true). */
  return async (cp: string, ville: string, dep?: string | null): Promise<Geo | null> => {
    const c = String(cp || "").trim(); const v = String(ville || "").trim();
    if (v || /^\d{5}$/.test(c)) {
      const p = await fetchCity(`c:${c}|${fold(v)}`, v || c, c);
      if (p) return { ...p, approx: false };
    }
    const d = deptCenter(deptFromCp(c, dep));
    return d ? { ...d, approx: true } : null;
  };
}

/** Lieux d'un prestataire : « 92230 Gennevilliers », nom de ville connu, ou codes postaux du périmètre de ses contacts. */
function placesOf(texts: string[]) {
  const out: { cp: string; ville: string }[] = [];
  for (const t of texts) {
    const s = String(t || "");
    for (const m of s.matchAll(/\b(\d{5})\s+([\p{L}][\p{L}' -]{1,40})/gu)) out.push({ cp: m[1], ville: m[2].replace(/\s+(Hall|Bât|Bâtiment|ZA|ZI)\b.*$/i, "").trim() });
    if (!out.length) for (const k of ["Gennevilliers", "Fos-sur-Mer", "Le Havre", "Muret", "Toulouse"]) if (fold(s).includes(fold(k))) out.push({ cp: "", ville: k });
  }
  const seen = new Set<string>();
  return out.filter(p => { const k = `${p.cp}|${fold(p.ville)}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3);
}

/* ───────────── E-mail de demande de devis ───────────── */

type Req = { type: string; from_hub: string; destination: string; vehicles: string; period: string; details: string };
const REQ_TYPES: Record<string, string> = { livraison: "livraison de voitures sans permis chez des particuliers", camion: "transport par camion porte-voitures (lot de voitures entre deux sites)", stockage: "stockage de voitures sans permis", depotage: "dépotage de conteneurs et préparation des voitures", autre: "prestation logistique" };

function readReq(v: unknown): Req {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { type: REQ_TYPES[String(r.type)] ? String(r.type) : "livraison", from_hub: clean(r.from_hub, 80), destination: clean(r.destination, 200), vehicles: clean(r.vehicles, 20), period: clean(r.period, 120), details: clean(r.details, 1200) };
}

function templateEmail(partner: Row, contactName: string, req: Req, sender: string) {
  const hub = HUBS.find(h => h.id === req.from_hub);
  const subject = `NeoDrive – demande de devis : ${REQ_TYPES[req.type]}${req.destination ? ` (${req.destination})` : ""}`.slice(0, 160);
  const lines = [
    MUST_START,
    "",
    `Bonjour${contactName ? ` ${contactName}` : ""},`,
    "",
    `Je suis ${sender}, coordinatrice logistique chez NeoDrive (voitures sans permis électriques livrées chez nos clients partout en France, www.easydrive-auto.fr).`,
    `Nous souhaitons recevoir votre meilleure offre pour une ${REQ_TYPES[req.type]}.`,
    "",
    ...(hub ? [`• Départ : notre centre logistique de ${hub.name.replace(" (port)", "")}`] : []),
    ...(req.destination ? [`• Destination(s) : ${req.destination}`] : []),
    ...(req.vehicles ? [`• Nombre de voitures : ${req.vehicles}`] : []),
    ...(req.period ? [`• Période souhaitée : ${req.period}`] : []),
    "• Véhicules : voitures sans permis électriques neuves (petit gabarit).",
    ...(req.details ? ["", req.details] : []),
    "",
    "Merci de préciser dans votre réponse : le prix HT (par voiture, par trajet ou par km), la surcharge carburant éventuelle, le délai, les conditions d'accès (poids lourd / porte-voitures) et vos zones couvertes.",
    "",
    "Merci de répondre à tous (Mansour Khelifa, fondateur, est en copie).",
    "",
    "Bien cordialement,",
    sender,
    "Coordinatrice logistique – NeoDrive",
    "www.easydrive-auto.fr",
  ];
  void partner;
  return { subject, body: lines.join("\n") };
}

async function aiEmail(partner: Row, contactName: string, req: Req, sender: string, base: { subject: string; body: string }) {
  await applyStoredSecrets();
  if (!process.env.OPENAI_API_KEY) return null;
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const r = await client.responses.create({
    model: process.env.OPENAI_CRM_MODEL || "gpt-4.1-mini", max_output_tokens: 900, text: { format: { type: "json_object" } },
    instructions: `Tu rédiges un e-mail professionnel en français de demande de devis à un prestataire logistique pour NeoDrive (voitures sans permis électriques neuves, vendues et livrées chez des particuliers partout en France). Règles : vouvoiement, clair, 180 mots maximum, pas de promesse de volume ni de prix, aucun nom ni adresse de client. Le corps commence OBLIGATOIREMENT par la ligne « ${MUST_START} » seule. N'emploie jamais les mots « importation », « usine » ni « entrepôt » (dis « centre logistique » ou « hub »). Signe « ${sender}, Coordinatrice logistique – NeoDrive, www.easydrive-auto.fr ». Réponds en json : {"subject": "...", "body": "..."}.`,
    input: `Réponds en json. Prestataire : ${partner.name} (${partner.services || partner.category || "logistique"}). Interlocuteur : ${contactName || "inconnu"}. Demande : ${JSON.stringify(req)}. Modèle de départ à améliorer :\n${base.body}`,
  }).catch(() => null);
  try { const j = JSON.parse(r?.output_text || "null"); if (j?.subject && j?.body) return { subject: clean(j.subject, 160), body: String(j.body).slice(0, 5000) }; } catch { /* modèle */ }
  return null;
}

/** Exécute fn sur chaque élément, n à la fois (géocodage en parallèle, sans dépasser le temps de la requête). */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

/* ───────────── Route ───────────── */

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Row;
  const ctx = await teamSession(req); if (!ctx) return deny();
  const member = ctx.member as typeof ctx.member & { sections?: string[]; view_as?: number | null; email?: string | null };
  const allowed = (member.sections || []).includes("logistique") || Boolean(member.view_as);
  if (!allowed) return fail("Accès réservé à la logistique.", 403);
  const db = ctx.db as DB; const who = member.name; const source = `${who} (espace équipe)`;

  /* Carte : hubs, prestataires localisés, livraisons récentes et prévues (ville + département + prénom). */
  if (b.action === "map") {
    const geo = await geocoder(db);
    const since = Date.now() - 120 * 86400e3;
    const [{ data: res }, { data: parts }, { data: contacts }, { data: tarifs }] = await Promise.all([
      db.from("reservations").select("id,prenom,nom,ville,code_postal,departement,statut,livre_at,date_promise,updated_at,livraison_partner_id,livraison_cout_ht,livraison_mode,modele").in("statut", ["Livrée", "Planifiée", "Confirmée", "Nouvelle"]).order("updated_at", { ascending: false }).limit(400),
      db.from("logistics_partners").select("id,name,status,city,category,services,zone").neq("status", "doublon").limit(1000),
      db.from("partner_contacts").select("partner_id,perimetre").limit(2000),
      db.from("logistics_tariffs").select("partner_id,price,unit").eq("active", true).limit(1000),
    ]);
    const pname = new Map((parts || []).map(p => [Number(p.id), String(p.name)]));
    const recent = (res || []).filter(r => r.statut !== "Livrée" || new Date(r.livre_at || r.updated_at).getTime() >= since);
    const geos = await pool(recent, 8, r => geo(r.code_postal, r.ville, r.departement));
    const deliveries = recent.map((r, i) => {
      const g = geos[i];
      const dep = deptFromCp(r.code_postal, r.departement);
      const near = g ? nearestHub(g) : null;
      const partner = r.livraison_partner_id ? pname.get(Number(r.livraison_partner_id)) || `Prestataire n° ${r.livraison_partner_id}` : r.livraison_mode === "neodrive" ? "NeoDrive (Mansour)" : r.livraison_mode === "transporteur" ? "Transporteur (non précisé)" : "—";
      return { id: r.id, prenom: firstNameOnly(r.prenom, r.nom), ville: String(r.ville || "").trim(), dep, statut: r.statut, date: r.statut === "Livrée" ? (r.livre_at || null) : (r.date_promise || null), modele: r.modele || "", lat: g?.lat ?? null, lng: g?.lng ?? null, approx: g?.approx ?? true, hub: near?.hub.name || null, km: near?.km ?? null, partner, partner_id: r.livraison_partner_id || null, cost_ht: r.livraison_cout_ht === null || r.livraison_cout_ht === undefined ? null : Number(r.livraison_cout_ht) };
    });
    const perim = new Map<number, string[]>(); for (const c of contacts || []) { const k = Number(c.partner_id); perim.set(k, [...(perim.get(k) || []), String(c.perimetre || "")]); }
    const ntar = new Map<number, number>(); for (const t of tarifs || []) if (t.partner_id) ntar.set(Number(t.partner_id), (ntar.get(Number(t.partner_id)) || 0) + 1);
    const todo = (parts || []).filter(p => !/chine|china|shanghai|shandong/i.test(String(p.city || ""))).flatMap(p => placesOf([String(p.city || ""), ...(perim.get(Number(p.id)) || [])]).map(pl => ({ p, pl })));
    // Prestataires actifs d'abord : ils passent avant les pistes si le géocodage du jour est limité.
    todo.sort((a, b) => Number(ACTIVE.includes(String(b.p.status))) - Number(ACTIVE.includes(String(a.p.status))));
    const pgeo = await pool(todo, 8, async ({ pl }) => {
      const hub = !pl.cp ? HUBS.find(h => fold(h.name).includes(fold(pl.ville)) || (fold(pl.ville) === "toulouse" && h.id === "muret")) : null;
      return hub ? { lat: hub.lat, lng: hub.lng, approx: false } : await geo(pl.cp, pl.ville);
    });
    const partnerPts = [] as Row[];
    for (const [i, { p, pl }] of todo.entries()) {
      const g = pgeo[i];
      if (!g) continue;
      partnerPts.push({ id: p.id, name: p.name, status: p.status, active: ACTIVE.includes(String(p.status)), category: p.category || "", services: p.services || "", place: [pl.cp, pl.ville].filter(Boolean).join(" "), lat: g.lat, lng: g.lng, approx: g.approx, tariffs: ntar.get(Number(p.id)) || 0 });
    }
    return NextResponse.json({ ok: true, hubs: HUBS, deliveries, partners: partnerPts, road_factor: 1.25 });
  }

  /* Prestataires : fiches, contacts, tarifs (grille comparable), historique. */
  if (b.action === "partners") {
    const [{ data: parts }, { data: contacts }, { data: tarifs }, { data: journal }] = await Promise.all([
      db.from("logistics_partners").select("id,created_at,name,status,city,zone,category,services,phone,email,website,source,note,price_note,avoir_note,contact_name,role,email_sent_at,last_call_at,next_action_at").order("id").limit(1000),
      db.from("partner_contacts").select("id,partner_id,name,role,email,phone,perimetre,active,note,source,validation,created_at").order("id").limit(2000),
      db.from("logistics_tariffs").select("id,partner_id,service,unit,price,currency,ht,conditions,source,valid_from,active,validation,created_at").order("valid_from", { ascending: false }).limit(1000),
      db.from("logistics_journal").select("id,event_at,partner_id,partner,kind,title,summary,next_action,validation").not("partner_id", "is", null).neq("kind", "paiement").order("event_at", { ascending: false }).limit(400),
    ]);
    const scrub = await makeScrubber(db, [...(contacts || []).map(c => String(c.name || "")), ...(parts || []).filter(p => ACTIVE.includes(String(p.status))).map(p => String(p.name || "")), "Martin", "Mansour"]);
    const partners = (parts || []).map(p => ({ ...p, note: scrub(String(p.note || "").slice(0, 700)), price_note: scrub(p.price_note), avoir_note: scrub(p.avoir_note), active: ACTIVE.includes(String(p.status)), can_email: !NO_EMAIL_CATEGORY.includes(String(p.category || "")) && p.status !== "doublon" }));
    const tariffs = (tarifs || []).map(t => ({ ...t, price: Number(t.price), service: scrub(t.service), conditions: scrub(t.conditions) }));
    const hist = (journal || []).map(j => ({ ...j, title: scrub(j.title), summary: scrub(String(j.summary || "").slice(0, 900)), next_action: scrub(j.next_action) }));
    const since = parisDayStart();
    const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("action", "logi_email").gte("at", since.toISOString());
    return NextResponse.json({ ok: true, partners, contacts: contacts || [], tariffs, journal: hist, emails_today: count || 0, email_limit: EMAIL_DAILY_LIMIT, validation: VALIDATION });
  }

  /* Ajouts du membre : prospect, contact, tarif, note de journal (toujours « à valider par Mansour »). */
  if (b.action === "add") {
    const kind = String(b.kind || ""); const d = (b.data || {}) as Row;
    const pid = Number(d.partner_id) || 0;
    const partner = pid ? (await db.from("logistics_partners").select("id,name").eq("id", pid).maybeSingle()).data : null;
    if (kind !== "partner" && kind !== "journal" && !partner) return fail("Choisissez le prestataire.");
    if (kind === "partner") {
      const name = clean(d.name, 160); if (name.length < 2) return fail("Nom du prestataire manquant.");
      const email = clean(d.email, 160); if (email && !validEmail(email)) return fail("E-mail invalide.");
      const { data, error } = await db.from("logistics_partners").insert({ name, city: clean(d.city, 200) || null, zone: clean(d.zone, 60) || "National", services: clean(d.services, 300) || null, category: clean(d.category, 80) || null, phone: clean(d.phone, 40) || null, email: email || null, website: clean(d.website, 200) || null, contact_name: clean(d.contact_name, 120) || null, note: clean(d.note, 1500) || null, status: VALIDATION, source }).select("id").single();
      if (error) return fail(error.message, 500);
      await logActivity(member.id, "logi_add", null, { kind, id: data.id, name });
      return NextResponse.json({ ok: true, id: data.id, message: `✅ Prestataire ajouté (${VALIDATION}).` });
    }
    if (kind === "contact") {
      const name = clean(d.name, 120); if (name.length < 2) return fail("Nom du contact manquant.");
      const email = clean(d.email, 160); if (email && !validEmail(email)) return fail("E-mail invalide.");
      const { error } = await db.from("partner_contacts").insert({ partner_id: pid, name, role: clean(d.role, 120) || null, email: email || null, phone: clean(d.phone, 40) || null, perimetre: clean(d.perimetre, 300) || null, note: clean(d.note, 800) || null, active: true, source, validation: VALIDATION });
      if (error) return fail(error.message, 500);
      await logActivity(member.id, "logi_add", null, { kind, partner_id: pid, name });
      return NextResponse.json({ ok: true, message: `✅ Contact ajouté (${VALIDATION}).` });
    }
    if (kind === "tariff") {
      const service = clean(d.service, 200); const unit = clean(d.unit, 80); const price = Number(String(d.price ?? "").replace(",", "."));
      if (service.length < 3 || !unit || !Number.isFinite(price) || price <= 0) return fail("Service, unité et prix (nombre) sont obligatoires.");
      const vf = /^\d{4}-\d{2}-\d{2}$/.test(String(d.valid_from || "")) ? String(d.valid_from) : new Date().toISOString().slice(0, 10);
      const { error } = await db.from("logistics_tariffs").insert({ partner_id: pid, service, unit, price, currency: "EUR", ht: d.ht !== false, conditions: clean(d.conditions, 600) || null, source: `${source}${d.source ? ` – ${clean(d.source, 160)}` : ""}`, valid_from: vf, active: true, validation: VALIDATION });
      if (error) return fail(error.message, 500);
      await logActivity(member.id, "logi_add", null, { kind, partner_id: pid, service, price });
      return NextResponse.json({ ok: true, message: `✅ Tarif ajouté (${VALIDATION}).` });
    }
    if (kind === "journal") {
      const title = clean(d.title, 200); if (title.length < 3) return fail("Titre manquant.");
      const k = ["info", "appel", "mail", "devis", "relance", "tâche", "problème"].includes(String(d.kind)) ? String(d.kind) : "info";
      const { error } = await db.from("logistics_journal").insert({ partner_id: partner?.id || null, partner: partner?.name || null, kind: k, title: `${title} (${who})`, summary: clean(d.summary, 3000) || null, next_action: clean(d.next_action, 300) || null, validation: VALIDATION });
      if (error) return fail(error.message, 500);
      await logActivity(member.id, "logi_add", null, { kind, partner_id: partner?.id || null, title });
      return NextResponse.json({ ok: true, message: `✅ Note ajoutée au journal (${VALIDATION}).` });
    }
    return fail("Type d'ajout inconnu.");
  }

  /* Concessionnaires et revendeurs avec qui une discussion est engagée (livraisons de lots à prévoir) : coordonnées et dernier échange. */
  if (b.action === "dealers") {
    const { data, error } = await db.from("pro_prospects").select("id,name,kind,city,postal_code,department,phone,email,status,last_result,next_action_at,contacted_at,notes").in("status", ["intéressé", "en négociation", "à rappeler", "client", "partenaire"]).order("status").order("name").limit(200);
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true, dealers: (data || []).map(d => ({ ...d, notes: String(d.notes || "").slice(0, 400), last_result: String(d.last_result || "").slice(0, 300) })) });
  }

  /* Conteneurs et stock par lieu (lecture seule, sans prix). */
  if (b.action === "stock") {
    const [{ data: ships }, { data: veh }, { data: old }] = await Promise.all([
      db.from("shipments").select("id,name,port,status,pipeline,eta,arrived_at,loaded_at,vehicles,vessel,containers,depot").order("id", { ascending: false }).limit(100),
      db.from("shipment_vehicles").select("shipment_id,status,depot,model,color").limit(5000),
      db.from("old_stock").select("model,status,location,condition").limit(500),
    ]);
    const byShip = new Map<number, Record<string, number>>();
    const byLoc = new Map<string, { total: number; models: Record<string, number> }>();
    for (const v of veh || []) {
      const s = String(v.status || "?");
      if (v.shipment_id) { const m = byShip.get(Number(v.shipment_id)) || {}; m[s] = (m[s] || 0) + 1; byShip.set(Number(v.shipment_id), m); }
      if (s === "livrée" || s === "en mer") continue;
      const loc = v.depot ? DEPOT_LABEL[String(v.depot)] || String(v.depot) : "Lieu non précisé";
      const e = byLoc.get(loc) || { total: 0, models: {} }; e.total++; const mk = [v.model, v.color].filter(Boolean).join(" ") || "Modèle non précisé"; e.models[mk] = (e.models[mk] || 0) + 1; byLoc.set(loc, e);
    }
    const oldByLoc: Record<string, number> = {}; for (const o of old || []) if (o.status !== "vendu") { const k = o.location || "Lieu non précisé"; oldByLoc[k] = (oldByLoc[k] || 0) + 1; }
    const shipments = (ships || []).filter(s => !/^TEST/i.test(String(s.name || ""))).map(s => ({ ...s, counts: byShip.get(Number(s.id)) || {} }));
    return NextResponse.json({ ok: true, shipments, locations: [...byLoc].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total), old_stock: oldByLoc, en_mer: (veh || []).filter(v => v.status === "en mer").length });
  }

  /* Pièces détachées (lecture seule, sans prix d'achat). */
  if (b.action === "parts") {
    const { data, error } = await db.from("parts").select("id,sku,name,name_en,category,compatible_models,stock_qty,reorder_point,active,weight_kg,factory_ref").order("sort_order", { ascending: true, nullsFirst: false }).order("name").limit(1000);
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true, parts: (data || []).filter(p => p.active !== false) });
  }

  /* E-mail de demande de devis : brouillon (modèle ou IA), puis envoi uniquement sur clic. */
  if (b.action === "email_draft" || b.action === "email_send") {
    const pid = Number(b.partner_id) || 0;
    const { data: p } = await db.from("logistics_partners").select("id,name,status,category,services,email,contact_name").eq("id", pid).maybeSingle();
    if (!p) return fail("Prestataire introuvable.");
    if (NO_EMAIL_CATEGORY.includes(String(p.category || "")) || p.status === "doublon") return fail("Pas d'e-mail depuis l'espace logistique pour ce prestataire : passez par Mansour.");
    const { data: cs } = await db.from("partner_contacts").select("name,email,active").eq("partner_id", pid);
    const targets = [...String(p.email || "").split(/[\s,;]+/), ...(cs || []).filter(c => c.active !== false).map(c => String(c.email || ""))].map(e => e.trim().toLowerCase()).filter(validEmail);
    const to = String(b.to || "").trim().toLowerCase();
    if (!targets.includes(to)) return fail("Choisissez une adresse connue de ce prestataire (ajoutez d'abord le contact si besoin).");
    const contact = (cs || []).find(c => String(c.email || "").trim().toLowerCase() === to);
    const contactName = contact ? clean(contact.name, 60) : "";

    if (b.action === "email_draft") {
      const r = readReq(b.request);
      const base = templateEmail(p, contactName, r, who);
      const ai = b.ai ? await aiEmail(p, contactName, r, who, base) : null;
      const out = ai || base;
      if (!out.body.trimStart().startsWith(MUST_START)) out.body = `${MUST_START}\n\n${out.body}`;
      return NextResponse.json({ ok: true, subject: out.subject, body: out.body, ai: Boolean(ai) });
    }

    const subject = clean(b.subject, 160); let body = String(b.body || "").replace(/\r/g, "").trim().slice(0, 6000);
    if (subject.length < 5 || body.length < 40) return fail("Objet ou message trop court.");
    if (!body.startsWith(MUST_START)) body = `${MUST_START}\n\n${body}`;
    const since = parisDayStart();
    const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("action", "logi_email").gte("at", since.toISOString());
    if ((count || 0) >= EMAIL_DAILY_LIMIT) return fail(`Limite atteinte : ${EMAIL_DAILY_LIMIT} e-mails par jour. Reprenez demain ou demandez à Mansour.`, 429);
    await applyStoredSecrets();
    if (!brevoReady()) return fail("L'envoi d'e-mails n'est pas disponible pour le moment.", 503);
    // Compté AVANT l'envoi (un double clic ne fait pas sauter la limite) ; retiré si Brevo refuse.
    const { data: slot } = await db.from("team_activity").insert({ member_id: member.id, action: "logi_email", detail: { partner_id: pid, to, subject } }).select("id").single();
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5">${esc(body).replace(/\n/g, "<br>").replace(new RegExp(`^${MUST_START}`), `<b>${MUST_START}</b>`)}</div>`;
    const cc = [OWNER_EMAIL, ...(member.email && validEmail(String(member.email)) ? [String(member.email)] : [])];
    let messageId: string | null = null;
    try { messageId = await sendEmail(to, contact?.name || p.name, subject, html, undefined, { cc, replyTo: `logistique@${INBOUND_DOMAIN()}`, label: "logistique-devis" }); }
    catch (e) { if (slot?.id) await db.from("team_activity").delete().eq("id", slot.id); return fail(`Envoi impossible : ${(e as Error).message}`, 502); }
    const at = new Date().toISOString();
    await db.from("logistics_journal").insert({ partner_id: pid, partner: p.name, kind: "mail", event_at: at, title: `E-mail envoyé par ${who} : ${subject}`.slice(0, 250), summary: body.slice(0, 3000), note: `À : ${to} · cc ${cc.join(", ")}${messageId ? ` · Brevo ${messageId}` : ""}` });
    await db.from("logistics_partners").update({ email_sent_at: at, ...(p.status === "à contacter" ? { status: "contacté" } : {}) }).eq("id", pid);
    return NextResponse.json({ ok: true, message: "✅ E-mail envoyé (copie à Mansour). Il est noté dans l'historique du prestataire." });
  }

  /* ───────────── Cotations groupées : une demande, plusieurs prestataires, réponses lues automatiquement ───────────── */

  const readNeed = (v: unknown): QuoteNeed => {
    const r = (v && typeof v === "object" ? v : {}) as Row;
    return { kind: QUOTE_KINDS[String(r.kind)] ? String(r.kind) : "livraison", from_hub: HUBS.some(h => h.id === String(r.from_hub)) ? String(r.from_hub) : "gennevilliers", destination: clean(r.destination, 200), vehicles: Math.min(60, Math.max(1, Math.round(Number(r.vehicles) || 1))), period: clean(r.period, 120), details: clean(r.details, 1200) };
  };
  const partnerEmail = (p: Row, cs: Row[]) => [...String(p.email || "").split(/[\s,;]+/), ...cs.filter(c => Number(c.partner_id) === Number(p.id) && c.active !== false).map(c => String(c.email || ""))].map(e => e.trim().toLowerCase()).find(validEmail) || "";
  const quotesSentToday = async () => {
    const { data: rs } = await db.from("quote_requests").select("id").eq("member_id", member.id).neq("status", PRACTICE).gte("created_at", parisDayStart().toISOString());
    if (!rs?.length) return 0;
    const { count } = await db.from("quote_items").select("id", { count: "exact", head: true }).in("request_id", rs.map(r => r.id)).not("sent_at", "is", null);
    return count || 0;
  };

  if (b.action === "quotes") {
    const [{ data: reqsAll }, { data: res }, { data: parts }, { data: cs }] = await Promise.all([
      db.from("quote_requests").select("*").order("id", { ascending: false }).limit(60),
      db.from("reservations").select("id,prenom,nom,ville,code_postal,departement,statut,modele,couleur,date_promise,livre_at,livraison_partner_id").in("statut", ["Planifiée", "Confirmée", "Nouvelle"]).is("livre_at", null).order("id", { ascending: false }).limit(200),
      db.from("logistics_partners").select("id,name,status,city,zone,category,services,email,phone").neq("status", "doublon").order("name").limit(1000),
      db.from("partner_contacts").select("partner_id,email,phone,active").limit(2000),
    ]);
    const { data: classement } = await db.from("v_transporteurs_classement_v2").select("distance_band,type_envoi,rang,partner_name,nb_devis,prix_moyen_ht_voiture,prix_min_ht_voiture,eur_km_moyen,dernier_devis,delais,deja_livre,contact,phone,email").order("distance_band").order("type_envoi").order("rang").limit(80);
    const reqs = (reqsAll || []).filter(r => r.status !== PRACTICE || Number(r.member_id) === Number(member.id)).slice(0, 40);
    const ids = reqs.map(r => r.id);
    const { data: items } = ids.length ? await db.from("quote_items").select("id,request_id,partner_id,partner_name,to_email,status,sent_at,relance_at,error,reply_at,reply_from,reply_text,reply_attachments,price_ht,price_unit,delay,conditions,ai_summary,price_source,refused,read_at").in("request_id", ids).order("id") : { data: [] as Row[] };
    const asked = new Set<number>(reqs.filter(r => r.status !== "annulée" && r.status !== PRACTICE).flatMap(r => (r.reservation_ids || []).map(Number)));
    const todo = (res || []).map(r => ({ id: r.id, prenom: firstNameOnly(r.prenom, r.nom), ville: String(r.ville || "").trim(), cp: String(r.code_postal || "").trim(), dep: deptFromCp(r.code_postal, r.departement), statut: r.statut, modele: [r.modele, r.couleur].filter(Boolean).join(" "), date: r.date_promise || null, partner: Boolean(r.livraison_partner_id), asked: asked.has(Number(r.id)) }));
    const replied = new Map<number, number>(); for (const i of items || []) if (i.partner_id && i.reply_at) replied.set(Number(i.partner_id), (replied.get(Number(i.partner_id)) || 0) + 1);
    // Téléphone de chaque prestataire (fiche, sinon premier contact actif) : pour relancer par téléphone ceux qui ne répondent pas au mail.
    const phoneOf = new Map<number, string>();
    for (const c of cs || []) if (c.active !== false && c.phone && !phoneOf.has(Number(c.partner_id))) phoneOf.set(Number(c.partner_id), String(c.phone));
    for (const p of parts || []) if (p.phone) phoneOf.set(Number(p.id), String(p.phone));
    const partners = (parts || []).filter(p => !NO_QUOTE_CATEGORY.includes(String(p.category || ""))).map(p => ({ id: p.id, name: p.name, status: p.status, zone: p.zone || "", city: String(p.city || "").slice(0, 60), email: partnerEmail(p, cs || []), carrier: isCarrier(p), active: ACTIVE.includes(String(p.status)), replies: replied.get(Number(p.id)) || 0 })).filter(p => p.email);
    return NextResponse.json({ ok: true, requests: reqs.map(r => ({ ...r, items: (items || []).filter(i => Number(i.request_id) === Number(r.id)).map(i => ({ ...i, phone: phoneOf.get(Number(i.partner_id)) || "" })) })), todo, partners, classement: classement || [], hubs: HUBS.filter(h => h.dispatch || h.id === "le_havre").map(h => ({ id: h.id, name: h.name.replace(" (port)", "") })), kinds: QUOTE_KINDS, sent_today: await quotesSentToday(), daily_limit: QUOTE_DAILY_LIMIT, max_partners: QUOTE_MAX_PARTNERS });
  }

  if (b.action === "quote_parse") {
    const text = clean(b.text, 1500); if (text.length < 8) return fail("Décrivez le besoin en une phrase.");
    const j = await parseNeed(text);
    if (!j) return fail("La lecture automatique n'est pas disponible : remplissez les cases à la main.", 503);
    return NextResponse.json({ ok: true, need: readNeed(j) });
  }

  if (b.action === "quote_draft") {
    const n = readNeed(b.need);
    return NextResponse.json({ ok: true, need: n, ...quoteEmail(n, who.split(/\s+/)[0] || who) });
  }

  /* Entraînement (formation) : la demande est préparée comme une vraie, mais AUCUN e-mail ne part. Quatre prestataires fictifs « répondent »
   * (un prix clair, un prix avec un supplément à calculer, un refus, un silence) : le membre lit, note, compare et retient. */
  if (b.action === "quote_practice") {
    const n = readNeed(b.need);
    if (!n.destination) n.destination = "69003 Lyon";
    const hub = HUBS.find(h => h.id === n.from_hub); const mail = quoteEmail(n, who.split(/\s+/)[0] || who);
    const { data: old } = await db.from("quote_requests").select("id").eq("member_id", member.id).eq("status", PRACTICE);
    if (old?.length) await db.from("quote_requests").delete().in("id", old.map(o => o.id));
    const { data: rq, error } = await db.from("quote_requests").insert({ member_id: member.id, created_by: who, kind: n.kind, from_hub: n.from_hub, from_label: hub ? hub.name.replace(" (port)", "") : null, destination: n.destination, vehicles: n.vehicles, period: n.period || null, details: n.details || null, reservation_ids: [], subject: clean(b.subject, 160) || mail.subject, body: clean(b.body, 6000) || mail.body, status: PRACTICE, note: "Entraînement : aucun e-mail envoyé, réponses d'exemple." }).select("id").single();
    if (error || !rq) return fail(error?.message || "Entraînement indisponible.", 500);
    const at = new Date().toISOString(); const nb = n.vehicles; const cars = `${nb} voiture${nb > 1 ? "s" : ""}`;
    const base = { request_id: rq.id, partner_id: null, status: "envoyé", sent_at: at };
    await db.from("quote_items").insert([
      { ...base, partner_name: "Exemple A – Transports du Nord", to_email: "exemple-a@entrainement.invalid", reply_at: at, reply_from: "Exemple A (réponse d'entraînement)", reply_subject: "RE: demande de prix", reply_text: `Bonjour,\n\nPour ${cars} vers ${n.destination}, notre prix est de 420 € HT par voiture, tout compris. Enlèvement possible sous 5 jours ouvrés, livraison 2 jours après.\n\nCordialement.`, price_ht: 420, price_unit: "par voiture", price_source: "ia", delay: "enlèvement sous 5 jours ouvrés", ai_summary: "420 € HT par voiture, tout compris, sous 5 jours ouvrés." },
      { ...base, partner_name: "Exemple B – Convoyage Sud", to_email: "exemple-b@entrainement.invalid", reply_at: at, reply_from: "Exemple B (réponse d'entraînement)", reply_subject: "RE: demande de prix", reply_text: `Bonjour,\n\nNous pouvons le faire à 390 € HT par voiture. Il faut ajouter la surcharge gazole de 8 %. Enlèvement sous 10 jours.\n\nBien à vous.`, ai_summary: "A répondu : le prix n'a pas été lu, lisez le message et notez-le (attention au supplément)." },
      { ...base, partner_name: "Exemple C – Dépannage Express", to_email: "exemple-c@entrainement.invalid", reply_at: at, reply_from: "Exemple C (réponse d'entraînement)", reply_subject: "RE: demande de prix", reply_text: "Bonjour,\n\nDésolé, nous ne faisons pas cette destination.\n\nCordialement.", ai_summary: "Ne fait pas cette destination." },
      { ...base, partner_name: "Exemple D – Logistique Ouest", to_email: "exemple-d@entrainement.invalid" },
    ]);
    await logActivity(member.id, "logi_quote", null, { request_id: rq.id, practice: true });
    return NextResponse.json({ ok: true, id: rq.id, message: "🎓 Entraînement prêt : rien n'a été envoyé. Quatre réponses d'exemple vous attendent juste en dessous." });
  }

  if (b.action === "quote_send") {
    const n = readNeed(b.need);
    if (!n.destination) return fail("Indiquez la destination (code postal et ville).");
    const pids = [...new Set((Array.isArray(b.partner_ids) ? b.partner_ids : []).map(Number).filter(Boolean))] as number[];
    if (!pids.length) return fail("Cochez au moins un prestataire.");
    if (pids.length > QUOTE_MAX_PARTNERS) return fail(`Maximum ${QUOTE_MAX_PARTNERS} prestataires par demande.`);
    const base = quoteEmail(n, who.split(/\s+/)[0] || who);
    const subject = clean(b.subject, 160) || base.subject; let body = String(b.body || base.body).replace(/\r/g, "").replace(/[<>]/g, "").trim().slice(0, 6000);
    if (subject.length < 5 || body.length < 40) return fail("Objet ou message trop court.");
    if (!body.startsWith(QUOTE_MUST_START)) body = `${QUOTE_MUST_START}\n\n${body}`;
    const sent = await quotesSentToday();
    if (sent + pids.length > QUOTE_DAILY_LIMIT) return fail(`Limite du jour : ${QUOTE_DAILY_LIMIT} envois. Il en reste ${Math.max(0, QUOTE_DAILY_LIMIT - sent)} aujourd'hui.`, 429);
    await applyStoredSecrets();
    if (!brevoReady()) return fail("L'envoi d'e-mails n'est pas disponible pour le moment.", 503);
    const [{ data: parts }, { data: cs }] = await Promise.all([
      db.from("logistics_partners").select("id,name,status,category,email").in("id", pids),
      db.from("partner_contacts").select("partner_id,email,active").in("partner_id", pids),
    ]);
    const targets = (parts || []).filter(p => p.status !== "doublon" && !NO_QUOTE_CATEGORY.includes(String(p.category || ""))).map(p => ({ p, to: partnerEmail(p, cs || []) })).filter(t => t.to);
    if (!targets.length) return fail("Aucun de ces prestataires n'a d'adresse e-mail.");
    const rids = [...new Set((Array.isArray(b.reservation_ids) ? b.reservation_ids : []).map(Number).filter(Boolean))].slice(0, 60) as number[];
    const hub = HUBS.find(h => h.id === n.from_hub);
    const { data: rq, error } = await db.from("quote_requests").insert({ member_id: member.id, created_by: who, kind: n.kind, from_hub: n.from_hub, from_label: hub ? hub.name.replace(" (port)", "") : null, destination: n.destination, vehicles: n.vehicles, period: n.period || null, details: n.details || null, reservation_ids: rids, subject, body }).select("id").single();
    if (error || !rq) return fail(error?.message || "Demande non enregistrée.", 500);
    const html = quoteHtml(body); const at = new Date().toISOString();
    let ok = 0, ko = 0, quota = false;
    await pool(targets, 4, async ({ p, to }) => {
      const { data: it } = await db.from("quote_items").insert({ request_id: rq.id, partner_id: p.id, partner_name: p.name, to_email: to, status: "en cours" }).select("id").single();
      if (!it) { ko++; return; }
      if (quota) { ko++; await db.from("quote_items").update({ status: "erreur", error: "Crédit d'envoi épuisé aujourd'hui" }).eq("id", it.id); return; }
      try {
        const reply = quoteReplyAddress(Number(it.id));
        const mid = await sendEmail(to, p.name, subject, html, undefined, { cc: [OWNER_EMAIL], ...(reply ? { replyTo: reply } : {}), label: "logistique-cotation" });
        await db.from("quote_items").update({ status: "envoyé", sent_at: at, message_id: mid }).eq("id", it.id);
        await db.from("logistics_journal").insert({ partner_id: p.id, partner: p.name, kind: "mail", event_at: at, title: `Demande de cotation n° ${rq.id} envoyée par ${who} : ${subject}`.slice(0, 250), summary: body.slice(0, 3000), note: `À : ${to} · cc ${OWNER_EMAIL}` });
        await db.from("logistics_partners").update({ email_sent_at: at, ...(p.status === "à contacter" ? { status: "contacté" } : {}) }).eq("id", p.id);
        ok++;
      } catch (e) {
        ko++; if (isEmailQuotaError(e)) quota = true;
        await db.from("quote_items").update({ status: "erreur", error: String((e as Error).message || "Envoi impossible").slice(0, 300) }).eq("id", it.id);
      }
    });
    await logActivity(member.id, "logi_quote", null, { request_id: rq.id, sent: ok, failed: ko, destination: n.destination, vehicles: n.vehicles });
    if (!ok) { await db.from("quote_requests").update({ status: "annulée", note: "Aucun envoi réussi" }).eq("id", rq.id); return fail(quota ? "Plus assez de crédit d'envoi de mails aujourd'hui : réessayez demain matin." : "Aucun e-mail n'est parti. Réessayez dans quelques minutes.", 502); }
    return NextResponse.json({ ok: true, id: rq.id, sent: ok, failed: ko, message: `✅ Demande n° ${rq.id} envoyée à ${ok} prestataire${ok > 1 ? "s" : ""}${ko ? ` (${ko} en échec)` : ""}. Les réponses arriveront ici, avec le prix lu automatiquement.` });
  }

  if (b.action === "quote_relance") {
    const { data: rq } = await db.from("quote_requests").select("*").eq("id", Number(b.request_id) || 0).maybeSingle();
    if (!rq || rq.status !== "envoyée") return fail("Demande introuvable ou déjà close.");
    const { data: items } = await db.from("quote_items").select("id,partner_id,partner_name,to_email,sent_at,relance_at,reply_at,status").eq("request_id", rq.id);
    const limit = Date.now() - 36 * 3600e3;
    const todo = (items || []).filter(i => i.status === "envoyé" && !i.reply_at && !i.relance_at && new Date(i.sent_at).getTime() < limit);
    if (!todo.length) return fail("Personne à relancer : attendez 36 heures après l'envoi (une seule relance par prestataire).");
    await applyStoredSecrets();
    if (!brevoReady()) return fail("L'envoi d'e-mails n'est pas disponible pour le moment.", 503);
    const body = `${QUOTE_MUST_START} (notre responsable est en copie).\n\nBonjour,\n\nNous nous permettons de vous relancer au sujet de notre demande de prix ci-dessous. Même un prix indicatif nous aide à avancer. Si vous ne faites pas ce type de transport, un simple « non » nous suffit.\n\nMerci d'avance.\n\n${(who.split(/\s+/)[0] || who)}\nCoordination logistique – NeoDrive\n06 89 78 17 10\n\n———— Demande du ${new Date(rq.created_at).toLocaleDateString("fr-FR")} ————\n\n${String(rq.body || "").replace(new RegExp(`^${QUOTE_MUST_START}[^\\n]*\\n+`), "")}`;
    const at = new Date().toISOString(); let ok = 0;
    await pool(todo, 4, async i => {
      try {
        const reply = quoteReplyAddress(Number(i.id));
        await sendEmail(String(i.to_email), String(i.partner_name || ""), `Relance : ${rq.subject}`.slice(0, 160), quoteHtml(body), undefined, { cc: [OWNER_EMAIL], ...(reply ? { replyTo: reply } : {}), label: "logistique-cotation" });
        await db.from("quote_items").update({ relance_at: at }).eq("id", i.id);
        if (i.partner_id) await db.from("logistics_journal").insert({ partner_id: i.partner_id, partner: i.partner_name, kind: "relance", event_at: at, title: `Relance de la demande de cotation n° ${rq.id} par ${who}`.slice(0, 250), note: `À : ${i.to_email} · cc ${OWNER_EMAIL}` });
        ok++;
      } catch { /* crédit épuisé ou adresse refusée : la ligne reste à relancer */ }
    });
    await logActivity(member.id, "logi_quote", null, { request_id: rq.id, relance: ok });
    return ok ? NextResponse.json({ ok: true, message: `✅ Relance envoyée à ${ok} prestataire${ok > 1 ? "s" : ""}.` }) : fail("La relance n'est pas partie (crédit d'envoi du jour épuisé ?). Réessayez demain.", 502);
  }

  /* Plan logistique proposé par l'IA à partir des réponses reçues (règle du fondateur, 25/12/2026) : qui retenir et pourquoi,
     quoi faire avec chaque prestataire (appeler, relancer, demander une précision, écarter), et le prochain e-mail déjà rédigé.
     Le membre le déclenche une fois le client appelé ; rien ne part sans son clic, et Mansour valide toujours le choix final. */
  if (b.action === "quote_plan") {
    const { data: rq } = await db.from("quote_requests").select("*").eq("id", Number(b.request_id) || 0).maybeSingle();
    if (!rq || (rq.status === PRACTICE && Number(rq.member_id) !== Number(member.id))) return fail("Demande introuvable.");
    const { data: items } = await db.from("quote_items").select("id,partner_name,status,sent_at,relance_at,reply_at,reply_text,price_ht,price_unit,delay,conditions,ai_summary,refused").eq("request_id", rq.id).order("id");
    if (!(items || []).length) return fail("Aucun prestataire dans cette demande.");
    const { data: classement } = await db.from("v_transporteurs_classement_v2").select("distance_band,type_envoi,rang,partner_name,nb_devis,prix_moyen_ht_voiture,delais,deja_livre").order("rang").limit(40);
    await applyStoredSecrets();
    if (!process.env.OPENAI_API_KEY) return fail("L'assistant n'est pas disponible pour le moment.", 503);
    const nb = Math.max(1, Number(rq.vehicles) || 1);
    const lines = (items || []).map(i => ({ ligne: i.id, prestataire: i.partner_name, envoye_le: i.sent_at, relance_le: i.relance_at, a_repondu: Boolean(i.reply_at), refuse: Boolean(i.refused), prix_ht: i.price_ht, unite_prix: i.price_unit, delai: i.delay, conditions: i.conditions, resume: i.ai_summary, reponse: String(i.reply_text || "").slice(0, 1500) }));
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const r = await client.responses.create({
      model: process.env.OPENAI_CRM_MODEL || "gpt-4.1-mini", max_output_tokens: 1400, text: { format: { type: "json_object" } },
      instructions: `Tu es l'assistant logistique de NeoDrive (voitures sans permis électriques neuves livrées en France). À partir d'une demande de prix et des réponses des prestataires, tu proposes le meilleur plan en français simple, phrases courtes. Compare les prix ramenés à la voiture (${nb} voiture${nb > 1 ? "s" : ""}), en comptant les suppléments annoncés (gazole, attente, hayon), puis le délai, puis l'expérience passée avec le prestataire. N'invente aucun prix ni aucun délai : si une information manque, dis-le et propose de la demander. Réponds en json : {"recommandation": "prestataire à retenir, ou 'attendre' si rien de solide", "pourquoi": "2 à 4 phrases avec les chiffres", "etapes": [{"prestataire": "...", "action": "appeler | relancer par e-mail | demander une précision | négocier | écarter | retenir", "raison": "1 phrase"}], "mail": {"ligne": numéro de ligne du prestataire à qui écrire en premier ou null, "objet": "...", "corps": "..."}}. L'e-mail : vouvoiement, 120 mots maximum, commence OBLIGATOIREMENT par la ligne « ${MUST_START} » seule, ne confirme JAMAIS une commande ni une date (le responsable valide avant toute confirmation), aucun nom ni adresse de client, jamais les mots « importation », « usine », « entrepôt ». Signe « ${who.split(/\s+/)[0] || who}, Coordination logistique – NeoDrive, 06 89 78 17 10 ».`,
      input: `Demande n° ${rq.id} : ${QUOTE_KINDS[String(rq.kind)] || "transport"}, ${nb} voiture(s), de ${rq.from_label || "?"} vers ${rq.destination || "?"}, période : ${rq.period || "non précisée"}. Détails : ${String(rq.details || "").slice(0, 600)}\nRéponses : ${JSON.stringify(lines)}\nHistorique des transporteurs (prix moyens par voiture déjà obtenus) : ${JSON.stringify(classement || []).slice(0, 3500)}`,
    }).catch(() => null);
    let j: Row | null = null; try { j = JSON.parse(r?.output_text || "null"); } catch { /* réponse illisible */ }
    if (!j?.pourquoi) return fail("L'assistant n'a pas pu proposer de plan. Réessayez dans un instant.", 502);
    const target = (items || []).find(i => Number(i.id) === Number(j!.mail?.ligne));
    let body = String(j.mail?.corps || "").slice(0, 4000);
    if (body && !body.startsWith(MUST_START)) body = `${MUST_START} (notre responsable est en copie).\n\n${body}`;
    await logActivity(member.id, "logi_quote", null, { request_id: rq.id, plan: true });
    return NextResponse.json({ ok: true, plan: { recommandation: clean(j.recommandation, 200), pourquoi: clean(j.pourquoi, 1200), etapes: (Array.isArray(j.etapes) ? j.etapes : []).slice(0, 12).map((e: Row) => ({ prestataire: clean(e.prestataire, 120), action: clean(e.action, 60), raison: clean(e.raison, 300) })), mail: target && body ? { item_id: target.id, partner: target.partner_name, subject: clean(j.mail?.objet, 160) || `Suite à notre demande de prix n° ${rq.id}`, body } : null } });
  }

  /* Deuxième e-mail à un prestataire (précision, négociation, relance ciblée), rédigé avec l'assistant et relu par le membre avant l'envoi. */
  if (b.action === "quote_mail") {
    const { data: it } = await db.from("quote_items").select("id,request_id,partner_id,partner_name,to_email").eq("id", Number(b.item_id) || 0).maybeSingle();
    if (!it || !validEmail(String(it.to_email || ""))) return fail("Ligne introuvable ou sans adresse e-mail.");
    const { data: rq } = await db.from("quote_requests").select("id,status,subject").eq("id", it.request_id).maybeSingle();
    if (!rq || rq.status !== "envoyée") return fail("Demande introuvable ou déjà close.");
    const subject = clean(b.subject, 160); let body = String(b.body || "").replace(/[<>]/g, "").trim().slice(0, 4000);
    if (subject.length < 4 || body.length < 40) return fail("Message trop court.");
    if (/\b(importation|usine|entrep[oô]t)\b/i.test(body)) return fail("Retirez les mots « importation », « usine » ou « entrepôt » du message.");
    if (!body.startsWith(MUST_START)) body = `${MUST_START} (notre responsable est en copie).\n\n${body}`;
    if ((await quotesSentToday()) >= QUOTE_DAILY_LIMIT) return fail("Limite d'envois du jour atteinte. Reprenez demain.");
    await applyStoredSecrets();
    if (!brevoReady()) return fail("L'envoi d'e-mails n'est pas disponible pour le moment.", 503);
    const at = new Date().toISOString(); const reply = quoteReplyAddress(Number(it.id));
    try { await sendEmail(String(it.to_email), String(it.partner_name || ""), subject, quoteHtml(body), undefined, { cc: [OWNER_EMAIL], ...(reply ? { replyTo: reply } : {}), label: "logistique-cotation" }); }
    catch (e) { return fail(isEmailQuotaError(e) ? "Crédit d'envoi du jour épuisé. Réessayez demain." : `Envoi impossible : ${(e as Error).message}`, 502); }
    await db.from("quote_items").update({ relance_at: at }).eq("id", it.id);
    if (it.partner_id) await db.from("logistics_journal").insert({ partner_id: it.partner_id, partner: it.partner_name, kind: "relance", event_at: at, title: `Cotation n° ${rq.id} : e-mail de suivi envoyé par ${who}`.slice(0, 250), summary: `${subject}\n\n${body}`.slice(0, 3000), note: `À : ${it.to_email} · cc ${OWNER_EMAIL}` });
    await logActivity(member.id, "logi_quote", null, { request_id: rq.id, item_id: it.id, followup: true });
    return NextResponse.json({ ok: true, message: `✅ E-mail envoyé à ${it.partner_name} (copie à Mansour).` });
  }

  /* Prix saisi ou corrigé à la main (réponse par téléphone, prix mal lu), ou réponse marquée comme lue. */
  if (b.action === "quote_item") {
    const { data: it } = await db.from("quote_items").select("id,request_id,partner_id,partner_name").eq("id", Number(b.item_id) || 0).maybeSingle();
    if (!it) return fail("Ligne introuvable.");
    const { data: irq } = await db.from("quote_requests").select("status,member_id").eq("id", it.request_id).maybeSingle();
    if (irq?.status === PRACTICE && Number(irq.member_id) !== Number(member.id)) return fail("Ligne introuvable.");
    const patch: Row = {};
    if (b.read) patch.read_at = new Date().toISOString();
    if (b.price_ht !== undefined) {
      const raw = String(b.price_ht ?? "").replace(/\s/g, "").replace(",", ".");
      if (raw === "") { patch.price_ht = null; patch.price_source = null; }
      else { const p = Number(raw); if (!Number.isFinite(p) || p <= 0 || p > 200000) return fail("Prix invalide (nombre en euros HT)."); patch.price_ht = Math.round(p * 100) / 100; patch.price_source = "manuel"; patch.price_unit = b.price_unit === "par voiture" ? "par voiture" : "total"; }
    }
    if (b.delay !== undefined) patch.delay = clean(b.delay, 200) || null;
    if (b.conditions !== undefined) patch.conditions = clean(b.conditions, 500) || null;
    if (b.refused !== undefined) patch.refused = Boolean(b.refused);
    if (!Object.keys(patch).length) return fail("Rien à enregistrer.");
    const { error } = await db.from("quote_items").update(patch).eq("id", it.id);
    if (error) return fail(error.message, 500);
    if (patch.price_source === "manuel" && irq?.status !== PRACTICE) {
      const { data: rq } = await db.from("quote_requests").select("vehicles,destination,from_label,from_hub").eq("id", it.request_id).maybeSingle();
      await recordTransportQuote(db, it, rq, patch.price_ht, patch.price_unit, patch.delay ?? null, patch.conditions ?? null, "saisi à la main");
    }
    if (patch.price_source === "manuel" && irq?.status !== PRACTICE) await logActivity(member.id, "logi_quote", null, { request_id: it.request_id, item_id: it.id, price_ht: patch.price_ht, manual: true });
    return NextResponse.json({ ok: true, message: b.read && Object.keys(patch).length === 1 ? "" : "✅ Enregistré." });
  }

  /* Décision : prestataire retenu (tarif et journal « à valider par Mansour », réservations liées rattachées), ou demande annulée. */
  if (b.action === "quote_decide") {
    if (b.cancel) {
      const { data: pr } = await db.from("quote_requests").select("id,status,member_id").eq("id", Number(b.request_id) || 0).maybeSingle();
      if (pr && pr.status === PRACTICE) {
        if (Number(pr.member_id) !== Number(member.id)) return fail("Demande introuvable.");
        await db.from("quote_requests").delete().eq("id", pr.id);
        return NextResponse.json({ ok: true, message: "Entraînement effacé. Vous pouvez en refaire un quand vous voulez." });
      }
      const { error } = await db.from("quote_requests").update({ status: "annulée", decided_at: new Date().toISOString(), decided_by: who }).eq("id", Number(b.request_id) || 0).eq("status", "envoyée");
      return error ? fail(error.message, 500) : NextResponse.json({ ok: true, message: "Demande classée sans suite." });
    }
    const { data: it } = await db.from("quote_items").select("*").eq("id", Number(b.item_id) || 0).maybeSingle();
    if (!it) return fail("Ligne introuvable.");
    const { data: rq } = await db.from("quote_requests").select("*").eq("id", it.request_id).maybeSingle();
    if (!rq) return fail("Demande introuvable.");
    if (rq.status === PRACTICE) {
      // Corrigé de l'entraînement : aucun tarif, aucun journal, aucune réservation touchée.
      if (Number(rq.member_id) !== Number(member.id)) return fail("Demande introuvable.");
      if (it.price_ht === null || it.price_ht === undefined) return fail("Notez d'abord le prix de ce prestataire (bouton « Noter le prix »).");
      const { data: all } = await db.from("quote_items").select("partner_name,price_ht,price_unit").eq("request_id", rq.id);
      const b2 = (all || []).find(i => String(i.partner_name).startsWith("Exemple B"));
      const b2ok = b2 && b2.price_ht != null && Math.abs(Number(b2.price_ht) - 421.2) < 0.5 && b2.price_unit === "par voiture";
      const good = String(it.partner_name).startsWith("Exemple A");
      await db.from("quote_requests").update({ chosen_item_id: it.id, decided_at: new Date().toISOString(), decided_by: who }).eq("id", rq.id);
      await logActivity(member.id, "logi_quote", null, { request_id: rq.id, practice: true, chosen: it.partner_name, good, surcharge_ok: Boolean(b2ok) });
      const lines = [
        good ? "✅ Bon choix : l'exemple A est le moins cher (420 € HT par voiture) et le plus rapide (5 jours)." : "❌ Regardez encore : l'exemple A est à 420 € HT par voiture, tout compris, et il enlève sous 5 jours.",
        b2ok ? "✅ Vous avez bien compté la surcharge de l'exemple B : 390 € + 8 % = 421,20 € HT par voiture." : "⚠️ Exemple B : 390 € + 8 % de gazole = 421,20 € HT par voiture. Il fallait noter 421,20 « par voiture », pas 390.",
        "📞 Exemple D n'a pas répondu : dans une vraie demande, vous l'appelez (bouton vert) puis vous le relancez après 36 heures.",
        "Dans une vraie demande, Mansour valide votre choix avant toute confirmation au transporteur.",
      ];
      return NextResponse.json({ ok: true, message: lines.join("\n") });
    }
    if (!it.partner_id) return fail("Ligne introuvable.");
    if (it.price_ht === null || it.price_ht === undefined) return fail("Notez d'abord le prix de ce prestataire (bouton « Corriger »).");
    const at = new Date().toISOString(); const nb = Math.max(1, Number(rq.vehicles) || 1);
    const price = Number(it.price_ht); const perCar = it.price_unit === "par voiture" ? price : Math.round((price / nb) * 100) / 100;
    await db.from("quote_requests").update({ status: "décidée", chosen_item_id: it.id, decided_at: at, decided_by: who, note: clean(b.note, 500) || null }).eq("id", rq.id);
    const label = `${QUOTE_KINDS[String(rq.kind)] || "transport"} : ${nb} voiture${nb > 1 ? "s" : ""}, ${rq.from_label || "?"} → ${rq.destination || "?"}`;
    await db.from("logistics_tariffs").insert({ partner_id: it.partner_id, service: label.slice(0, 200), unit: it.price_unit === "par voiture" ? "par voiture" : "forfait", price, currency: "EUR", ht: true, conditions: [it.delay ? `Délai : ${it.delay}` : "", it.conditions || ""].filter(Boolean).join(" · ").slice(0, 600) || null, source: `${source} – cotation n° ${rq.id}${it.price_source === "ia" ? " (prix lu automatiquement)" : ""}`, valid_from: at.slice(0, 10), active: true, validation: VALIDATION });
    await db.from("logistics_journal").insert({ partner_id: it.partner_id, partner: it.partner_name, kind: "devis", event_at: at, title: `Cotation n° ${rq.id} : ${it.partner_name} retenu par ${who} (${price.toLocaleString("fr-FR")} € HT ${it.price_unit === "par voiture" ? "par voiture" : "au total"})`.slice(0, 250), summary: `${label}${b.note ? `\nRaison : ${clean(b.note, 500)}` : ""}`, next_action: "Mansour : valider le choix, puis confirmer la date au prestataire", validation: VALIDATION });
    const rids = (Array.isArray(rq.reservation_ids) ? rq.reservation_ids : []).map(Number).filter(Boolean);
    if (rids.length) await db.from("reservations").update({ livraison_partner_id: it.partner_id, livraison_cout_ht: perCar }).in("id", rids).is("livraison_partner_id", null).is("livre_at", null);
    await logActivity(member.id, "logi_quote", null, { request_id: rq.id, chosen: it.partner_name, price_ht: price, unit: it.price_unit });
    return NextResponse.json({ ok: true, message: `✅ ${it.partner_name} retenu (${VALIDATION}). Appelez-le pour fixer la date.` });
  }

  return fail("Action inconnue.");
}
