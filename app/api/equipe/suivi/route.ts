import { NextResponse } from "next/server";
import { colleagueWho, roleLabel } from "../../../../lib/team-anon";
import { scrubResponse } from "../../../../lib/team-reserved";
import { crmDatabase } from "../../../../lib/crm-agent";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TEAM_COOKIE, logActivity, teamSession } from "../../../../lib/team";
import { parisDate } from "../../../../lib/team-day";
import { prepMessage } from "../../../../lib/carte-grise";
import { dossierPayState, findDossier, sendDossierToProvider } from "../../../../lib/carte-grise-server";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { SITE } from "../../../../lib/brevo";
import { BLOCKED_DAYS, NEED_PAYMENT, READ_ONLY, STEPS, canTick, isStepKey, memberSuiviRoles, nextStep, stepStates, suiviAllowed, type Dossier, type ResaForSuivi, type Suivi } from "../../../../lib/reservation-suivi";

/**
 * Espace équipe – onglet « 📋 Suivi des réservations » (section « sav » ou « logistique », rôle support / logistique, ou compte de test view_as).
 * Une carte par réservation en cours (Nouvelle, Confirmée, Planifiée) + livrées depuis 30 jours. Jamais les annulées.
 * Rien n'est envoyé au client depuis cet onglet : l'équipe copie un texte ou ouvre WhatsApp elle-même.
 * Les coches vont dans reservations.suivi et une ligne est ajoutée aux notes de la réservation.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type DB = SupabaseClient;
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const OPEN = ["Nouvelle", "Confirmée", "Planifiée"];
const RES_COLS = "id,created_at,updated_at,statut,prenom,nom,telephone,adresse,code_postal,ville,departement,modele,couleur,date_promise,creneau,livre_at,cg_prep_token,pack_sent_at,livraison_partner_id,livraison_cout_ht,livraison_mode,paiement_confirme_at,avis_demande_at,avis_google,avis_at,suivi,notes,lead_id";

const clean = (v: unknown, n = 500) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const deny = () => { const r = NextResponse.json({ ok: false, error: "Session expirée : reconnectez-vous.", logout: true }, { status: 401 }); r.cookies.set(TEAM_COOKIE, "", { path: "/", maxAge: 0 }); return r; };
const first = (s: unknown) => String(s || "").trim().split(/\s+/)[0] || "";
const dayFr = (d = new Date()) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;

/** Ajoute « [16/12/2026] Sandra – texte » à la fin des notes de la réservation (relue juste avant pour ne rien écraser). */
async function appendNote(db: DB, id: number, line: string) {
  const { data } = await db.from("reservations").select("notes").eq("id", id).maybeSingle();
  const notes = String(data?.notes || "").trim();
  await db.from("reservations").update({ notes: notes ? `${notes}\n${line}` : line }).eq("id", id);
}

