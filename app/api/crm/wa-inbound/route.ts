import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { crmDatabase, normalizePhone } from "../../../../lib/crm-agent";

export const dynamic = "force-dynamic";

/**
 * Appelé par l'agent WhatsApp (Hana) à chaque message reçu : crée ou met à jour la fiche du contact dans le CRM
 * (source « whatsapp » ou « pub_meta »). Les demandes de rappel sont détectées par Hana elle-même (qualification,
 * « Souhaitez-vous être rappelé ? ») et alertées via /api/crm/hana-alerts : plus d'alerte par mot-clé ici (doublons, faux positifs).
 * La fiche est marquée comme déjà en conversation pour ne pas recevoir le package WhatsApp automatique en double.
 */
export async function POST(req: Request) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || req.headers.get("authorization") !== `Bearer ${key}`) return NextResponse.json({ ok: false }, { status: 401 });
  await applyStoredSecrets();
  const b = await req.json().catch(() => null) as { phone?: string; name?: string; text?: string; fromAd?: boolean } | null;
  const phone = normalizePhone(b?.phone);
  if (!phone) return NextResponse.json({ ok: false, error: "phone" }, { status: 400 });
  const text = String(b?.text || "").slice(0, 500);
  const now = new Date().toISOString();
  const db = crmDatabase();
  const { data: lead } = await db.from("leads").select("id,nom,source,phase,history,commentaire").eq("telephone", phone).maybeSingle();
  let id = lead?.id as number | undefined;
  if (!lead) {
    const ins = await db.from("leads").insert({
      nom: String(b?.name || "").slice(0, 80) || "Contact WhatsApp", telephone: phone,
      source: b?.fromAd ? "pub_meta" : "whatsapp", statut: "Contacté", phase: "Attente réponse",
      whatsapp_opt_in: true, ai_enabled: true, lead_score: b?.fromAd ? 60 : 50, last_inbound_at: now, last_contact_at: now,
      commentaire: `1er message WhatsApp : ${text}`.slice(0, 500),
      history: [{ type: "package", channel: "whatsapp_inbound", sent_at: now }, { type: "whatsapp_inbound", at: now, from_ad: !!b?.fromAd }],
    }).select("id").single();
    id = ins.data?.id;
  } else {
    const patch: Record<string, unknown> = { last_inbound_at: now, updated_at: now };
    if (b?.fromAd && lead.source !== "pub_meta") patch.source = "pub_meta";
    await db.from("leads").update(patch).eq("id", lead.id);
  }
  return NextResponse.json({ ok: true, id, created: !lead });
}
