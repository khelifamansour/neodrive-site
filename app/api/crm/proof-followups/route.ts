import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { callFollowupOn, inSendingHours, processProofFollowups, quoteFollowupOn } from "../../../../lib/proof-followup";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Cron toutes les 15 min : envoie les preuves après appel et les relances de devis arrivées à échéance (table proof_followups).
 * Rien ne part si CALL_FOLLOWUP et QUOTE_FOLLOWUP sont désactivés, ni en dehors de 8 h – 20 h (Paris).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!isAuthorized(req, url.searchParams.get("passcode") || "")) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  await applyStoredSecrets();
  if (!callFollowupOn() && !quoteFollowupOn()) return NextResponse.json({ ok: true, skipped: "CALL_FOLLOWUP et QUOTE_FOLLOWUP désactivés" });
  if (!inSendingHours()) return NextResponse.json({ ok: true, skipped: "hors horaires (8 h – 20 h, Paris)" });
  const results = await processProofFollowups(crmDatabase(), { limit: 25 });
  return NextResponse.json({ ok: true, processed: results.length, results });
}
