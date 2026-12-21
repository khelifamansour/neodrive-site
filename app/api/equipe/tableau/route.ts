import { NextResponse } from "next/server";
import { colleagueWho, roleLabel } from "../../../../lib/team-anon";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TEAM_COOKIE, logActivity, maskPhone, teamSession } from "../../../../lib/team";
import { normalizePhone } from "../../../../lib/crm-agent";
import { parisDate } from "../../../../lib/team-day";
import { suiviAllowed } from "../../../../lib/reservation-suivi";

/**
 * Espace équipe – onglet « 🚚 Tableau des réservations » (logistique et suivi client).
 * Une ligne par réservation en cours : état, transporteur, prix, dates (enlèvement, départ, livraison),
 * dernier appel au client, confirmation, papiers reçus, fiabilité. Tout se modifie sur place.
 * Rien n'est envoyé au client depuis cet écran. Chaque modification laisse une ligne dans les notes de la réservation.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type DB = SupabaseClient;
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Logi = { enlevement?: string | null; depart?: string | null; docs?: Record<string, boolean>; fiabilite?: string | null; appel?: { at: string; by: string; by_id: number; result: string } | null; confirme?: { at: string; by: string; by_id: number } | null };

const OPEN = ["Nouvelle", "Confirmée", "Planifiée"];
const STATUTS = ["Nouvelle", "Confirmée", "Planifiée", "Livrée", "Annulée"];
const DOCS = ["identite", "domicile", "mandat"] as const;
const DOC_LABEL: Record<string, string> = { identite: "Pièce d'identité", domicile: "Justificatif de domicile", mandat: "Mandat signé" };
const FIAB = ["fiable", "moyen", "douteux"];
const FIAB_LABEL: Record<string, string> = { fiable: "Fiable", moyen: "À surveiller", douteux: "Douteux" };
const CALL_RESULTS: Record<string, string> = { joint: "joint", messagerie: "messagerie", injoignable: "injoignable" };
const VALIDATION = "à valider par Mansour";
const COLS = "id,created_at,updated_at,statut,prenom,nom,telephone,adresse,code_postal,ville,departement,modele,couleur,total,date_promise,creneau,livre_at,vin,paiement_confirme_at,pack_confirmed_at,livraison_partner_id,livraison_cout_ht,livraison_mode,logi,notes,lead_id";

const clean = (v: unknown, n = 300) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const deny = () => { const r = NextResponse.json({ ok: false, error: "Session expirée : reconnectez-vous.", logout: true }, { status: 401 }); r.cookies.set(TEAM_COOKIE, "", { path: "/", maxAge: 0 }); return r; };
const first = (s: unknown) => String(s || "").trim().split(/\s+/)[0] || "";
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;
const dayFr = (d = new Date()) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
const dfr = (iso: string) => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
/** Date « AAAA-MM-JJ » valide, chaîne vide = effacer, sinon undefined (refus). */
const isoDate = (v: unknown): string | null | undefined => { const s = String(v ?? "").trim(); if (!s) return null; return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) ? s : undefined; };

async function appendNote(db: DB, id: number, line: string) {
  const { data } = await db.from("reservations").select("notes").eq("id", id).maybeSingle();
  const notes = String(data?.notes || "").trim();
  await db.from("reservations").update({ notes: notes ? `${notes}\n${line}` : line }).eq("id", id);
}

/** Transporteurs proposés dans le menu : partenaires validés, ceux déjà utilisés, et ceux ajoutés depuis ce tableau. */
async function carriers(db: DB, used: number[]) {
  const { data } = await db.from("logistics_partners").select("id,name,city,category,services,status,phone").neq("status", "doublon").order("name", { ascending: true }).limit(1000);
  const isCarrier = (p: Row) => /transp|livr|convoy|plateau|remorqu/i.test(`${p.category || ""} ${p.services || ""}`);
  return ((data || []) as Row[])
    .filter(p => used.includes(Number(p.id)) || (isCarrier(p) && ["partenaire", "retenu", VALIDATION].includes(String(p.status || ""))))
    .map(p => ({ id: Number(p.id), name: String(p.name || "").trim(), city: p.city || "", pending: p.status === VALIDATION }));
}

