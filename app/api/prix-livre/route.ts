import { NextResponse } from "next/server";
import { crmDatabase } from "../../../lib/crm-agent";
import { AVAILABILITY, deliveryLabel, miseALaRoutePrice, quoteDelivery, REGISTRATION_PRICE, VEHICLES, type VehicleKey } from "../../../lib/neodrive-pricing";
import { upsertContact } from "../../../lib/callback-request";

/**
 * Prix livré (public) : code postal ou ville → prix public de chaque modèle + livraison (barème lib/neodrive-pricing.ts).
 * Jamais de prix revendeur ni usine. GET ?q=31000 | ?q=Bordeaux.
 * POST { ville, code_postal, phone | email, nom, modele } → crée ou met à jour la fiche prospect (aucun message envoyé au client).
 */
export const dynamic = "force-dynamic";

type Place = { ville: string; code_postal: string; departement: string | null; choix?: { ville: string; code_postal: string }[] };
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

async function geo(path: string) {
  try {
    const r = await fetch(`https://geo.api.gouv.fr/communes?${path}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? j as { nom: string; codesPostaux?: string[]; codeDepartement?: string }[] : null;
  } catch { return null; }
}

async function resolvePlace(q: string): Promise<Place | null> {
  const s = q.trim().slice(0, 80);
  const cp = s.match(/\b(\d{5})\b/)?.[1];
  if (cp) {
    const c = await geo(`codePostal=${cp}&fields=nom,codeDepartement&format=json`);
    return { ville: c?.[0]?.nom || "", code_postal: cp, departement: c?.[0]?.codeDepartement || null };
  }
  if (s.length < 2) return null;
  const c = await geo(`nom=${encodeURIComponent(s)}&fields=nom,codesPostaux,codeDepartement&boost=population&limit=5&format=json`);
  const first = c?.find(x => x.codesPostaux?.length);
  if (!first) return null;
  return {
    ville: first.nom, code_postal: first.codesPostaux![0], departement: first.codeDepartement || null,
    choix: (c || []).filter(x => x.codesPostaux?.length).slice(1, 5).map(x => ({ ville: x.nom, code_postal: x.codesPostaux![0] })),
  };
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") || "";
  const place = await resolvePlace(q);
  if (!place) return fail("Ville ou code postal introuvable. Essayez avec le code postal (ex. 31000).", 404);
  // Confort (par défaut) : « Livraison et préparation » au tarif unique. L'Essentielle garde la grille par zone : livraison calculée par version.
  const delivery = quoteDelivery(place.code_postal);
  const mar = miseALaRoutePrice();
  const models = (Object.keys(VEHICLES) as VehicleKey[]).map(k => { const d = quoteDelivery(place.code_postal, new Date(), k); return {
    key: k, label: VEHICLES[k].label, price: VEHICLES[k].price, availability: AVAILABILITY[k].short, inStock: AVAILABILITY[k].inStock,
    delivery: d.status === "estimated" ? d.price : null, deliveryLabel: deliveryLabel(k),
    // Total = véhicule + livraison (et préparation) + carte grise (toujours comprise dans une réservation en ligne).
    total: d.status === "estimated" ? VEHICLES[k].price + d.price + REGISTRATION_PRICE + mar : null,
  }; });
  return NextResponse.json({
    ok: true, ...place, departement: delivery.department || place.departement,
    delivery: delivery.status === "estimated" ? { price: delivery.price } : { price: null, reason: delivery.reason },
    miseALaRoute: mar, registration: REGISTRATION_PRICE, models,
  });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim()) return NextResponse.json({ ok: true });
  const r = await upsertContact(crmDatabase(), {
    phone: typeof b.phone === "string" ? b.phone : "", email: typeof b.email === "string" ? b.email : "",
    nom: String(b.nom ?? ""), ville: String(b.ville ?? ""), code_postal: String(b.code_postal ?? ""), modele: String(b.modele ?? ""),
    source: "site_prix_livre", note: `Prix livré consulté : ${String(b.devis ?? "").slice(0, 200)}`,
  });
  if ("error" in r) return fail(r.error);
  return NextResponse.json({ ok: true });
}
