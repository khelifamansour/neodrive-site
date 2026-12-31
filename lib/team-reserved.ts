/**
 * Clients qui ont réservé (règle du fondateur, 31/12) : la direction s'en occupe, l'équipe organise seulement la logistique.
 * Leur numéro ne part JAMAIS vers l'espace équipe (fiche, réservation, recherche, listes, rappels, textes), même pour un
 * membre qui voit les numéros. Aucun bouton appeler / SMS / WhatsApp vers eux. Serveur uniquement.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const NE_PAS_APPELER = "⛔ NE PAS APPELER : la direction s'occupe du client, vous organisez la logistique.";
const MASK = "[numéro masqué]";
/** Numéros écrits dans un texte : français (0X, +33, 0033, 33…) ou international avec « + » ; espaces, points et tirets admis. */
const PHONE_IN_TEXT = /(?:\+|00)?\d(?:[\s.\-\u00a0\u202f]?\d){8,13}/g;

const p9 = (v: unknown) => String(v ?? "").replace(/\D/g, "").slice(-9);

export type Reserved = {
  /** Vrai si cette fiche, ce numéro ou cette adresse appartient à une réservation en vie. */
  has: (x: { id?: unknown; telephone?: unknown; email?: unknown }) => boolean;
  lead: (leadId: unknown) => boolean;
  phone: (tel: unknown) => boolean;
  /** Retire les numéros des réservataires de tous les textes d'une réponse (historique, notes, messages, liens tel: / wa.me…). */
  scrub: <T>(value: T) => T;
};

/** Toutes les réservations en vie (statut autre que « Annulée ») et les fiches prospects des mêmes personnes. */
export async function reservedIndex(db: SupabaseClient): Promise<Reserved> {
  const { data, error } = await db.from("reservations").select("lead_id,telephone,email").or("statut.is.null,statut.neq.Annulée").limit(5000);
  // En cas de panne de lecture on préfère ne rien montrer plutôt que de laisser partir un numéro.
  if (error) throw new Error("Lecture des réservations impossible.");
  const phones = new Set<string>(), leadIds = new Set<number>(), emails = new Set<string>();
  for (const r of data || []) {
    const n = p9(r.telephone); if (n.length === 9) phones.add(n);
    if (r.lead_id) leadIds.add(Number(r.lead_id));
    const e = String(r.email || "").trim().toLowerCase(); if (e) emails.add(e);
  }
  const variants = [...phones].flatMap(n => [`33${n}`, `0${n}`, `+33${n}`]);
  for (let i = 0; i < variants.length; i += 300) {
    const { data: ls } = await db.from("leads").select("id").in("telephone", variants.slice(i, i + 300)).limit(1000);
    for (const l of ls || []) leadIds.add(Number(l.id));
  }
  const phone = (tel: unknown) => { const n = p9(tel); return n.length === 9 && phones.has(n); };
  const lead = (id: unknown) => leadIds.has(Number(id));
  const text = (s: string) => s.replace(PHONE_IN_TEXT, m => phones.has(p9(m)) ? MASK : m);
  const walk = (v: unknown): unknown => typeof v === "string" ? text(v)
    : Array.isArray(v) ? v.map(walk)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]))
    : v;
  return {
    phone, lead,
    has: x => lead(x.id) || phone(x.telephone) || emails.has(String(x.email || "").trim().toLowerCase()),
    scrub: <T,>(value: T) => walk(value) as T,
  };
}

/** Passe une réponse JSON au filtre (statut et cookies conservés). */
export async function scrubResponse(res: Response, db: SupabaseClient): Promise<Response> {
  if (!String(res.headers.get("content-type") || "").includes("application/json")) return res;
  const raw = await res.clone().text();
  // Rien qui ressemble à un numéro : inutile de lire les réservations.
  if (!raw.match(PHONE_IN_TEXT)) return res;
  let body: unknown; try { body = JSON.parse(raw); } catch { return res; }
  const reserved = await reservedIndex(db);
  const headers = new Headers(res.headers); headers.delete("content-length");
  return new Response(JSON.stringify(reserved.scrub(body)), { status: res.status, headers });
}
