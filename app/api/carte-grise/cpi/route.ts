import { NextResponse } from "next/server";
import { dataClient } from "../../../../lib/datastore";
import { isAuthorized } from "../../../../lib/integrations";
import { CARTE_GRISE_BUCKET, findDossier } from "../../../../lib/carte-grise-server";
import { CPI_TYPES, receiveCpi, sendCpiToClient } from "../../../../lib/cpi";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const HEX = /^[a-f0-9]{48}$/;
const CPI_PATH = /^carte-grise\/cpi-depot\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/;

/** Lien du client : redirige vers son CPI (URL signée de courte durée). */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t") || "";
  const sb = dataClient();
  if (!sb || !HEX.test(t)) return new NextResponse("Lien invalide", { status: 404 });
  const { data } = await sb.from("carte_grise_dossiers").select("fields,status").eq("fields->>cpi_token", t).maybeSingle();
  const path = (data?.fields as Record<string, string> | null)?.cpi_path;
  if (!path || data?.status === "annulé") return new NextResponse("Lien invalide", { status: 404 });
  const { data: signed } = await sb.storage.from(CARTE_GRISE_BUCKET).createSignedUrl(path, 600, { download: `certificat-provisoire.${path.split(".").pop()}` });
  if (!signed?.signedUrl) return new NextResponse("Fichier indisponible", { status: 502 });
  return NextResponse.redirect(signed.signedUrl, 302);
}

/**
 * Dépôt d'un CPI : fondateur (code d'accès) ou jeton à usage unique (admin_once_tokens.purpose « cg-cpi », payload = action).
 * « init » : URL d'envoi signée. « complete » { path, id? } : lecture et traitement. « send » { id } : envoi au client.
 */
export async function POST(req: Request) {
  const sb = dataClient();
  if (!sb) return NextResponse.json({ ok: false, error: "Configuration manquante" }, { status: 503 });
  let b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const token = new URL(req.url).searchParams.get("token") || "";
  if (token) {
    if (!HEX.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
    const { data } = await sb.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "cg-cpi").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
    if (!data?.[0]) return NextResponse.json({ ok: false }, { status: 401 });
    b = (data[0].payload || {}) as Record<string, unknown>;
  } else if (!isAuthorized(req, typeof b.passcode === "string" ? b.passcode : "")) {
    return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  }
  try {
    if (b.action === "init") {
      const type = String(b.type || "");
      if (!CPI_TYPES.test(type)) return NextResponse.json({ ok: false, error: "Envoyez le CPI en PDF ou en photo" }, { status: 400 });
      const path = `carte-grise/cpi-depot/${crypto.randomUUID()}.${type === "application/pdf" ? "pdf" : type.split("/")[1].replace("jpeg", "jpg")}`;
      const { data, error } = await sb.storage.from(CARTE_GRISE_BUCKET).createSignedUploadUrl(path);
      if (error || !data) throw new Error("Envoi momentanément indisponible");
      return NextResponse.json({ ok: true, path: data.path, url: data.signedUrl });
    }
    if (b.action === "complete") {
      const path = String(b.path || "");
      if (!CPI_PATH.test(path)) return NextResponse.json({ ok: false, error: "Fichier inconnu" }, { status: 400 });
      const { data: blob } = await sb.storage.from(CARTE_GRISE_BUCKET).download(path);
      if (!blob) return NextResponse.json({ ok: false, error: "Fichier non reçu" }, { status: 400 });
      const ext = path.split(".").pop()!;
      const type = ext === "pdf" ? "application/pdf" : ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      const out = await receiveCpi(sb, { bytes: Buffer.from(await blob.arrayBuffer()), type, name: path, dossierId: Number(b.id) || undefined, trusted: true, source: token ? "l'assistant" : "l'admin" });
      await sb.storage.from(CARTE_GRISE_BUCKET).remove([path]);
      return NextResponse.json(out);
    }
    if (b.action === "send") {
      const d = await findDossier(sb, { id: b.id });
      if (!d) return NextResponse.json({ ok: false, error: "Dossier introuvable" }, { status: 404 });
      return NextResponse.json({ ok: true, ...(await sendCpiToClient(sb, d.id)) });
    }
    return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  } catch (e) {
    console.error("[cpi]", e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Erreur serveur" }, { status: 500 });
  }
}
