import { scrubResponse } from "../../../../lib/team-reserved";
import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { TEAM_COOKIE, logActivity, teamSession } from "../../../../lib/team";
import { TEAM_BUCKET } from "../../../../lib/team-pay-server";
import { parisDate } from "../../../../lib/team-day";
import { trainingPlan, type TrainingPlan } from "../../../../lib/team-training";

/**
 * Espace équipe : « 📌 Réclamations et suivis » (colis perdu, remboursement, litige…).
 * Chaque affaire est confiée à un membre qui note un suivi par jour ; images et commentaires sont datés et signés.
 * POST { action, ... } — membre : cookie d'équipe (ses affaires). Fondateur : { passcode, ... } (toutes).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Db = ReturnType<typeof crmDatabase>;
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUVERTS = ["en_cours", "attente"];
const EXT = ["jpg", "jpeg", "png", "webp", "heic", "pdf"];
const STATUTS: Record<string, string> = { en_cours: "Affaire en cours", attente: "Attente de remboursement", termine: "Affaire terminée", abandonne: "Affaire abandonnée" };

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const deny = () => { const r = NextResponse.json({ ok: false, error: "Session expirée : reconnectez-vous.", logout: true }, { status: 401 }); r.cookies.set(TEAM_COOKIE, "", { path: "/", maxAge: 0 }); return r; };
const clean = (v: unknown, n = 2000) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const isDay = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));

/** Qui agit : le fondateur (member = null) ou un membre connecté. */
type Who = { member: number | null; owner: number | null; name: string; readOnly: boolean };

async function list(db: Db, who: Who) {
  let q = db.from("team_suivis").select("*").order("created_at", { ascending: false }).limit(200);
  if (who.owner !== null) q = q.eq("member_id", who.owner);
  const [{ data: rows, error }, { data: team }] = await Promise.all([q, db.from("team_members").select("id,name,active,is_test,view_as,sections")]);
  if (error) throw new Error(error.message);
  const ids = (rows || []).map(r => r.id);
  const { data: ev, error: e2 } = ids.length ? await db.from("team_suivi_events").select("*").in("suivi_id", ids).order("id", { ascending: false }).limit(2000) : { data: [] as Row[], error: null };
  if (e2) throw new Error(e2.message);
  // Liens d'images de courte durée, un appel par dossier de stockage.
  const urls = new Map<string, string>();
  const byBucket = new Map<string, string[]>();
  for (const e of (ev || []) as Row[]) if (e.file_path) byBucket.set(e.file_bucket, [...(byBucket.get(e.file_bucket) || []), e.file_path]);
  for (const [bucket, paths] of byBucket) {
    const { data } = await db.storage.from(bucket).createSignedUrls(paths, 3600);
    for (const x of data || []) if (x.path && x.signedUrl) urls.set(`${bucket}/${x.path}`, x.signedUrl);
  }
  const names = new Map((team || []).map(m => [Number(m.id), String(m.name)]));
  const today = parisDate();
  const cases = (rows || []).map(r => {
    const mine = ((ev || []) as Row[]).filter(e => e.suivi_id === r.id);
    return {
      id: r.id, title: r.title, details: r.details || "", status: r.status, next_on: r.next_on, due_at: r.due_at || null, member: names.get(Number(r.member_id)) || "",
      done_today: mine.some(e => e.kind !== "creation" && Number(e.member_id) === Number(r.member_id) && parisDate(new Date(e.created_at)) === today),
      history: mine.map(e => ({ id: e.id, at: e.created_at, by: e.author, kind: e.kind, text: e.body || "", file: e.file_path ? { name: e.file_name || "image", url: urls.get(`${e.file_bucket}/${e.file_path}`) || null } : null })),
    };
  }).sort((a, b) => Number(!OUVERTS.includes(a.status)) - Number(!OUVERTS.includes(b.status))
    // File de travail : l'échéance la plus proche d'abord.
    || (a.due_at ? Date.parse(a.due_at) : Infinity) - (b.due_at ? Date.parse(b.due_at) : Infinity));
  const members = who.member === null ? (team || []).filter(m => m.active && !m.is_test && !m.view_as && (m.sections || []).includes("crm")).map(m => ({ id: m.id, name: m.name })) : [];
  // Formation : la prochaine échéance de la personne connectée.
  let training: TrainingPlan | null = null;
  if (who.owner !== null) {
    const { data: m } = await db.from("team_members").select("id,role,start_date,sections").eq("id", who.owner).maybeSingle();
    if (m && (m.sections || []).includes("academy")) training = await trainingPlan(db, { id: Number(m.id), role: String(m.role || ""), start: m.start_date }).catch(() => null);
  }
  return { ok: true, cases, members, training, read_only: who.readOnly };
}

