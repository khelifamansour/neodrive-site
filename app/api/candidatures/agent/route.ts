import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { crmDatabase } from "../../../../lib/crm-agent";
import { readSettings, t9 } from "../../../../lib/recruit-auto";
import { recruiterReply } from "../../../../lib/recruit-agent";

export const dynamic = "force-dynamic";

/**
 * Agent recruteur WhatsApp (persona recruteur de Hana), appelé par supabase/functions/neodrive-whatsapp-agent
 * pour tout message venant d'un numéro de candidat (job_applications / job_invitations).
 * Réponse { handled: false } quand l'option « Agent recruteur Hana » (recruit_auto_settings.hana_recruiter) est décochée.
 *   POST https://www.easydrive-auto.fr/api/candidatures/agent  (Authorization: Bearer <clé service Supabase>)
 *   { phone, text, history? }  →  { handled: true, reply, escalate }  : Hana envoie `reply` au lieu de sa réponse commerciale.
 */
export async function POST(req: Request) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || req.headers.get("authorization") !== `Bearer ${key}`) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const s = await readSettings(db);
  if (!s.hana_recruiter) return NextResponse.json({ ok: true, handled: false, reason: "agent recruteur désactivé" });
  await applyStoredSecrets();
  const b = await req.json().catch(() => ({})) as { phone?: string; text?: string; history?: { role: "user" | "assistant"; content: string }[] };
  const r = await recruiterReply(b.phone, String(b.text || ""), Array.isArray(b.history) ? b.history : []);
  if (!r.candidate || !r.reply) return NextResponse.json({ ok: true, handled: false, ...(r.candidate ? { escalate: true } : {}) });
  await db.from("recruit_log").insert({ poste: r.poste, phone9: t9(b.phone), full_name: r.name, kind: "auto", note: `WhatsApp — candidat : « ${String(b.text || "").slice(0, 300)} » → Hana (recruteur) : « ${r.reply.slice(0, 500)} »${r.escalate ? " — À TRAITER PAR LE FONDATEUR" : ""}` });
  return NextResponse.json({ ok: true, handled: true, reply: r.reply, escalate: r.escalate });
}
