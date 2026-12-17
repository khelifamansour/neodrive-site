/** Attestation ou courrier officiel de MK HOLDING en PDF (en-tête de la société, texte, date, cachet et signature). Serveur uniquement. */
// @ts-ignore
import PDFDocument from "pdfkit";
import { SELLER_INVOICE } from "./stock-shared";

export type CompanyLetter = { title: string; recipient?: string[]; paragraphs: string[]; place?: string; date?: string; signer?: string; filename?: string };

// Les polices standard du PDF ne connaissent pas certains caractères typographiques : on les remplace par leur équivalent simple.
const plain = (s: string) => String(s || "").replace(/[\u202f\u00a0]/g, " ").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...");

export function companyLetterPdf(l: CompanyLetter, stamp: Uint8Array | null): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: plain(l.title), Author: SELLER_INVOICE.name } });
    const chunks: Buffer[] = [];
    doc.on("data", (b: Buffer) => chunks.push(b)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    const ink = "#111", grey = "#666";
    doc.font("Helvetica-Bold").fontSize(18).fillColor(ink).text(SELLER_INVOICE.brand, 50, 50);
    doc.font("Helvetica-Bold").fontSize(9).text(SELLER_INVOICE.name, 50, 74);
    doc.font("Helvetica").fontSize(9).fillColor(grey).text(plain([...SELLER_INVOICE.address, `SIREN ${SELLER_INVOICE.siren} - RCS ${SELLER_INVOICE.rcs}`, `TVA ${SELLER_INVOICE.tva_intra} - EORI ${SELLER_INVOICE.eori}`, ...SELLER_INVOICE.contact].join("\n")), 50, 86, { width: 260 });
    if (l.recipient?.length) doc.font("Helvetica").fontSize(10).fillColor(ink).text(plain(l.recipient.join("\n")), 330, 110, { width: 215 });
    doc.font("Helvetica-Bold").fontSize(15).fillColor(ink).text(plain(l.title), 50, 200, { width: 495, align: "center" });
    doc.moveDown(1.5);
    doc.font("Helvetica").fontSize(10.5).fillColor(ink);
    for (const p of l.paragraphs) { doc.text(plain(p), 50, doc.y, { width: 495, align: "left", lineGap: 3 }); doc.moveDown(0.9); }
    doc.moveDown(0.6);
    doc.text(plain(`Fait à ${l.place || "Muret"}, le ${l.date || new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}.`), 50, doc.y, { width: 495 });
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").text(plain(`Pour ${SELLER_INVOICE.name}`), 310, doc.y, { width: 235 });
    doc.font("Helvetica").text(plain(l.signer || "Mansour KHELIFA"), 310, doc.y, { width: 235 });
    if (stamp) { try { doc.image(Buffer.from(stamp), 310, doc.y + 6, { fit: [200, 110] }); } catch { /* image illisible : le courrier part sans cachet, signalé par l'appelant */ } }
    doc.end();
  });
}
