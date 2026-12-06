import { NextResponse } from "next/server";
import { crmDatabase } from "@/lib/crm-agent";
import { youtubeConfigured } from "@/lib/youtube";

export const dynamic = "force-dynamic";

/** Bouton « Vérifier » YouTube (/social-upload). Aucun jeton renvoyé. */
export async function POST(req: Request) {
  const { passcode } = await req.json().catch(() => ({}));
  const secret = process.env.CRON_SECRET;
  if (!secret || passcode !== secret) return NextResponse.json({ ok: false, error: "Code d’accès incorrect" }, { status: 401 });
  const { data } = await crmDatabase().from("youtube_connection").select("channel_id,channel_title,scope,access_expires_at,updated_at,last_error").eq("id", 1).maybeSingle();
  return NextResponse.json({ ok: true, configured: youtubeConfigured(), connected: !!data?.channel_id, connection: data || null });
}
