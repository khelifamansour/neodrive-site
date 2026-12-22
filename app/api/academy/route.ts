import { NextResponse } from "next/server";
import { authorizeSection, logSection } from "../../../lib/access";
import { crmDatabase } from "../../../lib/crm-agent";
import { MODULES, PASS_MARK, parseTrack, trackFor, trackModules, type Track } from "../../../lib/academy";
import { REVIEW_PRIORITY, REVIEW_SESSION, baseQuestionId, findQuestion, isUnlocked, nextReview, pickVariant, questionId } from "../../../lib/academy-exercises";

/**
 * NeoDrive Academy — progression et correction des QCM.
 * POST { passcode?, action, ... } — actions : me, read, submit, module_feedback, reviews, review_submit, admin (fondateur).
 * Quatre parcours : « closer », « pros », « support » et « logistique », choisis par team_members.role du membre (le fondateur choisit l'aperçu avec `track`).
 * Parcours verrouillé pour les membres : un module s'ouvre quand le précédent est validé (le fondateur voit tout).
 * Révisions espacées : table academy_review (supabase/sql/2026-12-07-academy-revisions-ia.sql). Une question qui a des variantes
 * est posée sous une formulation différente à chaque révision (identifiant « module#n~v ») ; le suivi reste sur « module#n ».
 * Membre : cookie d'équipe + section « academy ». Fondateur : code principal (aperçu, rien n'est enregistré pour lui).
 */
export const dynamic = "force-dynamic";

const TABLE = "academy_progress";
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
type Row = { member_id: number; module_key: string; best_score: number; last_score: number | null; attempts: number; read_at: string | null; passed_at: string | null; updated_at: string };
type Review = { member_id: number; question_id: string; module_key: string; box: number; due_at: string; last_at: string | null; right_count: number; wrong_count: number };
type Db = ReturnType<typeof crmDatabase>;

