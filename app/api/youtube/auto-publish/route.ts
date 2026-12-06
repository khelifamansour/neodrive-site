import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/integrations";
import { crmDatabase } from "@/lib/crm-agent";
import { parisDay, publishable, type Proposal } from "@/lib/fabrique";
import { familyOf, sameOpening } from "@/lib/social-rules";
import { BUCKET } from "@/lib/studio-video";
import { uploadShort, youtubeToken } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Shorts par jour (quota YouTube par défaut : environ 6 envois par jour au maximum). */
const PER_DAY = Math.min(6, Math.max(1, Number(process.env.YOUTUBE_PER_DAY) || 2));
const MAX_TRIES = 3;
type YtProposal = Proposal & { youtube_at?: string | null; youtube_video_id?: string | null; youtube_error?: string | null; youtube_tries?: number | null };

/** Tâche planifiée : publie UNE vidéo de la Fabrique en YouTube Short (verticale, moins de 60 s, #Shorts), parmi les vidéos
 * validées par les mêmes contrôles que TikTok, Facebook et Instagram (publishable). Jamais deux fois la même (youtube_at).
 * ?dry=1 : montre la vidéo qui serait envoyée. Ne fait rien tant que la chaîne n'est pas connectée. */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: "Non autorisé" }, { status: 401 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const db = crmDatabase(); const today = parisDay();
  const { data: conn } = await db.from("youtube_connection").select("channel_id").eq("id", 1).maybeSingle();
  if (!conn?.channel_id && !dry) return NextResponse.json({ ok: true, step: "non_connecte", note: "Connecter YouTube dans /social-upload" });

  const since = new Date(Date.now() - 48 * 3600000).toISOString();
  const { data: sentRows } = await db.from("video_proposals").select("id,hook,hook_family,youtube_at").not("youtube_at", "is", null).gte("youtube_at", since).order("youtube_at", { ascending: false });
  const sent = (sentRows || []) as YtProposal[];
  const sentToday = sent.filter(p => parisDay(new Date(p.youtube_at!)) === today).length;
  if (sentToday >= PER_DAY) return NextResponse.json({ ok: true, step: "quota_jour", sentToday });

  const { data, error } = await db.from("video_proposals").select("*").eq("status", "rendered").is("youtube_at", null)
    .gte("day", parisDay(new Date(Date.now() - 14 * 86400000))).order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  const pool = ((data || []) as YtProposal[]).filter(p => publishable(p) && (p.duration || 0) <= 59 && (p.youtube_tries || 0) < MAX_TRIES);
  if (!pool.length) return NextResponse.json({ ok: true, step: "rien_a_envoyer" });
  const last = sent[0];
  const score = (p: YtProposal) => (p.tiktok_pick ? 5 : 0) + (p.published ? 3 : 0) + (familyOf(p.hook_family)?.debate ? 2 : 0) + (p.voice === "tts" ? 1 : 0)
    - (last && ((p.hook_family && p.hook_family === last.hook_family) || sameOpening(p.hook, last.hook || "")) ? 10 : 0);
  const next = pool.sort((a, b) => score(b) - score(a) || b.created_at.localeCompare(a.created_at))[0];
  const title = `${next.hook.replace(/#\S+/g, "").trim()} #Shorts`;
  const tags = next.hashtags.map(h => h.replace(/^#/, ""));
  const description = `${next.caption.trim()}\n\nPrix livré et réservation sans acompte : https://www.easydrive-auto.fr\n\n${[...next.hashtags, "#Shorts"].join(" ")}`;
  if (dry) return NextResponse.json({ ok: true, step: "dry", would_send: { id: next.id, title, duration: next.duration }, candidates: pool.length, sentToday });

  try {
    const conn2 = await youtubeToken(db);
    const { data: file, error: dlErr } = await db.storage.from(BUCKET).download(next.render_path!);
    if (!file) throw new Error("Vidéo introuvable : " + (dlErr?.message || next.render_path));
    const r = await uploadShort(conn2.access_token, Buffer.from(await file.arrayBuffer()), { title, description, tags: [...tags, "voiture sans permis", "Shorts"] });
    await db.from("video_proposals").update({ youtube_at: new Date().toISOString(), youtube_video_id: r.id, youtube_error: null }).eq("id", next.id);
    console.info("[youtube] Short envoyé", next.id, r.id, r.privacy);
    return NextResponse.json({ ok: true, step: "envoye", id: next.id, youtubeId: r.id, privacy: r.privacy, note: r.privacy === "private" ? "Vidéo privée : projet Google pas encore validé (audit de l'API YouTube)" : null });
  } catch (e) {
    const msg = (e as Error).message.slice(0, 480);
    console.error("[youtube] échec", next.id, msg);
    await db.from("video_proposals").update({ youtube_error: `${new Date().toISOString()} ${msg}`, youtube_tries: (next.youtube_tries || 0) + 1 }).eq("id", next.id);
    return NextResponse.json({ ok: false, step: "echec", id: next.id, error: msg }, { status: 502 });
  }
}
