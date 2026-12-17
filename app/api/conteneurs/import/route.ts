import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { genDocs } from "../gen";
import { sendDossier } from "../send";
import { aiJson } from "../extract";
import { PDFDocument } from "pdf-lib";
import { sendEmail, OWNER_EMAIL } from "../../../../lib/brevo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Transfère les documents en zone tampon vers le stockage privé (« ship-import »), regénère les documents (« ship-gen ») ou envoie un dossier au transitaire (« ship-send »). Jetons à usage unique. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = crmDatabase();
  const { data: tk } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).in("purpose", ["ship-import", "ship-gen", "ship-send", "ship-ask", "ship-coc-mail"]).is("used_at", null).gt("expires_at", new Date().toISOString()).select("token,purpose,payload");
  if (!tk?.length) return NextResponse.json({ ok: false }, { status: 401 });
  // Jeton « ship-send » : envoie le dossier (payload { id, to }) au destinataire choisi par le fondateur.
  if (tk[0].purpose === "ship-send") {
    const p = (tk[0].payload || {}) as { id?: number; to?: string };
    try { const out = await sendDossier(db, Number(p.id), p.to); return NextResponse.json({ ok: true, sent: out.sent, missing: out.missing, mails: out.mails }); }
    catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 }); }
  }
  // Jeton « ship-ask » : relit un document déposé (payload { doc_id, prompt }) et renvoie la réponse de la lecture automatique en JSON. Aucun fichier n'est renvoyé ni modifié.
  if (tk[0].purpose === "ship-ask") {
    const p = (tk[0].payload || {}) as { doc_id?: number; prompt?: string; page?: number };
    const { data: d } = await db.from("shipment_docs").select("file_path,file_name").eq("id", Number(p.doc_id)).maybeSingle();
    if (!d || !p.prompt) return NextResponse.json({ ok: false, error: "document ou question manquant" }, { status: 400 });
    const { data: blob } = await db.storage.from("shipment-docs").download(d.file_path);
    if (!blob) return NextResponse.json({ ok: false, error: "fichier introuvable" }, { status: 404 });
    let buf = Buffer.from(await blob.arrayBuffer()); const name = String(d.file_name || d.file_path); const low = name.toLowerCase();
    // « page » (à partir de 1) : ne faire lire qu'une seule page du PDF, plus fiable sur les liasses de certificats.
    if (p.page && low.endsWith(".pdf")) {
      const src = await PDFDocument.load(buf, { ignoreEncryption: true });
      if (p.page < 1 || p.page > src.getPageCount()) return NextResponse.json({ ok: false, error: "page introuvable", pages: src.getPageCount() }, { status: 400 });
      const out = await PDFDocument.create(); (await out.copyPages(src, [p.page - 1])).forEach(pg => out.addPage(pg)); buf = Buffer.from(await out.save());
    }
    if (buf.length > 25 * 1024 * 1024) return NextResponse.json({ ok: false, error: "fichier trop lourd" }, { status: 400 });
    const mime = low.endsWith(".pdf") ? "application/pdf" : /\.(jpe?g)$/.test(low) ? "image/jpeg" : low.endsWith(".png") ? "image/png" : "";
    const answer = await aiJson(String(p.prompt).slice(0, 4000), buf, mime, name, 6000);
    return NextResponse.json({ ok: !!answer, size: buf.length, answer });
  }
  // Jeton « ship-coc-mail » : découpe un gros PDF déposé (COC) en parties assez légères pour un e-mail et les envoie une par une.
  // payload { doc_id, to, toName?, cc?, label, max_mb?, dry?, from?, until?, offset?, total? } ; « dry » ne fait que compter. Les pages ne sont pas modifiées.
  if (tk[0].purpose === "ship-coc-mail") {
    const p = (tk[0].payload || {}) as { doc_id?: number; to?: string; toName?: string; cc?: string[]; label?: string; max_mb?: number; dry?: boolean; from?: number; until?: number; offset?: number; total?: number };
    try {
      const { data: d } = await db.from("shipment_docs").select("file_path,file_name").eq("id", Number(p.doc_id)).maybeSingle();
      if (!d) return NextResponse.json({ ok: false, error: "document introuvable" }, { status: 404 });
      const { data: blob } = await db.storage.from("shipment-docs").download(d.file_path);
      if (!blob) return NextResponse.json({ ok: false, error: "fichier introuvable" }, { status: 404 });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true }); const pages = src.getPageCount();
      const max = Math.min(8.5, Math.max(1, Number(p.max_mb || 7))) * 1048576;
      const per = Math.max(1, Math.floor(pages * max / bytes.length * 0.8)); const parts = Math.ceil(pages / per);
      if (p.dry || !p.to) return NextResponse.json({ ok: true, dry: true, file: d.file_name, size: bytes.length, pages, pages_per_part: per, parts });
      const offset = Number(p.offset || 0), total = Number(p.total || parts), first = Math.max(1, Number(p.from || 1)), last = Math.min(parts, Number(p.until || parts));
      const sent: { part: number; pages: string; size: number }[] = [];
      for (let i = first; i <= last; i++) {
        const a = (i - 1) * per, b = Math.min(pages, i * per);
        const out = await PDFDocument.create(); (await out.copyPages(src, Array.from({ length: b - a }, (_, k) => a + k))).forEach(pg => out.addPage(pg));
        const buf = Buffer.from(await out.save());
        if (buf.length > 9.4 * 1048576) return NextResponse.json({ ok: false, error: `partie ${i} trop lourde (${(buf.length / 1048576).toFixed(1)} Mo) : réduire max_mb`, sent }, { status: 400 });
        const n = offset + i; const label = String(p.label || "COC");
        const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#111"><p>Bonjour,</p><p>Voici les certificats de conformité (COC) : <b>partie ${n} sur ${total}</b>.</p><p>${label}<br>Pages ${a + 1} à ${b} du fichier de l'usine « ${String(d.file_name || "").replace(/[<>&]/g, "")} » (pages d'origine, non modifiées). Le fichier complet est trop lourd pour un seul e-mail, il est donc envoyé en ${total} parties.</p><p>Merci de répondre à tous.</p><p><b>Mansour KHELIFA</b><br>NeoDrive – MK HOLDING SAS<br>06 89 78 17 10</p></div>`;
        await sendEmail(String(p.to), String(p.toName || ""), `NeoDrive – COC des 7 conteneurs – partie ${n}/${total}`, html, [{ name: `COC-partie-${String(n).padStart(2, "0")}-sur-${total}.pdf`, content: buf.toString("base64") }], { priority: true, label: "coc-parties", cc: (p.cc || []).filter(Boolean), replyTo: OWNER_EMAIL });
        sent.push({ part: n, pages: `${a + 1}-${b}`, size: buf.length });
      }
      return NextResponse.json({ ok: true, parts, sent });
    } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
  }
  // Jeton « ship-gen » : regénère les documents des dossiers ?ids=1,2,3
  if (tk[0].purpose === "ship-gen") {
    const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").map(Number).filter(n => n > 0).slice(0, 10);
    const results: Record<number, unknown> = {};
    for (const id of ids) { const r = await genDocs(db, id); results[id] = { ok: r.ok, error: r.error, docs: r.paths?.length || 0 }; }
    return NextResponse.json({ ok: true, results });
  }
  const { data } = await db.from("ship_staging").select("path,mime,b64").limit(60);
  let n = 0; const failed: string[] = [];
  for (const f of data || []) {
    const up = await db.storage.from("shipment-docs").upload(f.path, Buffer.from(f.b64, "base64"), { contentType: f.mime || "application/pdf", upsert: true });
    if (up.error) failed.push(f.path); else { n++; await db.from("ship_staging").delete().eq("path", f.path); }
  }
  return NextResponse.json({ ok: true, imported: n, failed });
}
