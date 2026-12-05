import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { authorizeSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { isPoste, type PosteKey } from "../../../../lib/hiring";
import { CV_BUCKET, processZipBatch, rescoreCvs } from "../../../../lib/recruit-import";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Relance de l'analyse par jeton (admin_once_tokens, purpose « cv-rescore », valable jusqu'à expiration). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const { data } = await crmDatabase().from("admin_once_tokens").select("token").eq("token", token).eq("purpose", "cv-rescore").gt("expires_at", new Date().toISOString()).limit(1);
  if (!data?.length) return NextResponse.json({ ok: false }, { status: 401 });
  await applyStoredSecrets();
  return NextResponse.json({ ok: true, ...(await rescoreCvs(10)) });
}

/** Import d'un ZIP de CV Emploitic déposé dans le stockage : lit, note et enregistre les CV par lots (code d'accès). */
export async function PUT(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  if (!(await authorizeSection(req, b.passcode, "recrutement"))) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  const db = crmDatabase();
  if (b.action === "init") {
    const path = `imports/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.zip`;
    const { data, error } = await db.storage.from(CV_BUCKET).createSignedUploadUrl(path);
    if (error || !data) return NextResponse.json({ ok: false, error: "Stockage indisponible" }, { status: 502 });
    return NextResponse.json({ ok: true, bucket: CV_BUCKET, path: data.path, token: data.token });
  }
  if (b.action === "rescore") { await applyStoredSecrets(); return NextResponse.json({ ok: true, ...(await rescoreCvs(8)) }); }
  if (b.action !== "process" || !isPoste(b.poste) || !/^imports\/[\w.-]+\.zip$/.test(String(b.path))) return NextResponse.json({ ok: false, error: "Paramètres invalides" }, { status: 400 });
  await applyStoredSecrets();
  const r = await processZipBatch(String(b.path), b.poste as PosteKey, Math.max(0, Number(b.offset) || 0), "zip");
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.status });
  return NextResponse.json(r);
}
