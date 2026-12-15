import { NextResponse } from "next/server";
import { authorizeSection, logSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { adminSecureStatus, ensureSecureLink, markChargerSent, validatePayment } from "../../../../lib/secure-delivery";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Livraison sécurisée, côté NeoDrive (page /reservations-admin, même code d'accès que /api/reservations) :
 * create_link (lien + textes prêts à envoyer, rien n'est envoyé), status (toutes les pièces et analyses),
 * validate (fondateur seulement, après vérification du compte : paiement confirmé, carte grise, chargeur), charger_sent.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const acc = await authorizeSection(req, b.passcode, "tournees");
  if (!acc) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  const id = Number(b.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ ok: false, error: "id manquant" }, { status: 400 });
  try {
    const sb = crmDatabase();
    if (b.action === "create_link") {
      const out = await ensureSecureLink(sb, id, acc.name);
      await logSection(acc, "livraison_securisee_lien", { id });
      return NextResponse.json({ ok: true, ...out });
    }
    if (b.action === "status") return NextResponse.json(await adminSecureStatus(sb, id));
    if (b.action === "validate" || b.action === "charger_sent") {
      if (acc.who !== "owner") return NextResponse.json({ ok: false, error: "Réservé au fondateur." }, { status: 403 });
      const out = b.action === "validate" ? await validatePayment(sb, id, acc.name) : await markChargerSent(sb, id, acc.name);
      await logSection(acc, `livraison_securisee_${b.action}`, { id });
      return NextResponse.json(out);
    }
    return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  } catch (e) {
    const err = e as Error & { status?: number };
    console.error("[SECURE] admin", err);
    return NextResponse.json({ ok: false, error: err.message || "Erreur" }, { status: err.status || 500 });
  }
}
