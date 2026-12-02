import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { dataClient } from "../../../../lib/datastore";
import { getCompanyDoc, safeCompanyName } from "../../../../lib/company-docs";

export const dynamic = "force-dynamic";

/**
 * Lecture ponctuelle d'un document privé de l'entreprise (ex. cachet-et-signature.png, pour tamponner un courrier),
 * par jeton à usage unique : admin_once_tokens.purpose « company-doc-get », payload { name }. Réponse { name, content (base64) }.
 */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "company-doc-get").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const name = safeCompanyName((data?.[0] as { payload?: { name?: string } } | undefined)?.payload?.name);
  if (!name) return NextResponse.json({ ok: false }, { status: 401 });
  const sb = dataClient();
  if (!sb) return NextResponse.json({ ok: false, error: "Configuration manquante" }, { status: 503 });
  const buf = await getCompanyDoc(sb, name);
  if (!buf) return NextResponse.json({ ok: false, error: "Introuvable" }, { status: 404 });
  return NextResponse.json({ ok: true, name, content: Buffer.from(buf).toString("base64") }, { headers: { "Cache-Control": "no-store" } });
}
export const GET = run;