export async function POST(req: Request) {
  return scrubResponse(await handle(req), crmDatabase());
}

async function handle(req: Request): Promise<Response> {
  const b = await req.json().catch(() => ({})) as Row;
  const db = crmDatabase();
  try {
    let who: Who;
    if (typeof b.passcode === "string" && b.passcode) {
      await applyStoredSecrets();
      if (!isAuthorized(req, b.passcode)) return fail("Code fondateur incorrect.", 401);
      who = { member: null, owner: null, name: "Mansour", readOnly: false };
    } else {
      const ctx = await teamSession(req); if (!ctx) return deny();
      const view = (ctx.member as { view_as?: number | null }).view_as || null;
      who = { member: ctx.member.id, owner: view || ctx.member.id, name: ctx.member.name.split(/\s+/)[0], readOnly: Boolean(view) };
    }

    if (b.action === "list") return NextResponse.json(await list(db, who));
    if (who.readOnly) return fail("Compte de test : lecture seule.", 403);

    const event = async (suivi_id: number, kind: string, body: string | null, file?: { bucket: string; path: string; name: string }) => {
      const { error } = await db.from("team_suivi_events").insert({ suivi_id, member_id: who.member, author: who.name, kind, body, file_bucket: file?.bucket || null, file_path: file?.path || null, file_name: file?.name || null });
      if (error) throw new Error(error.message);
      await db.from("team_suivis").update({ updated_at: new Date().toISOString() }).eq("id", suivi_id);
      if (who.member) await logActivity(who.member, "affaire_suivi", null, { suivi_id, kind });
    };

    if (b.action === "create") {
      const title = clean(b.title, 160); const details = clean(b.details, 4000);
      if (title.length < 5) return fail("Donnez un titre (5 caractères au moins).");
      const member_id = who.member ?? Number(b.member_id);
      if (!member_id) return fail("Choisissez la personne chargée du suivi.");
      const due = b.due_at ? new Date(String(b.due_at)) : null;
      if (due && Number.isNaN(due.getTime())) return fail("Échéance invalide.");
      const { data, error } = await db.from("team_suivis").insert({ member_id, title, details: details || null, due_at: due?.toISOString() || null }).select("id").single();
      if (error) throw new Error(error.message);
      await event(data.id, "creation", "Affaire ouverte");
      return NextResponse.json({ ok: true, id: data.id });
    }

    const id = Number(b.id);
    let q = db.from("team_suivis").select("*").eq("id", id || 0);
    if (who.owner !== null) q = q.eq("member_id", who.owner);
    const { data: row } = await q.maybeSingle();
    if (!row) return fail("Affaire introuvable.", 404);

    if (b.action === "comment") {
      const text = clean(b.text);
      if (text.length < 3) return fail("Écrivez ce que vous avez fait aujourd'hui.");
      if (b.next_on && !isDay(b.next_on)) return fail("Date invalide.");
      await event(id, "commentaire", text);
      if (b.next_on) await db.from("team_suivis").update({ next_on: b.next_on }).eq("id", id);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "upload_url") {
      const ext = String(b.ext || "").toLowerCase();
      if (!EXT.includes(ext)) return fail("Format accepté : photo (JPG, PNG) ou PDF.");
      const { data, error } = await db.storage.from(TEAM_BUCKET).createSignedUploadUrl(`suivis/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`);
      if (error || !data) return fail("Stockage indisponible, réessayez dans un instant.", 502);
      return NextResponse.json({ ok: true, bucket: TEAM_BUCKET, path: data.path, token: data.token });
    }
    if (b.action === "upload_done") {
      const path = clean(b.path, 300);
      if (!path.startsWith(`suivis/${id}/`) || path.includes("..")) return fail("Pièce invalide.");
      await event(id, "image", clean(b.text) || null, { bucket: TEAM_BUCKET, path, name: clean(b.filename, 160) || "image" });
      return NextResponse.json({ ok: true });
    }
    if (b.action === "status") {
      const status = String(b.status); const text = clean(b.text);
      if (!STATUTS[status]) return fail("Statut inconnu.");
      if (!OUVERTS.includes(status) && text.length < 3) return fail("Écrivez le résultat (ex. remboursé le 12/01, montant).");
      const { error } = await db.from("team_suivis").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      await event(id, "statut", text ? `${STATUTS[status]} : ${text}` : STATUTS[status]);
      return NextResponse.json({ ok: true });
    }
    return fail("Action inconnue.");
  } catch (e) {
    console.error("affaires", e);
    return fail("Erreur technique, réessayez dans un instant.", 500);
  }
}
