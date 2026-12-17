import { PDFDocument } from "pdf-lib";
import { companyLetterPdf, type CompanyLetter } from "../../../../lib/company-letter";
import { CACHET_FILE, getCompanyDoc } from "../../../../lib/company-docs";
import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { INVOICE_BUCKET, storeInvoicePdf, type SalesInvoice } from "../../../../lib/stock";
import { brevoReady, emailCreditsLeft, isEmailQuotaError, sendEmail, type EmailAttachment } from "../../../../lib/brevo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Envoi ponctuel d'un e-mail professionnel avec pièces jointes (dossiers transitaires…), préparé par le fondateur et déclenché par un jeton à usage unique (admin_once_tokens.purpose « email-docs », payload = { to, toName, cc, replyTo, subject, html, files: [{ name, content(base64) }] }). */
async function run(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!brevoReady()) return NextResponse.json({ ok: false, error: "Brevo non connecté" }, { status: 503 });
  // Brevo accepte (et renvoie un id) même quand le quota du jour est à 0, puis n'envoie rien : on vérifie le crédit AVANT, sans consommer le jeton.
  const credits = await emailCreditsLeft(true);
  if (credits !== null && credits <= 0) return NextResponse.json({ ok: false, sent: false, credits, error: "Quota Brevo du jour épuisé (0 e-mail restant) : e-mail NON envoyé. Le lien reste valable, réessayez après la remise à zéro du quota." }, { status: 503 });
  const db = crmDatabase();
  const { data } = await db.from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "email-docs").is("used_at", null).gt("expires_at", new Date().toISOString()).select("payload");
  const p = (data?.[0] as any)?.payload as { to?: string; toName?: string; cc?: string[]; replyTo?: string; subject?: string; html?: string; files?: EmailAttachment[]; storage?: { bucket: string; path: string; name: string; pages?: number[] }[]; invoice_id?: number; letter?: CompanyLetter } | undefined;
  if (!p?.to || !p.subject || !p.html) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    // Pièces stockées sur la plateforme (ex. télex release du transitaire), jointes à leur place dans la liste.
    const stored: EmailAttachment[] = [];
    for (const f of p.storage || []) {
      if (!["shipment-docs"].includes(f.bucket)) continue;
      const { data: blob, error } = await db.storage.from(f.bucket).download(f.path);
      if (error || !blob) throw new Error(`Pièce introuvable : ${f.path}`);
      let buf = Buffer.from(await blob.arrayBuffer());
      // « pages » (numéros à partir de 1) : ne joindre que ces pages du PDF, sans les modifier (ex. les COC de deux voitures dans le fichier d'un conteneur).
      if (f.pages?.length) {
        const src = await PDFDocument.load(buf, { ignoreEncryption: true }); const n = src.getPageCount();
        const idx = f.pages.map(x => Number(x) - 1).filter(x => Number.isInteger(x) && x >= 0 && x < n);
        if (!idx.length) throw new Error(`Pages introuvables dans ${f.path} (${n} pages)`);
        const out = await PDFDocument.create(); (await out.copyPages(src, idx)).forEach(pg => out.addPage(pg));
        buf = Buffer.from(await out.save());
      }
      stored.push({ name: f.name, content: buf.toString("base64") });
    }
    // Facture de vente validée (sales_invoices) : PDF (re)généré depuis la base, rangé dans le stockage privé et joint.
    if (p.invoice_id) {
      const { data: inv } = await db.from("sales_invoices").select("*").eq("id", Number(p.invoice_id)).maybeSingle();
      if (!inv || inv.status !== "validée" || !inv.number) throw new Error("Facture introuvable ou non validée");
      const path = await storeInvoicePdf(db, inv as SalesInvoice);
      const { data: blob, error } = await db.storage.from(INVOICE_BUCKET).download(path);
      if (error || !blob) throw new Error("PDF de la facture introuvable");
      stored.push({ name: `Facture-NeoDrive-${inv.number}.pdf`, content: Buffer.from(await blob.arrayBuffer()).toString("base64") });
    }
    // Attestation ou courrier officiel de la société, généré ici avec le cachet et la signature conservés dans le stockage privé.
    let stamped: boolean | undefined;
    if (p.letter?.title && p.letter.paragraphs?.length) {
      const stamp = await getCompanyDoc(db, CACHET_FILE); stamped = !!stamp;
      const pdf = await companyLetterPdf(p.letter, stamp);
      stored.push({ name: (p.letter.filename || "Attestation-MK-HOLDING").replace(/[^a-zA-Z0-9._-]/g, "-") + ".pdf", content: pdf.toString("base64") });
    }
    const all = [...(p.files || []), ...stored].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
    const id = await sendEmail(p.to, p.toName || "", p.subject, p.html, all, { priority: true, label: "email-docs", cc: p.cc, replyTo: p.replyTo });
    return NextResponse.json({ ok: true, id, files: all.map(f => f.name), cc: p.cc || [], stamped });
  } catch (e: any) {
    if (isEmailQuotaError(e)) await db.from("admin_once_tokens").update({ used_at: null }).eq("token", token).eq("purpose", "email-docs");
    return NextResponse.json({ ok: false, sent: false, error: e?.message || "erreur" }, { status: isEmailQuotaError(e) ? 503 : 500 });
  }
}
export const GET = run;
export const POST = run;
