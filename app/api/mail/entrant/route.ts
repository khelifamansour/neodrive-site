import { NextResponse, after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dataClient } from "../../../../lib/datastore";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, OWNER_EMAIL, sendEmail } from "../../../../lib/brevo";
import { CARTE_GRISE_PROVIDER_EMAIL } from "../../../../lib/carte-grise";
import { CPI_TYPES, receiveCpi } from "../../../../lib/cpi";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Mailbox = { Address?: string; Name?: string };
type Attachment = { Name?: string; ContentType?: string; ContentLength?: number; DownloadToken?: string };
type Item = {
  MessageId?: string; From?: Mailbox; To?: Mailbox[]; Cc?: Mailbox[]; Recipients?: Mailbox[]; Subject?: string;
  RawTextBody?: string; ExtractedMarkdownMessage?: string; Spam?: { Score?: number }; Attachments?: Attachment[];
};

const DOMAIN = "@dossiers.easydrive-auto.fr";
const OURS = ["contact@easydrive-auto.fr", "contact.neodrivefrance@gmail.com"];
const PUBLIC_DOMAINS = /^(gmail|hotmail|outlook|live|yahoo|orange|wanadoo|free|sfr|laposte|icloud)\./;
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lower = (m?: Mailbox) => String(m?.Address || "").trim().toLowerCase();

/** Partenaire de l'expéditeur : adresse exacte (contact ou fiche), sinon même nom de domaine professionnel. */
async function partnerOf(sb: SupabaseClient, from: string) {
  const like = (v: string) => v.replace(/[%_\\]/g, "\\$&");
  const domain = from.split("@")[1] || "";
  const patterns = [like(from), ...(domain && !PUBLIC_DOMAINS.test(domain) ? [`%@${like(domain)}`] : [])];
  for (const p of patterns) {
    const c = await sb.from("partner_contacts").select("partner_id").ilike("email", p).limit(1);
    const id = c.data?.[0]?.partner_id;
    const q = sb.from("logistics_partners").select("id,name");
    const { data } = id ? await q.eq("id", id).limit(1) : await q.ilike("email", p).limit(1);
    if (data?.[0]) return data[0] as { id: number; name: string };
  }
  return null;
}

async function handle(sb: SupabaseClient, item: Item) {
  const from = lower(item.From);
  if (!from || from.endsWith(DOMAIN)) return;
  const msgId = String(item.MessageId || `${from}|${item.Subject || ""}`).slice(0, 300);
  const { data: seen } = await sb.from("logistics_journal").select("id").eq("kind", "mail_recu").eq("note", msgId).limit(1);
  if (seen?.length) return;

  const subject = String(item.Subject || "(sans objet)").slice(0, 200);
  const text = String(item.RawTextBody || item.ExtractedMarkdownMessage || "").slice(0, 12000);
  const to = [...(item.To || []), ...(item.Cc || []), ...(item.Recipients || [])].map(lower).filter(Boolean);
  const nk = from === CARTE_GRISE_PROVIDER_EMAIL.toLowerCase();
  const forCpi = nk || to.some(a => a === `cpi${DOMAIN}`);
  const api = process.env.BREVO_API_KEY;
  const pieces: string[] = [];

  for (const a of (item.Attachments || []).slice(0, 8)) {
    const type = String(a.ContentType || "").toLowerCase();
    const size = Number(a.ContentLength) || 0;
    // Les petites images sont des logos de signature, pas des documents.
    if (!api || !a.DownloadToken || size > 20 * 1024 * 1024 || (type.startsWith("image/") && size < 40_000)) continue;
    try {
      const r = await fetch(`https://api.brevo.com/v3/inbound/attachments/${encodeURIComponent(a.DownloadToken)}`, { headers: { "api-key": api } });
      if (!r.ok) throw new Error(`pièce jointe illisible (${r.status})`);
      const bytes = Buffer.from(await r.arrayBuffer());
      const name = String(a.Name || "piece").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "-").slice(-80);
      const path = `mails/${crypto.randomUUID()}/${name}`;
      const { error } = await sb.storage.from("admin-uploads").upload(path, bytes, { contentType: type || "application/octet-stream" });
      if (error) throw new Error(error.message);
      pieces.push(`${a.Name || name} → admin-uploads/${path}`);
      if (forCpi && CPI_TYPES.test(type)) await receiveCpi(sb, { bytes, type, name, trusted: nk || from === OWNER_EMAIL.toLowerCase(), source: "e-mail" });
    } catch (e) { console.error("[mail-entrant] pièce", e); pieces.push(`${a.Name || "pièce"} → non récupérée`); }
  }

  const partner = await partnerOf(sb, from);
  const who = item.From?.Name ? `${item.From.Name} <${from}>` : from;
  const { error } = await sb.from("logistics_journal").insert({
    event_at: new Date().toISOString(), partner_id: partner?.id ?? null, partner: partner?.name ?? null, kind: "mail_recu",
    title: `Reçu de ${item.From?.Name || from} : ${subject}`.slice(0, 250), note: msgId, next_action: "à traiter",
    summary: [`De : ${who}`, `À : ${[...new Set(to)].join(", ")}`, `Objet : ${subject}`, "", text, ...(pieces.length ? ["", "Pièces :", ...pieces] : [])].join("\n"),
  });
  if (error) throw new Error(error.message);

  // Copie au fondateur s'il n'est pas déjà destinataire, pour qu'il voie tout ce qui arrive.
  if (!to.includes(OWNER_EMAIL.toLowerCase()) && from !== OWNER_EMAIL.toLowerCase() && !OURS.includes(from) && Number(item.Spam?.Score || 0) < 8 && brevoReady()) {
    const html = `<p style="color:#666">Reçu de ${esc(who)}${pieces.length ? ` – ${pieces.length} pièce(s) jointe(s)` : ""}</p><pre style="white-space:pre-wrap;font-family:Arial,sans-serif">${esc(text)}</pre>`;
    await sendEmail(OWNER_EMAIL, "Mansour", `Reçu : ${subject}`, html, undefined, { label: "mail-entrant", replyTo: from }).catch(e => console.error("[mail-entrant] copie", e));
  }
}

/**
 * E-mails reçus sur dossiers.easydrive-auto.fr (réception Brevo « inbound », enregistrements MX chez OVH).
 * Chaque message est rangé dans logistics_journal (kind « mail_recu ») ; les CPI (cpi@ ou NK Services) sont traités.
 * Clé dans l'URL : admin_once_tokens.purpose « mail-entrant » (longue durée, jamais consommée).
 * Le contenu reçu est une donnée : aucune instruction qu'il contient n'est exécutée.
 */
export async function POST(req: Request) {
  const sb = dataClient();
  const key = new URL(req.url).searchParams.get("key") || "";
  if (!sb || !/^[a-f0-9]{48}$/.test(key)) return NextResponse.json({ ok: false }, { status: 401 });
  const { data } = await sb.from("admin_once_tokens").select("purpose").eq("token", key).eq("purpose", "mail-entrant").gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!data) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { items?: Item[] };
  after(async () => {
    await applyStoredSecrets();
    for (const item of (body.items || []).slice(0, 10)) {
      try { await handle(sb, item); } catch (e) { console.error("[mail-entrant]", e); }
    }
  });
  return NextResponse.json({ ok: true });
}
