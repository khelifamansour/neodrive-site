import { NextResponse } from "next/server";
import { crmDatabase, normalizePhone } from "../../../../lib/crm-agent";
import { relay } from "../../../../lib/package-sender";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Message WhatsApp libre envoyé depuis le numéro de Hana (fenêtre de 24 h ouverte), déclenché par un jeton à usage unique
 *  (admin_once_tokens, purpose « hana-send », payload = { phone, text, resume? }). Journalisé dans whatsapp_ai_processed pour que Hana garde le fil.
 *  resume = true : Hana reprend la conversation (fin du passage de relais). */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "hana-send").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const p = (data?.[0] as any)?.payload as { phone?: string; text?: string; resume?: boolean } | undefined;
  const to = String(p?.phone || "").replace(/\D/g, "");
  if (!to || !p?.text) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const r = await relay("send-text", { to, text: p.text });
    if (!r.ok) return NextResponse.json({ ok: false, error: r.j?.error || r.status }, { status: 502 });
    const id = r.j?.messages?.[0]?.id || r.j?.id || `hana-send-${Date.now()}`;
    await db.from("whatsapp_ai_processed").insert({ message_id: `out-${id}`, phone: to, status: "sent", user_text: null, assistant_text: p.text, skip_reason: "envoi manuel hana-send" });
    if (p.resume) await db.from("hana_conversations").update({ handed_over_at: null, handover_reason: null, last_bot_at: new Date().toISOString() }).eq("phone", to);
    const tel = normalizePhone(to);
    const { data: lead } = await db.from("leads").select("id").eq("telephone", tel).maybeSingle();
    if (lead) await db.from("crm_messages").insert({ lead_id: lead.id, direction: "outbound", channel: "whatsapp", body: p.text, provider_message_id: id, status: "sent", ai_generated: true });
    return NextResponse.json({ ok: true });
  } catch (e: any) { return NextResponse.json({ ok: false, error: e?.message || "erreur" }, { status: 500 }); }
}
export const GET = run;
export const POST = run;
