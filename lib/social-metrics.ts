/** Ce qui marche sur nos réseaux : relève des réactions (j'aime, commentaires, partages) des publications Facebook / Instagram
 * via l'API Meta, score de performance dans social_content_queue.performance_score, puis synthèse (meilleures accroches,
 * sujets et familles d'accroche forts ou faibles) réinjectée dans la Fabrique et la publication automatique. Serveur uniquement. */
import "server-only";
import { crmDatabase } from "./crm-agent";
import { resolveInstagramPublishingAuth } from "./instagram-publishing-auth";

type Db = ReturnType<typeof crmDatabase>;
const GRAPH = "https://graph.facebook.com/v26.0";

/** Score : les commentaires et partages comptent plus que les j'aime (objectif : faire réagir et débattre). */
export const scoreOf = (m: { likes: number; comments: number; shares: number }) => m.likes + 3 * m.comments + 4 * m.shares;

async function getJson(url: URL) {
  const r = await fetch(url, { cache: "no-store" });
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  return r.ok ? j : null;
}

async function facebookPageToken(): Promise<{ token: string } | null> {
  const t = process.env.FACEBOOK_PAGE_ACCESS_TOKEN, p = process.env.FACEBOOK_PAGE_ID;
  if (!t || !p) return null;
  const me = new URL(`${GRAPH}/me`); me.searchParams.set("fields", "id"); me.searchParams.set("access_token", t);
  const mj = await getJson(me);
  if (mj && String(mj.id) === p) return { token: t };
  const a = new URL(`${GRAPH}/me/accounts`); a.searchParams.set("fields", "id,access_token"); a.searchParams.set("access_token", t);
  const aj = await getJson(a) as { data?: { id?: string; access_token?: string }[] } | null;
  const row = aj?.data?.find(x => String(x.id) === p);
  return row?.access_token ? { token: row.access_token } : null;
}

/** Met à jour le score des publications des 30 derniers jours (au plus 120 par passage). */
export async function refreshSocialMetrics(db: Db = crmDatabase()) {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const { data } = await db.from("social_content_queue").select("id,platform,external_post_id")
    .eq("status", "published").not("external_post_id", "is", null).gte("updated_at", since).order("updated_at", { ascending: false }).limit(120);
  const rows = (data || []) as { id: string; platform: string; external_post_id: string }[];
  const out = { facebook: 0, instagram: 0, errors: [] as string[] };
  const fb = rows.some(r => r.platform === "facebook") ? await facebookPageToken().catch(() => null) : null;
  const ig = rows.some(r => r.platform === "instagram") ? await resolveInstagramPublishingAuth().catch(e => { out.errors.push("instagram : " + (e as Error).message.slice(0, 120)); return null; }) : null;
  if (!fb && rows.some(r => r.platform === "facebook")) out.errors.push("facebook : jeton de page indisponible");
  for (const r of rows) {
    const id = String(r.external_post_id).replace(/[^\w]/g, "");
    if (!id) continue;
    let m: { likes: number; comments: number; shares: number } | null = null;
    if (r.platform === "facebook" && fb) {
      const u = new URL(`${GRAPH}/${id}`); u.searchParams.set("fields", "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares"); u.searchParams.set("access_token", fb.token);
      const j = await getJson(u) as { reactions?: { summary?: { total_count?: number } }; comments?: { summary?: { total_count?: number } }; shares?: { count?: number } } | null;
      if (j) m = { likes: j.reactions?.summary?.total_count || 0, comments: j.comments?.summary?.total_count || 0, shares: j.shares?.count || 0 };
    } else if (r.platform === "instagram" && ig) {
      const u = new URL(`${ig.graphBase}/${id}`); u.searchParams.set("fields", "like_count,comments_count"); u.searchParams.set("access_token", ig.token);
      const j = await getJson(u) as { like_count?: number; comments_count?: number } | null;
      if (j) m = { likes: j.like_count || 0, comments: j.comments_count || 0, shares: 0 };
    }
    if (!m) continue;
    await db.from("social_content_queue").update({ performance_score: scoreOf(m) }).eq("id", r.id);
    out[r.platform as "facebook" | "instagram"]++;
  }
  return out;
}

