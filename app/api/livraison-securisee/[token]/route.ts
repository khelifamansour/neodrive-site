import { NextResponse, after } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { publicSecureView, receptionComplete, receptionUploads, reservationBySecureToken, signEngagement } from "../../../../lib/secure-delivery";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

const hits = new Map<string, number[]>();
const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
function tooMany(req: Request, max: number) {
  const ip = ipOf(req) || "?"; const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 3600_000); list.push(now); hits.set(ip, list);
  return list.length > max;
}
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

/** Livraison sécurisée, page client /livraison-securisee/<jeton> (étape 1) et /reception (étape 2) : lecture de l'état. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (tooMany(req, 200)) return fail("Trop de demandes, réessayez dans une heure", 429);
  try {
    const sb = crmDatabase();
    const r = await reservationBySecureToken(sb, token);
    if (!r) return fail("Lien invalide", 404);
    return NextResponse.json(await publicSecureView(sb, r), { headers: NO_STORE });
  }
  catch (e) { console.error("[SECURE] vue", e); return fail("Service momentanément indisponible", 503); }
}

/** sign : engagement + mandat signés au doigt. reception_init / reception_complete : photos de la réception et capture du virement. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (tooMany(req, 40)) return fail("Trop d’envois, réessayez dans une heure", 429);
  const meta = { ip: ipOf(req), ua: req.headers.get("user-agent") || "" };
  try {
    const sb = crmDatabase();
    const r = await reservationBySecureToken(sb, token);
    if (!r) return fail("Lien invalide", 404);
    if (r.statut === "Annulée") return fail("Cette réservation est annulée.", 409);
    if (b.action === "sign") return NextResponse.json(await signEngagement(sb, r, b, meta), { headers: NO_STORE });
    if (b.action === "reception_init") return NextResponse.json(await receptionUploads(sb, r, (Array.isArray(b.files) ? b.files : []) as Record<string, unknown>[]), { headers: NO_STORE });
    if (b.action === "reception_complete") return NextResponse.json(await receptionComplete(sb, r, b, meta, fn => after(fn)), { headers: NO_STORE });
    return fail("Action inconnue");
  } catch (e) {
    const err = e as Error & { status?: number };
    console.error("[SECURE] client", err);
    return fail(err.status ? err.message : "Erreur serveur, réessayez ou appelez-nous", err.status || 500);
  }
}
