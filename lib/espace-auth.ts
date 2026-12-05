/**
 * Espaces sécurisés « NeoDrive — Mon espace » (clients) et « NeoDrive Pro » (revendeurs). Serveur uniquement.
 * Comptes DÉDIÉS (tables espace_*), séparés des rôles internes de /app (app_users) : un client ou un revendeur n'a jamais accès à /app.
 * - Connexion : téléphone + code à 6 chiffres par SMS (haché, 10 minutes, 5 essais, 5 codes par heure), cookie httpOnly limité à /api/espace.
 * - Client : seulement si le numéro correspond à une réservation (non annulée). Revendeur : seulement si le numéro est connu comme revendeur
 *   (dealers, pro_quotes, dealer_parts_requests, partner_applications, leads « revendeur ») ou si le fondateur a créé le compte.
 * - Le fondateur (code habituel, CRON_SECRET) peut ouvrir n'importe quel espace pour le support (tracé dans espace_audit).
 */
import { randomInt, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dataClient } from "./datastore";
import { isAuthorized } from "./integrations";
import { normalizePhone } from "./crm-agent";
import { newToken, sha } from "./team";

export type EspaceKind = "client" | "pro";
export const isKind = (k: unknown): k is EspaceKind => k === "client" || k === "pro";
export const COOKIE: Record<EspaceKind, string> = { client: "nd_espace_client", pro: "nd_espace_pro" };
export const SESSION_DAYS = 30;
const CODE_MIN = 10;
export const cookieOpts = { path: "/api/espace", httpOnly: true, secure: true, sameSite: "strict" as const, maxAge: SESSION_DAYS * 86400 };

export type Account = { id: number; kind: EspaceKind; phone: string; name: string | null; company: string | null; active: boolean; source: string | null; notes: string | null; created_at: string; last_login_at: string | null };
export type Lookup = { reservations?: number[]; invoices?: number[]; carte_grise?: number[]; dealers?: number[]; pro_quotes?: number[]; parts_requests?: number[]; applications?: number[]; leads?: number[] };
/** Qui consulte : le titulaire du compte (session), ou le fondateur en mode support. */
export type Viewer = { account: Account; support: boolean; sessionId: number | null };

export class EspaceError extends Error { constructor(msg: string, public status = 400) { super(msg); } }
export const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);

export function espaceDb(): SupabaseClient {
  const db = dataClient();
  if (!db) throw new EspaceError("Service momentanément indisponible.", 503);
  return db;
}

const readCookie = (req: Request, name: string) => {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : "";
};
export const reqMeta = (req: Request) => ({ ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 60), ua: (req.headers.get("user-agent") || "").slice(0, 200) });
export const founderOk = (req: Request, pc: unknown) => isAuthorized(req, typeof pc === "string" ? pc.trim() : "");

export async function audit(db: SupabaseClient, accountId: number | null, actor: string, action: string, detail: Record<string, unknown> | null, ip = "") {
  await db.from("espace_audit").insert({ account_id: accountId, actor, action, detail, ip: ip || null }).then(() => null, () => null);
}

/** Tout ce qui appartient à ce numéro (identifiants), calculé en base (espace_lookup). */
export async function lookup(db: SupabaseClient, kind: EspaceKind, phone: string): Promise<Lookup> {
  const { data, error } = await db.rpc("espace_lookup", { p_kind: kind, p_phone: phone });
  if (error) throw new Error(error.message);
  return (data || {}) as Lookup;
}
const has = (a?: number[]) => Array.isArray(a) && a.length > 0;

/** Le numéro a-t-il droit à un espace ? Renvoie aussi un nom / une société pour créer le compte. */
async function eligibility(db: SupabaseClient, kind: EspaceKind, phone: string, existing: Account | null) {
  const l = await lookup(db, kind, phone);
  if (kind === "client") {
    if (!has(l.reservations)) return null;
    const { data } = await db.from("reservations").select("prenom,nom").eq("id", l.reservations![0]).maybeSingle();
    return { source: "reservation", name: `${data?.prenom || ""} ${data?.nom || ""}`.trim() || null, company: null };
  }
  if (has(l.dealers)) { const { data } = await db.from("dealers").select("company_name,manager_name").eq("id", l.dealers![0]).maybeSingle(); return { source: "dealers", name: data?.manager_name || null, company: data?.company_name || null }; }
  if (has(l.pro_quotes)) { const { data } = await db.from("pro_quotes").select("company,contact_name").eq("id", l.pro_quotes![0]).maybeSingle(); return { source: "pro_quotes", name: data?.contact_name || null, company: data?.company || null }; }
  if (has(l.parts_requests)) { const { data } = await db.from("dealer_parts_requests").select("garage,contact_name").eq("id", l.parts_requests![0]).maybeSingle(); return { source: "dealer_parts_requests", name: data?.contact_name || null, company: data?.garage || null }; }
  if (has(l.applications)) { const { data } = await db.from("partner_applications").select("company,contact_name").eq("id", l.applications![0]).maybeSingle(); return { source: "partner_applications", name: data?.contact_name || null, company: data?.company || null }; }
  if (has(l.leads)) { const { data } = await db.from("leads").select("nom").eq("id", l.leads![0]).maybeSingle(); return { source: "leads", name: data?.nom || null, company: null }; }
  // Compte revendeur créé à la main par le fondateur.
  if (existing && existing.source === "manuel") return { source: "manuel", name: existing.name, company: existing.company };
  return null;
}

