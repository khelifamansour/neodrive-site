import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { dataClient } from "../../../../lib/datastore";
import { CARTE_GRISE_BUCKET } from "../../../../lib/carte-grise-server";

export const dynamic = "force-dynamic";

/**
 * Lecture ponctuelle d'une pièce d'un dossier carte grise (contrôle du COC, du VIN…) par jeton à usage unique :
 * admin_once_tokens.purpose « cg-file-get », payload { path } (doit commencer par « carte-grise/ »). Réponse { path, type, content (base64) } ; avec payload.stash = true, le fichier est rangé dans cg_file_stash (lecture hors ligne) et la réponse ne contient que sa taille.
 */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "cg-file-get").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const path = String((data?.[0] as { payload?: { path?: string } } | undefined)?.payload?.path || "");
  if (!path.startsWith("carte-grise/") || path.includes("..")) return NextResponse.json({ ok: false }, { status: 401 });
  const sb = dataClient();
  if (!sb) return NextResponse.json({ ok: false, error: "Configuration manquante" }, { status: 503 });
  const { data: blob, error } = await sb.storage.from(CARTE_GRISE_BUCKET).download(path);
  if (error || !blob) return NextResponse.json({ ok: false, error: "Introuvable" }, { status: 404 });
  const buf = Buffer.from(await blob.arrayBuffer());
  if ((data?.[0] as { payload?: { stash?: boolean } } | undefined)?.payload?.stash) {
    const { error: e2 } = await db.from("cg_file_stash").insert({ path, type: blob.type, content: buf.toString("base64") });
    return NextResponse.json({ ok: !e2, path, stashed: !e2, size: buf.length }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ ok: true, path, type: blob.type, content: buf.toString("base64") }, { headers: { "Cache-Control": "no-store" } });
}
export const GET = run;
