import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { crmDatabase } from "../../../../lib/crm-agent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Dépôt d'un gros fichier par le fondateur (ex. catalogue de pièces de l'usine), sans passer par la limite de taille des fonctions :
 * le navigateur envoie le fichier directement dans le stockage via une URL signée.
 * Jeton : admin_once_tokens.purpose « file-upload » (valable jusqu'à expires_at, plusieurs fichiers possibles).
 * Les tableurs (xlsx, xls, csv) sont lus et leurs lignes enregistrées dans admin_uploads.sheets.
 */
const BUCKET = "admin-uploads"; // seau privé dédié, limite 250 Mo, tous types de fichiers
const safe = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-120) || "fichier";

async function tokenOk(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return false;
  const { data } = await crmDatabase().from("admin_once_tokens").select("token").eq("token", token).eq("purpose", "file-upload").is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  return !!data;
}

export async function GET(req: Request) {
  const u = new URL(req.url); const token = u.searchParams.get("token") || "";
  if (!(await tokenOk(token))) return NextResponse.json({ ok: false, error: "Lien expiré ou invalide" }, { status: 401 });
  const name = u.searchParams.get("name");
  if (!name) return NextResponse.json({ ok: true });
  const path = `admin-uploads/${Date.now()}-${safe(name)}`;
  const { data, error } = await crmDatabase().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ ok: false, error: error?.message || "Envoi impossible" }, { status: 500 });
  return NextResponse.json({ ok: true, bucket: BUCKET, path: data.path, token: data.token });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as { token?: string; path?: string; name?: string; size?: number };
  if (!(await tokenOk(String(b.token || "")))) return NextResponse.json({ ok: false, error: "Lien expiré ou invalide" }, { status: 401 });
  const path = String(b.path || "");
  if (!path.startsWith("admin-uploads/")) return NextResponse.json({ ok: false }, { status: 400 });
  const db = crmDatabase();
  let sheets: Record<string, unknown[][]> | null = null;
  if (/\.(xlsx|xlsm|xls|csv)$/i.test(path)) {
    const { data } = await db.storage.from(BUCKET).download(path);
    if (data) {
      try {
        const wb = XLSX.read(new Uint8Array(await data.arrayBuffer()), { type: "array" });
        sheets = {};
        for (const n of wb.SheetNames) sheets[n] = (XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, blankrows: false, defval: "" }) as unknown[][]).slice(0, 5000);
      } catch { sheets = null; }
    }
  }
  const { error } = await db.from("admin_uploads").insert({ name: String(b.name || path).slice(0, 200), path, size: Number(b.size) || null, sheets });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, rows: sheets ? Object.values(sheets).reduce((a, r) => a + r.length, 0) : null });
}
