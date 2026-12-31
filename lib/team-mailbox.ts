/**
 * Adresses d'équipe sur le domaine inbound Brevo (règle du fondateur, 16/12) : rh@<domaine> → messagerie de la coordinatrice (rôle « support »),
 * logistique@<domaine> → messagerie de la logistique. Le membre répond depuis sa messagerie (action « mail_reply » de l'espace équipe) :
 * tout passe par le système, couper l'accès du membre suffit à couper la boîte.
 * Le mail arrive dans « 📬 Messagerie » du membre (jamais rangé en compta). Aucune réponse automatique.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { replyText } from "./crm-replies";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export const MAILBOXES: Record<string, { role: string; label: string }> = { rh: { role: "support", label: "RH" }, logistique: { role: "logistique", label: "Logistique" }, commercial: { role: "closer", label: "Commercial" }, pros: { role: "pros", label: "Professionnels" } };
/** Boîte d'équipe d'un rôle (adresse de réponse des mails envoyés depuis la messagerie), sinon null. */
export const mailboxForRole = (role: string) => Object.keys(MAILBOXES).find(k => MAILBOXES[k].role === role) || null;
const pick = (o: Row, k: string) => { const real = Object.keys(o).find(x => x.toLowerCase() === k.toLowerCase()); return real ? o[real] : undefined; };

/** Boîte d'équipe visée (rh@…) dans To / Cc / destinataires, sinon null. */
export function teamMailbox(item: Row): string | null {
  const blob = JSON.stringify([pick(item, "To"), pick(item, "Cc"), pick(item, "Recipients")].filter(Boolean)).toLowerCase();
  for (const box of Object.keys(MAILBOXES)) if (new RegExp(`(^|[^a-z0-9._-])${box}@[a-z0-9.-]+`).test(blob)) return box;
  return null;
}

/** Range le mail dans la messagerie du ou des membres du rôle. Renvoie true si le mail était pour une boîte d'équipe. */
export async function handleTeamMailbox(db: SupabaseClient, item: Row): Promise<boolean> {
  const box = teamMailbox(item); if (!box) return false;
  const cfg = MAILBOXES[box];
  const { data: ms } = await db.from("team_members").select("id").eq("role", cfg.role).eq("active", true).or("is_test.is.null,is_test.eq.false");
  const from = pick(item, "From"); const fromTxt = typeof from === "object" && from ? `${from.Name || ""} <${from.Address || ""}>`.trim() : String(from || "");
  const subject = String(pick(item, "Subject") || "(sans objet)").slice(0, 160);
  const att = Array.isArray(pick(item, "Attachments")) ? (pick(item, "Attachments") as Row[]).map(a => String(a.Name || "")).filter(Boolean) : [];
  const body = [`De : ${fromTxt}`, "", replyText(item) || "(message vide)", att.length ? `\n📎 Pièces jointes (${att.length}) : ${att.join(", ")} — demandez-les à Mansour si besoin.` : ""].join("\n").slice(0, 4000);
  for (const m of ms || []) await db.from("team_messages").insert({ member_id: m.id, direction: "fondateur", kind: "message", source: "systeme", title: `📧 ${cfg.label} : ${subject}`, body });
  return true;
}