async function load(db: DB, member: Row) {
  const since30 = Date.now() - 30 * 86400e3;
  const [{ data: open }, { data: done }, { data: team }] = await Promise.all([
    db.from("reservations").select(RES_COLS).in("statut", OPEN).order("created_at", { ascending: true }).limit(300),
    db.from("reservations").select(RES_COLS).eq("statut", "Livrée").gte("updated_at", new Date(Date.now() - 120 * 86400e3).toISOString()).limit(300),
    db.from("team_members").select("id,name,role,active,revoked_at").limit(200),
  ]);
  const recentDone = ((done || []) as Row[]).filter(r => { const at = r.livre_at || (r.date_promise ? `${r.date_promise}T12:00:00Z` : r.created_at); return Date.parse(at) >= since30; });
  const list = [...((open || []) as Row[]), ...recentDone].filter(r => r.statut !== "Annulée");
  const ids = list.map(r => Number(r.id));
  const leadIds = [...new Set(list.map(r => Number(r.lead_id)).filter(Boolean))];
  const partnerIds = [...new Set(list.map(r => Number(r.livraison_partner_id)).filter(Boolean))];
  const [{ data: dossiers }, { data: leads }, { data: partners }, { data: confirms }] = await Promise.all([
    ids.length ? db.from("carte_grise_dossiers").select("reservation_id,status,created_at,sent_to_provider_at").in("reservation_id", ids).neq("status", "annulé").order("created_at", { ascending: false }).limit(1000) : Promise.resolve({ data: [] as Row[] }),
    leadIds.length ? db.from("leads").select("id,assigned_to").in("id", leadIds).limit(1000) : Promise.resolve({ data: [] as Row[] }),
    partnerIds.length ? db.from("logistics_partners").select("id,name").in("id", partnerIds).limit(500) : Promise.resolve({ data: [] as Row[] }),
    db.from("team_activity").select("member_id,detail").eq("action", "reservation_confirmed").order("at", { ascending: false }).limit(2000),
  ]);
  const teamById = new Map(((team || []) as Row[]).map(m => [Number(m.id), m]));
  // Un ancien membre (accès coupé) n'est jamais nommé aux autres.
  // Chaque membre travaille séparément : un collègue apparaît par sa fonction, jamais par son nom.
  const selfId = Number(member.view_as || member.id);
  const who = colleagueWho((team || []) as { id: number; name: string; role: string }[], selfId);
  const nameOf = (id: unknown) => { const m = teamById.get(Number(id)); return !m ? "" : Number(m.id) === selfId ? first(m.name) : m.active && !m.revoked_at ? roleLabel(m.role) : ""; };
  const OWNERS: Record<string, string> = { support: roleLabel("support"), logistique: roleLabel("logistique"), fondateur: "Mansour", vendeur: "Vendeur" };
  const dossierBy = new Map<number, Dossier>(); for (const d of (dossiers || []) as Row[]) if (!dossierBy.has(Number(d.reservation_id))) dossierBy.set(Number(d.reservation_id), { status: String(d.status || ""), created_at: d.created_at, sent_to_provider_at: d.sent_to_provider_at });
  const leadOwner = new Map(((leads || []) as Row[]).map(l => [Number(l.id), l.assigned_to]));
  const confirmedBy = new Map<number, number>(); for (const a of (confirms || []) as Row[]) { const rid = Number(a.detail?.reservation_id); if (rid && !confirmedBy.has(rid)) confirmedBy.set(rid, Number(a.member_id)); }
  const pname = new Map(((partners || []) as Row[]).map(p => [Number(p.id), String(p.name)]));
  const myRoles = memberSuiviRoles(member as { role: string; sections?: string[] });
  const readOnly = Boolean(member.view_as) || Boolean(member.is_test);
  const today = parisDate();

  const cards = list.map(r => {
    const id = Number(r.id);
    const sellerId = leadOwner.get(Number(r.lead_id)) || confirmedBy.get(id);
    const seller = sellerId ? nameOf(sellerId) || "Vendeur" : "Mansour (site)";
    const states = stepStates(r as ResaForSuivi, { dossier: dossierBy.get(id) || null, partnerName: r.livraison_partner_id ? pname.get(Number(r.livraison_partner_id)) || null : null });
    const nx = nextStep(states, r.created_at);
    const steps = states.map(st => {
      const def = STEPS.find(s => s.key === st.key)!;
      const owner = def.role === "vendeur" ? seller : def.key === "livree" ? `${OWNERS.logistique} + livreur` : def.key === "cg_lance" ? `${OWNERS.support} (après accord de Mansour)` : OWNERS[def.role];
      const tickable = !readOnly && !st.done && !st.skipped && def.manual && canTick(member as { role: string; sections?: string[] }, st.key) && !(NEED_PAYMENT.includes(st.key) && !r.paiement_confirme_at) && !(def.afterDelivery && r.statut !== "Livrée" && !r.livre_at);
      const untickable = !readOnly && st.done && !st.auto && st.by_id === Number(member.id) && !!st.at && parisDate(new Date(st.at)) === today;
      return { key: st.key, label: def.label, help: def.help, role: def.role, owner, done: st.done, at: st.at, by: st.by ? who(st.by) : st.by, auto: st.auto, detail: st.detail, skipped: st.skipped, tickable, untickable };
    });
    const mine = steps.some(s => !s.done && !s.skipped && (myRoles as string[]).includes(s.role) && !READ_ONLY.includes(s.key));
    const cgLink = r.cg_prep_token ? `${SITE}/carte-grise/preparer/${r.cg_prep_token}` : null;
    const notes = String(r.notes || "").trim().split("\n").filter(Boolean).slice(-4).map(l => l.slice(0, 300));
    // Bouton « envoyer au prestataire » : seulement après validation du paiement par Mansour, sur un dossier pas encore parti.
    const dos = dossierBy.get(id);
    const cg_send = !readOnly && Boolean(r.paiement_confirme_at) && !!dos && !dos.sent_to_provider_at && !["envoyé", "traité"].includes(dos.status);
    return {
      id, cg_send, statut: r.statut, prenom: cap(first(r.prenom) || first(r.nom)) || "Client", ville: r.ville || "", dep: r.departement || String(r.code_postal || "").slice(0, 2),
      modele: r.modele || "", couleur: r.couleur || "", seller, created_at: r.created_at,
      // Toute réservation en vie : la direction s'occupe du client, aucun numéro ne part vers l'équipe.
      tel: "", wa: "", reserve: true, adresse: member.can_see_numbers ? [r.adresse, r.code_postal, r.ville].filter(Boolean).join(" ") : "",
      cg_link: cgLink, cg_message: cgLink ? prepMessage(cap(first(r.prenom)), cgLink) : null,
      steps, next: nx.key, waiting_since: nx.since, waiting_days: nx.days, blocked: !!nx.key && nx.days > BLOCKED_DAYS && nx.key !== "paiement", mine: mine || cg_send, notes,
    };
  });
  // En cours d'abord (les plus anciennes en premier), puis les livrées récentes.
  cards.sort((a, b) => (a.statut === "Livrée" ? 1 : 0) - (b.statut === "Livrée" ? 1 : 0) || Date.parse(a.created_at) - Date.parse(b.created_at));
  return { cards, my_roles: myRoles, read_only: readOnly, owners: OWNERS, blocked_days: BLOCKED_DAYS };
}