async function findAccount(db: SupabaseClient, kind: EspaceKind, phone: string) {
  const { data, error } = await db.from("espace_accounts").select("*").eq("kind", kind).eq("phone", phone).maybeSingle();
  if (error) throw new Error(error.message);
  return data as Account | null;
}

/**
 * Demande de code. Renvoie le code à envoyer et le numéro, ou null si le numéro n'a pas droit à un espace
 * (la route répond alors exactement le même message neutre : on ne révèle jamais si un numéro existe).
 */
export async function requestCode(db: SupabaseClient, kind: EspaceKind, rawPhone: unknown, ip: string): Promise<{ code: string; phone: string; account: Account } | null> {
  const phone = normalizePhone(clean(rawPhone, 40));
  if (!phone || !/^33[67]\d{8}$/.test(phone)) throw new EspaceError("Entrez un numéro de portable français (06 ou 07).");
  let acc = await findAccount(db, kind, phone);
  if (acc && !acc.active) return null;
  const el = await eligibility(db, kind, phone, acc);
  if (!el) return null;
  if (!acc) {
    const { data, error } = await db.from("espace_accounts").insert({ kind, phone, name: el.name, company: el.company, source: el.source }).select("*").single();
    if (error) { acc = await findAccount(db, kind, phone); if (!acc) throw new Error(error.message); }
    else acc = data as Account;
  }
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await db.from("espace_login_codes").select("id", { count: "exact", head: true }).eq("account_id", acc.id).gte("created_at", since);
  // Limite atteinte : même réponse neutre (sans envoi), pour ne jamais révéler qu'un numéro a un compte.
  if ((count || 0) >= 5) return null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const { error } = await db.from("espace_login_codes").insert({ account_id: acc.id, code_hash: sha(`espace:${acc.id}:${code}`), expires_at: new Date(Date.now() + CODE_MIN * 60e3).toISOString(), ip: ip || null });
  if (error) throw new Error(error.message);
  return { code, phone, account: acc };
}

const BAD_CODE = "Code incorrect ou expiré : vérifiez-le ou demandez-en un nouveau.";

