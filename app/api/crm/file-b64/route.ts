import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Lecture ponctuelle d'un document stocké (factures fournisseur, CV des candidats, fichiers téléversés), par jeton à usage unique :
 * admin_once_tokens.purpose « file-b64 », payload { bucket, path }. Renvoie le fichier encodé en base64. */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "file-b64").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const p = (data?.[0] as { payload?: { bucket?: string; path?: string } } | undefined)?.payload;
  if (!p?.bucket || !p.path || !["shipment-docs", "job-applications", "admin-uploads"].includes(p.bucket)) return NextResponse.json({ ok: false }, { status: 401 });
  const { data: blob, error } = await db.storage.from(p.bucket).download(p.path);
  if (error || !blob) return NextResponse.json({ ok: false, error: "introuvable" }, { status: 404 });
  return NextResponse.json({ ok: true, name: p.path.split("/").pop(), b64: Buffer.from(await blob.arrayBuffer()).toString("base64") });
}
export const GET = run;
