import { crmDatabase } from "../../../../../../lib/crm-agent";
import { devisPdf, reference, reservationByToken } from "../../../../../../lib/delivery-pack";
import { SIGNED_ORDER_BUCKET } from "../../../../../../lib/reservations";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Devis PDF de la réservation (lien depuis la page client ou envoyé par SMS).
 * Si le client a signé son bon de commande au doigt sur le site, c'est ce PDF signé qui est servi.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sb = crmDatabase();
  const r = await reservationByToken(sb, token);
  if (!r) return new Response("Lien invalide", { status: 404 });
  const headers = (name: string) => ({ "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });

  const signedPath = (r as { signature_path?: string | null }).signature_path;
  if (signedPath) {
    const { data } = await sb.storage.from(SIGNED_ORDER_BUCKET).download(signedPath);
    if (data) return new Response(new Uint8Array(await data.arrayBuffer()), { headers: headers(`bon-de-commande-neodrive-${reference(r)}.pdf`) });
  }
  const pdf = await devisPdf(r);
  return new Response(new Uint8Array(pdf), { headers: headers(`devis-neodrive-${reference(r)}.pdf`) });
}
