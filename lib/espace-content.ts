/**
 * Espaces client / pro : voitures activées par VIN, actualités et rappels, carnet d'entretien, contenus gérés par le fondateur. Serveur uniquement.
 * Rien n'est envoyé automatiquement (ni SMS ni e-mail) : tout s'affiche dans les applications.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanVin, VIN_FORMAT } from "./vin";
import type { Account, Lookup } from "./espace-auth";

export const WARRANTY_YEARS = 2;
export const NEWS_TYPES: Record<string, { label: string; icon: string }> = {
  info: { label: "Information", icon: "ℹ️" },
  nouveaute: { label: "Nouveauté", icon: "✨" },
  piece: { label: "Nouvelle pièce", icon: "🔩" },
  promo: { label: "Offre accessoires", icon: "🏷️" },
  rappel: { label: "Rappel / mise à jour véhicule", icon: "⚠️" },
};
export const EVENT_TYPES: Record<string, string> = { livraison: "Livraison", sav: "SAV", pieces: "Pièces", rappel: "Rappel", entretien: "Entretien", autre: "Autre" };
export const CONTENT_KINDS = ["guide", "video", "faq", "doc", "pro_doc"] as const;

export type VehicleRow = { reservation_id: number; vin: string; activated_at: string; delivered_at: string | null };

export async function activatedVehicles(db: SupabaseClient, accountId: number): Promise<VehicleRow[]> {
  const { data } = await db.from("espace_vehicles").select("reservation_id,vin,activated_at,delivered_at").eq("account_id", accountId).order("activated_at");
  return (data || []) as VehicleRow[];
}

/** Garantie : 2 ans à partir de la livraison (à défaut, de l'activation). */
export function warranty(v: VehicleRow) {
  const start = v.delivered_at || v.activated_at;
  const end = new Date(start); end.setFullYear(end.getFullYear() + WARRANTY_YEARS);
  return { start, end: end.toISOString(), active: end.getTime() > Date.now() };
}

export async function addVehicleEvent(db: SupabaseClient, e: { vin: string; reservation_id?: number | null; type: string; title: string; note?: string | null; event_date?: string; created_by?: string; ref?: string | null }) {
  const row = { vin: e.vin, reservation_id: e.reservation_id ?? null, type: EVENT_TYPES[e.type] ? e.type : "autre", title: e.title.slice(0, 160), note: e.note ? e.note.slice(0, 1000) : null, event_date: (e.event_date || new Date().toISOString()).slice(0, 10), created_by: e.created_by || "fondateur", ref: e.ref || null };
  if (row.ref) await db.from("espace_vehicle_events").upsert(row, { onConflict: "vin,ref", ignoreDuplicates: true });
  else await db.from("espace_vehicle_events").insert(row);
}

const ATTEMPTS_PER_HOUR = 5;

/**
 * Activation « Ma voiture » : le VIN saisi doit être celui d'une réservation LIVRÉE de ce client
 * (reservations.vin, ou VIN de la facture / du dossier carte grise rattachés à CETTE réservation). 5 essais par heure.
 */
