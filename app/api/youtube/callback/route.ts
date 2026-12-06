import { NextRequest, NextResponse } from "next/server";
import { crmDatabase } from "@/lib/crm-agent";
import { connectWithCode } from "@/lib/youtube";

export const dynamic = "force-dynamic";

/** Retour de la connexion Google : jetons de la chaîne enregistrés dans youtube_connection. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code"); const state = url.searchParams.get("state"); const error = url.searchParams.get("error");
  const expected = request.cookies.get("youtube_oauth_state")?.value;
  const back = (q: string) => NextResponse.redirect(new URL(`/social-upload?${q}`, request.url));
  if (error) return back(`youtube=error&reason=${encodeURIComponent(error)}`);
  if (!code || !state || !expected || state !== expected) return back("youtube=error&reason=oauth_state");
  try {
    const row = await connectWithCode(crmDatabase(), code);
    const res = back(`youtube=connected&channel=${encodeURIComponent(row.channel_title || "")}`);
    res.cookies.delete("youtube_oauth_state");
    return res;
  } catch (e) { return back(`youtube=error&reason=${encodeURIComponent((e as Error).message.slice(0, 200))}`); }
}
