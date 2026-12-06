import { NextResponse } from "next/server";
import OpenAI from "openai";
import { authorizeSection, logSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import {
  ANGLES, BUFFER, DAILY_MAX, DAILY_TARGET, MAX_PER_DAY, TIKTOK_PER_DAY, freshReady, getProposal, listDays, listProposals, listTikTokPicks, parisDay, pickForTikTok, planDay, publishable, redoProposal, regenNext, renderNext, renderProposal,
  saveProposal, tiktokCaption, usable, type Proposal,
} from "../../../../lib/fabrique";
import { BUCKET } from "../../../../lib/studio-video";
import { listItems } from "../../../../lib/video-library";
import { keepTikTokAlive } from "../../../../lib/tiktok-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Body = Record<string, unknown>;
type Db = ReturnType<typeof crmDatabase>;
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const dayOf = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : parisDay();
const ai = () => { const k = process.env.OPENAI_API_KEY; return k ? new OpenAI({ apiKey: k }) : null; };

async function withUrls(db: Db, ps: Proposal[]) {
  return Promise.all(ps.map(async p => {
    if (!p.render_path) return { ...p, url: null, downloadUrl: null };
    const name = `neodrive-${p.day}-${p.angle}-${p.id.slice(-4)}.mp4`;
    const [a, b] = await Promise.all([
      db.storage.from(BUCKET).createSignedUrl(p.render_path, 60 * 60 * 12),
      db.storage.from(BUCKET).createSignedUrl(p.render_path, 60 * 60 * 12, { download: name }),
    ]);
    return { ...p, url: a.data?.signedUrl || null, downloadUrl: b.data?.signedUrl || null };
  }));
}

/** Fabrique TikTok (section « contenu ») : propositions du jour, rendus un par un, « refaire », « publiée ». */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Body;
  const acc = await authorizeSection(req, b.passcode, "contenu");
  if (!acc) return fail("Code incorrect", 401);
  const db = crmDatabase(); const action = String(b.action || ""); const day = dayOf(b.day);
  try {
    if (action === "list") {
      const [ps, days, lib] = await Promise.all([listProposals(db, day), listDays(db), listItems(db, { limit: 400 })]);
      return NextResponse.json({
        ok: true, day, today: parisDay(), days: Array.from(new Set([parisDay(), ...days])), angles: ANGLES, proposals: await withUrls(db, ps),
        library: { total: lib.length, usable: lib.filter(usable).length, pending: lib.filter(i => i.status === "uploaded" || i.status === "analysing").length, needConsent: lib.filter(i => i.status === "analysed" && i.has_client && !i.consent).length },
      });
    }
    if (action === "tiktok_list") {
      // Page « À publier sur TikTok » : la sélection du jour est complétée si besoin (sans IA), puis les 7 derniers jours.
      await pickForTikTok(db).catch(() => null);
      const picks = await listTikTokPicks(db, 7);
      const today = parisDay();
      return NextResponse.json({ ok: true, today, perDay: TIKTOK_PER_DAY, picks: (await withUrls(db, picks)).map(p => ({ ...p, tiktok: tiktokCaption(p) })), waiting: picks.filter(p => p.day === today).length < 3 });
    }
    const client = ai(); if (!client) return fail("Clé IA absente", 503);
    if (action === "plan") {
      const r = await planDay(db, client, day, Math.min(12, Math.max(1, Number(b.count) || 10)));
      await logSection(acc, "fabrique_plan", { day, created: r.created });
      return NextResponse.json({ ok: true, created: r.created, rejected: r.rejected, proposals: await withUrls(db, r.proposals) });
    }
    if (action === "more") {
      // « Générer plus » (téléphone) : 4 nouvelles propositions à partir de toute la bibliothèque, puis la page les fabrique une par une.
      const today = parisDay(); const n = (await listProposals(db, today)).length;
      if (n >= MAX_PER_DAY) return fail(`Déjà ${n} propositions aujourd’hui : fabriquez d’abord celles en attente.`);
      const r = await planDay(db, client, today, Math.min(MAX_PER_DAY, n + Math.min(8, Math.max(2, Number(b.count) || 4))));
      await logSection(acc, "fabrique_more", { created: r.created });
      return NextResponse.json({ ok: true, day: today, created: r.created, rejected: r.rejected, proposals: await withUrls(db, r.proposals) });
    }
    if (action === "render_next") {
      const r = await renderNext(db, client, day);
      return NextResponse.json({ ok: true, remaining: r.remaining, proposal: r.rendered ? (await withUrls(db, [r.rendered]))[0] : null });
    }
    const id = String(b.id || "");
    if (!/^[a-z0-9]{6,30}$/.test(id)) return fail("Proposition manquante");
    const p = await getProposal(db, id, day);
    if (!p) return fail("Proposition introuvable", 404);
    if (action === "render") {
      await saveProposal(db, { ...p, status: "rendering", attempts: (p.attempts || 0) + 1 });
      try { const r = await renderProposal(db, client, p); return NextResponse.json({ ok: true, proposal: (await withUrls(db, [r]))[0] }); }
      catch (e) { const m = (e as Error).message.slice(0, 300); await saveProposal(db, { ...p, status: "error", error: m }); return fail("Rendu impossible : " + m, 500); }
    }
    if (action === "redo") {
      const feedback = String(b.feedback || "").trim().slice(0, 600);
      if (feedback.length < 3) return fail("Écrivez ce qu’il faut changer.");
      const n = await redoProposal(db, client, p, feedback);
      await logSection(acc, "fabrique_redo", { id });
      return NextResponse.json({ ok: true, proposal: (await withUrls(db, [n]))[0] });
    }
    if (action === "tiktok") {
      // Brouillon TikTok : la vidéo arrive dans la boîte de réception TikTok, le fondateur colle la légende et publie lui-même.
      if (p.status !== "rendered") return fail("La vidéo n’est pas encore fabriquée.");
      const secret = process.env.CRON_SECRET; if (!secret) return fail("Configuration manquante", 503);
      const r = await fetch(`${new URL(req.url).origin}/api/tiktok/publish-reel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: secret, proposalId: p.id, day: p.day, draft: true }), cache: "no-store" });
      const j = await r.json().catch(() => ({})) as { ok?: boolean; error?: string; note?: string };
      await logSection(acc, "fabrique_tiktok_draft", { id, ok: !!j.ok });
      if (!j.ok) return fail(j.error || "Envoi TikTok impossible", 502);
      return NextResponse.json({ ok: true, note: j.note || "Envoyée dans vos brouillons TikTok." });
    }
    if (action === "pick") {
      // Ajouter / retirer une vidéo de la liste « À publier sur TikTok » (elle alimente aussi Facebook et Instagram).
      if (b.pick === true && !publishable(p)) return fail("Cette vidéo ne respecte pas les règles de publication (durée, prix, mots interdits, financement).");
      const rank = b.pick === true ? (await listProposals(db, p.day)).filter(x => x.tiktok_pick).length + 1 : null;
      const n = await saveProposal(db, { ...p, tiktok_pick: b.pick === true, tiktok_rank: rank });
      await logSection(acc, "fabrique_tiktok_pick", { id, pick: b.pick === true });
      return NextResponse.json({ ok: true, proposal: (await withUrls(db, [n]))[0] });
    }
    if (action === "update") {
      const n = await saveProposal(db, { ...p, published: b.published === true });
      return NextResponse.json({ ok: true, proposal: (await withUrls(db, [n]))[0] });
    }
    return fail("Action inconnue");
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[fabrique]", action, msg.slice(0, 400));
    return fail(/timed out|killed|SIGTERM/i.test(msg) ? "Le rendu a pris trop de temps : réessayez." : "Erreur : " + msg.slice(0, 250), 500);
  }
}

/** Lancement ponctuel par jeton à usage unique (admin_once_tokens, purpose « fabrique ») : même travail que la tâche planifiée. */
async function onceOk(db: Db, token: string | null) {
  if (!token || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "fabrique").is("used_at", null).gt("expires_at", new Date().toISOString()).select("token");
  return !!data?.length;
}

/** Tâche planifiée (Vercel Cron) tôt le matin : prépare les propositions du jour, puis rend une vidéo par appel.
 * Rien n'est publié sur TikTok ici : le fondateur télécharge la vidéo ou l'envoie en brouillon depuis la Fabrique. */
export async function GET(req: Request) {
  const db = crmDatabase(); const day = parisDay();
  if (!(await onceOk(db, new URL(req.url).searchParams.get("once")))) {
    const acc = await authorizeSection(req, null, "contenu");
    if (!acc) return fail("Non autorisé", 401);
  }
  const client = ai(); if (!client) return fail("Clé IA absente", 503);
  // Connexion TikTok entretenue à chaque passage (jeton d'accès valable 24 h) : l'envoi en boîte de réception ne tombe plus sur un jeton expiré.
  const tiktok = await keepTikTokAlive(db).catch(e => ({ ok: false, error: (e as Error).message }));
  if (!tiktok.ok) console.error("[fabrique] connexion TikTok", "error" in tiktok ? tiktok.error : "");
  const t0 = Date.now(); const steps: Record<string, unknown>[] = [];
  try {
    // Production continue, une étape après l'autre tant qu'il reste du temps (environ 3 minutes sur 5) :
    // 1) propositions du jour si aucune ; 2) réécritures en attente ; 3) rendus ; 4) nouvelles propositions si la réserve
    // de vidéos fraîches est sous BUFFER ou si le jour n'a pas encore DAILY_TARGET vidéos.
    for (let round = 0; round < 6 && Date.now() - t0 < 110000; round++) {
      const ps = await listProposals(db, day);
      if (!ps.length) { const r = await planDay(db, client, day); steps.push({ step: "plan", created: r.created, rejected: r.rejected.slice(0, 6) }); continue; }
      if (Date.now() - t0 < 60000) {
        const regen: { id: string; hook: string }[] = []; const regenErr: string[] = [];
        while (Date.now() - t0 < 90000 && regen.length + regenErr.length < 2) {
          try { const g = await regenNext(db, client); if (!g) break; regen.push({ id: g.id, hook: g.hook }); }
          catch (e) { regenErr.push((e as Error).message.slice(0, 200)); }
        }
        if (regen.length || regenErr.length) { steps.push({ step: "regen", regen, errors: regenErr }); continue; }
      }
      const todayDrafts = ps.filter(p => p.status === "draft" || p.status === "rendering").length;
      const ready = (await freshReady(db)).length;
      const todayOk = ps.filter(p => p.status !== "error").length;
      // Pas assez de vidéos en attente de rendu pour tenir la cadence : on en propose d'autres (2 à 4 par série).
      if (todayDrafts < 2 && ps.length < MAX_PER_DAY && (todayOk < DAILY_TARGET || (ready < BUFFER && todayOk < DAILY_MAX))) {
        const more = await planDay(db, client, day, ps.length + 4);
        steps.push({ step: "plan_more", ready, created: more.created, rejected: more.rejected.slice(0, 6) });
        if (more.created) continue;
      }
      // Un rendu dure 1 à 3 minutes (limite de la fonction : 5 minutes) : on n'en commence pas un après 1 min 50.
      if (Date.now() - t0 > 110000) break;
      try {
        const r = await renderNext(db, client, day);
        if (!r.rendered) { const pk = await pickForTikTok(db, day); steps.push({ step: "pick", picked: pk.picked.length, added: pk.added, ready }); break; }
        steps.push({ step: "render", rendered: r.rendered.id, remaining: r.remaining });
      } catch (e) { steps.push({ step: "render_error", error: (e as Error).message.slice(0, 300) }); }
    }
    await pickForTikTok(db, day).catch(() => null);
    return NextResponse.json({ ok: true, steps, tiktok, ms: Date.now() - t0 });
  } catch (e) { return fail("Erreur : " + (e as Error).message.slice(0, 250), 500); }
}
