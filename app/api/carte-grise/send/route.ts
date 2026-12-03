import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { CARTE_GRISE_BUCKET, findDossier, sendDossierToProvider } from "../../../../lib/carte-grise-server";
import { dataClient } from "../../../../lib/datastore";
import { CARTE_GRISE_FILE_LABEL } from "../../../../lib/carte-grise";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Envoi d'un dossier carte grise au prestataire (NK Services par défaut), sur autorisation du fondateur :
 * jeton à usage unique admin_once_tokens.purpose « carte-grise-send », payload = { dossier_id | ref, to?, force?, allow_unpaid?, allow_missing? }.
 * Réservation reliée non payée : refusé (409) sauf allow_unpaid.
 * Option add_files [{ key, name, type, content base64 }] : pièces ajoutées au dossier avant l'envoi (sans remplacer les existantes, ex. 2e titulaire).
 * Options complement, message (paragraphe en tête du mail), urgent (objet préfixé « URGENT »).
 * Le jeton est rendu réutilisable si l'envoi échoue.
 */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "carte-grise-send").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const p = (data?.[0] as { payload?: { dossier_id?: number; ref?: string; to?: string; force?: boolean; allow_unpaid?: boolean; allow_missing?: boolean; complement?: string[]; message?: string; urgent?: boolean; add_files?: { key?: string; name?: string; type?: string; content?: string }[] } } | undefined)?.payload;
  if (!p || (!p.dossier_id && !p.ref)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    let d = await findDossier(db, p);
    if (!d) throw Object.assign(new Error("Dossier introuvable"), { status: 404 });
    if (p.add_files?.length) {
      const sb = dataClient();
      if (!sb) throw Object.assign(new Error("Configuration manquante"), { status: 503 });
      const at = new Date().toISOString();
      const added = [];
      for (const f of p.add_files.slice(0, 6)) {
        const key = String(f.key || "");
        if (!CARTE_GRISE_FILE_LABEL[key]) throw Object.assign(new Error(`Pièce inconnue : ${key}`), { status: 400 });
        const type = /^(image\/(png|jpeg|webp)|application\/pdf)$/.test(String(f.type || "")) ? String(f.type) : "";
        if (!type) throw Object.assign(new Error("Type non accepté"), { status: 400 });
        const buf = Buffer.from(String(f.content || "").replace(/^data:[^,]*,/, ""), "base64");
        if (!buf.length || buf.length > 10 * 1024 * 1024) throw Object.assign(new Error("Fichier vide ou trop lourd"), { status: 400 });
        const name = String(f.name || "document").replace(/[^\w.\-]+/g, "-").slice(0, 80) || "document";
        const path = `carte-grise/${d.folder}/${key}-admin-${crypto.randomUUID().slice(0, 8)}-${name}`;
        const { error } = await sb.storage.from(CARTE_GRISE_BUCKET).upload(path, buf, { contentType: type, upsert: false });
        if (error) throw Object.assign(new Error(error.message), { status: 502 });
        added.push({ key, label: CARTE_GRISE_FILE_LABEL[key], path, name, size: buf.length, type, added_at: at });
      }
      const line = `📎 ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} : ${added.length} pièce(s) ajoutée(s) par le fondateur (${added.map(f => f.name).join(", ")})`;
      const { error } = await db.from("carte_grise_dossiers").update({ files: [...(d.files || []), ...added], notes: [d.notes, line].filter(Boolean).join("\n"), updated_at: at }).eq("id", d.id);
      if (error) throw new Error(error.message);
      d = await findDossier(db, p);
      if (!d) throw Object.assign(new Error("Dossier introuvable"), { status: 404 });
    }
    const r = await sendDossierToProvider(db, d, { to: p.to, force: Boolean(p.force), allowUnpaid: p.allow_unpaid === true, allowMissing: p.allow_missing === true || p.force === true, complement: p.complement, message: p.message, urgent: p.urgent === true });
    return NextResponse.json({ ok: true, ref: d.ref, ...r });
  } catch (e) {
    await db.from("admin_once_tokens").update({ used_at: null }).eq("token", token);
    const err = e as Error & { status?: number };
    return NextResponse.json({ ok: false, error: err.message || "erreur", ...((err as { code?: string }).code ? { code: (err as { code?: string }).code } : {}) }, { status: err.status || 500 });
  }
}
export const GET = run;
export const POST = run;
