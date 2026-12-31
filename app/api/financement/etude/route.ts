import { NextResponse, after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms } from "../../../../lib/brevo";
import { VEHICLES, calculateQuote } from "../../../../lib/neodrive-pricing";
import { CHROME_MENTION, CREDIT_WARNING, loanFor } from "../../../../lib/neodrive-finance";
import { creditSms, frMobile, shortLink } from "../../../../lib/credit";
import { CONTACTS, inBusinessDays } from "../../../../lib/financement-suivi";
import { reservedIndex } from "../../../../lib/team-reserved";
import { parisDate } from "../../../../lib/team-day";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const SB = "https://tzlsdjzcxdjaatcpwqwn.supabase.co";
const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
/** Garde-fou contre un robot qui ferait partir des SMS en rafale. */
const MAX_AUTO_PER_HOUR = 20;

/**
 * Demande de crédit depuis /financement (NeoDrive Confort seulement) : on enregistre les coordonnées,
 * on envoie au client le lien du comparateur par SMS et e-mail, et on alerte tout de suite la personne qui le suit.
 * Jamais comptée comme une réservation.
 */
export async function POST(req: Request) {
  const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sk) return NextResponse.json({ ok: false }, { status: 503 });
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ ok: false }, { status: 400 });
  const a = { prenom: clean(b.prenom, 80), nom: clean(b.nom, 80), email: clean(b.email, 120), telephone: clean(b.telephone, 30), adresse: clean(b.adresse), code_postal: clean(b.code_postal, 5), ville: clean(b.ville, 80) };
  if (!a.prenom || !a.nom || !a.telephone || !/^\d{5}$/.test(a.code_postal)) return NextResponse.json({ ok: false, error: "Coordonnées incomplètes." }, { status: 400 });
  const mobile = frMobile(a.telephone);
  if (!mobile) return NextResponse.json({ ok: false, error: "Indiquez un numéro de portable français (06 ou 07)." }, { status: 400 });
  const q = calculateQuote("confort", a.code_postal, true);
  const ref = "DEV-" + new Date().getFullYear() + "-" + String(Date.now()).slice(-7);
  const row = { ref, ...a, modele: VEHICLES.confort.label, prix_vehicule: q.vehiclePrice, carte_grise: q.registrationPrice, livraison: q.delivery.status === "estimated" ? q.delivery.price : null, total: q.total };
  const db = createClient(SB, sk, { auth: { persistSession: false } });
  // Même personne (téléphone, nom, code postal) dans les dernières 24 h : mise à jour au lieu d'un doublon.
  // Le lien personnel n'est jamais redonné sur un simple numéro de téléphone.
  const since = new Date(Date.now() - 864e5).toISOString();
  const { data: prev } = await db.from("financement_etudes").select("id,ref,token,nom,code_postal").eq("telephone", a.telephone).gt("created_at", since).order("created_at", { ascending: false }).limit(5);
  const same = prev?.find(p => String(p.nom).toLowerCase() === a.nom.toLowerCase() && p.code_postal === a.code_postal);
  const token: string = same?.token || randomBytes(24).toString("hex");
  let id: number;
  if (same) {
    id = same.id;
    await db.from("financement_etudes").update({ ...row, ref: same.ref, token }).eq("id", id);
  } else {
    const { data, error } = await db.from("financement_etudes").insert({ ...row, token }).select("id").single();
    if (error || !data) return NextResponse.json({ ok: false }, { status: 500 });
    id = data.id;
    after(() => suivre({ ...row, id, token, mobile, total: q.total }).catch(e => console.error("[CREDIT] suivi", e)));
  }
  return NextResponse.json({ ok: true, ref: same?.ref || ref, token, code: shortLink({ id, token }).split("/c/")[1], montant: loanFor(q.total ?? 6490) });

  async function suivre(r: typeof row & { id: number; token: string; mobile: string; total: number | null }) {
    await applyStoredSecrets();
    if (!brevoReady()) return;
    const link = shortLink(r), montant = loanFor(r.total ?? 6490), who = `${r.prenom} ${r.nom}`;
    const hourAgo = new Date(Date.now() - 36e5).toISOString();
    const [{ count }, { data: black }, { data: already }, { data: team }] = await Promise.all([
      db.from("financement_etudes").select("id", { count: "exact", head: true }).gt("created_at", hourAgo),
      db.from("whatsapp_blacklist").select("phone").ilike("phone", `%${r.mobile.slice(-9)}`).limit(1),
      db.from("financement_etudes").select("id").eq("telephone", r.telephone).gt("lien_envoye_at", since).limit(1),
      db.from("team_members").select("id,email,name,phone,sections").eq("active", true),
    ]);
    const suiveurs = (team || []).filter(m => !/test|mansour/i.test(m.name) && Array.isArray(m.sections) && m.sections.includes("financement"));
    let sms = "non envoyé", mail = "non envoyé";
    if (!black?.length && !already?.length && (count || 0) <= MAX_AUTO_PER_HOUR) {
      try {
        await sendSms(r.mobile, creditSms(r.prenom, link, montant), "transactional", { force: true });
        sms = "envoyé";
      } catch (e) { console.error("[CREDIT] sms client", e); }
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) {
        const html = `<p>Bonjour ${esc(r.prenom)},</p><p>Voici le lien pour faire votre demande de crédit pour la NeoDrive Confort :</p>
<p><a href="${link}" style="display:inline-block;background:#e8592a;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Faire ma demande de crédit</a><br/><b>${CHROME_MENTION}</b></p>
<p>Montant à demander : <b>${montant} €</b> (voiture 5 990 €, livraison et préparation 350 €, carte grise 150 €).</p>
<p>Gardez sous la main : votre pièce d'identité, vos revenus, votre RIB, la date d'ouverture de votre compte et, si vous travaillez, la date de votre contrat.</p>
<p>Vous remplissez et envoyez vous-même votre demande. Vous pouvez aussi vous adresser à :</p><ul>${CONTACTS.slice(1).map(c => `<li><b>${esc(c.nom)}</b> : ${esc(c.detail)}</li>`).join("")}</ul>
<p>Vous avez déjà des crédits en cours ? Appelez-nous, une autre solution existe. Dites-nous ensuite où vous en êtes : 06 89 78 17 10.</p>
<p>${CREDIT_WARNING}</p><p>L'équipe NeoDrive</p>`;
        try { await sendEmail(r.email, who, "Votre demande de crédit NeoDrive : le lien", html, undefined, { label: "financement", replyTo: OWNER_EMAIL }); mail = "envoyé"; }
        catch (e) { console.error("[CREDIT] e-mail client", e); }
      }
      if (sms === "envoyé" || mail === "envoyé") await db.from("financement_etudes").update({ lien_envoye_at: new Date().toISOString() }).eq("id", r.id);
    }
    // Personne qui a réservé : l'équipe ne reçoit ni son numéro ni de rappel, le fondateur seul s'en occupe.
    const reserved = (await reservedIndex(db)).has({ telephone: r.telephone, email: r.email });
    // Rappel à l'agenda de la personne qui suit les financements (lendemain ouvré, 10 h à Paris).
    const suivi = (team || []).find(m => !/test|mansour/i.test(m.name) && Array.isArray(m.sections) && m.sections.includes("financement"));
    if (!reserved && suivi?.id) {
      const jour = inBusinessDays(1, parisDate());
      await db.from("team_agenda").insert({ member_id: suivi.id, title: `💳 Financement : appeler ${r.prenom} ${r.nom}`.slice(0, 160), starts_at: `${jour}T09:00:00Z`, note: "Demandez : en CDI, retraité, autre ? des crédits en cours ? Macif, Maif, Matmut ou quelle banque ? Puis suivez la demande dans « Financements à suivre ».", reminder: true })
        .then(({ error }) => { if (error) console.error("[CREDIT] agenda", error.message); });
    }
    // Alerte immédiate : SMS à la personne qui suit (8 h - 21 h), e-mail avec le fondateur.
    const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date()).slice(0, 2));
    if (!reserved && hour >= 8 && hour < 21 && (count || 0) <= MAX_AUTO_PER_HOUR) for (const m of suiveurs) if (m.phone) {
      await sendSms(m.phone, /^essai$/i.test(r.prenom) ? "NeoDrive : essai de l'alerte crédit, rien à faire. Les vraies demandes arrivent ainsi, avec nom et numéro à appeler." : `NeoDrive : demande de crédit de ${who}, ${r.telephone}. A appeler maintenant.`, "transactional", { force: true }).catch(e => console.error("[CREDIT] sms équipe", e));
    }
    const cc = reserved ? [] : suiveurs.map(m => String(m.email || "")).filter(Boolean);
    await sendEmail(OWNER_EMAIL, "NeoDrive", `Demande de crédit à appeler : ${who}`, `<p><b>${esc(who)}</b> · ${esc(r.telephone)} · ${esc(r.email)} · ${esc(r.code_postal)} ${esc(r.ville)}</p>
<p>NeoDrive Confort, ${montant} € à demander. Lien envoyé au client : SMS ${sms}, e-mail ${mail}.</p>
<p>À faire : appeler maintenant, puis noter sur <a href="https://www.easydrive-auto.fr/credit">le suivi des demandes</a>. On ne remplit rien à sa place et on ne lui demande pas ses pièces.</p>`, undefined, { label: "financement", cc: cc.length ? cc : undefined }).catch(e => console.error("[CREDIT] e-mail équipe", e));
  }
}
