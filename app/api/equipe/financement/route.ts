import { NextResponse } from "next/server";
import { logActivity, teamSession } from "../../../../lib/team";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { OWNER_EMAIL, brevoReady, sendEmail, sendSms } from "../../../../lib/brevo";
import { creditSms, frMobile, shortLink } from "../../../../lib/credit";
import { CREDIT_WARNING, loanFor } from "../../../../lib/neodrive-finance";
import { parisDate, parisDayStart } from "../../../../lib/team-day";
import { NE_PAS_APPELER, reservedIndex } from "../../../../lib/team-reserved";
import { CONTACTS, RESULTS, SITUATION_FIELDS, applyResult, cleanSituation, isResult, type FinRow } from "../../../../lib/financement-suivi";
import { FIN_COLUMNS, financementQueue, isTest } from "../../../../lib/financement-suivi-server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const clean = (v: unknown, n = 600) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

/** Espace équipe, bloc « Financements à suivre » : réservé aux membres ayant la section « financement ». */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const ctx = await teamSession(req); if (!ctx) return fail("Non connecté", 401);
  const member = ctx.member as typeof ctx.member & { sections?: string[]; view_as?: number | null; is_test?: boolean | null };
  if (!(member.sections || []).includes("financement")) return fail("Accès réservé au suivi des financements.", 403);
  const db = ctx.db; const who = String(member.name || "").split(/\s+/)[0];

  if (b.action === "list") return NextResponse.json({ ok: true, ...(await financementQueue(db)), results: RESULTS, fields: SITUATION_FIELDS, contacts: CONTACTS, read_only: Boolean(member.view_as || member.is_test) });
  if (member.view_as || member.is_test) return fail("Compte de test : lecture seule (rien n'est modifié).", 403);

  // Le bandeau des retards ne se ferme qu'avec un motif, gardé dans l'activité.
  if (b.action === "banner_close") {
    const reason = clean(b.reason, 200); if (reason.length < 4) return fail("Écrivez pourquoi vous reportez (quelques mots).");
    await logActivity(member.id, "financement_bandeau", null, { reason });
    return NextResponse.json({ ok: true });
  }

  const id = Number(b.id); if (!Number.isInteger(id) || id <= 0) return fail("Demande inconnue.");
  const { data } = await db.from("financement_etudes").select(FIN_COLUMNS).eq("id", id).maybeSingle();
  if (!data) return fail("Demande introuvable.", 404);
  const r = data as unknown as FinRow & { prenom: string; nom: string; telephone: string; email: string | null; total: number | null; token: string | null; journal: FinRow["journal"] };
  if ((await reservedIndex(db)).has({ telephone: r.telephone, email: r.email })) return fail(NE_PAS_APPELER, 409);
  const journal = Array.isArray(r.journal) ? r.journal : [];
  const at = new Date().toISOString();

  if (b.action === "result") {
    if (!isResult(b.result)) return fail("Choisissez le résultat de l'appel.");
    const note = clean(b.note); if (note.length < 3) return fail("Écrivez un commentaire, même court.");
    const situation = cleanSituation(b.situation);
    const next = applyResult(r, b.result, b.sent === true, parisDate());
    const label = RESULTS.find(x => x.key === b.result)!.label;
    const { error } = await db.from("financement_etudes").update({ ...next, situation: Object.keys(situation).length ? situation : null, journal: [...journal, { at, by: who, by_id: Number(member.id), result: b.result, text: `${label} : ${note}` }] }).eq("id", id);
    if (error) return fail("Pas enregistré, réessayez.", 500);
    await logActivity(member.id, "financement_resultat", null, { financement_id: id, result: b.result });
    if (b.result === "accepte" && !isTest(r)) {
      await applyStoredSecrets();
      if (brevoReady()) await sendEmail(OWNER_EMAIL, "NeoDrive", `Crédit accepté : ${r.prenom} ${r.nom}`, `<p><b>${esc(`${r.prenom} ${r.nom}`)}</b> · ${esc(r.telephone)}</p><p>Noté par ${esc(who)} : ${esc(note)}</p><p>À faire : confirmer la réservation avec le client (c'est à vous, pas à l'équipe).</p>`, undefined, { label: "financement" }).catch(e => console.error("[FIN] mail fondateur", e));
    }
    return NextResponse.json({ ok: true, next });
  }

  // Envoi du lien, seulement à la demande du client.
  if (b.action === "link") {
    const channel = b.channel === "mail" ? "mail" : "sms";
    if (!r.token) return fail("Lien indisponible pour cette demande.");
    if (isTest(r)) return fail("Fiche d'essai : aucun message n'est envoyé.", 409);
    const p9 = String(r.telephone).replace(/\D/g, "").slice(-9);
    const { data: black } = await db.from("whatsapp_blacklist").select("phone").ilike("phone", `%${p9}`).limit(1);
    if (black?.length) return fail("Cette personne ne doit plus recevoir de messages.", 409);
    const since = parisDayStart().toISOString();
    if (r.lien_envoye_at && r.lien_envoye_at >= since) return fail("Le lien lui a déjà été envoyé aujourd'hui.", 409);
    const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }));
    if (hour < 8 || hour >= 21) return fail("Les messages partent de 8 h à 21 h.", 409);
    const link = shortLink({ id: r.id, token: r.token }), montant = loanFor(r.total ?? 6490);
    await applyStoredSecrets();
    if (!brevoReady()) return fail("Envoi indisponible pour le moment.", 503);
    try {
      if (channel === "sms") {
        const mobile = frMobile(r.telephone); if (!mobile) return fail("Pas de numéro de portable français.");
        await sendSms(mobile, creditSms(r.prenom, link, montant), "transactional", { force: true });
      } else {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r.email || ""))) return fail("Pas d'adresse e-mail sur cette demande.");
        const contacts = CONTACTS.slice(1).map(c => `<li><b>${esc(c.nom)}</b> : ${esc(c.detail)}</li>`).join("");
        await sendEmail(String(r.email), `${r.prenom} ${r.nom}`, "Votre demande de crédit NeoDrive", `<p>Bonjour ${esc(r.prenom)},</p><p>Comme demandé, voici le lien pour faire votre demande de crédit pour la NeoDrive Confort : <a href="${link}">${link}</a></p><p>Montant à demander : <b>${montant} €</b>.</p><p>Vous pouvez aussi vous adresser à :</p><ul>${contacts}</ul><p>Une question ? 06 89 78 17 10</p><p>${CREDIT_WARNING}</p><p>L'équipe NeoDrive</p>`, undefined, { label: "financement", replyTo: OWNER_EMAIL });
      }
    } catch (e) { console.error("[FIN] envoi", e); return fail("Envoi impossible, réessayez.", 502); }
    await db.from("financement_etudes").update({ lien_envoye_at: at, journal: [...journal, { at, by: who, by_id: Number(member.id), text: `Lien envoyé par ${channel === "sms" ? "SMS" : "e-mail"}` }] }).eq("id", id);
    await logActivity(member.id, "financement_lien", null, { financement_id: id, channel });
    return NextResponse.json({ ok: true });
  }

  return fail("Action inconnue.");
}
