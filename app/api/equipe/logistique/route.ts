import { NextResponse } from "next/server";
import OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, sendEmail, OWNER_EMAIL } from "../../../../lib/brevo";
import { parisDayStart } from "../../../../lib/team-day";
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
const MUST_START = "MERCI DE RÉPONDRE À TOUS";
/** Prestataires affichés par défaut (les autres sont des pistes « à contacter » ou des doublons). */
const ACTIVE = ["partenaire", "retenu", "contacté", "a répondu", VALIDATION];
/** Pas d'e-mail depuis l'espace logistique vers ces catégories (fournisseur véhicules, carte grise : réservés au fondateur). */
const NO_EMAIL_CATEGORY = ["fournisseur", "carte grise"];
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
  const list = [...toks].filter(t => t.length >= 3).sort((a, b) => b.length - a.length).map(t => t.replace(/[-'.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = list.length ? new RegExp(`(?<![\\p{L}])(${list.join("|")})(?![\\p{L}])`, "giu") : null;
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
    try { messageId = await sendEmail(to, contact?.name || p.name, subject, html, undefined, { cc, replyTo: OWNER_EMAIL, label: "logistique-devis" }); }
    catch (e) { if (slot?.id) await db.from("team_activity").delete().eq("id", slot.id); return fail(`Envoi impossible : ${(e as Error).message}`, 502); }
    const at = new Date().toISOString();
    await db.from("logistics_journal").insert({ partner_id: pid, partner: p.name, kind: "mail", event_at: at, title: `E-mail envoyé par ${who} : ${subject}`.slice(0, 250), summary: body.slice(0, 3000), note: `À : ${to} · cc ${cc.join(", ")}${messageId ? ` · Brevo ${messageId}` : ""}` });
    await db.from("logistics_partners").update({ email_sent_at: at, ...(p.status === "à contacter" ? { status: "contacté" } : {}) }).eq("id", pid);
    return NextResponse.json({ ok: true, message: "✅ E-mail envoyé (copie à Mansour). Il est noté dans l'historique du prestataire." });
  }

  return fail("Action inconnue.");
}
