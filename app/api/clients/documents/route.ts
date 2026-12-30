import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { runClientDocs } from "../../../../lib/client-docs";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Tâche planifiée (toutes les 10 minutes) : pro forma, accusé d'achat, manuel et consignes. ?dry=1 : liste sans rien envoyer. */
export async function GET(req: Request) {
  await applyStoredSecrets();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const r = await runClientDocs({ dry: new URL(req.url).searchParams.has("dry") });
    console.log("[CLIENTS-DOCS]", JSON.stringify(r));
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[CLIENTS-DOCS] error", e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 500 });
  }
}
