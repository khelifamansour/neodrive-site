import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/integrations";
import { crmDatabase } from "@/lib/crm-agent";
import { DAILY_CLIENT, DEALER_ANGLE, parisDay, selectDaily, type Proposal } from "@/lib/fabrique";
import { errText } from "@/lib/tiktok-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Vidéos envoyées automatiquement par jour (heure de Paris) dans la boîte de réception TikTok : les 4 vidéos grand public
 * de « Les vidéos du jour » (rangs 1 à 4, dans l'ordre). La vidéo revendeurs (rang 5) part seulement sur Facebook / Instagram. */
const PER_DAY = DAILY_CLIENT;
/** Passages planifiés (heures UTC, vercel.json) : 8 h 05, 12 h 05, 15 h 05, 18 h 05 (9 h 05, 13 h 05, 16 h 05, 19 h 05 à Paris l'hiver). */
const SLOTS_UTC = [8, 12, 15, 18];
/** TikTok limite les envois en attente dans la boîte de réception (5 sur 24 h) : on n'envoie pas au-delà. */
const MAX_PENDING_24H = 5;
const MAX_TRIES = 3;
/** La tâche planifiée appelle l'adresse du déploiement (*.vercel.app), protégée par Vercel : l'envoi passe par le domaine public,
 * sinon publish-reel répond « Protected deployment » (cause des dépôts TikTok jamais arrivés). */
const SITE = "https://www.easydrive-auto.fr";

/** Tâche planifiée (4 passages par jour) : envoie la prochaine vidéo grand public du jour, par rang, dans la boîte de réception TikTok
 * du fondateur (permission video.upload : mode brouillon). Il ouvre TikTok et appuie sur Publier. Si un passage a été manqué
 * (vidéos pas encore prêtes), le suivant rattrape : jusqu'à 2 envois dans le même passage.
 * Jamais deux fois la même vidéo (tiktok_inbox_at), échecs notés dans tiktok_inbox_error (3 essais maximum).
 * ?dry=1 : montre la vidéo qui serait envoyée, sans rien envoyer. */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: "Non autorisé" }, { status: 401 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const db = crmDatabase(); const today = parisDay();

  const since = new Date(Date.now() - 48 * 3600000).toISOString();
  const { data: sentRows, error } = await db.from("video_proposals").select("id,tiktok_inbox_at").not("tiktok_inbox_at", "is", null).gte("tiktok_inbox_at", since);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  const sent = (sentRows || []) as Pick<Proposal, "id" | "tiktok_inbox_at">[];
  let sentToday = sent.filter(p => parisDay(new Date(p.tiktok_inbox_at!)) === today).length;
  let pending24 = sent.filter(p => Date.now() - new Date(p.tiktok_inbox_at!).getTime() < 24 * 3600000).length;
  // Envois attendus à cette heure-ci : un par passage déjà arrivé (un appel manuel hors créneau en envoie au moins un).
  const hour = new Date().getUTCHours();
  const due = Math.min(PER_DAY, Math.max(1, SLOTS_UTC.filter(h => h <= hour).length));
  if (sentToday >= PER_DAY) return NextResponse.json({ ok: true, step: "quota_jour", sentToday });

  // Candidates : la liste du jour (complétée si besoin), rangs 1 à 4, dans l'ordre, jamais envoyées, moins de 3 échecs.
  const daily = await selectDaily(db, today).catch(() => [] as Proposal[]);
  const queue = daily.filter(p => (p.daily_rank || 0) <= DAILY_CLIENT && p.angle !== DEALER_ANGLE && !p.tiktok_inbox_at && (p.tiktok_inbox_tries || 0) < MAX_TRIES)
    .sort((a, b) => (a.daily_rank || 0) - (b.daily_rank || 0));
  if (dry) return NextResponse.json({ ok: true, step: "dry", would_send: queue.slice(0, Math.max(0, due - sentToday)).map(p => ({ id: p.id, rank: p.daily_rank, hook: p.hook })), daily: daily.length, sentToday, pending24, due });
  if (!queue.length) return NextResponse.json({ ok: true, step: "rien_a_envoyer", daily: daily.length, sentToday });

  const secret = process.env.CRON_SECRET!;
  const results: Record<string, unknown>[] = [];
  for (const next of queue) {
    if (sentToday >= due || results.length >= 2) break;
    if (pending24 >= MAX_PENDING_24H) { results.push({ step: "limite_tiktok", pending24 }); break; }
    let j: { ok?: boolean; error?: unknown; note?: string; tiktokStatus?: string } = {};
    try {
      const r = await fetch(`${SITE}/api/tiktok/publish-reel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: secret, proposalId: next.id, day: next.day, draft: true }), cache: "no-store" });
      const raw = await r.text();
      try { j = JSON.parse(raw); } catch { j = { ok: false, error: `Réponse illisible de publish-reel (HTTP ${r.status}) ${raw.slice(0, 160)}` }; }
    } catch (e) { j = { ok: false, error: errText(e) }; }
    if (!j.ok) {
      // Toujours du texte (code, message, log_id TikTok) : jamais « [object Object] ».
      const msg = (j.error ? errText(j.error) : "Envoi TikTok impossible").slice(0, 480);
      console.error("[tiktok-inbox-drop] échec", next.id, msg);
      await db.from("video_proposals").update({ tiktok_inbox_error: `${new Date().toISOString()} ${msg}`, tiktok_inbox_tries: (next.tiktok_inbox_tries || 0) + 1 }).eq("id", next.id);
      results.push({ step: "echec", id: next.id, rank: next.daily_rank, error: msg });
      break;
    }
    // publish-reel marque déjà tiktok_inbox_at ; on le garantit ici aussi.
    await db.from("video_proposals").update({ tiktok_inbox_at: new Date().toISOString(), tiktok_inbox_error: null }).eq("id", next.id).is("tiktok_inbox_at", null);
    console.info("[tiktok-inbox-drop] envoyée", next.id, `rang ${next.daily_rank}`, j.tiktokStatus || "");
    results.push({ step: "envoyee", id: next.id, rank: next.daily_rank, hook: next.hook, note: j.note || null });
    sentToday++; pending24++;
  }
  const failed = results.some(r => r.step === "echec");
  return NextResponse.json({ ok: !failed, sentToday, due, results }, { status: failed ? 502 : 200 });
}