async function load(db: DB, member: Row) {
  const since = Date.now() - 21 * 86400e3;
  const [{ data: open }, { data: done }, { data: team }] = await Promise.all([
    db.from("reservations").select(COLS).in("statut", OPEN).order("created_at", { ascending: true }).limit(400),
    db.from("reservations").select(COLS).eq("statut", "Livrée").gte("updated_at", new Date(since).toISOString()).order("updated_at", { ascending: false }).limit(200),
    db.from("team_members").select("id,name,role,active,revoked_at").limit(200),
  ]);
  const list = [...((open || []) as Row[]), ...((done || []) as Row[]).filter(r => Date.parse(r.livre_at || r.updated_at) >= since)];
  const ids = list.map(r => Number(r.id));
  const leadIds = [...new Set(list.map(r => Number(r.lead_id)).filter(Boolean))];
  const [{ data: dossiers }, { data: calls }, cars] = await Promise.all([
    ids.length ? db.from("carte_grise_dossiers").select("reservation_id,status,created_at").in("reservation_id", ids).neq("status", "annulé").order("created_at", { ascending: false }).limit(1000) : Promise.resolve({ data: [] as Row[] }),
    leadIds.length ? db.from("team_activity").select("member_id,lead_id,at,detail").eq("action", "call_result").in("lead_id", leadIds).order("at", { ascending: false }).limit(2000) : Promise.resolve({ data: [] as Row[] }),
    carriers(db, [...new Set(list.map(r => Number(r.livraison_partner_id)).filter(Boolean))]),
  ]);
  // Chaque membre travaille séparément : un collègue apparaît par sa fonction, jamais par son nom.
  const selfId = Number(member.view_as || member.id);
  const who = colleagueWho((team || []) as { id: number; name: string; role: string }[], selfId);
  const nameOf = new Map(((team || []) as Row[]).map(m => [Number(m.id), Number(m.id) === selfId ? first(m.name) : m.active && !m.revoked_at ? roleLabel(m.role) : "Équipe"]));
  const cg = new Map<number, string>(); for (const d of (dossiers || []) as Row[]) if (!cg.has(Number(d.reservation_id))) cg.set(Number(d.reservation_id), String(d.status || ""));
  const lastCall = new Map<number, Row>(); for (const c of (calls || []) as Row[]) if (!lastCall.has(Number(c.lead_id))) lastCall.set(Number(c.lead_id), c);
  const today = parisDate();
  const readOnly = Boolean(member.view_as) || Boolean(member.is_test);

  const rows = list.map(r => {
    const id = Number(r.id); const logi = (r.logi || {}) as Logi; const docs = logi.docs || {};
    const crm = r.lead_id ? lastCall.get(Number(r.lead_id)) : null;
    // Dernier appel : le plus récent entre celui noté ici et celui noté dans la fiche du client (CRM).
    let appel: { at: string; by: string; result: string } | null = logi.appel ? { at: logi.appel.at, by: who(logi.appel.by), result: logi.appel.result } : null;
    if (crm && (!appel || Date.parse(crm.at) > Date.parse(appel.at))) appel = { at: crm.at, by: nameOf.get(Number(crm.member_id)) || "Équipe", result: clean(crm.detail?.result || crm.detail?.label || "", 40) };
    const callDays = appel ? Math.floor((Date.now() - Date.parse(appel.at)) / 86400e3) : null;
    const delivered = r.statut === "Livrée";
    const missingDocs = DOCS.filter(k => !docs[k]);
    const alerts: { level: "red" | "amber"; text: string }[] = [];
    if (!delivered) {
      if (r.date_promise && String(r.date_promise) < today) alerts.push({ level: "red", text: `Date de livraison dépassée (${dfr(String(r.date_promise))})` });
      if (!r.livraison_partner_id && r.livraison_mode !== "neodrive") alerts.push({ level: r.statut === "Planifiée" ? "red" : "amber", text: "Pas de transporteur" });
      if (!r.date_promise) alerts.push({ level: "amber", text: "Pas de date de livraison" });
      if (callDays === null) alerts.push({ level: "amber", text: "Client jamais appelé" });
      else if (callDays >= 7) alerts.push({ level: "amber", text: `Dernier appel il y a ${callDays} jours` });
      if (!logi.confirme && r.statut !== "Nouvelle") alerts.push({ level: "amber", text: "Livraison non confirmée par le client" });
      if (missingDocs.length) alerts.push({ level: "amber", text: `Papiers manquants : ${missingDocs.map(k => DOC_LABEL[k].toLowerCase()).join(", ")}` });
      if (logi.fiabilite === "douteux") alerts.push({ level: "red", text: "Client noté douteux" });
    }
    const tel = String(r.telephone || "");
    return {
      id, statut: r.statut, client: [cap(first(r.prenom)), String(r.nom || "").trim().toUpperCase()].filter(Boolean).join(" ") || "Client",
      ville: r.ville || "", dep: r.departement || String(r.code_postal || "").slice(0, 2), modele: r.modele || "", couleur: r.couleur || "",
      total: r.total === null || r.total === undefined ? null : Number(r.total), created_at: r.created_at,
      tel: member.can_see_numbers ? tel : maskPhone(tel), wa: member.can_see_numbers ? normalizePhone(tel) : "",
      adresse: member.can_see_numbers ? [r.adresse, r.code_postal, r.ville].filter(Boolean).join(" ") : "",
      paid: Boolean(r.paiement_confirme_at), pack: Boolean(r.pack_confirmed_at), cg: cg.get(id) || null, vin: r.vin || "",
      mode: r.livraison_mode || null, partner_id: r.livraison_partner_id ? Number(r.livraison_partner_id) : null,
      cout_ht: r.livraison_cout_ht === null || r.livraison_cout_ht === undefined ? null : Number(r.livraison_cout_ht),
      enlevement: logi.enlevement || null, depart: logi.depart || null, livraison: r.date_promise || null, creneau: r.creneau || "", livre_at: r.livre_at || null,
      docs: Object.fromEntries(DOCS.map(k => [k, Boolean(docs[k])])), fiabilite: logi.fiabilite || null,
      appel, confirme: logi.confirme ? { at: logi.confirme.at, by: who(logi.confirme.by) } : null, alerts,
      notes: String(r.notes || "").trim().split("\n").filter(Boolean).slice(-3).map(l => l.slice(0, 240)),
    };
  });
  // Les plus urgentes d'abord : alertes rouges, puis date de livraison la plus proche, puis les plus anciennes ; livrées à la fin.
  const rank = (x: (typeof rows)[number]) => x.statut === "Livrée" ? 3 : x.alerts.some(a => a.level === "red") ? 0 : x.alerts.length ? 1 : 2;
  rows.sort((a, b) => rank(a) - rank(b) || String(a.livraison || "9999").localeCompare(String(b.livraison || "9999")) || Date.parse(a.created_at) - Date.parse(b.created_at));
  return { rows, carriers: cars, read_only: readOnly, statuts: STATUTS, docs: DOCS.map(k => ({ key: k, label: DOC_LABEL[k] })), fiabilites: FIAB.map(k => ({ key: k, label: FIAB_LABEL[k] })) };
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Row;
  const ctx = await teamSession(req); if (!ctx) return deny();
  const member = ctx.member as typeof ctx.member & { sections?: string[]; view_as?: number | null; is_test?: boolean | null };
  if (!suiviAllowed(member)) return fail("Accès réservé au suivi client et à la logistique.", 403);
  const db = ctx.db as DB; const who = first(member.name) || member.name;

  if (b.action === "list") return NextResponse.json({ ok: true, ...(await load(db, member)) });
  if (member.view_as || member.is_test) return fail("Compte de test : lecture seule (rien n'est modifié).", 403);
  const stamp = `[${dayFr()}] ${who} –`;

  if (b.action === "add_carrier") {
    const name = clean(b.name, 160); if (name.length < 2) return fail("Écrivez le nom du transporteur.");
    const { data: same } = await db.from("logistics_partners").select("id,name").ilike("name", name).neq("status", "doublon").limit(1);
    if (same?.length) return NextResponse.json({ ok: true, id: Number(same[0].id), existing: true });
    const { data, error } = await db.from("logistics_partners").insert({ name, city: clean(b.city, 120) || null, phone: clean(b.phone, 40) || null, zone: "National", category: "transporteur", services: "Livraison de véhicules", status: VALIDATION, source: `${member.name} (tableau des réservations)` }).select("id").single();
    if (error) return fail(error.message, 500);
    await logActivity(member.id, "logi_add", null, { kind: "partner", id: data.id, name });
    return NextResponse.json({ ok: true, id: Number(data.id) });
  }

  const id = Number(b.id); if (!Number.isInteger(id) || id <= 0) return fail("Réservation inconnue.");
  const { data: r } = await db.from("reservations").select("id,statut,logi,date_promise,livraison_partner_id,livraison_cout_ht,livre_at").eq("id", id).maybeSingle();
  if (!r) return fail("Réservation introuvable.", 404);
  const logi: Logi = { ...((r.logi || {}) as Logi) };

  if (b.action === "call") {
    const result = CALL_RESULTS[String(b.result)]; if (!result) return fail("Résultat d'appel inconnu.");
    logi.appel = { at: new Date().toISOString(), by: who, by_id: Number(member.id), result };
    await db.from("reservations").update({ logi }).eq("id", id);
    await appendNote(db, id, `${stamp} 📞 Appel au client : ${result}`);
    await logActivity(member.id, "tableau_appel", null, { reservation_id: id, result });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "save") {
    const p = (b.patch || {}) as Row; const patch: Row = {}; const lines: string[] = []; let touchedLogi = false;

    if ("statut" in p) {
      const s = String(p.statut); if (!STATUTS.includes(s)) return fail("État inconnu.");
      if (s !== r.statut) {
        if (s === "Annulée") { const why = clean(p.reason, 200); if (why.length < 3) return fail("Indiquez la raison de l'annulation."); lines.push(`❌ Réservation annulée : ${why}`); }
        else lines.push(`État : ${r.statut} → ${s}`);
        patch.statut = s; if (s === "Livrée" && !r.livre_at) patch.livre_at = new Date().toISOString();
      }
    }
    if ("partner_id" in p) {
      const pid = p.partner_id === null || p.partner_id === "" ? null : Number(p.partner_id);
      if (pid !== null) {
        const { data: partner } = await db.from("logistics_partners").select("id,name").eq("id", pid).maybeSingle();
        if (!partner) return fail("Transporteur introuvable.");
        if (pid !== Number(r.livraison_partner_id || 0)) { patch.livraison_partner_id = pid; patch.livraison_mode = "transporteur"; lines.push(`Transporteur : ${partner.name}`); }
      } else if (r.livraison_partner_id) { patch.livraison_partner_id = null; lines.push("Transporteur retiré"); }
    }
    if (p.mode === "neodrive") { patch.livraison_mode = "neodrive"; patch.livraison_partner_id = null; lines.push("Livraison par NeoDrive (Mansour)"); }
    if ("cout_ht" in p) {
      const raw = String(p.cout_ht ?? "").replace(",", ".").trim(); const n = raw === "" ? null : Number(raw);
      if (n !== null && (!Number.isFinite(n) || n < 0 || n > 5000)) return fail("Prix du transport invalide.");
      if (n !== (r.livraison_cout_ht === null ? null : Number(r.livraison_cout_ht))) { patch.livraison_cout_ht = n; lines.push(n === null ? "Prix du transport effacé" : `Prix du transport : ${n} € HT`); }
    }
    for (const [key, label] of [["enlevement", "Enlèvement"], ["depart", "Départ"]] as const) if (key in p) {
      const d = isoDate(p[key]); if (d === undefined) return fail(`Date invalide (${label.toLowerCase()}).`);
      if ((logi[key] || null) !== d) { logi[key] = d; touchedLogi = true; lines.push(d ? `${label} prévu le ${dfr(d)}` : `${label} : date effacée`); }
    }
    if ("livraison" in p) {
      const d = isoDate(p.livraison); if (d === undefined) return fail("Date de livraison invalide.");
      if ((r.date_promise || null) !== d) { patch.date_promise = d; lines.push(d ? `Livraison prévue le ${dfr(d)}` : "Date de livraison effacée"); }
    }
    if (p.docs && typeof p.docs === "object") {
      const docs = { ...(logi.docs || {}) };
      for (const k of DOCS) if (k in p.docs && Boolean(p.docs[k]) !== Boolean(docs[k])) { docs[k] = Boolean(p.docs[k]); touchedLogi = true; lines.push(`${DOC_LABEL[k]} : ${docs[k] ? "reçu ✅" : "non reçu"}`); }
      logi.docs = docs;
    }
    if ("fiabilite" in p) {
      const f = p.fiabilite ? String(p.fiabilite) : null; if (f && !FIAB.includes(f)) return fail("Note de fiabilité inconnue.");
      if ((logi.fiabilite || null) !== f) { logi.fiabilite = f; touchedLogi = true; lines.push(f ? `Fiabilité du client : ${FIAB_LABEL[f].toLowerCase()}` : "Fiabilité : note retirée"); }
    }
    if ("confirme" in p) {
      const on = Boolean(p.confirme);
      if (on !== Boolean(logi.confirme)) { logi.confirme = on ? { at: new Date().toISOString(), by: who, by_id: Number(member.id) } : null; touchedLogi = true; lines.push(on ? "✅ Livraison confirmée par le client" : "Confirmation du client retirée"); }
    }
    const note = clean(p.note, 600); if (note.length >= 2) lines.push(`📝 ${note}`);
    if (touchedLogi) patch.logi = logi;
    if (!Object.keys(patch).length && !lines.length) return NextResponse.json({ ok: true, unchanged: true });
    if (Object.keys(patch).length) { const { error } = await db.from("reservations").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id); if (error) return fail(error.message, 500); }
    await appendNote(db, id, `${stamp} ${lines.join(" · ")}`);
    await logActivity(member.id, "tableau_modif", null, { reservation_id: id, fields: Object.keys(p) });
    return NextResponse.json({ ok: true });
  }
  return fail("Action inconnue.");
}
