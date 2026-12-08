import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../lib/integrations";
import { brevoReady, sendEmail, sendSms, SITE } from "../../../lib/brevo";
import {
  APP_COOKIE, APP_FOUNDER_COOKIE, AppError, EMAIL_RE, MIGRATION_MSG, ROLE_FR, appDb, appViewer, clean, cookieOpts, createLoginCode, endUserSessions,
  findUserByContact, founderCodeOk, founderCookieValue, isRole, missingTable, parseContact, verifyLoginCode, type AppUser, type AppViewer,
} from "../../../lib/app-auth";
import { assignDriver, missionsFor, sameCompany } from "../../../lib/app-missions";
import { normalizePhone } from "../../../lib/crm-agent";
import { sha } from "../../../lib/team";
import { AccuseError, accuseLink, sendAccuseLink } from "../../../lib/accuse-link";

/**
 * API de l'application NeoDrive (/app). Une seule route, une « action » par appel (comme /api/equipe).
 * Ne renvoie jamais de prix ni de montant.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ok = (o: Record<string, unknown> = {}) => NextResponse.json({ ok: true, ...o });
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const gsm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const publicUser = (u: AppUser) => ({ id: u.id, role: u.role, name: u.name, company: u.company || "" });
const APP_URL = `${SITE}/app`;

/** Fiche complète (admin) : le téléphone est affiché au format 06…. */
const adminUser = (u: AppUser) => ({ ...publicUser(u), phone: u.phone ? u.phone.replace(/^33/, "0") : "", email: u.email || "", active: u.active, created_at: u.created_at, last_login_at: u.last_login_at || null });

async function sendInstallLink(u: AppUser, via: "sms" | "email") {
  await applyStoredSecrets().catch(() => null);
  if (!brevoReady()) throw new AppError("Envoi indisponible (Brevo non connecté) : copiez le lien.", 503);
  const who = u.role === "chauffeur" ? `chauffeur ${u.company || ""}`.trim() : u.role === "transporteur" ? (u.company || "transporteur") : ROLE_FR[u.role];
  if (via === "sms") {
    if (!u.phone) throw new AppError("Pas de téléphone pour ce compte.");
    await sendSms(u.phone, gsm(`NeoDrive : votre acces a l'application NeoDrive (${who}). Ouvrez ${APP_URL} , entrez votre numero, puis le code recu par SMS. Pour l'installer : menu du navigateur > Ajouter a l'ecran d'accueil.`), "transactional");
  } else {
    if (!u.email) throw new AppError("Pas d'e-mail pour ce compte.");
    const html = `<p>Bonjour ${esc(u.name)},</p><p>Votre accès à <b>l'application NeoDrive</b> (${esc(who)}) est prêt.</p><p><a href="${APP_URL}" style="display:inline-block;background:#e8592a;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Ouvrir l'application</a></p><p>Entrez votre ${u.phone ? "numéro de téléphone ou " : ""}adresse e-mail : vous recevez un code à 6 chiffres.</p><p><b>Installer sur le téléphone</b><br>Android (Chrome) : bouton « Installer l'application » ou menu ⋮ → « Installer l'application ».<br>iPhone (Safari) : bouton Partager → « Sur l'écran d'accueil ».</p><p>Merci,<br>NeoDrive</p>`;
    await sendEmail(u.email, u.name, "Votre accès à l'application NeoDrive", html, undefined, { priority: true, label: "code-acces" });
  }
}

