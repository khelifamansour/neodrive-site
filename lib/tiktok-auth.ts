/** Connexion TikTok (table tiktok_connection, ligne id = 1) : renouvellement du jeton d'accès avec le jeton de rafraîchissement
 * et erreurs TikTok toujours rendues en texte lisible (code, message, log_id). Serveur uniquement. */
import type { SupabaseClient } from "@supabase/supabase-js";

export type TikTokConnection = {
  id?: number; open_id: string | null; scope: string | null; access_token: string; refresh_token: string | null;
  access_expires_at: string | null; refresh_expires_at: string | null; updated_at?: string | null; last_error?: string | null;
};

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** Texte lisible d'une réponse d'erreur TikTok, quel que soit son format :
 * OAuth v2 { error, error_description, log_id } ou API { error: { code, message, log_id } }. */
export function tiktokErrorText(j: unknown, httpStatus?: number): string {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  const e = o.error;
  const parts: string[] = [];
  if (httpStatus) parts.push(`HTTP ${httpStatus}`);
  if (e && typeof e === "object") {
    const x = e as Record<string, unknown>;
    if (x.code) parts.push(`code ${str(x.code)}`);
    if (x.message) parts.push(str(x.message));
    if (x.log_id) parts.push(`log_id ${str(x.log_id)}`);
  } else if (e) parts.push(str(e));
  if (o.error_description) parts.push(str(o.error_description));
  if (o.message && !parts.includes(str(o.message))) parts.push(str(o.message));
  if (o.log_id) parts.push(`log_id ${str(o.log_id)}`);
  const t = parts.join(" · ").trim();
  return t && t !== `HTTP ${httpStatus}` ? t : `${t ? t + " · " : ""}${str(j).slice(0, 300) || "réponse vide"}`;
}

/** Message d'erreur texte (jamais « [object Object] »). */
export const errText = (e: unknown) => e instanceof Error ? e.message : typeof e === "string" ? e : tiktokErrorText(e);

/** Note la dernière erreur de connexion (colonne last_error, facultative). */
async function noteError(sb: SupabaseClient, msg: string | null) {
  await sb.from("tiktok_connection").update({ last_error: msg ? `${new Date().toISOString()} ${msg}`.slice(0, 500) : null }).eq("id", 1).then(() => null, () => null);
}

/** Renouvelle le jeton d'accès s'il expire dans moins de `marginMs` (ou toujours avec force). Enregistre les nouveaux jetons
 * exactement comme la connexion (/api/tiktok/callback). Lève une Error au message lisible si TikTok refuse. */
export async function refreshTikTok(sb: SupabaseClient, row: TikTokConnection | null, opts: { force?: boolean; marginMs?: number } = {}): Promise<TikTokConnection> {
  if (!row?.access_token) throw new Error("TikTok non connecté : appuyez sur « Connecter TikTok » dans /social-upload");
  const exp = row.access_expires_at ? new Date(row.access_expires_at).getTime() : 0;
  if (!opts.force && exp > Date.now() + (opts.marginMs ?? 10 * 60000)) return row;
  // Même lecture que la connexion : les clés sont nettoyées (espace ou retour à la ligne final dans Vercel).
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim();
  if (!clientKey || !clientSecret) throw new Error("TIKTOK_CLIENT_KEY ou TIKTOK_CLIENT_SECRET absent dans Vercel");
  if (!row.refresh_token) throw new Error("Jeton de rafraîchissement TikTok absent : reconnecter TikTok dans /social-upload");
  if (row.refresh_expires_at && new Date(row.refresh_expires_at).getTime() < Date.now()) throw new Error("Connexion TikTok expirée : reconnecter TikTok dans /social-upload");
  let r: Response; let j: Record<string, unknown> = {};
  try {
    r = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
      body: new URLSearchParams({ client_key: clientKey, client_secret: clientSecret, grant_type: "refresh_token", refresh_token: row.refresh_token.trim() }),
      cache: "no-store",
    });
    j = await r.json().catch(() => ({}));
  } catch (e) { const m = `Renouvellement TikTok impossible (réseau) : ${errText(e)}`; await noteError(sb, m); throw new Error(m); }
  if (!r.ok || typeof j.access_token !== "string") {
    const m = `Renouvellement TikTok refusé : ${tiktokErrorText(j, r.status)}`;
    console.error("[tiktok-auth]", m);
    await noteError(sb, m);
    throw new Error(m);
  }
  const now = Date.now();
  const next: TikTokConnection = {
    id: 1,
    open_id: str(j.open_id) || row.open_id || null,
    scope: str(j.scope) || row.scope || null,
    access_token: j.access_token,
    refresh_token: str(j.refresh_token) || row.refresh_token || null,
    access_expires_at: new Date(now + Number(j.expires_in || 86400) * 1000).toISOString(),
    refresh_expires_at: new Date(now + Number(j.refresh_expires_in || 31536000) * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb.from("tiktok_connection").upsert(next);
  if (error) throw new Error("Jetons TikTok renouvelés mais non enregistrés : " + error.message);
  await noteError(sb, null);
  console.info("[tiktok-auth] jeton renouvelé, valable jusqu'au", next.access_expires_at);
  return next;
}

/** Garde la connexion TikTok vivante (appelé par les tâches planifiées) : renouvelle si le jeton expire dans les 3 heures. */
export async function keepTikTokAlive(sb: SupabaseClient) {
  const { data } = await sb.from("tiktok_connection").select("*").eq("id", 1).maybeSingle();
  if (!data) return { ok: false, error: "TikTok non connecté" };
  try { const c = await refreshTikTok(sb, data as TikTokConnection, { marginMs: 3 * 3600000 }); return { ok: true, access_expires_at: c.access_expires_at }; }
  catch (e) { return { ok: false, error: errText(e) }; }
}
