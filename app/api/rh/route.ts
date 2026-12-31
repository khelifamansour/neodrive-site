import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { authorizeSection, logSection, type Access } from "../../../lib/access";
import { applyStoredSecrets } from "../../../lib/integrations";
import { crmDatabase } from "../../../lib/crm-agent";
import { brevoReady, sendEmail, OWNER_EMAIL, SITE } from "../../../lib/brevo";
import { MODULES } from "../../../lib/academy";
import { TEAM_BUCKET } from "../../../lib/team-pay-server";
import { DRAFT_MARKER, PAY_MODES, PROFILE_FIELDS, RH_DOCS, RH_DOC_IDS, RH_EXT, RH_MAX_BYTES, RH_MIME, RH_REQUIRED_DOCS, TODO, fillContract, fold, missingProfile, type RhProfile } from "../../../lib/rh";

/**
 * Espace RH — informations administratives, pièces et contrat d'un membre de l'équipe.
 * POST { passcode?, action, ... }. Membre : cookie d'équipe + section « rh ». Fondateur : code principal (actions admin_*).
 * Pièces : bucket privé « team-docs » (rh/<membre>/<type>/…), dépôt par URL signée, lecture par URL signée de courte durée.
 * Contrat : brouillon (fondateur) → publié → accepté par le membre lui-même (nom saisi, date, IP, empreinte du texte).
 * Tables : supabase/sql/2026-12-07-espace-rh.sql.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Db = ReturnType<typeof crmDatabase>;
type Doc = { id: number; member_id: number; kind: string; path: string; filename: string | null; mime: string | null; size_bytes: number | null; uploaded_at: string };
type Contract = { id: number; member_id: number; version: number; title: string; body: string; note: string | null; status: string; created_at: string; updated_at: string; published_at: string | null; accepted_at: string | null; accepted_name: string | null; accepted_ip: string | null; accepted_ua: string | null; accepted_text: string | null; accepted_sha256: string | null };
type ProfileRow = Partial<RhProfile> & { member_id: number; docs_notified_at?: string | null; updated_at?: string };

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const clean = (v: unknown, n = 300) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

async function getProfile(db: Db, mid: number) {
  const { data, error } = await db.from("team_rh_profiles").select("*").eq("member_id", mid).maybeSingle();
  if (error) throw new Error(error.message);
  return data as ProfileRow | null;
}
const profileOut = (p: ProfileRow | null): RhProfile => Object.fromEntries(PROFILE_FIELDS.map(([k]) => [k, String(p?.[k] ?? "")])) as RhProfile;
async function getDocs(db: Db, mid: number) {
  const { data, error } = await db.from("team_rh_documents").select("*").eq("member_id", mid).order("uploaded_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as Doc[];
}
/** Dernière pièce par type (« autre » : toutes). */
const currentDocs = (docs: Doc[]) => { const seen = new Set<string>(); return docs.filter(d => d.kind === "autre" || (!seen.has(d.kind) && seen.add(d.kind))); };
const missingDocs = (docs: Doc[]) => RH_REQUIRED_DOCS.filter(k => !docs.some(d => d.kind === k));
async function signed(db: Db, paths: string[], ttl = 600) {
  const urls: Record<string, string> = {};
  if (paths.length) { const { data } = await db.storage.from(TEAM_BUCKET).createSignedUrls(paths, ttl); for (const x of data || []) if (x.path && x.signedUrl) urls[x.path] = x.signedUrl; }
  return urls;
}
async function contracts(db: Db, mid: number) {
  const { data, error } = await db.from("team_contracts").select("*").eq("member_id", mid).order("id", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as Contract[];
}
async function notify(subject: string, html: string) {
  await applyStoredSecrets();
  if (!brevoReady()) return false;
  try { return !!(await sendEmail(OWNER_EMAIL, "Mansour", subject, html)); } catch (e) { console.error("[RH] e-mail", e); return false; }
}
/** E-mail au membre (notification de signature, copie du contrat signé). Jamais bloquant. */
async function mailMember(db: Db, mid: number, subject: string, html: string) {
  try {
    await applyStoredSecrets();
    if (!brevoReady()) return;
    const [{ data: m }, p] = await Promise.all([db.from("team_members").select("name,email").eq("id", mid).maybeSingle(), getProfile(db, mid)]);
    const to = String(m?.email || p?.email || "");
    if (to) await sendEmail(to, String(m?.name || ""), subject, html, undefined, { label: "contrat", replyTo: OWNER_EMAIL });
  } catch (e) { console.error("[RH] e-mail membre", e); }
}
const signMail = (title: string) => `<p>Bonjour,</p><p>Votre contrat « ${esc(title)} » attend votre signature dans votre Espace RH.</p><ol><li>Ouvrez <a href="${SITE}/rh">${SITE}/rh</a> et connectez-vous avec votre code d'accès personnel.</li><li>Lisez le contrat en entier. Une question : écrivez-la sous le contrat, dans « Mes remarques sur le contrat ».</li><li>Signez : cochez la case, tapez votre prénom et votre nom, puis « J'ai lu et j'accepte ».</li></ol><p>Merci,<br/>L'équipe NeoDrive</p>`;
/** Dossier complet (infos + pièces obligatoires) : un seul e-mail au fondateur. */
async function maybeNotifyComplete(db: Db, mid: number, memberName: string) {
  const p = await getProfile(db, mid);
  if (!p || p.docs_notified_at || missingProfile(p).length) return;
  const docs = await getDocs(db, mid);
  if (missingDocs(docs).length) return;
  const { data: claimed } = await db.from("team_rh_profiles").update({ docs_notified_at: new Date().toISOString() }).eq("member_id", mid).is("docs_notified_at", null).select("member_id");
  if (!claimed?.length) return;
  const name = `${p.prenom || ""} ${p.nom || ""}`.trim() || memberName;
  await notify(`🗂️ Espace RH : dossier complet de ${name}`, `<p>Bonjour Mansour,</p><p><b>${esc(name)}</b> a rempli ses informations et déposé toutes ses pièces (identité, justificatif de domicile, RIB / coordonnées de paiement). Vous pouvez préparer et publier son contrat.</p><p><a href="${SITE}/rh">Ouvrir l'Espace RH</a></p>`);
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const who = await authorizeSection(req, b.passcode, "rh");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
  try {
    if (who.who === "owner") return await admin(db, b);
    return await member(db, b, who, req);
  } catch (e) {
    console.error("[RH]", e);
    return fail((e as Error).message || "Erreur serveur", 500);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function member(db: Db, b: Record<string, any>, who: Extract<Access, { who: "member" }>, req: Request) {
  const m = who.member; const mid = m.id;

  if (b.action === "me") {
    const [p, docs, cs, prog] = await Promise.all([getProfile(db, mid), getDocs(db, mid), contracts(db, mid), m.sections.includes("academy") ? db.from("academy_progress").select("module_key,passed_at").eq("member_id", mid) : Promise.resolve({ data: null })]);
    const cur = currentDocs(docs);
    const c = cs.find(x => x.status === "publie" || x.status === "accepte") || null;
    const text = c ? (c.status === "accepte" ? c.accepted_text || c.body : fillContract(c.body, p)) : "";
    const keys = new Set(MODULES.map(x => x.key));
    return NextResponse.json({
      ok: true, me: { who: "member", name: m.name },
      profile: profileOut(p), missing: missingProfile(p),
      docs: cur.map(d => ({ id: d.id, kind: d.kind, filename: d.filename, uploaded_at: d.uploaded_at })), missingDocs: missingDocs(docs),
      contract: c ? { id: c.id, title: c.title, status: c.status, text, sha: sha256(text), incomplete: c.status === "publie" && text.includes(TODO), published_at: c.published_at, accepted_at: c.accepted_at, accepted_name: c.accepted_name } : { status: cs.length ? "preparation" : "aucun" },
      academy: prog.data ? { passed: prog.data.filter(r => r.passed_at && keys.has(r.module_key)).length, total: MODULES.length } : null,
    });
  }

  if (b.action === "save") {
    const f: Record<string, string | null> = {};
    for (const [k] of PROFILE_FIELDS) f[k] = clean(b[k], k === "adresse" ? 500 : 160);
    f.email = (f.email || "").toLowerCase();
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return fail("Adresse e-mail invalide.");
    if (f.date_naissance && !/^\d{4}-\d{2}-\d{2}$/.test(f.date_naissance)) return fail("Date de naissance invalide.");
    if (f.paiement_mode && !(f.paiement_mode in PAY_MODES)) return fail("Moyen de paiement inconnu.");
    if (f.telephone && f.telephone.replace(/\D/g, "").length < 8) return fail("Numéro de téléphone incomplet.");
    if (!f.date_naissance) f.date_naissance = null;
    // Un contrat déjà accepté reste figé : les informations modifiées servent aux prochains documents.
    const { error } = await db.from("team_rh_profiles").upsert({ member_id: mid, ...f, updated_at: new Date().toISOString() }, { onConflict: "member_id" });
    if (error) throw new Error(error.message);
    await logSection(who, "rh_profile_save");
    await maybeNotifyComplete(db, mid, m.name);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "upload_url") {
    const kind = String(b.kind);
    if (!RH_DOC_IDS.includes(kind)) return fail("Type de pièce inconnu.");
    const ext = String(b.ext || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
    if (!RH_EXT.includes(ext)) return fail("Format accepté : photo (JPG, PNG, HEIC) ou PDF.");
    if (Number(b.size) > RH_MAX_BYTES) return fail("Fichier trop lourd (10 Mo maximum).");
    const path = `rh/${mid}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { data, error } = await db.storage.from(TEAM_BUCKET).createSignedUploadUrl(path);
    if (error || !data) return fail("Stockage indisponible, réessayez dans un instant.", 502);
    return NextResponse.json({ ok: true, bucket: TEAM_BUCKET, path: data.path, token: data.token });
  }

  if (b.action === "upload_done") {
    const kind = String(b.kind); const path = clean(b.path, 300);
    if (!RH_DOC_IDS.includes(kind) || !path.startsWith(`rh/${mid}/${kind}/`) || path.includes("..")) return fail("Pièce invalide.");
    // Vérifie le fichier réellement déposé (taille et type), le supprime s'il ne convient pas.
    const dir = path.slice(0, path.lastIndexOf("/")); const name = path.slice(path.lastIndexOf("/") + 1);
    const { data: list } = await db.storage.from(TEAM_BUCKET).list(dir, { search: name, limit: 5 });
    const obj = (list || []).find(o => o.name === name);
    if (!obj) return fail("Fichier non reçu : réessayez.", 404);
    const size = Number(obj.metadata?.size || 0); const mime = String(obj.metadata?.mimetype || "");
    if (size > RH_MAX_BYTES || (mime && !RH_MIME.test(mime) && mime !== "application/octet-stream")) {
      await db.storage.from(TEAM_BUCKET).remove([path]);
      return fail(size > RH_MAX_BYTES ? "Fichier trop lourd (10 Mo maximum)." : "Format accepté : photo (JPG, PNG, HEIC) ou PDF.");
    }
    const { error } = await db.from("team_rh_documents").insert({ member_id: mid, kind, path, filename: clean(b.filename, 160) || null, mime: mime || null, size_bytes: size || null });
    if (error) throw new Error(error.message);
    await logSection(who, "rh_document", { kind });
    await maybeNotifyComplete(db, mid, m.name);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "doc_url") {
    const { data: d } = await db.from("team_rh_documents").select("path").eq("id", Number(b.id)).eq("member_id", mid).maybeSingle();
    if (!d) return fail("Pièce introuvable.", 404);
    const urls = await signed(db, [d.path], 300);
    return NextResponse.json({ ok: true, url: urls[d.path] || null });
  }

  if (b.action === "accept") {
    const { data: c } = await db.from("team_contracts").select("*").eq("id", Number(b.contract_id)).eq("member_id", mid).maybeSingle() as { data: Contract | null };
    if (!c) return fail("Contrat introuvable.", 404);
    if (c.status === "accepte") return fail("Vous avez déjà accepté ce contrat.", 409);
    if (c.status !== "publie") return fail("Ce contrat n'est pas encore prêt.", 409);
    const p = await getProfile(db, mid);
    const text = fillContract(c.body, p);
    if (text.includes(TODO)) return fail("Complétez d'abord « Mes informations » : certaines mentions du contrat sont vides.");
    if (sha256(text) !== String(b.sha || "")) return fail("Le contrat a été mis à jour entre-temps : relisez la nouvelle version.", 409);
    const typed = clean(b.name, 160);
    const expected = fold(`${p?.prenom || ""}${p?.nom || ""}`); const reversed = fold(`${p?.nom || ""}${p?.prenom || ""}`);
    if (!typed || (fold(typed) !== expected && fold(typed) !== reversed)) return fail("Tapez votre prénom et votre nom exactement comme dans « Mes informations ».");
    if (b.read !== true) return fail("Cochez la case pour confirmer que vous avez lu le contrat.");
    const at = new Date().toISOString();
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 60) || null;
    const ua = (req.headers.get("user-agent") || "").slice(0, 250) || null;
    const { data: done, error } = await db.from("team_contracts").update({ status: "accepte", accepted_at: at, accepted_name: typed, accepted_ip: ip, accepted_ua: ua, accepted_text: text, accepted_sha256: sha256(text), updated_at: at }).eq("id", c.id).eq("status", "publie").select("id");
    if (error) throw new Error(error.message);
    if (!done?.length) return fail("Le contrat a changé entre-temps : rechargez la page.", 409);
    await logSection(who, "rh_contract_accepted", { contract_id: c.id, version: c.version });
    const stamp = new Date(at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
    await notify(`✍️ Espace RH : ${typed} a accepté son contrat`, `<p>Bonjour Mansour,</p><p><b>${esc(typed)}</b> a lu et accepté « ${esc(c.title)} » (version ${c.version}) le ${esc(stamp)} (heure de Paris)${ip ? `, adresse IP ${esc(ip)}` : ""}.</p><p>Empreinte du texte accepté (SHA-256) : <code>${sha256(text)}</code></p><p><a href="${SITE}/rh">Voir l'acceptation dans l'Espace RH</a></p><hr/><p style="white-space:pre-wrap">${esc(text)}</p>`);
    await mailMember(db, mid, "Votre contrat signé : votre exemplaire", `<p>Bonjour,</p><p>Vous avez accepté « ${esc(c.title)} » le ${esc(stamp)} (heure de Paris). Conservez cet e-mail : il contient le texte signé. Vous le retrouvez aussi dans votre Espace RH.</p><p>L'équipe NeoDrive</p><hr/><p style="white-space:pre-wrap">${esc(text)}</p>`);
    return NextResponse.json({ ok: true, accepted_at: at });
  }

  return fail("Action inconnue");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function admin(db: Db, b: Record<string, any>) {
  if (b.action === "me") return NextResponse.json({ ok: true, me: { who: "owner", name: "Mansour" } });

  if (b.action === "admin_list") {
    const [{ data: members, error: e1 }, { data: profiles, error: e2 }, { data: docs, error: e3 }, { data: cs, error: e4 }] = await Promise.all([
      db.from("team_members").select("id,name,role,active,revoked_at,sections").order("id"),
      db.from("team_rh_profiles").select("*"),
      db.from("team_rh_documents").select("*").order("uploaded_at", { ascending: false }),
      db.from("team_contracts").select("*").order("id", { ascending: false }),
    ]);
    const e = e1 || e2 || e3 || e4; if (e) throw new Error(e.message);
    const prof = new Map((profiles || []).map(p => [p.member_id as number, p as ProfileRow]));
    const list = (members || []).filter(x => (x.sections || []).includes("rh") || prof.has(x.id) || (cs || []).some(c => c.member_id === x.id));
    const urls = await signed(db, (docs || []).filter(d => list.some(x => x.id === d.member_id)).map(d => d.path), 900);
    const out = list.map(x => {
      const p = prof.get(x.id) || null; const all = ((docs || []) as Doc[]).filter(d => d.member_id === x.id);
      const mc = ((cs || []) as Contract[]).filter(c => c.member_id === x.id);
      return {
        id: x.id, name: x.name, role: x.role, active: x.active && !x.revoked_at, has_rh: (x.sections || []).includes("rh"),
        profile: profileOut(p), updated_at: p?.updated_at || null, missing: missingProfile(p), missingDocs: missingDocs(all),
        docs: all.map(d => ({ id: d.id, kind: d.kind, filename: d.filename, size: d.size_bytes, uploaded_at: d.uploaded_at, url: urls[d.path] || null, current: currentDocs(all).includes(d) })),
        contracts: mc.map(c => ({ ...c, preview: c.status === "accepte" ? null : fillContract(c.body, p) })),
      };
    });
    return NextResponse.json({ ok: true, members: out, docKinds: RH_DOCS });
  }

  const mid = Number(b.member_id);
  if (!mid) return fail("Membre manquant.");
  const { data: mem } = await db.from("team_members").select("id,name").eq("id", mid).maybeSingle();
  if (!mem) return fail("Membre introuvable.", 404);
  const at = new Date().toISOString();

  // Enregistre (brouillon) ou publie le contrat du membre. Contrat déjà accepté : une nouvelle version est créée.
  if (b.action === "admin_contract_save") {
    const body = String(b.body ?? "").replace(/\r\n/g, "\n").trim().slice(0, 60000);
    const title = clean(b.title, 160) || "Contrat de prestation de services";
    const note = String(b.note ?? "").trim().slice(0, 4000) || null;
    const publish = b.publish === true;
    if (body.length < 200) return fail("Texte du contrat trop court.");
    if (publish && body.includes(DRAFT_MARKER)) return fail(`Retirez la ligne « ${DRAFT_MARKER} … » avant de publier.`);
    const holes = [...new Set(body.match(/\[[^\]\n]{1,80}\]/g) || [])];
    if (publish && holes.length) return fail(`Complétez d'abord les mentions entre crochets : ${holes.slice(0, 8).join(", ")}${holes.length > 8 ? "…" : ""}.`);
    if (publish && /\{\{[A-Z_]+\}\}/.test(body.replace(/\{\{(NOM_COMPLET|DATE_NAISSANCE|LIEU_NAISSANCE|ADRESSE|NIF|TELEPHONE|EMAIL|MOYEN_PAIEMENT)\}\}/g, ""))) return fail("Le texte contient un champ {{…}} inconnu.");
    const cs = await contracts(db, mid);
    const open = cs.find(c => c.status === "brouillon" || c.status === "publie");
    const patch = { title, body, note, status: publish ? "publie" : open?.status === "publie" ? "publie" : "brouillon", updated_at: at, ...(publish && open?.status !== "publie" ? { published_at: at } : {}) };
    if (open) {
      const { error } = await db.from("team_contracts").update(patch).eq("id", open.id).in("status", ["brouillon", "publie"]);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await db.from("team_contracts").insert({ member_id: mid, version: (cs[0]?.version || 0) + 1, ...patch, published_at: publish ? at : null });
      if (error) throw new Error(error.message);
    }
    if (publish) await mailMember(db, mid, "Votre contrat à lire et à signer", signMail(title));
    return NextResponse.json({ ok: true });
  }

  if (b.action === "admin_contract_unpublish") {
    const { data, error } = await db.from("team_contracts").update({ status: "brouillon", published_at: null, updated_at: at }).eq("id", Number(b.contract_id)).eq("member_id", mid).eq("status", "publie").select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return fail("Contrat non publié ou déjà accepté.", 409);
    return NextResponse.json({ ok: true });
  }

  return fail("Action inconnue");
}
