import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/integrations";
import { crmDatabase } from "@/lib/crm-agent";
import { familyOf, sameOpening } from "@/lib/social-rules";
import { freshReady, parisDay, type Proposal } from "@/lib/fabrique";
import { errText } from "@/lib/tiktok-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Vidéos envoyées automatiquement par jour (heure de Paris) dans la boîte de réception TikTok. */
const PER_DAY = 3;
/** TikTok limite les envois en attente dans la boîte de réception (environ 5 sur 24 h) : on reste en dessous. */
const MAX_PENDING_24H = 4;
const MAX_TRIES = 3;

/** Tâche planifiée (3 passages par jour, heures étalées) : envoie UNE vidéo fraîche de la Fabrique, la mieux classée, dans la
 * boîte de réception TikTok du fondateur (permission video.upload : mode brouillon uniquement). Il ouvre TikTok et appuie sur Publier.
 * Jamais deux fois la même vidéo (tiktok_inbox_at), échecs notés dans tiktok_inbox_error (3 essais maximum).
 * ?dry=1 : montre la vidéo qui serait envoyée, sans rien envoyer. */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: "Non autorisé" }, { status: 401 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const db = crmDatabase(); const today = parisDay();

  const since = new Date(Date.now() - 48 * 3600000).toISOString();
  const { data: sentRows, error } = await db.from("video_proposals").select("id,hook,hook_family,thematique,tiktok_inbox_at").not("tiktok_inbox_at", "is", null).gte("tiktok_inbox_at", since).order("tiktok_inbox_at", { ascending: false });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  const sent = (sentRows || []) as Pick<Proposal, "id" | "hook" | "hook_family" | "thematique" | "tiktok_inbox_at">[];
  const sentToday = sent.filter(p => parisDay(new Date(p.tiktok_inbox_at!)) === today).length;
  const pending24 = sent.filter(p => Date.now() - new Date(p.tiktok_inbox_at!).getTime() < 24 * 3600000).length;
  if (sentToday >= PER_DAY) return NextResponse.json({ ok: true, step: "quota_jour", sentToday });
  if (pending24 >= MAX_PENDING_24H) return NextResponse.json({ ok: true, step: "limite_tiktok", pending24 });

  // Candidates : vidéos fraîches (3 derniers jours) fabriquées, conformes (textes, son), jamais envoyées, moins de 3 échecs.
  const pool = (await freshReady(db)).filter(p => (p.tiktok_inbox_tries || 0) < MAX_TRIES);
  if (!pool.length) return NextResponse.json({ ok: true, step: "rien_a_envoyer" });
  const last = sent[0];
  // Classement : sélection du jour (« À publier sur TikTok », par rang), puis accroches « débat », puis les plus récentes ;
  // pas la même famille, thématique ou ouverture que le dernier envoi.
  const score = (p: Proposal) => (p.tiktok_pick ? 20 - (p.tiktok_rank || 5) : 0) + (p.day === today ? 3 : 0) + (familyOf(p.hook_family)?.debate ? 2 : 0) + (p.thematique ? 1 : 0)
    - (last && ((p.hook_family && p.hook_family === last.hook_family) || (p.thematique && p.thematique === last.thematique) || sameOpening(p.hook, last.hook || "")) ? 10 : 0);
  const next = pool.sort((a, b) => score(b) - score(a) || b.created_at.localeCompare(a.created_at))[0];
  if (dry) return NextResponse.json({ ok: true, step: "dry", would_send: { id: next.id, day: next.day, hook: next.hook, family: next.hook_family, thematique: next.thematique }, candidates: pool.length, sentToday, pending24 });

  const secret = process.env.CRON_SECRET!;
  let j: { ok?: boolean; error?: unknown; note?: string; tiktokStatus?: string } = {};
  try {
    const r = await fetch(`${new URL(req.url).origin}/api/tiktok/publish-reel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: secret, proposalId: next.id, day: next.day, draft: true }), cache: "no-store" });
    const raw = await r.text();
    try { j = JSON.parse(raw); } catch { j = { ok: false, error: `Réponse illisible de publish-reel (HTTP ${r.status}) ${raw.slice(0, 160)}` }; }
  } catch (e) { j = { ok: false, error: errText(e) }; }
  if (!j.ok) {
    // Toujours du texte (code, message, log_id TikTok) : jamais « [object Object] ».
    const msg = (j.error ? errText(j.error) : "Envoi TikTok impossible").slice(0, 480);
    console.error("[tiktok-inbox-drop] échec", next.id, msg);
    await db.from("video_proposals").update({ tiktok_inbox_error: `${new Date().toISOString()} ${msg}`, tiktok_inbox_tries: (next.tiktok_inbox_tries || 0) + 1 }).eq("id", next.id);
    return NextResponse.json({ ok: false, step: "echec", id: next.id, error: msg }, { status: 502 });
  }
  // publish-reel marque déjà tiktok_inbox_at ; on le garantit ici aussi.
  await db.from("video_proposals").update({ tiktok_inbox_at: new Date().toISOString(), tiktok_inbox_error: null }).eq("id", next.id).is("tiktok_inbox_at", null);
  console.info("[tiktok-inbox-drop] envoyée", next.id, j.tiktokStatus || "");
  return NextResponse.json({ ok: true, step: "envoyee", id: next.id, hook: next.hook, note: j.note || null });
}
