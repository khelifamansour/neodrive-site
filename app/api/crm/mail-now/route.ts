import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { brevoReady, emailCreditsLeft, isEmailQuotaError, sendEmail } from "../../../../lib/brevo";

export const dynamic = "force-dynamic";

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** E-mail ponctuel rédigé par le fondateur (partenaires, transporteurs…), par jeton à usage unique :
 * admin_once_tokens.purpose « mail-now », payload { to, name?, subject, text, cc?, bcc? } (bcc : copie cachée au fondateur ; attachments : [{ name, content base64 }]). Texte brut, sauts de ligne conservés. */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!brevoReady()) return NextResponse.json({ ok: false, error: "Brevo non connecté" }, { status: 503 });
  // Brevo accepte (et renvoie un id) même quand le quota du jour est à 0, puis n'envoie rien : on vérifie le crédit AVANT, sans consommer le jeton.
  const credits = await emailCreditsLeft(true);
  if (credits !== null && credits <= 0) return NextResponse.json({ ok: false, sent: false, credits, error: "Quota Brevo du jour épuisé (0 e-mail restant) : e-mail NON envoyé. Le lien reste valable, réessayez après la remise à zéro du quota." }, { status: 503 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "mail-now").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const p = (data?.[0] as { payload?: { to?: string; name?: string; subject?: string; text?: string; cc?: string[]; bcc?: string[]; attachments?: { name: string; content: string }[] } } | undefined)?.payload;
  const to = String(p?.to || "").trim();
  if (!p || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !p.subject || !p.text) return NextResponse.json({ ok: false }, { status: 401 });
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">${esc(p.text).replace(/\n/g, "<br>")}</div>`;
  try {
    const files = (p.attachments || []).filter(a => a?.name && a?.content).map(a => ({ name: a.name, content: a.content }));
    const id = await sendEmail(to, String(p.name || ""), p.subject, html, files.length ? files : undefined, { priority: true, label: "mail-now", cc: (p.cc || []).filter(Boolean), bcc: (p.bcc || []).filter(Boolean) });
    return NextResponse.json({ ok: true, to, id });
  } catch (e) {
    if (isEmailQuotaError(e)) await db.from("admin_once_tokens").update({ used_at: null }).eq("token", token).eq("purpose", "mail-now");
    return NextResponse.json({ ok: false, sent: false, error: (e as Error).message }, { status: isEmailQuotaError(e) ? 503 : 502 });
  }
}
export const GET = run;
export const POST = run;
