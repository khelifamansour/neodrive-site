import { NextResponse } from "next/server";
import { crmDatabase } from "../../../lib/crm-agent";
import { SignError, bonView, signBon } from "../../../lib/accuse-sign";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const TOKEN = /^[a-f0-9]{48}$/;

/** Bon de livraison signé par le client via son lien personnel (sans compte), sur son téléphone ou celui du chauffeur. */
async function find(token: string) {
  if (!TOKEN.test(token)) return null;
  const { data } = await crmDatabase().from("reservations").select("*").eq("confirm_token", token).maybeSingle();
  return data;
}

/**
 * Numéro de série (VIN) facultatif : sans VIN, le bon désigne le véhicule (HAIBAO, modèle) et le VIN est « à compléter ».
 * Bon de livraison unique : le client signe une seule fois, que le paiement soit déjà arrivé ou non
 * (le bon contient toujours la réserve de propriété). Le lien ne périme jamais : une fois signé, il affiche
 * « Bon de livraison déjà signé » et le PDF. Les anciennes remises avec réserve (reserve_token) comptent aussi comme signées :
 * aucune nouvelle signature n'est demandée, même après le paiement.
 * Signature et finalisation : lib/accuse-sign.ts (partagé avec la livraison hors connexion du chauffeur).
 */

/** Aucun montant ni statut de paiement dans la réponse : la page peut être ouverte sur le téléphone du chauffeur ou du transporteur. */
export async function GET(req: Request) {
  const r = await find(new URL(req.url).searchParams.get("token") || "");
  if (!r) return NextResponse.json({ ok: false, error: "Ce lien n'existe pas." }, { status: 404 });
  const v = bonView(r);
  return NextResponse.json({ ok: true, step: v.done ? "done" : "sign", ...v });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  try {
    const r = await find(String(b.token || ""));
    if (!r) return NextResponse.json({ ok: false, error: "Ce lien n'existe pas." }, { status: 404 });
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
    const ua = clean(req.headers.get("user-agent"), 200);
    const out = await signBon(r, b, { ip, ua });
    if (out.already) return NextResponse.json({ ok: true, done: true, already: true, pdf_url: out.pdf_url });
    return NextResponse.json({ ok: true, done: true, pdf_url: out.pdf_url, emailed: out.emailed });
  } catch (e) {
    if (e instanceof SignError) return NextResponse.json({ ok: false, error: e.message, ...e.extra }, { status: e.status });
    console.error("[ACCUSE-CONFIRMER]", e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Erreur" }, { status: 500 });
  }
}
