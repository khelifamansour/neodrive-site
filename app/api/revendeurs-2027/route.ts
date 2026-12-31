import { NextResponse } from "next/server";
import { authorizeSection } from "../../../lib/access";
import { crmDatabase } from "../../../lib/crm-agent";
import { cleanRev27, publicRev27, REV27_KEY } from "../../../lib/revendeurs-2027";

export const dynamic = "force-dynamic";

async function read() {
  const { data, error } = await crmDatabase().from("finance_settings").select("value,updated_at,updated_by").eq("key", REV27_KEY).maybeSingle();
  if (error) throw new Error(error.message);
  return { settings: cleanRev27(data?.value), meta: data ? { updated_at: data.updated_at, updated_by: data.updated_by } : null };
}

/** Page revendeur : ne renvoie rien tant que le fondateur n'a pas ouvert la page, et jamais le coût ni les marges de NeoDrive. */
export async function GET() {
  try {
    const { settings } = await read();
    if (!settings.published) return NextResponse.json({ ok: true, published: false });
    return NextResponse.json({ ok: true, published: true, offre: publicRev27(settings) });
  } catch { return NextResponse.json({ ok: false, published: false }, { status: 500 }); }
}

/** Page interne (code du fondateur, ou membre ayant la section « rentabilite ») : lecture et réglage des chiffres. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const acc = await authorizeSection(req, b.passcode, "rentabilite");
  if (!acc) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  try {
    if (b.action === "save") {
      if (acc.who !== "owner") return NextResponse.json({ ok: false, error: "Seul le fondateur peut modifier ces chiffres." }, { status: 403 });
      const value = cleanRev27(b.settings);
      const { error } = await crmDatabase().from("finance_settings").upsert({ key: REV27_KEY, value, updated_at: new Date().toISOString(), updated_by: acc.name });
      if (error) throw new Error(error.message);
    }
    const r = await read();
    return NextResponse.json({ ok: true, ...r, who: acc.who, name: acc.name });
  } catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Erreur" }, { status: 500 }); }
}
