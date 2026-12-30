import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { runClientDocs } from "../../../../lib/client-docs";
import { runCarteGriseFollowup } from "../../../../lib/carte-grise-followup";
import { crmDatabase } from "../../../../lib/crm-agent";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Tâche planifiée (toutes les 10 minutes) : pro forma, accusé d'achat, manuel et consignes, suivi des cartes grises. ?dry=1 : liste sans rien envoyer. */
export async function GET(req: Request) {
  await applyStoredSecrets();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const dry = new URL(req.url).searchParams.has("dry");
    const r = await runClientDocs({ dry });
    // Le suivi carte grise ne doit pas bloquer les documents clients (et inversement).
    const carteGrise = await runCarteGriseFollowup(crmDatabase(), { dry }).catch(e => { console.error("[CARTE-GRISE-SUIVI]", e); return { error: e instanceof Error ? e.message : "erreur" }; });
    console.log("[CLIENTS-DOCS]", JSON.stringify(r), JSON.stringify(carteGrise));
    return NextResponse.json({ ok: true, ...r, carteGrise });
  } catch (e) {
    console.error("[CLIENTS-DOCS] error", e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 500 });
  }
}