export async function POST(req: Request) {
  return scrubResponse(await handle(req), crmDatabase());
}

async function handle(req: Request): Promise<Response> {
  const b = await req.json().catch(() => ({})) as Row;
  const ctx = await teamSession(req); if (!ctx) return deny();
  const member = ctx.member as typeof ctx.member & { sections?: string[]; view_as?: number | null; is_test?: boolean | null };
  if (!suiviAllowed(member)) return fail("Accès réservé au suivi client et à la logistique.", 403);
  const db = ctx.db as DB; const who = first(member.name) || member.name;

  if (b.action === "list") return NextResponse.json({ ok: true, ...(await load(db, member)) });

  // Envoi du dossier carte grise au prestataire (NK Services), copie au fondateur. Verrous : paiement validé par Mansour,
  // réservation réellement payée, pièces obligatoires présentes et analyse non « incomplet ». Aucun forçage possible d'ici.
  if (b.action === "cg_send") {
    if (member.view_as || member.is_test) return fail("Compte de test : rien n'est envoyé.", 403);
    const id = Number(b.id); if (!Number.isInteger(id) || id <= 0) return fail("Réservation inconnue.");
    const { data: r } = await db.from("reservations").select("id,statut,suivi,paiement_confirme_at").eq("id", id).maybeSingle();
    if (!r || !(OPEN.includes(r.statut) || r.statut === "Livrée")) return fail("Réservation introuvable ou annulée.", 404);
    if (!r.paiement_confirme_at) return fail("Impossible : Mansour n'a pas encore validé le paiement.", 403);
    const { data: ds } = await db.from("carte_grise_dossiers").select("id").eq("reservation_id", id).neq("status", "annulé").order("created_at", { ascending: false }).limit(1);
    if (!ds?.length) return fail("Aucun dossier carte grise pour cette réservation : envoyez d'abord le lien au client.", 404);
    const d = await findDossier(db, { dossier_id: ds[0].id });
    if (!d) return fail("Dossier introuvable.", 404);
    const pay = await dossierPayState(db, d);
    if (pay.state !== "payé") return fail(`Impossible : paiement « ${pay.state} » sur la réservation. Voir avec Mansour.`, 403);
    if (!d.doc_check || d.doc_check.overall === "incomplet") return fail("Le dossier n'est pas complet (pièce manquante, à refaire ou pas encore analysée) : voir avec Mansour.", 409);
    await applyStoredSecrets();
    try { await sendDossierToProvider(db, d); }
    catch (e) { const err = e as Error & { status?: number }; return fail(err.message || "Envoi impossible.", err.status || 502); }
    const suivi: Suivi = { ...((r.suivi || {}) as Suivi) };
    suivi.cg_lance = { at: new Date().toISOString(), by: who, by_id: Number(member.id), detail: "Envoyé au prestataire (copie Mansour)" };
    await db.from("reservations").update({ suivi }).eq("id", id);
    await appendNote(db, id, `[${dayFr()}] ${who} – 🪪 Dossier carte grise envoyé au prestataire`);
    await logActivity(member.id, "cg_envoi", null, { reservation_id: id, dossier: d.ref });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "tick" || b.action === "untick" || b.action === "note") {
    if (member.view_as || member.is_test) return fail("Compte de test : lecture seule (rien n'est modifié).", 403);
    const id = Number(b.id); if (!Number.isInteger(id) || id <= 0) return fail("Réservation inconnue.");
    const { data: r } = await db.from("reservations").select("id,statut,suivi,paiement_confirme_at,livre_at").eq("id", id).maybeSingle();
    if (!r || !(OPEN.includes(r.statut) || r.statut === "Livrée")) return fail("Réservation introuvable ou annulée.", 404);
    const stamp = `[${dayFr()}] ${who} –`;

    if (b.action === "note") {
      const text = clean(b.text, 600); if (text.length < 2) return fail("Écrivez la note avant d'enregistrer.");
      await appendNote(db, id, `${stamp} ${text}`);
      await logActivity(member.id, "suivi_note", null, { reservation_id: id });
      return NextResponse.json({ ok: true });
    }

    const key = b.step; if (!isStepKey(key)) return fail("Étape inconnue.");
    const def = STEPS.find(s => s.key === key)!;
    if (key === "paiement") return fail("Seul Mansour valide le paiement.", 403);
    if (READ_ONLY.includes(key)) return fail("Cette étape se met à jour toute seule.", 403);
    if (!canTick(member, key)) return fail("Cette étape ne fait pas partie de votre rôle.", 403);
    const suivi: Suivi = { ...((r.suivi || {}) as Suivi) };

    if (b.action === "tick") {
      if (NEED_PAYMENT.includes(key) && !r.paiement_confirme_at) return fail("Impossible : Mansour n'a pas encore validé le paiement.", 403);
      if (def.afterDelivery && r.statut !== "Livrée" && !r.livre_at) return fail("Cette étape se fait après la livraison.", 403);
      if (suivi[key]) return NextResponse.json({ ok: true });
      const detail = clean(b.detail, 200);
      suivi[key] = { at: new Date().toISOString(), by: who, by_id: Number(member.id), ...(detail ? { detail } : {}) };
      await db.from("reservations").update({ suivi }).eq("id", id);
      await appendNote(db, id, `${stamp} ✅ ${def.label}${detail ? ` (${detail})` : ""}`);
      await logActivity(member.id, "suivi_step", null, { reservation_id: id, step: key });
      return NextResponse.json({ ok: true });
    }

    const e = suivi[key];
    if (!e) return NextResponse.json({ ok: true });
    if (Number(e.by_id) !== Number(member.id) || parisDate(new Date(e.at)) !== parisDate()) return fail("Seule la personne qui a coché peut décocher, et seulement le jour même.", 403);
    delete suivi[key];
    await db.from("reservations").update({ suivi }).eq("id", id);
    await appendNote(db, id, `${stamp} ↩️ Coche retirée : ${def.label}`);
    await logActivity(member.id, "suivi_step_undo", null, { reservation_id: id, step: key });
    return NextResponse.json({ ok: true });
  }
  return fail("Action inconnue.");
}
