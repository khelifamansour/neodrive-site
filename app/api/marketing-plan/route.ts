import { NextResponse } from "next/server";
import { isAuthorized } from "../../../lib/integrations";
import { MARKETING_PLAN } from "../../../lib/marketing-plan-100";

export const dynamic = "force-dynamic";

/**
 * Plan marketing « 100 voitures par mois » (page /marketing) : réservé au fondateur (code principal).
 * Le contenu reste côté serveur (marges, conditions usine) : il n'est jamais dans le code envoyé au navigateur.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as { passcode?: unknown };
  if (!isAuthorized(req, typeof b.passcode === "string" ? b.passcode : "")) return NextResponse.json({ ok: false, error: "Non connecté" }, { status: 401 });
  return NextResponse.json({ ok: true, plan: MARKETING_PLAN });
}
