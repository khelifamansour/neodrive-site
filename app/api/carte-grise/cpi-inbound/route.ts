import { NextResponse, after } from "next/server";
import { dataClient } from "../../../../lib/datastore";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { OWNER_EMAIL } from "../../../../lib/brevo";
import { CARTE_GRISE_PROVIDER_EMAIL } from "../../../../lib/carte-grise";
import { CPI_TYPES, receiveCpi } from "../../../../lib/cpi";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Attachment = { Name?: string; ContentType?: string; ContentLength?: number; DownloadToken?: string };
type Item = { From?: { Address?: string }; Attachments?: Attachment[] };

/**
 * CPI reçus par e-mail (réception Brevo « inbound », à activer par un enregistrement MX sur un sous-domaine).
 * Clé dans l'URL : admin_once_tokens.purpose « cpi-inbound » (longue durée, jamais consommée).
 * Seuls les messages de NK Services ou du fondateur peuvent déclencher un envoi automatique au client.
 */
export async function POST(req: Request) {
  const sb = dataClient();
  const key = new URL(req.url).searchParams.get("key") || "";
  if (!sb || !/^[a-f0-9]{48}$/.test(key)) return NextResponse.json({ ok: false }, { status: 401 });
  const { data } = await sb.from("admin_once_tokens").select("purpose").eq("token", key).eq("purpose", "cpi-inbound").gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!data) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { items?: Item[] };
  after(async () => {
    await applyStoredSecrets();
    const api = process.env.BREVO_API_KEY;
    if (!api) return;
    const trustedSenders = [CARTE_GRISE_PROVIDER_EMAIL, OWNER_EMAIL].map(e => e.toLowerCase());
    for (const item of (body.items || []).slice(0, 5)) {
      const from = String(item.From?.Address || "").toLowerCase();
      for (const a of (item.Attachments || []).slice(0, 5)) {
        const type = String(a.ContentType || "").toLowerCase();
        // Les petites images sont des logos de signature, pas des documents.
        if (!a.DownloadToken || !CPI_TYPES.test(type) || (type !== "application/pdf" && Number(a.ContentLength) < 40_000) || Number(a.ContentLength) > 20 * 1024 * 1024) continue;
        try {
          const r = await fetch(`https://api.brevo.com/v3/inbound/attachments/${encodeURIComponent(a.DownloadToken)}`, { headers: { "api-key": api } });
          if (!r.ok) throw new Error(`pièce jointe illisible (${r.status})`);
          await receiveCpi(sb, { bytes: Buffer.from(await r.arrayBuffer()), type, name: String(a.Name || "cpi"), trusted: trustedSenders.includes(from), source: "e-mail" });
        } catch (e) { console.error("[cpi] e-mail entrant", e); }
      }
    }
  });
  return NextResponse.json({ ok: true });
}
