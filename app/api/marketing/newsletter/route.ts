import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { sendNewsletterBatch } from "../../../../lib/newsletter";
import { whatsappOwner } from "../../../../lib/package-sender";

export const dynamic = "force-dynamic";
/** 120 e-mails envoyés un par un (~0,45 s chacun) + rédaction de l'édition : 60 s ne suffisaient pas (coupure le 5/12). */
export const maxDuration = 300;

/** Newsletter mensuelle : un lot par jour (à partir du 5 du mois), résumé au fondateur sur WhatsApp. */
export async function GET(req: Request) {
  await applyStoredSecrets();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const r = await sendNewsletterBatch();
    console.log("[NEWSLETTER]", r);
    if ((r as any).sent > 0) await whatsappOwner(`📰 Newsletter ${(r as any).edition} « ${(r as any).subject} » : ${(r as any).sent} e-mails envoyés aujourd'hui. Copie dans votre boîte hotmail.`, "Newsletter").catch(() => false);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) { console.error("[NEWSLETTER] error", e); return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 500 }); }
}
