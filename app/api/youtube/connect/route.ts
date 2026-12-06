import { NextResponse } from "next/server";
import crypto from "crypto";
import { authUrl, youtubeConfigured } from "@/lib/youtube";

export const dynamic = "force-dynamic";

/** Bouton « Connecter YouTube » (/social-upload) : adresse de connexion Google de la chaîne (même principe que TikTok). */
export async function POST(req: Request) {
  const { passcode } = await req.json().catch(() => ({}));
  const secret = process.env.CRON_SECRET;
  if (!secret || passcode !== secret) return NextResponse.json({ ok: false, error: "Code d’accès incorrect" }, { status: 401 });
  if (!youtubeConfigured()) return NextResponse.json({ ok: false, error: "YOUTUBE_CLIENT_ID et YOUTUBE_CLIENT_SECRET manquent dans Vercel" }, { status: 503 });
  const state = crypto.randomBytes(24).toString("hex");
  const res = NextResponse.json({ ok: true, authorizationUrl: authUrl(state) });
  res.cookies.set("youtube_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
