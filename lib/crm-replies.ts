/**
 * Réponses des clients aux mails envoyés depuis l'espace équipe (« ✉️ Contacter »).
 * Le mail part avec Reply-To client-<id>-<signature>@<domaine inbound Brevo> (lib/crm-contact.ts replyAddress) ;
 * Brevo Inbound Parsing envoie la réponse au webhook app/api/compta/inbound, qui la passe ici AVANT la compta (jamais rangée en facture).
 * Ici : réponse enregistrée dans crm_messages (inbound, email), ligne dans l'historique de la fiche, notification au membre
 * propriétaire (« 📬 Messagerie » + alerte « Du nouveau » + carte en tête de liste). Aucune réponse automatique au client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { replyLeadId } from "./crm-contact";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const pick = (o: Row, ...keys: string[]) => { for (const k of keys) { const real = Object.keys(o).find(x => x.toLowerCase() === k.toLowerCase()); if (real && o[real] != null) return o[real]; } return undefined; };
const htmlToText = (h: string) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();

/** Fiche visée par un e-mail reçu (adresse client-<id>-<sig>@ dans To / Cc / destinataires), sinon null. */
export function clientReplyLead(item: Row): number | null {
  const blob = JSON.stringify([pick(item, "To"), pick(item, "Cc"), pick(item, "Recipients"), pick(item, "ReplyTo")].filter(Boolean));
  for (const m of blob.toLowerCase().matchAll(/client-\d{1,12}-[a-f0-9]{10}@[a-z0-9.-]+/g)) { const id = replyLeadId(m[0]); if (id) return id; }
  return null;
}

/** Texte de la réponse sans le message cité (« Le … a écrit : », lignes « > »…). */
export function replyText(item: Row): string {
  const md = String(pick(item, "ExtractedMarkdownMessage") || "").trim();
  let t = md || String(pick(item, "RawTextBody") || "").trim() || htmlToText(String(pick(item, "RawHtmlBody") || ""));
  t = t.replace(/\r\n/g, "\n");
  const cut = t.search(/\n\s*(Le .{3,120}a écrit\s*:|On .{3,120}wrote\s*:|-{2,}\s*(Message d'origine|Original Message)|De\s*:.*\n.*(Envoy|Date)|From\s*:.*\n.*(Sent|Date))/i);
  if (cut > 0) t = t.slice(0, cut);
  t = t.split("\n").filter(l => !/^\s*>/.test(l)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return t.slice(0, 3000);
}

/** Enregistre la réponse d'un client. Renvoie l'id de la fiche (ou null si l'adresse n'est pas une adresse client valable). */
export async function handleClientReply(db: SupabaseClient, item: Row): Promise<{ lead_id: number; duplicate?: boolean } | null> {
  const leadId = clientReplyLead(item); if (!leadId) return null;
  const { data: lead } = await db.from("leads").select("id,nom,historique,assigned_to").eq("id", leadId).maybeSingle();
  if (!lead) return null;
  const mid = String(pick(item, "MessageId", "Message-Id") || "").slice(0, 300) || null;
  if (mid) { const { data: ex } = await db.from("crm_messages").select("id").eq("lead_id", leadId).eq("provider_message_id", mid).limit(1); if (ex?.length) return { lead_id: leadId, duplicate: true }; }
  const subject = String(pick(item, "Subject") || "").slice(0, 200);
  const text = replyText(item) || "(réponse sans texte, peut-être une pièce jointe)";
  const atts = pick(item, "Attachments"); const nAtt = Array.isArray(atts) ? atts.length : 0;
  const body = `${text}${nAtt ? `\n\n📎 ${nAtt} pièce${nAtt > 1 ? "s" : ""} jointe${nAtt > 1 ? "s" : ""} (non ouverte${nAtt > 1 ? "s" : ""})` : ""}`;
  const now = new Date(); const at = now.toISOString();
  await db.from("crm_messages").insert({ lead_id: leadId, direction: "inbound", channel: "email", body: subject ? `${subject}\n\n${body}` : body, provider_message_id: mid, status: "received", ai_generated: false });
  const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
  const line = `[${stamp}] 📩 Réponse du client par mail : « ${body.replace(/\s+/g, " ").slice(0, 600)} »`;
  await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, updated_at: at }).eq("id", leadId);
  const owner = Number(lead.assigned_to) || 0;
  if (owner) {
    const nom = String(lead.nom || "").trim().split(/\s+/)[0] || "Un client";
    await db.from("team_messages").insert({ member_id: owner, direction: "fondateur", kind: "message", source: "systeme", lead_id: leadId, title: `📩 ${nom} a répondu à votre mail`, body: `${body.slice(0, 1500)}\n\nOuvrez la fiche pour le rappeler.` });
  }
  return { lead_id: leadId };
}
