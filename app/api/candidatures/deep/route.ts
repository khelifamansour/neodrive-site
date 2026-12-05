import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { authorizeSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { runDeep, runDeepInvitation } from "../../../../lib/recruit-deep";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function PUT(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  if (!(await authorizeSection(req, b.passcode, "recrutement"))) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  if (b.action === "list") { const { data } = await crmDatabase().from("cv_deep").select("*"); return NextResponse.json({ ok: true, rows: data || [] }); }
  if (b.action === "run") { await applyStoredSecrets(); return NextResponse.json({ ok: true, ...(await runDeep((b.ids || []).map(Number).filter(Boolean))) }); }
  return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
}

/** Lancement par jeton (admin_once_tokens, purpose « cv-deep », valable jusqu'à expiration). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const { data } = await crmDatabase().from("admin_once_tokens").select("token").eq("token", token).eq("purpose", "cv-deep").gt("expires_at", new Date().toISOString()).limit(1);
  if (!data?.length) return NextResponse.json({ ok: false }, { status: 401 });
  await applyStoredSecrets();
  const inv = Number(new URL(req.url).searchParams.get("inv") || 0);
  if (inv) return NextResponse.json({ ok: true, ...(await runDeepInvitation(inv)) });
  return NextResponse.json({ ok: true, ...(await runDeep()) });
}
