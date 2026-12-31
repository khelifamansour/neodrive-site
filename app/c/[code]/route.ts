import { NextResponse, after } from "next/server";
import { crmDatabase } from "../../../lib/crm-agent";
import { CHROME_URL } from "../../../lib/neodrive-finance";

export const dynamic = "force-dynamic";
/** Aperçus de liens et antivirus des messageries : ils ne comptent pas comme une ouverture par le client. */
const ROBOTS = /bot|crawl|spider|preview|scan|facebookexternalhit|whatsapp|skype|safelinks|google|bing|curl|python|headless/i;

const go = () => NextResponse.redirect(CHROME_URL, { status: 302, headers: { "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" } });

export async function HEAD() { return go(); }

/** Lien court envoyé au client : note qu'il l'a ouvert, puis l'amène directement sur le comparateur. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const m = /^(\d{1,12})-([a-f0-9]{10})$/.exec(code);
  if (m && !ROBOTS.test(req.headers.get("user-agent") || "")) after(async () => {
    const db = crmDatabase();
    const { data } = await db.from("financement_etudes").select("id,token,lien_ouvert_at,journal").eq("id", m[1]).limit(1);
    const row = data?.[0];
    if (!row?.token?.startsWith(m[2]) || row.lien_ouvert_at) return;
    const journal = Array.isArray(row.journal) ? row.journal : [];
    await db.from("financement_etudes").update({ lien_ouvert_at: new Date().toISOString(), journal: [...journal, { at: new Date().toISOString(), by: "Site", text: "Le client a ouvert le lien du comparateur" }].slice(-60) }).eq("id", row.id);
  });
  return go();
}