/** Fondateur : tout. Transporteur : seulement les chauffeurs de sa société. */
function canManage(v: AppViewer, target: { role: string; company: string | null }) {
  if (v.user.role === "fondateur") return true;
  return v.user.role === "transporteur" && target.role === "chauffeur" && sameCompany(target.company, v.user.company);
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 60), ua = (req.headers.get("user-agent") || "").slice(0, 200);
  try {
    await applyStoredSecrets().catch(() => null);

    // ── Connexion
    if (b.action === "founder_login") {
      if (!founderCodeOk(req, b.code)) return fail("Code incorrect.", 401);
      const v = founderCookieValue(); if (!v) return fail("Secret serveur manquant.", 503);
      const r = ok({ user: { id: 0, role: "fondateur", name: "Mansour", company: "NeoDrive" } });
      r.cookies.set(APP_FOUNDER_COOKIE, v, cookieOpts);
      return r;
    }
    if (b.action === "request_code") {
      const c = parseContact(b.contact); if (!c) return fail("Entrez un numéro de portable ou une adresse e-mail valide.");
      const db = appDb();
      const u = await findUserByContact(db, c);
      if (!u || !u.active) return fail("Aucun compte actif pour ce contact. Demandez votre accès à NeoDrive (06 89 78 17 10).", 404);
      if (!brevoReady()) return fail("Envoi des codes indisponible pour le moment (Brevo non connecté).", 503);
      const channel = "phone" in c ? "sms" : "email";
      const code = await createLoginCode(db, u, channel);
      if ("phone" in c) await sendSms(c.phone, `NeoDrive : votre code de connexion est ${code} (valable 10 minutes). Ne le communiquez a personne.`, "transactional", { force: true });
      else await sendEmail(c.email, u.name, `Code NeoDrive : ${code}`, `<p>Bonjour ${esc(u.name)},</p><p>Votre code de connexion à l'application NeoDrive :</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>Il est valable 10 minutes. Si vous n'avez rien demandé, ignorez ce message.</p>`, undefined, { priority: true, label: "code-acces" });
      return ok({ channel });
    }
    if (b.action === "verify") {
      const c = parseContact(b.contact); const code = String(b.code || "").replace(/\D/g, "");
      if (!c || code.length !== 6) return fail("Code à 6 chiffres.");
      const db = appDb();
      const u = await findUserByContact(db, c);
      if (!u || !u.active) return fail("Compte introuvable ou désactivé.", 403);
      const token = await verifyLoginCode(db, u, code, { ip, ua });
      const r = ok({ user: publicUser(u) });
      r.cookies.set(APP_COOKIE, token, cookieOpts);
      return r;
    }

    const v = await appViewer(req);
    if (b.action === "me") return ok({ user: v ? publicUser(v.user) : null, kind: v?.kind || null });
    if (b.action === "logout") {
      if (v?.kind === "account") await appDb().from("app_sessions").update({ ended_at: new Date().toISOString() }).eq("id", v.sessionId);
      const r = ok();
      r.cookies.set(APP_COOKIE, "", { path: "/", maxAge: 0 }); r.cookies.set(APP_FOUNDER_COOKIE, "", { path: "/", maxAge: 0 });
      return r;
    }
    if (!v) return NextResponse.json({ ok: false, error: "Session expirée : reconnectez-vous.", logout: true }, { status: 401 });
    const db = appDb();

    // ── Candidatures revendeurs / partenaires (formulaire /devenir-partenaire), fondateur seulement
    if (b.action === "partenaires") {
      if (v.user.role !== "fondateur") return fail("Réservé au fondateur.", 403);
      const { data, error } = await db.from("partner_applications").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) return fail(error.message, 500);
      return ok({ rows: (data || []).map(r => ({ id: r.id, created_at: r.created_at, company: r.company || "", contact_name: r.contact_name || "", phone: r.phone || "", email: r.email || "", city: [r.postal_code, r.city].filter(Boolean).join(" "), activity: r.activity || "", formula: r.formula || "", showroom: !!r.has_showroom, message: r.message || "" })) });
    }

    // ── Livraison du jour (fondateur) : bon de livraison à faire signer, sur ce téléphone ou par SMS au client
    if (b.action === "livraisons" || b.action === "livraison_link" || b.action === "livraison_send") {
      if (v.user.role !== "fondateur") return fail("Réservé au fondateur.", 403);
      if (b.action === "livraisons") {
        const { data, error } = await db.from("reservations").select("id,prenom,nom,ville,telephone,email,statut,source,date_promise,paiement_confirme_at,accuse_token,reserve_token,confirm_sent_at,livre_at,updated_at").not("statut", "in", "(Annulée,Annulee)").order("updated_at", { ascending: false }).limit(300);
        if (error) return fail(error.message, 500);
        const since = Date.now() - 3 * 86400e3;
        const rows = (data || []).filter(r => !r.livre_at || new Date(r.livre_at).getTime() > since).map(r => {
          const tok = r.accuse_token || r.reserve_token;
          return { id: r.id, name: `${r.prenom || ""} ${r.nom || ""}`.trim(), ville: r.ville || "", phone: r.telephone || "", email: !!r.email, statut: r.statut || "", test: r.source === "test", paid: !!r.paiement_confirme_at, signed: !!tok, pdf: tok ? `/api/accuse/${tok}` : null, sent_at: r.confirm_sent_at || null };
        });
        return ok({ rows });
      }
      const id = Number(b.id); if (!id) return fail("Client manquant.");
      try {
        if (b.action === "livraison_link") return ok({ url: await accuseLink(db, id) });
        const sent = await sendAccuseLink(db, id);
        return ok({ sent, url: await accuseLink(db, id) });
      } catch (e) { if (e instanceof AccuseError) return fail(e.message, e.status); throw e; }
    }

    // ── Planning des livraisons (fondateur seulement) : fenêtres larges, statut d'appel
    if (b.action === "plan" || b.action === "plan_update") {
      if (v.user.role !== "fondateur") return fail("Réservé au fondateur.", 403);
      if (b.action === "plan_update") {
        const id = Number(b.id); if (!id) return fail("Ligne inconnue.");
        const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (typeof b.status === "string" && ["à appeler", "confirmé", "décalé", "livré", "annulé"].includes(b.status)) upd.status = b.status;
        if (typeof b.window === "string" && b.window.trim()) upd.delivery_window = clean(b.window, 120);
        if (typeof b.note === "string") upd.note = clean(b.note, 300);
        const { error } = await db.from("app_delivery_plan").update(upd).eq("id", id);
        if (error) return fail(missingTable(error) ? "Planning pas encore installé." : "Enregistrement impossible.", 500);
      }
      const { data, error } = await db.from("app_delivery_plan").select("id,reservation_id,block,sort,client,ville,phone,delivery_window,who,status,note").order("block").order("sort");
      if (error) return ok({ plan: [] });
      return ok({ plan: data || [] });
    }

    // ── Journal logistique (fondateur) : chaque information reçue, avec captures comme preuve
    if (b.action === "journal" || b.action === "journal_file" || b.action === "journal_note") {
      if (v.user.role !== "fondateur") return fail("Réservé au fondateur.", 403);
      if (b.action === "journal_file") {
        const id = Number(b.id), i = Number(b.index);
        if (!id || !Number.isInteger(i) || i < 0) return fail("Fichier inconnu.");
        const { data, error } = await db.from("logistics_journal").select("files").eq("id", id).maybeSingle();
        if (error || !data) return fail("Fichier introuvable.", 404);
        const f = (data.files as { name: string; mime: string; b64: string }[] | null)?.[i];
        if (!f) return fail("Fichier introuvable.", 404);
        return ok({ name: f.name, url: `data:${f.mime};base64,${f.b64}` });
      }
      if (b.action === "journal_note") {
        const id = Number(b.id); if (!id || typeof b.note !== "string") return fail("Note invalide.");
        const { error } = await db.from("logistics_journal").update({ note: clean(b.note, 1000) }).eq("id", id);
        if (error) return fail("Enregistrement impossible.", 500);
      }
      const { data, error } = await db.from("logistics_journal").select("id,event_at,reservation_id,client,partner,kind,title,summary,note,next_action,files").order("event_at", { ascending: false }).limit(300);
      if (error) return ok({ journal: [] });
      const journal = (data || []).map(r => ({ ...r, files: ((r.files as { name: string }[] | null) || []).map(f => f.name) }));
      return ok({ journal });
    }

    // ── Missions (sans aucun montant)
    if (b.action === "missions") {
      const missions = await missionsFor(db, v.user);
      let drivers: { id: number; name: string }[] = [];
      if (v.user.role === "fondateur" || v.user.role === "transporteur") {
        const { data, error } = await db.from("app_users").select("id,name,company,role,active").eq("role", "chauffeur").eq("active", true).order("name");
        if (!error) drivers = (data || []).filter(d => v.user.role === "fondateur" || sameCompany(d.company, v.user.company)).map(d => ({ id: d.id, name: d.name, company: d.company || "" }));
      }
      return ok({ missions, drivers });
    }
    if (b.action === "assign") {
      let driver: AppUser | null = null;
      if (b.driverId) {
        const { data, error } = await db.from("app_users").select("*").eq("id", Number(b.driverId)).maybeSingle();
        if (missingTable(error)) return fail(MIGRATION_MSG, 503);
        if (!data) return fail("Chauffeur introuvable.", 404);
        driver = data as AppUser;
      }
      await assignDriver(db, v.user, clean(b.tourId, 80), driver);
      return ok();
    }

    // ── Comptes (fondateur ; un transporteur gère ses propres chauffeurs)
    if (b.action === "admin_list") {
      if (v.user.role !== "fondateur" && v.user.role !== "transporteur") return fail("Réservé au fondateur.", 403);
      const { data, error } = await db.from("app_users").select("*").order("role").order("company").order("name");
      if (missingTable(error)) return ok({ users: [], migration: MIGRATION_MSG });
      if (error) throw new Error(error.message);
      const users = (data as AppUser[]).filter(u => canManage(v, u)).map(adminUser);
      return ok({ users, brevo: brevoReady() });
    }
    if (b.action === "admin_save") {
      const id = Number(b.id) || 0;
      const role = v.user.role === "transporteur" ? "chauffeur" : b.role;
      if (!isRole(role)) return fail("Choisissez le rôle.");
      const name = clean(b.name, 80); if (!name) return fail("Entrez le nom.");
      const rawPhone = clean(b.phone, 30), phone = rawPhone ? normalizePhone(rawPhone) : "";
      if (rawPhone && !phone) return fail("Téléphone invalide.");
      const email = clean(b.email, 120).toLowerCase(); if (email && !EMAIL_RE.test(email)) return fail("E-mail invalide.");
      if (!phone && !email) return fail("Entrez au moins un téléphone ou un e-mail (pour recevoir le code).");
      const company = v.user.role === "transporteur" ? v.user.company : clean(b.company, 80) || null;
      if ((role === "transporteur" || role === "chauffeur") && !company) return fail("Entrez la société (ex. Transports Rabouin).");
      const row = { role, name, phone: phone || null, email: email || null, company: role === "fondateur" || role === "equipe" ? company || "NeoDrive" : company, active: b.active !== false };
      if (!canManage(v, row)) return fail("Réservé au fondateur.", 403);
      if (id) {
        const { data: cur } = await db.from("app_users").select("*").eq("id", id).maybeSingle();
        if (!cur || !canManage(v, cur as AppUser)) return fail("Compte introuvable.", 404);
      }
      const q = id ? db.from("app_users").update(row).eq("id", id).select("*").single() : db.from("app_users").insert(row).select("*").single();
      const { data, error } = await q;
      if (missingTable(error)) return fail(MIGRATION_MSG, 503);
      if (error) return fail(/duplicate|unique/i.test(error.message) ? "Ce téléphone ou cet e-mail est déjà utilisé par un autre compte." : error.message);
      if (!row.active) await endUserSessions(db, (data as AppUser).id);
      return ok({ user: adminUser(data as AppUser) });
    }
    if (b.action === "admin_send_link") {
      const { data, error } = await db.from("app_users").select("*").eq("id", Number(b.id)).maybeSingle();
      if (missingTable(error)) return fail(MIGRATION_MSG, 503);
      if (!data || !canManage(v, data as AppUser)) return fail("Compte introuvable.", 404);
      await sendInstallLink(data as AppUser, b.via === "email" ? "email" : "sms");
      return ok({ link: APP_URL });
    }

    // ── Notifications (dormant tant que VAPID_PUBLIC_KEY n'est pas configurée)
    if (b.action === "push_config") return ok({ publicKey: process.env.VAPID_PUBLIC_KEY || null });
    if (b.action === "push_subscribe") {
      if (!process.env.VAPID_PUBLIC_KEY) return fail("Notifications pas encore configurées.", 503);
      const sub = b.subscription as { endpoint?: unknown } | null;
      const endpoint = clean(sub?.endpoint, 1000);
      if (!/^https:\/\//.test(endpoint)) return fail("Abonnement invalide.");
      const { error } = await db.from("app_push_subscriptions").upsert({ endpoint, subscription: sub, user_id: v.kind === "account" ? v.user.id : null, role: v.user.role }, { onConflict: "endpoint" });
      if (missingTable(error)) return fail(MIGRATION_MSG, 503);
      if (error) throw new Error(error.message);
      return ok({ id: sha(endpoint).slice(0, 8) });
    }
    return fail("Action inconnue.");
  } catch (e) {
    if (e instanceof AppError) return fail(e.message, e.status);
    console.error("[APP]", b.action, e);
    return fail("Erreur serveur : " + (e as Error).message, 500);
  }
}
