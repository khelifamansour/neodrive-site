/** YouTube Shorts (API YouTube Data v3) : connexion OAuth de la chaîne (table youtube_connection, ligne id = 1, comme
 * tiktok_connection), renouvellement du jeton et envoi d'une vidéo verticale de moins de 60 s avec #Shorts. Serveur uniquement.
 * Variables Vercel à créer par le fondateur : YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET (identifiants OAuth « application Web »).
 * Quota par défaut : 10 000 unités par jour, un envoi (videos.insert) en coûte environ 1 600 : 6 envois par jour au maximum. */
import type { SupabaseClient } from "@supabase/supabase-js";

export const YT_REDIRECT = "https://www.easydrive-auto.fr/api/youtube/callback";
export const YT_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export type YouTubeConnection = {
  id?: number; channel_id: string | null; channel_title: string | null; scope: string | null; access_token: string; refresh_token: string | null;
  access_expires_at: string | null; updated_at?: string | null; last_error?: string | null;
};

const creds = () => ({ id: process.env.YOUTUBE_CLIENT_ID?.trim() || "", secret: process.env.YOUTUBE_CLIENT_SECRET?.trim() || "" });
export const youtubeConfigured = () => { const c = creds(); return !!(c.id && c.secret); };

/** Texte lisible d'une erreur Google / YouTube ({ error: { code, message, errors[].reason } } ou { error, error_description }). */
export function ytErrorText(j: unknown, status?: number) {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  const e = o.error as Record<string, unknown> | string | undefined;
  const parts: string[] = []; if (status) parts.push(`HTTP ${status}`);
  if (e && typeof e === "object") {
    if (e.code) parts.push(`code ${String(e.code)}`);
    const reason = Array.isArray(e.errors) ? (e.errors as { reason?: string }[]).map(x => x.reason).filter(Boolean).join(",") : "";
    if (reason) parts.push(reason);
    if (e.message) parts.push(String(e.message));
  } else if (e) parts.push(String(e));
  if (o.error_description) parts.push(String(o.error_description));
  return parts.join(" · ") || JSON.stringify(j).slice(0, 300);
}

export function authUrl(state: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", creds().id);
  u.searchParams.set("redirect_uri", YT_REDIRECT);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", YT_SCOPES);
  // offline + consent : on obtient un jeton de rafraîchissement (envoi automatique sans le fondateur).
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("include_granted_scopes", "true");
  u.searchParams.set("state", state);
  return u.toString();
}

async function tokenRequest(body: Record<string, string>) {
  const c = creds();
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, ...body }), cache: "no-store" });
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  if (!r.ok || typeof j.access_token !== "string") throw new Error(ytErrorText(j, r.status));
  return j;
}

async function channelOf(accessToken: string) {
  const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  const j = await r.json().catch(() => ({})) as { items?: { id: string; snippet?: { title?: string } }[] };
  const c = j.items?.[0];
  return { channel_id: c?.id || null, channel_title: c?.snippet?.title || null };
}

/** Échange du code OAuth (retour de connexion) et enregistrement des jetons. */
export async function connectWithCode(sb: SupabaseClient, code: string) {
  const j = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: YT_REDIRECT });
  const { data: prev } = await sb.from("youtube_connection").select("refresh_token").eq("id", 1).maybeSingle();
  const ch = await channelOf(String(j.access_token));
  const row: YouTubeConnection = {
    id: 1, ...ch, scope: String(j.scope || YT_SCOPES), access_token: String(j.access_token),
    refresh_token: (j.refresh_token as string) || (prev as { refresh_token?: string } | null)?.refresh_token || null,
    access_expires_at: new Date(Date.now() + Number(j.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString(), last_error: null,
  };
  const { error } = await sb.from("youtube_connection").upsert(row);
  if (error) throw new Error(error.message);
  return row;
}

/** Jeton valide (renouvelé s'il expire dans moins de 5 minutes). */
export async function youtubeToken(sb: SupabaseClient) {
  const { data } = await sb.from("youtube_connection").select("*").eq("id", 1).maybeSingle();
  const row = data as YouTubeConnection | null;
  if (!row?.access_token) throw new Error("YouTube non connecté : bouton « Connecter YouTube » dans /social-upload");
  if (row.access_expires_at && new Date(row.access_expires_at).getTime() > Date.now() + 5 * 60000) return row;
  if (!row.refresh_token) throw new Error("Jeton de rafraîchissement YouTube absent : reconnecter YouTube dans /social-upload");
  if (!youtubeConfigured()) throw new Error("YOUTUBE_CLIENT_ID ou YOUTUBE_CLIENT_SECRET absent dans Vercel");
  try {
    const j = await tokenRequest({ grant_type: "refresh_token", refresh_token: row.refresh_token });
    const next = { ...row, id: 1, access_token: String(j.access_token), access_expires_at: new Date(Date.now() + Number(j.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString(), last_error: null };
    await sb.from("youtube_connection").upsert(next);
    return next;
  } catch (e) {
    const m = `Renouvellement YouTube refusé : ${(e as Error).message}`;
    await sb.from("youtube_connection").update({ last_error: `${new Date().toISOString()} ${m}`.slice(0, 500) }).eq("id", 1);
    throw new Error(m);
  }
}

/** Envoi d'un Short (envoi « reprenable » en une fois). Renvoie l'identifiant YouTube et la confidentialité appliquée. */
export async function uploadShort(token: string, video: Buffer, meta: { title: string; description: string; tags: string[] }) {
  const title = meta.title.replace(/[<>]/g, "").slice(0, 100);
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(video.length) },
    body: JSON.stringify({
      snippet: { title, description: meta.description.replace(/[<>]/g, "").slice(0, 4900), tags: meta.tags.slice(0, 15), categoryId: "2", defaultLanguage: "fr", defaultAudioLanguage: "fr" },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: false, embeddable: true },
    }),
    cache: "no-store",
  });
  const loc = init.headers.get("location");
  if (!init.ok || !loc) throw new Error(`Initialisation de l'envoi YouTube refusée : ${ytErrorText(await init.json().catch(() => ({})), init.status)}`);
  const up = await fetch(loc, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(video.length) }, body: new Uint8Array(video), cache: "no-store" });
  const j = await up.json().catch(() => ({})) as { id?: string; status?: { privacyStatus?: string; uploadStatus?: string } };
  if (!up.ok || !j.id) throw new Error(`Envoi YouTube échoué : ${ytErrorText(j, up.status)}`);
  return { id: j.id, privacy: j.status?.privacyStatus || "?" };
}
