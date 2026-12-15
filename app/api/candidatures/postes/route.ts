import { NextResponse } from "next/server";
import { authorizeSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { isPoste } from "../../../../lib/hiring";

/** Tableau RH « Postes » de l'espace recrutement : postes pourvus, ouverts, à venir (table job_positions). Même accès que /api/candidatures. */
export const dynamic = "force-dynamic";

const STATUSES = ["pourvu", "ouvert", "à venir", "en pause"] as const;
/** Statuts de candidature comptés comme « en cours » pour un poste ouvert. */
const ACTIVE = ["nouveau", "à appeler"];
const FIELDS = ["title", "poste_key", "status", "holder_member_id", "holder_name", "start_date", "planned_for", "salary_range", "channel", "ad_until", "note"] as const;
type Field = typeof FIELDS[number];
const COLS = "id,title,poste_key,status,holder_member_id,holder_name,start_date,planned_for,salary_range,channel,ad_until,note,position,created_at";

const txt = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T12:00:00Z")) && new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v;
const bad = (error: string) => NextResponse.json({ ok: false, error }, { status: 400 });

/** Valide un correctif envoyé par la page : renvoie les colonnes propres ou un message d'erreur. */
function clean(patch: Record<string, unknown>, creating: boolean): { row: Record<string, unknown> } | { error: string } {
  const row: Record<string, unknown> = {};
  for (const k of Object.keys(patch || {})) {
    if (!(FIELDS as readonly string[]).includes(k)) continue;
    const f = k as Field; const v = patch[f];
    if (f === "title") { const t = txt(v, 160); if (t.length < 2) return { error: "Intitulé du poste obligatoire (2 caractères minimum)." }; row.title = t; }
    else if (f === "status") { if (!STATUSES.includes(v as typeof STATUSES[number])) return { error: "Statut invalide (pourvu, ouvert, à venir ou en pause)." }; row.status = v; }
    else if (f === "poste_key") { const t = txt(v, 20); if (t && !isPoste(t)) return { error: "Type de poste inconnu." }; row.poste_key = t || null; }
    else if (f === "holder_member_id") { if (v === null || v === "") row.holder_member_id = null; else { const n = Number(v); if (!Number.isInteger(n) || n <= 0 || n > 1e9) return { error: "Membre invalide." }; row.holder_member_id = n; } }
    else if (f === "start_date" || f === "ad_until") { const t = txt(v, 10); if (t && !isDate(t)) return { error: "Date invalide (format AAAA-MM-JJ)." }; row[f] = t || null; }
    else if (f === "note") { row.note = String(v ?? "").replace(/[<>]/g, "").trim().slice(0, 1000) || null; }
    else { const t = txt(v, f === "holder_name" ? 120 : 80); row[f] = t || null; }
  }
  if (creating) {
    if (!row.title) return { error: "Intitulé du poste obligatoire." };
    if (!row.status) row.status = "ouvert";
    if (!("channel" in row)) row.channel = "Emploitic";
  }
  return { row };
}

export async function PUT(req: Request) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  if (!(await authorizeSection(req, b.passcode, "recrutement"))) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  const db = crmDatabase();

  if (b.action === "list") {
    const [{ data, error }, apps] = await Promise.all([
      db.from("job_positions").select(COLS).order("position", { ascending: true }).order("id", { ascending: true }),
      db.from("job_applications").select("poste,status").in("status", ACTIVE).limit(2000),
    ]);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    const counts: Record<string, number> = {};
    for (const a of apps.data || []) if (a.poste) counts[a.poste] = (counts[a.poste] || 0) + 1;
    const { data: members } = await db.from("team_members").select("id,name,role,start_date,active").eq("active", true).order("id");
    return NextResponse.json({ ok: true, positions: data || [], counts, members: (members || []).filter(m => !/\(test/i.test(String(m.name))) });
  }

  if (b.action === "create") {
    const c = clean(b.patch || {}, true); if ("error" in c) return bad(c.error);
    const { data: last } = await db.from("job_positions").select("position").eq("status", c.row.status as string).order("position", { ascending: false }).limit(1);
    const { data, error } = await db.from("job_positions").insert({ ...c.row, position: (Number(last?.[0]?.position) || 0) + 1 }).select(COLS).single();
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, position: data });
  }

  const id = Number(b.id);
  if (!Number.isInteger(id) || id <= 0) return bad("Poste introuvable.");

  if (b.action === "update") {
    const c = clean(b.patch || {}, false); if ("error" in c) return bad(c.error);
    if (!Object.keys(c.row).length) return bad("Rien à modifier.");
    const { data, error } = await db.from("job_positions").update(c.row).eq("id", id).select(COLS).single();
    if (error || !data) return NextResponse.json({ ok: false, error: error?.message || "Poste introuvable." }, { status: error ? 500 : 404 });
    return NextResponse.json({ ok: true, position: data });
  }

  /** Monte ou descend un poste d'un cran dans son groupe (échange des positions avec le voisin). */
  if (b.action === "move") {
    const dir = b.dir === "up" ? -1 : b.dir === "down" ? 1 : 0; if (!dir) return bad("Sens invalide.");
    const { data: me } = await db.from("job_positions").select("id,status").eq("id", id).single();
    if (!me) return NextResponse.json({ ok: false, error: "Poste introuvable." }, { status: 404 });
    const { data: group } = await db.from("job_positions").select("id,position").eq("status", me.status).order("position", { ascending: true }).order("id", { ascending: true });
    const list = group || []; const i = list.findIndex(x => x.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return NextResponse.json({ ok: true, moved: false });
    [list[i], list[j]] = [list[j], list[i]];
    // Renumérote tout le groupe (1, 2, 3…) : robuste même si deux postes avaient la même position.
    for (let k = 0; k < list.length; k++) if (list[k].position !== k + 1) await db.from("job_positions").update({ position: k + 1 }).eq("id", list[k].id);
    return NextResponse.json({ ok: true, moved: true });
  }

  return bad("Action inconnue");
}