/** Ajoute à la file de révision les questions des modules validés qui n'y sont pas encore (première échéance : demain). */
async function seedReviews(db: Db, memberId: number, passedKeys: string[]) {
  if (!passedKeys.length) return;
  const { data } = await db.from("academy_review").select("question_id").eq("member_id", memberId);
  const have = new Set((data || []).map(r => r.question_id as string));
  const due = new Date(Date.now() + 86400e3).toISOString();
  const rows = passedKeys.flatMap(k => (MODULES.find(m => m.key === k)?.quiz || []).map((_, i) => questionId(k, i)).filter(id => !have.has(id)).map(id => ({ member_id: memberId, question_id: id, module_key: id.split("#")[0], box: 0, due_at: due })));
  if (rows.length) await db.from("academy_review").upsert(rows, { onConflict: "member_id,question_id", ignoreDuplicates: true });
}
const priority = (key: string) => { const i = REVIEW_PRIORITY.indexOf(key); return i < 0 ? REVIEW_PRIORITY.length : i; };

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const who = await authorizeSection(req, b.passcode, "academy");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
  const memberId = who.who === "member" ? who.member.id : null;
  /** Parcours : le rôle du membre décide ; le fondateur choisit son aperçu. */
  const track: Track = who.who === "member" ? trackFor(who.member.role) : parseTrack(b.track);
  const mods = trackModules(track);

  if (b.action === "me") {
    let progress: Row[] = []; let reviewsDue = 0;
    if (memberId != null) {
      const { data, error } = await db.from(TABLE).select("*").eq("member_id", memberId);
      if (error) return fail(error.message, 500);
      progress = (data || []) as Row[];
      await seedReviews(db, memberId, progress.filter(p => p.passed_at).map(p => p.module_key)).catch(() => null);
      const { count } = await db.from("academy_review").select("question_id", { count: "exact", head: true }).eq("member_id", memberId).lte("due_at", new Date().toISOString());
      reviewsDue = count || 0;
    }
    return NextResponse.json({ ok: true, me: { who: who.who, name: who.name, track }, progress, reviewsDue });
  }

  /** Seuls les modules du parcours de la personne sont ouverts (lecture et QCM). */
  const mod = mods.find(m => m.key === b.module);
  /** Parcours verrouillé (membres seulement) : le module précédent du parcours doit être validé. */
  const locked = async () => {
    if (memberId == null || !mod) return false;
    const i = mods.indexOf(mod); if (i <= 0) return false;
    const { data } = await db.from(TABLE).select("module_key,passed_at").eq("member_id", memberId).in("module_key", [mod.key, mods[i - 1].key]);
    const passed = new Set((data || []).filter(r => r.passed_at).map(r => r.module_key as string));
    return !isUnlocked(mods, i, k => passed.has(k));
  };

  if (b.action === "reviews") {
    if (memberId == null) {
      // Aperçu fondateur : un tirage au hasard dans les modules prioritaires, rien n'est enregistré.
      const pool = mods.filter(m => priority(m.key) < 4).flatMap(m => m.quiz.map((_, i) => questionId(m.key, i)));
      return NextResponse.json({ ok: true, ids: pool.sort(() => Math.random() - .5).slice(0, REVIEW_SESSION).map(id => pickVariant(id, Math.floor(Math.random() * 3))) });
    }
    const { data, error } = await db.from("academy_review").select("*").eq("member_id", memberId).lte("due_at", new Date().toISOString()).limit(500);
    if (error) return fail(error.message, 500);
    const inTrack = new Set(mods.map(m => m.key));
    const rows = ((data || []) as Review[]).filter(r => inTrack.has(r.module_key) && findQuestion(r.question_id));
    rows.sort((a, c) => a.box - c.box || priority(a.module_key) - priority(c.module_key) || a.due_at.localeCompare(c.due_at));
    return NextResponse.json({ ok: true, ids: rows.slice(0, REVIEW_SESSION).map(r => pickVariant(r.question_id, r.right_count + r.wrong_count)) });
  }

  if (b.action === "review_submit") {
    const asked = Array.isArray(b.ids) ? b.ids.map(String).slice(0, REVIEW_SESSION) : [];
    /** Suivi sur l'identifiant de base (sans « ~v ») ; la correction se fait sur la formulation posée. */
    const ids = asked.map(baseQuestionId);
    const answers = Array.isArray(b.answers) ? b.answers : [];
    if (!ids.length || answers.length !== ids.length) return fail("Répondez à toutes les questions.");
    if (new Set(ids).size !== ids.length) return fail("Question en double : rechargez la page.");
    const found = asked.map(id => findQuestion(id));
    if (found.some(f => !f)) return fail("Question inconnue : rechargez la page.");
    const results = found.map((f, i) => ({ chosen: Number(answers[i]), correct: f!.q.answer, ok: Number(answers[i]) === f!.q.answer }));
    const good = results.filter(r => r.ok).length;
    const score = Math.round((good / ids.length) * 100);
    if (memberId != null) {
      const { data } = await db.from("academy_review").select("*").eq("member_id", memberId).in("question_id", ids);
      const cur = Object.fromEntries(((data || []) as Review[]).map(r => [r.question_id, r]));
      const now = new Date().toISOString();
      const rows = ids.map((id, i) => {
        const c = cur[id]; const n = nextReview(c?.box || 0, results[i].ok);
        return { member_id: memberId, question_id: id, module_key: id.split("#")[0], box: n.box, due_at: n.due, last_at: now, right_count: (c?.right_count || 0) + (results[i].ok ? 1 : 0), wrong_count: (c?.wrong_count || 0) + (results[i].ok ? 0 : 1) };
      });
      const { error } = await db.from("academy_review").upsert(rows, { onConflict: "member_id,question_id" });
      if (error) return fail(error.message, 500);
      await logSection(who, "academy_revision", { score, good, total: ids.length });
    }
    return NextResponse.json({ ok: true, score, good, total: ids.length, results });
  }

  if (b.action === "read") {
    if (!mod) return fail("Module inconnu");
    if (await locked()) return fail("Ce module s’ouvrira quand vous aurez validé le précédent.", 403);
    if (memberId == null) return NextResponse.json({ ok: true });
    const now = new Date().toISOString();
    const { data: cur } = await db.from(TABLE).select("read_at").eq("member_id", memberId).eq("module_key", mod.key).maybeSingle();
    if (!cur) await db.from(TABLE).insert({ member_id: memberId, module_key: mod.key, read_at: now, updated_at: now });
    else if (!cur.read_at) await db.from(TABLE).update({ read_at: now, updated_at: now }).eq("member_id", memberId).eq("module_key", mod.key);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "submit") {
    if (!mod) return fail("Module inconnu");
    if (await locked()) return fail("Ce module s’ouvrira quand vous aurez validé le précédent.", 403);
    const answers = Array.isArray(b.answers) ? b.answers : [];
    if (answers.length !== mod.quiz.length) return fail("Répondez à toutes les questions.");
    const results = mod.quiz.map((q, i) => ({ chosen: Number(answers[i]), correct: q.answer, ok: Number(answers[i]) === q.answer }));
    const good = results.filter(r => r.ok).length;
    const score = Math.round((good / mod.quiz.length) * 100);
    const passed = score >= PASS_MARK;
    let best = score; let attempts = 1; let firstPass = passed;
    if (memberId != null) {
      const now = new Date().toISOString();
      const { data: cur } = await db.from(TABLE).select("*").eq("member_id", memberId).eq("module_key", mod.key).maybeSingle();
      const c = cur as Row | null;
      best = Math.max(score, c?.best_score || 0); attempts = (c?.attempts || 0) + 1; firstPass = passed && !c?.passed_at;
      const row = { member_id: memberId, module_key: mod.key, best_score: best, last_score: score, attempts, read_at: c?.read_at || now, passed_at: c?.passed_at || (passed ? now : null), updated_at: now };
      const { error } = await db.from(TABLE).upsert(row, { onConflict: "member_id,module_key" });
      if (error) return fail(error.message, 500);
      if (firstPass) await seedReviews(db, memberId, [mod.key]).catch(() => null);
      await logSection(who, firstPass ? "academy_module_passed" : "academy_quiz", { module: mod.key, title: mod.title, score, good, total: mod.quiz.length, attempt: attempts });
    }
    return NextResponse.json({ ok: true, score, good, total: mod.quiz.length, passed, best, attempts, firstPass, results });
  }

  /* Exercice guidé terminé (extraits de l'outil, lib/academy-practice.ts) : simple trace d'activité, visible dans le suivi du fondateur. */
  if (b.action === "practice_done") {
    const key = String(b.practice || "").slice(0, 60);
    if (memberId != null && /^[a-z0-9-]+$/.test(key)) await logSection(who, "academy_practice", { practice: key, errors: Math.max(0, Math.min(99, Number(b.errors) || 0)) });
    return NextResponse.json({ ok: true });
  }

  /* Retour du membre à la fin d'un module (ce qui n'est pas clair, un bug, une idée) : rangé dans les retours de l'équipe, lus et analysés pour le fondateur. */
  if (b.action === "module_feedback") {
    if (!mod) return fail("Module inconnu");
    const txt = (v: unknown) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, 1200);
    const learned = ["Oui, beaucoup", "Un peu", "Rien de nouveau"].includes(String(b.learned)) ? String(b.learned) : "";
    const parts = [["A appris quelque chose", learned], ["Ce que j'en retiens", txt(b.kept)], ["Pas clair", txt(b.unclear)], ["Bug ou blocage", txt(b.bug)], ["Idée d'amélioration", txt(b.idea)]].filter(x => x[1].length >= 3);
    if (!parts.length) return fail("Écrivez au moins quelques mots dans une des cases.");
    if (memberId == null) return NextResponse.json({ ok: true, preview: true });
    const body = `🎓 Retour sur le module « ${mod.title} »\n${parts.map(x => `${x[0]} : ${x[1]}`).join("\n")}`.slice(0, 3000);
    const { error } = await db.from("team_feedback").insert({ member_id: memberId, category: "plateforme", body });
    if (error) return fail(error.message, 500);
    await logSection(who, "academy_feedback", { module: mod.key, title: mod.title });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "admin") {
    if (who.who !== "owner") return fail("Réservé au fondateur", 403);
    const [{ data: members, error: e1 }, { data: rows, error: e2 }, { data: ai }, { data: reviews }] = await Promise.all([
      db.from("team_members").select("id,name,role,active,revoked_at,sections").order("name"),
      db.from(TABLE).select("*"),
      db.from("academy_ai").select("member_id,kind,scenario,score,created_at").order("created_at", { ascending: false }).limit(2000),
      db.from("academy_review").select("member_id,box,due_at,right_count,wrong_count").limit(20000),
    ]);
    if (e1 || e2) return fail((e1 || e2)!.message, 500);
    const list = (members || []).filter(m => Array.isArray(m.sections) && m.sections.includes("academy")).map(m => ({
      id: m.id, name: m.name, role: m.role, track: trackFor(m.role), active: m.active && !m.revoked_at,
      progress: ((rows || []) as Row[]).filter(r => r.member_id === m.id),
      ai: (ai || []).filter(a => a.member_id === m.id).slice(0, 10),
      review: (() => {
        const mine = ((reviews || []) as Review[]).filter(r => r.member_id === m.id);
        const right = mine.reduce((n, r) => n + r.right_count, 0), wrong = mine.reduce((n, r) => n + r.wrong_count, 0);
        return { total: mine.length, due: mine.filter(r => r.due_at <= new Date().toISOString()).length, mastered: mine.filter(r => r.box >= 3).length, rate: right + wrong ? Math.round(right / (right + wrong) * 100) : null };
      })(),
    }));
    return NextResponse.json({ ok: true, members: list });
  }

  return fail("Action inconnue");
}
