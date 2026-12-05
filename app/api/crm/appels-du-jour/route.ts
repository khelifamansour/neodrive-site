import { NextResponse } from "next/server";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { runMorningCalls } from "../../../../lib/morning-calls";

/**
 * Liste d'appels du matin (lundi – samedi, 9 h Paris) : 1 SMS au fondateur (5 à 10 prospects) + 1 e-mail avec le classement complet.
 * Tâche planifiée à 7 h et 8 h UTC : seul le passage qui tombe à 9 h heure de Paris envoie (hiver comme été).
 * ?dry=1 : aperçu sans envoi. ?force=1 : envoi immédiat (test).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!isAuthorized(req, url.searchParams.get("passcode") || "")) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  await applyStoredSecrets();
  try {
    const r = await runMorningCalls({ dry: url.searchParams.get("dry") === "1", force: url.searchParams.get("force") === "1" });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Erreur" }, { status: 500 }); }
}
