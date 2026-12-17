import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { flushHanaAlerts, sendHanaDigest } from "../../../../lib/hana-alerts";
import { hanaClosingNet } from "../../../../lib/hana-closing";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Alertes de Hana au fondateur (rappel demandé, client chaud, escalade, panne) et résumé de 19 h.
 * POST (fonction WhatsApp, Authorization: Bearer <clé service Supabase>) : envoie tout de suite les alertes dues.
 * GET (tâche planifiée toutes les 15 min, Bearer CRON_SECRET ou ?passcode=) : alertes dues + résumé du jour vers 19 h (Paris).
 *   ?dry=1 : simulation, rien n'est envoyé ; ?digest=1 : force le résumé du jour.
 */
export async function POST(req: Request) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || req.headers.get("authorization") !== `Bearer ${key}`) return NextResponse.json({ ok: false }, { status: 401 });
  await applyStoredSecrets();
  try { return NextResponse.json({ ok: true, ...(await flushHanaAlerts(crmDatabase())) }); }
  catch (e) { console.error("[HANA-ALERTS]", e); return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 500 }); }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!isAuthorized(req, url.searchParams.get("passcode") || "")) return NextResponse.json({ ok: false }, { status: 401 });
  await applyStoredSecrets();
  const db = crmDatabase(); const dry = url.searchParams.get("dry") === "1"; const now = new Date();
  try {
    const alerts = await flushHanaAlerts(db, now, dry);
    const digest = await sendHanaDigest(db, now, { force: url.searchParams.get("digest") === "1", dry });
    // Filet de sécurité : lien de réservation envoyé aux prospects intéressés qui ne l'ont pas reçu de Hana.
    const closing = await hanaClosingNet(db, now, dry).catch(e => ({ error: e instanceof Error ? e.message : "erreur" }));
    return NextResponse.json({ ok: true, alerts, closing, ...digest });
  } catch (e) { console.error("[HANA-ALERTS]", e); return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 500 }); }
}
