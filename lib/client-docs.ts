/**
 * Documents envoyés tout seuls aux clients (SMS + e-mail), sans action de l'équipe :
 *  - réservation   : bon de commande / facture pro forma (pour la banque du client), tout de suite ;
 *  - carte grise   : accusé d'achat avec réserve de propriété tant que le paiement n'est pas confirmé ;
 *  - livraison     : manuel d'utilisation, consignes batterie et chargeur, accusé d'achat.
 * Une seule fois par document et par réservation (reservations.raw.docs). Serveur uniquement.
 */
import { crmDatabase, normalizePhone } from "./crm-agent";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms, SITE } from "./brevo";
import { relay } from "./package-sender";
import { devisPdf, ensurePackToken, gsm, reference, type DocOpts, type PackReservation } from "./delivery-pack";

/** Mise en service : les commandes et carte grises antérieures ne reçoivent rien de façon rétroactive. */
export const DOCS_SINCE = "2026-12-30T00:00:00Z";
const MANUEL_URL = `${SITE}/manuel-utilisateur-neodrive.pdf`;
const GUIDE_URL = `${SITE}/guide-batterie`;
const EXCLUDED = ["676192234", "689781710", "628261446", "600000000"];
const MAX_PER_RUN = 6;

type Kind = "proforma" | "accuse" | "livraison";
type Res = PackReservation & { vin?: string | null; source?: string | null; paiement_en_attente?: boolean | null; signature_path?: string | null };
type Stamp = { at: string; sms?: string; email?: string; whatsapp?: string };