export async function activateVin(db: SupabaseClient, account: Account, lookup: Lookup, raw: unknown, ip: string) {
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await db.from("espace_audit").select("id", { count: "exact", head: true }).eq("account_id", account.id).eq("action", "vin_echec").gte("created_at", since);
  if ((count || 0) >= ATTEMPTS_PER_HOUR) return { ok: false as const, status: 429, error: "Trop d'essais : réessayez dans une heure ou appelez-nous au 06 89 78 17 10." };
  const vin = cleanVin(raw);
  if (!VIN_FORMAT.test(vin)) return { ok: false as const, status: 400, error: "Le numéro de châssis (VIN) compte 17 caractères (lettres et chiffres), sur la carte grise case E ou sur la plaque du constructeur." };
  const ids = lookup.reservations || [];
  let match: { id: number; livre_at: string | null } | null = null;
  if (ids.length) {
    const [{ data: res }, { data: inv }, { data: cg }] = await Promise.all([
      db.from("reservations").select("id,vin,statut,livre_at").in("id", ids),
      db.from("sales_invoices").select("reservation_id,vin").in("reservation_id", ids),
      db.from("carte_grise_dossiers").select("reservation_id,vin").in("reservation_id", ids),
    ]);
    const delivered = new Map((res || []).filter(r => r.livre_at || r.statut === "Livrée").map(r => [r.id as number, r]));
    const owned = [...(res || []).map(r => ({ rid: r.id, vin: r.vin })), ...(inv || []).map(r => ({ rid: r.reservation_id, vin: r.vin })), ...(cg || []).map(r => ({ rid: r.reservation_id, vin: r.vin }))];
    const hit = owned.find(o => o.rid && delivered.has(o.rid) && cleanVin(o.vin) === vin);
    if (hit) { const r = delivered.get(hit.rid)!; match = { id: r.id, livre_at: r.livre_at || null }; }
  }
  if (!match) {
    await db.from("espace_audit").insert({ account_id: account.id, actor: "titulaire", action: "vin_echec", detail: { vin_fin: vin.slice(-4) }, ip: ip || null });
    return { ok: false as const, status: 400, error: "Ce numéro ne correspond pas à une voiture livrée à votre nom. Vérifiez-le (carte grise, case E) ou appelez-nous au 06 89 78 17 10." };
  }
  // Un VIN déjà activé par un autre compte ne peut pas être repris.
  const { data: taken } = await db.from("espace_vehicles").select("account_id").eq("reservation_id", match.id).maybeSingle();
  if (taken && taken.account_id !== account.id) return { ok: false as const, status: 409, error: "Cette voiture est déjà activée sur un autre compte : appelez-nous au 06 89 78 17 10." };
  if (!taken) {
    const { error } = await db.from("espace_vehicles").insert({ account_id: account.id, reservation_id: match.id, vin, delivered_at: match.livre_at });
    if (error) throw new Error(error.message);
    await addVehicleEvent(db, { vin, reservation_id: match.id, type: "livraison", title: "Livraison de votre NeoDrive", event_date: match.livre_at || undefined, created_by: "système", ref: "livraison" });
    await db.from("espace_audit").insert({ account_id: account.id, actor: "titulaire", action: "vin_active", detail: { reservation_id: match.id }, ip: ip || null });
  }
  return { ok: true as const, reservation_id: match.id, vin };
}

type News = { id: number; type: string; title: string; body: string | null; url: string | null; audience: string; account_id: number | null; vin_prefix: string | null; model: string | null; requires_ack: boolean; created_at: string };

/** Actualités visibles par ce compte (tous, son type de compte, lui seul, ou ses VIN / son modèle), avec lu / réponse au rappel. */
export async function newsFor(db: SupabaseClient, account: Account, vins: string[], models: string[]) {
  const { data } = await db.from("espace_news").select("id,type,title,body,url,audience,account_id,vin_prefix,model,requires_ack,created_at").eq("published", true).order("created_at", { ascending: false }).limit(100);
  const mine = ((data || []) as News[]).filter(n => {
    if (n.audience === "all") return true;
    if (n.audience === "client" || n.audience === "pro") return n.audience === account.kind;
    if (n.audience === "account") return n.account_id === account.id;
    if (n.audience === "vin") {
      if (account.kind !== "client" || !vins.length) return false;
      const vinOk = !n.vin_prefix || vins.some(v => v.startsWith(cleanVin(n.vin_prefix)));
      const modelOk = !n.model || models.some(m => m.toLowerCase().includes(String(n.model).toLowerCase()));
      return vinOk && modelOk;
    }
    return false;
  });
  const { data: reads } = mine.length ? await db.from("espace_news_reads").select("news_id,read_at,ack_status,ack_at").eq("account_id", account.id).in("news_id", mine.map(n => n.id)) : { data: [] };
  const r = new Map((reads || []).map(x => [x.news_id, x]));
  return mine.map(n => ({ id: n.id, type: n.type, type_label: NEWS_TYPES[n.type]?.label || n.type, icon: NEWS_TYPES[n.type]?.icon || "ℹ️", title: n.title, body: n.body || "", url: n.url, created_at: n.created_at, requires_ack: n.requires_ack, read: r.has(n.id), ack_status: r.get(n.id)?.ack_status || null }));
}

/** Visible par ce compte ? (contrôle avant de marquer lu / de répondre). */
export async function newsVisible(db: SupabaseClient, account: Account, vins: string[], models: string[], id: number) {
  return (await newsFor(db, account, vins, models)).find(n => n.id === id) || null;
}

/** Contenus publiés pour une audience (guide, vidéos, FAQ, documents). Ne contient aucune donnée personnelle. */
export async function publishedContents(db: SupabaseClient, kind: "client" | "pro") {
  const { data } = await db.from("espace_contents").select("id,kind,audience,icon,title,body,url,video_id,sort").eq("published", true).in("audience", [kind, "both"]).order("sort").order("id");
  return (data || []).map(c => ({ id: c.id, kind: c.kind, icon: c.icon || "", title: c.title, body: c.body || "", url: c.url || null, has_video: !!c.video_id }));
}