export type Insights = {
  /** Accroches les plus performantes (à imiter dans leur structure, sans les recopier). */
  topHooks: string[];
  /** Accroches les plus faibles (à éviter). */
  weakHooks: string[];
  /** Score moyen relatif par sujet (pilier) et par famille d'accroche : > 1 au-dessus de la moyenne, < 1 en dessous. */
  pillars: Record<string, number>; styles: Record<string, number>;
  scored: number;
};

/** Synthèse des 45 derniers jours (publications avec au moins un score relevé). */
export async function socialInsights(db: Db = crmDatabase()): Promise<Insights> {
  const since = new Date(Date.now() - 45 * 86400000).toISOString();
  const { data } = await db.from("social_content_queue").select("platform,hook,media_brief,performance_score,updated_at")
    .eq("status", "published").gte("updated_at", since).not("performance_score", "is", null).limit(400);
  // Publications de moins de 24 h exclues : leurs réactions ne sont pas encore arrivées.
  const rows = ((data || []) as { platform: string; hook: string | null; media_brief: string | null; performance_score: number | null; updated_at: string }[])
    .filter(r => Date.now() - new Date(r.updated_at).getTime() > 86400000);
  const empty: Insights = { topHooks: [], weakHooks: [], pillars: {}, styles: {}, scored: 0 };
  if (!rows.some(r => Number(r.performance_score) > 0)) return empty;
  // Score relatif à la moyenne du réseau (Facebook et Instagram n'ont pas la même audience).
  const avg = new Map<string, number>();
  for (const p of new Set(rows.map(r => r.platform))) { const xs = rows.filter(r => r.platform === p).map(r => Number(r.performance_score) || 0); avg.set(p, Math.max(0.5, xs.reduce((a, b) => a + b, 0) / xs.length)); }
  const rel = rows.map(r => ({ ...r, rel: (Number(r.performance_score) || 0) / (avg.get(r.platform) || 1), brief: /^auto\|([a-z_]+)\|(\d+)\|/.exec(r.media_brief || "") }));
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const group = (key: (x: typeof rel[number]) => string | null) => {
    const m = new Map<string, number[]>();
    for (const x of rel) { const k = key(x); if (k) m.set(k, [...(m.get(k) || []), x.rel]); }
    return Object.fromEntries([...m.entries()].filter(([, v]) => v.length >= 2).map(([k, v]) => [k, Math.round(mean(v) * 100) / 100]));
  };
  const withHook = rel.filter(r => r.hook).sort((a, b) => b.rel - a.rel);
  return {
    topHooks: withHook.filter(r => r.rel >= 1.2).slice(0, 8).map(r => r.hook as string),
    weakHooks: withHook.filter(r => r.rel <= 0.5).slice(-6).map(r => r.hook as string),
    pillars: group(x => x.brief?.[1] || null), styles: group(x => x.brief?.[2] || null), scored: rows.length,
  };
}

/** Texte court pour une consigne d'IA (vide s'il n'y a pas encore de mesures). */
export function insightsPrompt(i: Insights, labels: { pillar?: (id: string) => string; style?: (id: string) => string } = {}) {
  if (!i.scored || (!i.topHooks.length && !Object.keys(i.pillars).length)) return "";
  const fmt = (o: Record<string, number>, f?: (id: string) => string) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${f ? f(k) : k} ×${v}`).join(", ");
  return [
    `Ce qui marche sur NOS réseaux (j'aime + 3×commentaires + 4×partages, ${i.scored} publications mesurées) :`,
    i.topHooks.length ? `- Accroches les plus fortes (imite la structure, ne recopie pas) : ${i.topHooks.map(h => `« ${h} »`).join(" ; ")}` : "",
    i.weakHooks.length ? `- Accroches les plus faibles (évite ce genre) : ${i.weakHooks.map(h => `« ${h} »`).join(" ; ")}` : "",
    Object.keys(i.pillars).length ? `- Sujets (score relatif, 1 = moyenne) : ${fmt(i.pillars, labels.pillar)}` : "",
    Object.keys(i.styles).length ? `- Familles d'accroche (score relatif) : ${fmt(i.styles, labels.style)}` : "",
  ].filter(Boolean).join("\n");
}