const last9 = (p: unknown) => String(p || "").replace(/\D/g, "").slice(-9);
const docsOf = (r: Res) => ((r.raw && typeof r.raw === "object" ? (r.raw as Record<string, unknown>).docs : null) || {}) as Partial<Record<Kind, Stamp>>;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const frDay = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
const first = (r: Res) => {
  const p = String(r.prenom || "").trim().split(/\s+/)[0] || "";
  return p.toLowerCase().replace(/(^|[-'])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).slice(0, 25);
};
const onOrder = (r: Res) => /essentiel|plus/i.test(r.modele || "");
const isTest = (r: Res) => /\b(test|essai)\b/i.test(`${r.prenom || ""} ${r.nom || ""}`) || EXCLUDED.includes(last9(r.telephone));

/** Titre et mentions du PDF selon le document. */
export function docOptions(r: PackReservation, kind: "proforma" | "accuse"): DocOpts {
  const x = r as Res;
  const payeLe = x.paiement_confirme_at ? frDay(x.paiement_confirme_at) : null;
  const base = { surCommande: onOrder(x), reserve: !payeLe, payeLe, vin: x.vin || null };
  return kind === "proforma"
    ? { ...base, titre: "BON DE COMMANDE - FACTURE PRO FORMA", note: "Document à présenter à votre banque pour le paiement. Ce n'est pas une facture définitive." }
    : { ...base, titre: "ACCUSÉ D'ACHAT", note: "Ce document confirme votre achat. Ce n'est pas une facture." };
}

const RULES = [
  "Rechargez chaque soir (environ 10 heures), jusqu'à 66 V, interrupteur général sur marche.",
  "Ne descendez jamais sous 60 V en roulant : en dessous, la batterie s'abîme.",
  "Pendant la charge, le chargeur peut rester sur le plancher, à l'air libre : ne le couvrez pas, ne le posez pas sur un coussin.",
  "Avant de rouler, enlevez le chargeur du plancher : rangez-le à l'arrière, dans une boîte avec un tissu doux (vibrations).",
];
const wrap = (hello: string, body: string) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#111;max-width:560px"><p>${hello},</p>${body}<p>L'équipe NeoDrive<br>06 89 78 17 10</p></div>`;

/** Textes d'un envoi (séparés pour pouvoir les relire sans rien envoyer). */
export function docMessage(r: Res, kind: Kind, url: string, withAccuse: boolean) {
  const p = first(r); const hello = `Bonjour${p ? " " + esc(p) : ""}`; const ref = reference(r);
  if (kind === "proforma") {
    const pay = onOrder(r) ? "Véhicule sur commande : règlement à la commande." : "Paiement le jour de la livraison, sans acompte.";
    return {
      sms: gsm(`NeoDrive : bonjour${p ? " " + p : ""}, voici votre bon de commande / facture pro forma, utile pour votre banque : ${url} . ${pay}`),
      subject: `Votre bon de commande NeoDrive (pro forma ${ref})`,
      html: wrap(hello, `<p>Vous trouverez ci-joint votre <b>bon de commande / facture pro forma</b>. Vous pouvez le présenter à votre banque (montant, coordonnées bancaires et référence du virement).</p><p>${pay}</p><p><a href="${url}">Télécharger le document</a></p><p>Préparez votre livraison : <a href="${SITE}/preparer-ma-livraison">${SITE}/preparer-ma-livraison</a></p>`),
    };
  }
  if (kind === "accuse") {
    const res = r.paiement_confirme_at ? "" : " Le véhicule reste notre propriété jusqu'au paiement complet.";
    return {
      sms: gsm(`NeoDrive : bonjour${p ? " " + p : ""}, voici votre accusé d'achat : ${url} .${res}`),
      subject: `Votre accusé d'achat NeoDrive (${ref})`,
      html: wrap(hello, `<p>Vous trouverez ci-joint votre <b>accusé d'achat</b>.${res}</p><p><a href="${url}">Télécharger le document</a></p>`),
    };
  }
  return {
    sms: gsm(`NeoDrive : bienvenue${p ? " " + p : ""} ! Rechargez chaque soir jusqu'à 66 V, jamais sous 60 V. Ne roulez pas avec le chargeur sur le plancher. Manuel et consignes : ${GUIDE_URL} .`),
    subject: "Votre NeoDrive : manuel d'utilisation et consignes batterie",
    html: wrap(hello, `<p>Bienvenue ! Voici l'essentiel pour bien profiter de votre véhicule.</p><p style="background:#fff1ea;border:1px solid #f8c9b4;border-radius:10px;padding:12px 14px"><b>🔋 Batterie et chargeur</b><br>${RULES.map(x => "• " + x).join("<br>")}</p><p>📘 <a href="${MANUEL_URL}">Manuel d'utilisation</a><br>🔋 <a href="${GUIDE_URL}">Guide batterie complet</a><br>🛠️ <a href="${SITE}/sav">Un souci ? Décrivez-le ici</a></p>${withAccuse ? `<p>Votre accusé d'achat est joint à cet e-mail.</p>` : ""}`),
  };
}

type Job = { r: Res; kind: Kind; old?: boolean };
type DB = ReturnType<typeof crmDatabase>;
const OPEN = ["Nouvelle", "Confirmée", "Planifiée"];
const whoOf = (r: Res) => `${r.prenom || ""} ${r.nom || ""}`.trim() || `réservation ${r.id}`;

async function blockedPhones(db: DB) {
  const [{ data: bl }, { data: out }] = await Promise.all([
    db.from("whatsapp_blacklist").select("phone").limit(5000),
    db.from("leads").select("telephone").not("opted_out_at", "is", null).limit(5000),
  ]);
  return new Set([...(bl || []).map(x => last9((x as { phone: string }).phone)), ...(out || []).map(x => last9((x as { telephone: string }).telephone))].filter(k => k.length === 9));
}

/** WhatsApp : seulement si le client a écrit il y a moins de 24 h (règle Meta), sinon SMS et e-mail suffisent. */
async function whatsapp(db: DB, phone: string, text: string) {
  if (process.env.WHATSAPP_SENDING !== "on") return undefined;
  const local = phone.startsWith("33") ? `0${phone.slice(2)}` : phone;
  const { data } = await db.from("leads").select("last_inbound_at").in("telephone", [phone, `+${phone}`, local]).order("id", { ascending: false }).limit(1);
  const at = (data?.[0] as { last_inbound_at?: string | null } | undefined)?.last_inbound_at;
  if (!at || Date.now() - new Date(at).getTime() > 23 * 3600_000) return undefined;
  const x = await relay("send-text", { to: phone, text }).catch(() => ({ ok: false }));
  return x.ok ? "envoyé" : "non parti";
}

/** Envoie un document et le note sur la réservation. Renvoie false s'il était déjà parti. */
async function sendDoc(db: DB, { r, kind, old }: Job, blocked: Set<string>) {
  const who = whoOf(r);
  const phone = normalizePhone(r.telephone);
  const mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r.email || "").trim()) ? String(r.email).trim() : "";

  // Marqué avant l'envoi : jamais deux fois, même si deux exécutions se chevauchent.
  const { data: cur } = await db.from("reservations").select("raw,notes").eq("id", r.id).maybeSingle();
  const raw = (cur?.raw && typeof cur.raw === "object" ? cur.raw : {}) as Record<string, unknown>;
  const docs = (raw.docs || {}) as Partial<Record<Kind, Stamp>>;
  if (docs[kind]) return false;
  const stamp: Stamp = { at: new Date().toISOString() };
  const save = (notes?: string) => db.from("reservations").update({ raw: { ...raw, docs: { ...docs, [kind]: stamp } }, ...(notes ? { notes } : {}) }).eq("id", r.id);
  const claim = await save();
  if (claim.error) throw new Error(claim.error.message);

  const token = await ensurePackToken(db, r);
  const url = `${SITE}/api/livraison-pack/client/${token}/devis${kind === "livraison" ? "" : `?doc=${kind}`}`;
  const withPdf = kind !== "livraison" || !old;
  const msg = docMessage(r, kind, url, kind === "livraison" && !old);
  if (phone && blocked.has(last9(phone))) { stamp.sms = stamp.email = "bloqué (STOP / liste noire)"; }
  else {
    if (phone) {
      try { await sendSms("+" + phone, msg.sms, "transactional"); stamp.sms = "envoyé"; } catch (e) { stamp.sms = `erreur : ${(e as Error).message}`; }
      stamp.whatsapp = await whatsapp(db, phone, msg.sms);
    }
    if (mail) {
      try {
        const att = withPdf ? [{ name: `${kind === "proforma" ? "bon-de-commande-pro-forma" : "accuse-achat"}-${reference(r)}.pdf`, content: (await devisPdf(r, docOptions(r, kind === "proforma" ? "proforma" : "accuse"))).toString("base64") }] : undefined;
        await sendEmail(mail, who, msg.subject, msg.html, att, { priority: true, label: "documents-client", replyTo: OWNER_EMAIL });
        stamp.email = "envoyé";
      } catch (e) { stamp.email = `erreur : ${(e as Error).message}`; }
    }
  }
  // Notes relues : la confirmation de réservation a pu en ajouter entre-temps.
  const { data: last } = await db.from("reservations").select("notes").eq("id", r.id).maybeSingle();
  const label = kind === "proforma" ? "Pro forma" : kind === "accuse" ? "Accusé d'achat" : "Manuel et consignes batterie";
  const line = `[${frDay(stamp.at)}] ${label} : SMS ${stamp.sms || "pas de numéro"} · e-mail ${stamp.email || "pas d'adresse"}${stamp.whatsapp ? ` · WhatsApp ${stamp.whatsapp}` : ""}`;
  await save([last?.notes, line].filter(Boolean).join("\n").slice(-4000));
  return true;
}

/** Appelé à l'instant même de la réservation : le client reçoit son bon de commande / pro forma tout de suite, à toute heure. */
export async function sendProforma(db: DB, id: number) {
  if (!brevoReady()) return false;
  const { data } = await db.from("reservations").select("*").eq("id", id).maybeSingle();
  const r = data as Res | null;
  if (!r || r.total == null || r.livre_at || !OPEN.includes(String(r.statut)) || isTest(r) || docsOf(r).proforma) return false;
  // Devis puis contrat pour la même voiture : une seule pro forma sur 7 jours.
  const since = new Date(Date.now() - 7 * 86400_000).toISOString();
  const { data: same } = await db.from("reservations").select("id,raw").eq("telephone", r.telephone).eq("modele", r.modele).neq("id", r.id).gte("created_at", since).limit(10);
  if ((same || []).some(x => docsOf(x as Res).proforma)) return false;
  return sendDoc(db, { r, kind: "proforma" }, await blockedPhones(db));
}

/** Tâche planifiée : accusé d'achat, manuel et consignes, et rattrapage des pro forma non parties. */
export async function runClientDocs(opts: { dry?: boolean } = {}) {
  const db = crmDatabase();
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Paris" }));
  if (!opts.dry && (hour < 8 || hour >= 21)) return { skipped: "hors créneau (8 h - 21 h)", sent: [] as string[] };

  const [{ data: rows, error }, { data: cg }, blocked] = await Promise.all([
    db.from("reservations").select("*").order("id", { ascending: false }).limit(2000),
    db.from("carte_grise_dossiers").select("reservation_id,status,created_at,fields").not("reservation_id", "is", null).neq("status", "annulé").limit(2000),
    blockedPhones(db),
  ]);
  if (error) throw new Error(error.message);
  const cgNew = new Set((cg || []).filter(d => {
    const signed = (d.fields as Record<string, unknown> | null)?.prep_signed_at;
    return String(signed || d.created_at) >= DOCS_SINCE;
  }).map(d => Number(d.reservation_id)));

  const all = ((rows || []) as Res[]).filter(r => !String(r.statut || "").startsWith("Annul") && !isTest(r));
  const jobs: Job[] = [];
  const phonesDone = new Set<string>();
  for (const r of all) {
    const d = docsOf(r);
    if (r.livre_at) {
      // Déjà livrés avant la mise en service : manuel et consignes seulement, sans document de vente.
      if (!d.livraison) jobs.push({ r, kind: "livraison", old: r.livre_at < DOCS_SINCE });
      continue;
    }
    // Une seule pro forma par numéro et par modèle (devis puis contrat = deux fiches).
    const key = `${last9(r.telephone)}|${r.modele}`;
    const age = Date.now() - new Date(r.created_at || 0).getTime();
    if (!d.proforma && String(r.created_at) >= DOCS_SINCE && OPEN.includes(String(r.statut)) && r.total != null && age > 5 * 60_000 && !phonesDone.has(key)) jobs.push({ r, kind: "proforma" });
    phonesDone.add(key);
    if (!d.accuse && cgNew.has(Number(r.id))) jobs.push({ r, kind: "accuse" });
  }
  // Les nouveautés d'abord, puis le rattrapage des anciens livrés.
  jobs.sort((a, b) => Number(!!a.old) - Number(!!b.old));

  const sent: string[] = [];
  for (const job of jobs.slice(0, opts.dry ? jobs.length : MAX_PER_RUN)) {
    const label = `${job.kind}${job.old ? " (rattrapage)" : ""} : ${whoOf(job.r)}`;
    if (opts.dry) { sent.push(label); continue; }
    if (!brevoReady()) break;
    if (await sendDoc(db, job, blocked)) sent.push(label);
  }
  return { sent, waiting: Math.max(0, jobs.length - sent.length) };
}
