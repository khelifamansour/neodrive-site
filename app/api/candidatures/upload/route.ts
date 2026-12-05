import { NextResponse, after } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { authorizeSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { isPoste } from "../../../../lib/hiring";
import { CV_BUCKET, rescoreCvs, runImportJobs } from "../../../../lib/recruit-import";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Envoi de CV depuis l'appli Android NeoDrive Studio (sans navigateur ouvert) :
 * init (code d'accès) → envoi TUS reprenable direct vers le stockage privé « job-applications » → register (ticket signé).
 * - CV seul (PDF, Word, photo) : ligne job_invitations sans note → noté par l'IA juste après (puis par la tâche automatique).
 * - ZIP de CV : file recruit_import_jobs, traitée juste après puis par la tâche /api/candidatures/auto (toutes les 15 min).
 * Actions : ping, init, retoken, register.
 */
type Ticket = { p: string; n: string; s: number; po: string; k: "cv" | "zip"; exp: number };
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const key = () => `cv-upload:${process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "neodrive"}`;
const sign = (t: Omit<Ticket, "exp">) => { const body = Buffer.from(JSON.stringify({ ...t, exp: Date.now() + 48 * 3600_000 })).toString("base64url"); return `${body}.${createHmac("sha256", key()).update(body).digest("base64url")}`; };
function read(v: unknown): Ticket | null {
  const [body, sig] = String(v || "").split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", key()).update(body).digest(); const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { const t = JSON.parse(Buffer.from(body, "base64url").toString()) as Ticket; return t.exp > Date.now() ? t : null; } catch { return null; }
}
const CV_EXT = /\.(pdf|docx?|jpe?g|png|webp)$/i;
const MAX_CV = 20 * 1048576, MAX_ZIP = 300 * 1048576;
/** Hôte de stockage direct (recommandé par Supabase pour les envois reprenables). */
const direct = (u: string) => u.replace(".supabase.co/storage/v1/", ".storage.supabase.co/storage/v1/");

async function slot(path: string) {
  const { data, error } = await crmDatabase().storage.from(CV_BUCKET).createSignedUploadUrl(path, { upsert: true });
  if (error || !data) throw new Error("Stockage indisponible : " + (error?.message || ""));
  return { token: data.token, signedUrl: direct(data.signedUrl) };
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const action = String(b.action || "");
  const db = crmDatabase();
  try {
    if (action === "retoken" || action === "register") {
      const t = read(b.ticket);
      if (!t) return fail("Ticket invalide ou expiré", 401);
      if (action === "retoken") return NextResponse.json({ ok: true, path: t.p, bucket: CV_BUCKET, ...(await slot(t.p)) });
      const dir = t.p.split("/").slice(0, -1).join("/"); const file = t.p.split("/").pop()!;
      const { data: list } = await db.storage.from(CV_BUCKET).list(dir, { search: file, limit: 5 });
      const got = Number((list || []).find(o => o.name === file)?.metadata?.size ?? -1);
      if (got < 0) return fail("Fichier absent du stockage : l’envoi n’est pas terminé.", 409);
      if (got === 0 || (t.s && got < t.s)) return fail(`Envoi incomplet (${got} octets reçus sur ${t.s}) : le fichier va être renvoyé.`, 409);
      await applyStoredSecrets();
      if (t.k === "zip") {
        const { data: prev } = await db.from("recruit_import_jobs").select("id,status").eq("path", t.p).maybeSingle();
        const id = prev?.id ?? (await db.from("recruit_import_jobs").insert({ path: t.p, name: t.n.slice(0, 140), poste: t.po || null }).select("id").single()).data?.id;
        after(async () => { await runImportJobs(250_000).catch(e => console.error("[cv-upload] zip", e)); });
        return NextResponse.json({ ok: true, kind: "zip", job: id });
      }
      const { data: prev } = await db.from("job_invitations").select("id").eq("cv_path", t.p).maybeSingle();
      let id = prev?.id as number | undefined;
      if (!id) {
        const { data: ins, error } = await db.from("job_invitations").insert({ poste: isPoste(t.po) ? t.po : "closer", cv_file: t.n.slice(0, 120), cv_path: t.p, full_name: t.n.replace(/\.\w+$/, "").replace(/[_-]+/g, " ").replace(/\bcv\b/ig, "").trim().slice(0, 120) || "Candidat (CV)", source: "appli" }).select("id").single();
        if (error) return fail("Enregistrement impossible : " + error.message, 500);
        id = ins.id;
      }
      after(async () => { await rescoreCvs(8).catch(e => console.error("[cv-upload] note", e)); });
      return NextResponse.json({ ok: true, kind: "cv", id });
    }

    if (!(await authorizeSection(req, b.passcode, "recrutement"))) return fail("Code incorrect", 401);
    if (action === "ping") return NextResponse.json({ ok: true });
    if (action === "status") {
      const { data } = await db.from("recruit_import_jobs").select("id,name,status,next,total,imported,error,created_at").order("id", { ascending: false }).limit(10);
      return NextResponse.json({ ok: true, jobs: data || [] });
    }
    if (action === "init") {
      const name = String(b.name || "cv.pdf").replace(/[\r\n]/g, " ").slice(0, 140); const size = Number(b.size) || 0;
      const zip = /\.zip$/i.test(name) || /zip/i.test(String(b.type || ""));
      if (!zip && !CV_EXT.test(name)) return fail("Format non pris en charge (PDF, Word, photo ou ZIP).");
      if (size > (zip ? MAX_ZIP : MAX_CV)) return fail(`Fichier trop lourd (${Math.round(size / 1048576)} Mo).`);
      const poste = isPoste(b.poste) ? b.poste : "";
      // Reprise : même fichier qu'un envoi interrompu → même chemin (l'envoi TUS reprend où il s'était arrêté).
      const prev = read(b.resume);
      const safe = name.replace(/[^\w.-]+/g, "_").slice(-80);
      const path = prev && prev.n === name ? prev.p : zip ? `imports/app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.zip` : `cvs/appli/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${safe}`;
      const ticket = sign({ p: path, n: name, s: size, po: poste, k: zip ? "zip" : "cv" });
      return NextResponse.json({ ok: true, bucket: CV_BUCKET, path, ticket, kind: zip ? "zip" : "cv", ...(await slot(path)) });
    }
    return fail("Action inconnue");
  } catch (e) { return fail("Erreur : " + (e as Error).message.slice(0, 200), 500); }
}
