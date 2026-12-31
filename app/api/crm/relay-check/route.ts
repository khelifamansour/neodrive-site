import { NextResponse } from "next/server";
import { packageTemplateStatus, sendOwnerTestPackage, waAdmin } from "../../../../lib/package-sender";
import { batteryQueue, batteryTemplateStatus } from "../../../../lib/battery-wa";
import { relanceTemplateStatus } from "../../../../lib/prospect-relance";
import { copyToOwner, smsText } from "../../../../lib/multichannel";
import { sendNewsletterPreview } from "../../../../lib/newsletter";
import { brevoAccount, brevoDomains, brevoEvents, emailCounterToday, emailCreditsLeft, EMAIL_RESERVE, marketingEmailBudget, sendSms, setSenderOverride } from "../../../../lib/brevo";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { crmDatabase } from "../../../../lib/crm-agent";

export const dynamic = "force-dynamic";

async function allowed(req: Request, token: string) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return true;
  if (!/^[a-f0-9]{48}$/.test(token)) return false;
  const { data } = await crmDatabase().from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "relay-check").is("used_at", null).gt("expires_at", new Date().toISOString()).select("token");
  return Boolean(data?.length);
}

/** Vérification sans danger : le relais WhatsApp (Supabase) répond-il ? Renvoie seulement l'état des modèles. */
export async function GET(req: Request) {
  // ?create=1 crée les 2 modèles fixes du package et de la relance s'ils n'existent pas encore (sans effet sinon).
  await applyStoredSecrets();
  const sp = new URL(req.url).searchParams;
  // Envois de test, compte Brevo et accès Meta : réservés (clé serveur ou jeton à usage unique). Les états de modèles restent publics.
  if (["test", "brevo", "meta", "wa"].some(k => sp.has(k)) && !(await allowed(req, sp.get("token") || ""))) return NextResponse.json({ ok: false, error: "Non autorisé" }, { status: 401 });
  if (sp.get("test") === "newsletter") {
    try { return NextResponse.json({ ok: true, ...(await sendNewsletterPreview()), to: "khelifamansour@hotmail.fr" }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  if (sp.get("test") === "sms") {
    // SMS de test vers les numéros du fondateur uniquement.
    const to = sp.get("to") === "0689781710" ? "0689781710" : "0628261446";
    try { const id = await sendSms(to, smsText("Mansour")); return NextResponse.json({ ok: true, to, id }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  if (sp.get("brevo") === "events") return NextResponse.json({ ok: true, events: await brevoEvents("khelifamansour@hotmail.fr") });
  if (sp.get("meta") === "token") {
    // Durée de validité de l'accès Facebook/Instagram (sans jamais afficher la clé).
    const t = process.env.FACEBOOK_PAGE_ACCESS_TOKEN || "";
    if (!t) return NextResponse.json({ ok: false, error: "Aucun accès Meta enregistré" });
    const r = await fetch(`https://graph.facebook.com/v22.0/debug_token?input_token=${encodeURIComponent(t)}&access_token=${encodeURIComponent(t)}`, { cache: "no-store" });
    const d = (await r.json().catch(() => ({})))?.data || {};
    const fmt = (s?: number) => (s ? new Date(s * 1000).toISOString() : "jamais");
    return NextResponse.json({ ok: !!d.is_valid, type: d.type, expires: fmt(d.expires_at), data_access_expires: fmt(d.data_access_expires_at), scopes: d.scopes || [] });
  }
  if (sp.get("brevo") === "account") return NextResponse.json({ ok: true, account: await brevoAccount() });
  if (sp.get("brevo") === "budget") return NextResponse.json({ ok: true, budget: await marketingEmailBudget() });
  if (sp.get("brevo") === "today") return NextResponse.json({ ok: true, credits: await emailCreditsLeft(true), reserve: EMAIL_RESERVE, counter: await emailCounterToday(sp.get("day") || undefined) });
  if (sp.get("wa") === "health" || sp.get("wa") === "subscribe") {
    try { return NextResponse.json({ ok: true, result: await waAdmin(sp.get("wa") as "health" | "subscribe") }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  if (sp.get("brevo") === "domains") return NextResponse.json({ ok: true, domains: await brevoDomains() });
  if (sp.get("test") === "brevo") {
    const from = sp.get("from") || "";
    if (/^[a-z0-9._-]+@easydrive-auto\.(store|fr)$/i.test(from)) setSenderOverride(from);
    // Envoie au fondateur seulement (hotmail) l'e-mail 1 tel que les clients le recevront.
    try { await copyToOwner("email1"); return NextResponse.json({ ok: true, sent: "e-mail 1 envoyé à khelifamansour@hotmail.fr" }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  if (sp.get("test") === "owner") {
    try { return NextResponse.json({ ok: true, ...(await sendOwnerTestPackage()) }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  const create = sp.get("create") === "1";
  // ?template=conseils-batterie (&create=1) : état (ou soumission à Meta) du seul modèle des conseils batterie, et taille de la file. N'envoie rien.
  if (sp.get("template") === "conseils-batterie") {
    try { const q = await batteryQueue(); return NextResponse.json({ ok: true, template: await batteryTemplateStatus(create), queued: q.queue.length, sentToday: q.sentToday, whatsappSending: process.env.WHATSAPP_SENDING === "on" }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  // ?template=relance-prospect (&create=1) : état (ou soumission à Meta) du modèle de relance des prospects de Hana. N'envoie rien.
  if (sp.get("template") === "relance-prospect") {
    try { return NextResponse.json({ ok: true, template: await relanceTemplateStatus(create), whatsappSending: process.env.WHATSAPP_SENDING === "on" }); }
    catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
  }
  try { return NextResponse.json({ ok: true, templates: await packageTemplateStatus(create) }); }
  catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur" }, { status: 502 }); }
}
