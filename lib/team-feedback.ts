/** Retours et suggestions de l'équipe (boîte permanente) et « avis sur l'entreprise » (à 30 jours, puis tous les 3 mois). Serveur uniquement. */
import { crmDatabase } from "./crm-agent";
import { isTestMember } from "./team-report";
import { parisDate } from "./team-day";
import { logActivity } from "./team";

type Db = ReturnType<typeof crmDatabase>;
type M = { id: number; name: string; role: string; is_test?: boolean | null; view_as?: number | null; start_date?: string | null };

export const AVIS_QUESTIONS = [
  { key: "marche", q: "Ce qui marche bien" },
  { key: "freine", q: "Ce qui vous freine" },
  { key: "collegues", q: "L'organisation entre collègues" },
  { key: "outils", q: "Les outils qui manquent" },
  { key: "idee", q: "Une idée pour vendre plus" },
] as const;
export const FEEDBACK_CAT: Record<string, string> = { plateforme: "Plateforme / CRM", entreprise: "Entreprise / organisation", avis_entreprise: "Avis sur l'entreprise" };
/** Fichier joint à une remarque : types acceptés (extension → type) et taille maximale. */
export const FILE_TYPES: Record<string, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", txt: "text/plain" };
export const FILE_MAX = 4 * 1024 * 1024;
const UNLOCK_DAYS = 30; const AVIS_EVERY_DAYS = 90; const REMIND_DAYS = 7;
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);

/** Ancienneté en jours : depuis start_date, sinon depuis la première activité dans l'espace. */
async function seniority(db: Db, m: M) {
  let start = String(m.start_date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    const { data } = await db.from("team_activity").select("at").eq("member_id", m.id).neq("action", "login_failed").order("at", { ascending: true }).limit(1);
    start = data?.[0]?.at ? parisDate(new Date(data[0].at)) : "";
  }
  if (!start) return 0;
  return Math.floor((new Date(`${parisDate()}T12:00:00Z`).getTime() - new Date(`${start}T12:00:00Z`).getTime()) / 86400e3);
}

export async function feedbackStatus(db: Db, m: M) {
  const test = isTestMember(m);
  const days = await seniority(db, m);
  const unlocked = test || days >= UNLOCK_DAYS;
  const [{ data: last }, { data: later }] = await Promise.all([
    db.from("team_feedback").select("created_at").eq("member_id", m.id).eq("category", "avis_entreprise").order("created_at", { ascending: false }).limit(1),
    db.from("team_alerts").select("day").eq("member_id", m.id).eq("kind", "avis_reporte").order("day", { ascending: false }).limit(1),
  ]);
  const lastAvis = last?.[0]?.created_at || null;
  const due = unlocked && (!lastAvis || Date.now() - new Date(lastAvis).getTime() > AVIS_EVERY_DAYS * 86400e3);
  const postponed = later?.[0]?.day ? Date.now() - new Date(`${later[0].day}T12:00:00Z`).getTime() < REMIND_DAYS * 86400e3 : false;
  const { data: mine } = await db.from("team_feedback").select("id,category,body,created_at,read_at,file_name,file_size").eq("member_id", m.id).neq("category", "avis_entreprise").order("created_at", { ascending: false }).limit(10);
  return { categories: unlocked ? ["plateforme", "entreprise"] : ["plateforme"], labels: FEEDBACK_CAT, unlock_in: unlocked ? 0 : UNLOCK_DAYS - days, survey: { due, show: due && !postponed && !test, questions: AVIS_QUESTIONS, last: lastAvis }, mine: mine || [] };
}

/** Actions « fb_* » de /api/equipe. Renvoie { status, body }. */
export async function feedbackAction(db: Db, m: M, b: Record<string, unknown>): Promise<{ status: number; body: Record<string, unknown> }> {
  if (b.action === "fb_status") return { status: 200, body: { ok: true, ...(await feedbackStatus(db, m)) } };
  if (b.action === "fb_send") {
    const st = await feedbackStatus(db, m);
    const category = String(b.category || "plateforme");
    if (!st.categories.includes(category)) return { status: 400, body: { ok: false, error: "Catégorie indisponible pour l'instant." } };
    // Fichier joint facultatif (formulaire multipart, voir app/api/equipe) : texte OU fichier OU les deux.
    const f = b.file as { name?: string; type?: string; size?: number; b64?: string } | undefined;
    if (f && (f as { tooBig?: boolean }).tooBig) return { status: 413, body: { ok: false, error: "Fichier trop lourd : 4 Mo au maximum." } };
    let file: { file_name: string; file_type: string; file_b64: string; file_size: number } | null = null;
    if (f && f.b64) {
      const name = String(f.name || "fichier").replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(0, 120);
      const ext = (name.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
      if (!FILE_TYPES[ext]) return { status: 400, body: { ok: false, error: "Fichier refusé : PDF, Word (.docx), image (jpg, png) ou texte (.txt) seulement." } };
      const size = Math.round(String(f.b64).length * 3 / 4);
      if (size > FILE_MAX) return { status: 413, body: { ok: false, error: "Fichier trop lourd : 4 Mo au maximum." } };
      file = { file_name: name, file_type: FILE_TYPES[ext], file_b64: String(f.b64), file_size: Number(f.size) || size };
    }
    const body = clean(b.body, 3000);
    if (!file && body.length < 5) return { status: 400, body: { ok: false, error: "Écrivez votre retour (quelques mots au moins) ou joignez un fichier." } };
    const { error } = await db.from("team_feedback").insert({ member_id: m.id, category, body: body || `📎 ${file!.file_name}`, ...(file || {}) });
    if (error) return { status: 500, body: { ok: false, error: error.message } };
    await logActivity(m.id, "feedback", null, { category, ...(file ? { file: file.file_name } : {}) });
    return { status: 200, body: { ok: true } };
  }
  if (b.action === "fb_survey") {
    const a = (b.answers || {}) as Record<string, unknown>;
    const answers = Object.fromEntries(AVIS_QUESTIONS.map(x => [x.key, clean(a[x.key], 1500)]));
    if (Object.values(answers).filter(v => v.length >= 3).length < 2) return { status: 400, body: { ok: false, error: "Répondez au moins à 2 questions (quelques mots suffisent)." } };
    const n = Number(b.rating); const rating = n >= 1 && n <= 5 ? Math.round(n) : null;
    const body = [...AVIS_QUESTIONS.filter(x => answers[x.key]).map(x => `${x.q} : ${answers[x.key]}`), ...(rating ? [`Note globale : ${rating}/5`] : [])].join("\n");
    const { error } = await db.from("team_feedback").insert({ member_id: m.id, category: "avis_entreprise", body, answers, rating });
    if (error) return { status: 500, body: { ok: false, error: error.message } };
    await logActivity(m.id, "feedback", null, { category: "avis_entreprise" });
    return { status: 200, body: { ok: true } };
  }
  if (b.action === "fb_later") { await db.from("team_alerts").upsert({ member_id: m.id, day: parisDate(), kind: "avis_reporte" }, { onConflict: "member_id,day,kind" }); return { status: 200, body: { ok: true } }; }
  return { status: 400, body: { ok: false, error: "Action inconnue" } };
}
