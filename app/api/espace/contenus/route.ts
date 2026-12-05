import { NextResponse } from "next/server";
import { dataClient } from "../../../../lib/datastore";
import { publishedContents } from "../../../../lib/espace-content";

/**
 * Guide, vidéos, FAQ et documents publiés pour les CLIENTS (aucune donnée personnelle) : lu par « Mon espace »
 * et gardé hors ligne par son service worker. Les contenus réservés aux revendeurs passent par POST /api/espace (connexion).
 */
export const dynamic = "force-dynamic";
export async function GET() {
  const db = dataClient();
  if (!db) return NextResponse.json({ ok: false, error: "Indisponible" }, { status: 503 });
  return NextResponse.json({ ok: true, items: await publishedContents(db, "client") }, { headers: { "Cache-Control": "no-cache" } });
}