/** Vérifie le code (5 essais par code), ouvre une session et renvoie son jeton (seul le hachage est stocké). */
export async function verifyCode(db: SupabaseClient, kind: EspaceKind, rawPhone: unknown, rawCode: unknown, meta: { ip: string; ua: string }) {
  const phone = normalizePhone(clean(rawPhone, 40)); const code = String(rawCode ?? "").replace(/\D/g, "");
  if (!phone || code.length !== 6) throw new EspaceError("Entrez le code à 6 chiffres reçu par SMS.");
  const acc = await findAccount(db, kind, phone);
  if (!acc || !acc.active) throw new EspaceError(BAD_CODE, 401);
  const { data: row } = await db.from("espace_login_codes").select("*").eq("account_id", acc.id).is("used_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row) throw new EspaceError(BAD_CODE, 401);
  if (row.attempts >= 5) throw new EspaceError("Trop d'essais : demandez un nouveau code.", 429);
  const a = Buffer.from(row.code_hash), b = Buffer.from(sha(`espace:${acc.id}:${code}`));
  if (!(a.length === b.length && timingSafeEqual(a, b))) {
    await db.from("espace_login_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    throw new EspaceError(BAD_CODE, 401);
  }
  await db.from("espace_login_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);
  const token = newToken();
  const { error } = await db.from("espace_sessions").insert({ account_id: acc.id, token_hash: sha(token), ip: meta.ip || null, ua: meta.ua || null });
  if (error) throw new Error(error.message);
  await db.from("espace_accounts").update({ last_login_at: new Date().toISOString() }).eq("id", acc.id);
  await audit(db, acc.id, "titulaire", "connexion", null, meta.ip);
  return { token, account: acc };
}

/**
 * Qui fait la requête : session du titulaire (cookie), ou fondateur en mode support (code fondateur + numéro de compte).
 * Le compte doit être du bon type (un client ne peut jamais ouvrir l'espace pro, et inversement).
 */
export async function viewer(req: Request, db: SupabaseClient, kind: EspaceKind, body: Record<string, unknown>): Promise<Viewer | null> {
  if (body.support_account && founderOk(req, body.passcode)) {
    const { data } = await db.from("espace_accounts").select("*").eq("id", Number(body.support_account) || 0).eq("kind", kind).maybeSingle();
    return data ? { account: data as Account, support: true, sessionId: null } : null;
  }
  const token = readCookie(req, COOKIE[kind]);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data: s } = await db.from("espace_sessions").select("id,account_id,created_at,last_seen_at").eq("token_hash", sha(token)).is("ended_at", null).maybeSingle();
  if (!s || Date.now() - Date.parse(s.created_at) > SESSION_DAYS * 86400e3) return null;
  const { data: acc } = await db.from("espace_accounts").select("*").eq("id", s.account_id).eq("kind", kind).maybeSingle();
  if (!acc || !acc.active) { await db.from("espace_sessions").update({ ended_at: new Date().toISOString() }).eq("id", s.id); return null; }
  if (Date.now() - Date.parse(s.last_seen_at) > 3600e3) await db.from("espace_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", s.id);
  return { account: acc as Account, support: false, sessionId: s.id };
}

export async function endSession(req: Request, db: SupabaseClient, kind: EspaceKind) {
  const token = readCookie(req, COOKIE[kind]);
  if (/^[a-f0-9]{64}$/.test(token)) await db.from("espace_sessions").update({ ended_at: new Date().toISOString() }).eq("token_hash", sha(token));
}
export async function endAllSessions(db: SupabaseClient, accountId: number) {
  await db.from("espace_sessions").update({ ended_at: new Date().toISOString() }).eq("account_id", accountId).is("ended_at", null);
}

// ── Documents : types acceptés, contrôle du contenu (signature du fichier), jamais de fichier public.
export const DOC_BUCKET = "espace-documents";
export const DOC_MAX = 15 * 1024 * 1024;
export const DOC_TYPES: Record<EspaceKind, { key: string; label: string; hint: string }[]> = {
  client: [
    { key: "identite", label: "Pièce d'identité", hint: "Carte d'identité recto et verso, ou passeport" },
    { key: "domicile", label: "Justificatif de domicile", hint: "Facture d'électricité, d'eau, de téléphone… de moins de 6 mois" },
    { key: "permis_am", label: "Permis AM / BSR", hint: "Si vous êtes né(e) après le 1er janvier 1988" },
    { key: "hebergement", label: "Attestation d'hébergement", hint: "Si le justificatif n'est pas à votre nom" },
    { key: "autre", label: "Autre document", hint: "Tout document demandé par l'équipe NeoDrive" },
  ],
  pro: [
    { key: "kbis", label: "Extrait Kbis", hint: "De moins de 3 mois" },
    { key: "identite_gerant", label: "Pièce d'identité du gérant", hint: "Recto et verso" },
    { key: "rib", label: "RIB de la société", hint: "Pour les remboursements et avoirs" },
    { key: "assurance", label: "Attestation d'assurance", hint: "Responsabilité civile professionnelle" },
    { key: "contrat", label: "Contrat signé", hint: "Contrat revendeur signé et tamponné" },
    { key: "autre", label: "Autre document", hint: "Tout document demandé par l'équipe NeoDrive" },
  ],
};
export const docLabel = (kind: EspaceKind, key: string) => DOC_TYPES[kind].find(d => d.key === key)?.label || key;
const EXT_MIME: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", heic: "image/heic", heif: "image/heif" };
/** Extension et type MIME acceptés pour un nom de fichier, sinon null. */
export function fileKind(name: string, mime: string) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  const m = EXT_MIME[ext];
  if (!m) return null;
  if (mime && !/^(application\/pdf|image\/(jpeg|jpg|png|heic|heif))$/i.test(mime)) return null;
  return { ext: ext === "jpeg" ? "jpg" : ext, mime: m };
}
/** Vérifie les premiers octets : vrai PDF, JPEG, PNG ou HEIC (et pas un autre fichier renommé). */
export function magicOk(bytes: Uint8Array, ext: string) {
  const s = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (ext === "pdf") return s(0, 5) === "%PDF-";
  if (ext === "jpg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (ext === "png") return bytes[0] === 0x89 && s(1, 4) === "PNG";
  if (ext === "heic" || ext === "heif") return s(4, 8) === "ftyp" && /^(heic|heix|hevc|hevx|mif1|msf1|heim|heis)$/.test(s(8, 12));
  return false;
}
