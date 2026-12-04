/** Devis PDF MK HOLDING pour une commande de pièces revendeur (espace /pro/pieces). Serveur uniquement. */
// @ts-ignore
import PDFDocument from "pdfkit";
import { safeText } from "./pdf-text";
import { eur } from "./parts";
import { BANK, SELLER } from "./parts-server";
import { PARTS_LEAD_TIME } from "./parts-factory";

export type DevisInput = {
  mode: "stock" | "rapide"; id: number; date: string; company: string; siret: string; contact: string; phone: string; email: string; address: string;
  packs: { name: string; qty: number; unit_ttc: number; content: { name: string; qty: number }[] }[];
  lines: { sku: string; name: string; qty: number; unit_ttc: number }[];
  totalTtc: number;
};

export function devisNumber(id: number, date: string) { return `DEV-PRO-${date.slice(0, 4)}-${String(id).padStart(4, "0")}`; }

export function dealerDevisPdf(d: DevisInput): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const num = devisNumber(d.id, d.date);
    const doc = safeText(new PDFDocument({ size: "A4", margin: 40, info: { Title: `Devis ${num}`, Author: "MK HOLDING - NeoDrive" } }));
    const chunks: Buffer[] = [];
    doc.on("data", (b: Buffer) => chunks.push(b)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    const ink = "#111", grey = "#666", accent = "#e8592a";
    const dt = new Date(d.date); const fmt = (x: Date) => x.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
    const until = new Date(dt.getTime() + 30 * 864e5);

    doc.font("Helvetica-Bold").fontSize(18).fillColor(ink).text("NeoDrive", 40, 40);
    doc.font("Helvetica-Bold").fontSize(9).text(SELLER.name, 40, 64);
    doc.font("Helvetica").fontSize(9).fillColor(grey).text(SELLER.lines.join("\n"), 40, 76, { width: 250 });
    doc.font("Helvetica-Bold").fontSize(18).fillColor(accent).text("DEVIS / PRO FORMA", 300, 40, { width: 255, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(ink).text(`N° ${num}`, 300, 64, { width: 255, align: "right" })
      .text(`Date : ${fmt(dt)}`, 300, 76, { width: 255, align: "right" }).text(`Valable jusqu'au ${fmt(until)}`, 300, 88, { width: 255, align: "right" });

    const cy = 140;
    doc.roundedRect(300, cy, 255, 96, 6).lineWidth(0.6).stroke("#bbb");
    doc.font("Helvetica-Bold").fontSize(9).fillColor(ink).text("CLIENT PROFESSIONNEL", 310, cy + 8);
    doc.font("Helvetica").fontSize(9).text([d.company, `SIRET ${d.siret}`, d.address, `${d.contact} · Tél. ${d.phone}`, d.email].filter(Boolean).join("\n"), 310, cy + 21, { width: 235, height: 70, ellipsis: true });
    doc.font("Helvetica-Bold").fontSize(9).text("OBJET", 40, cy + 8);
    doc.font("Helvetica").fontSize(9).text(d.mode === "stock" ? "Pièces détachées NeoDrive, tarif revendeur.\nMode : STOCK LONGUE DURÉE, livré avec vos voitures (sans frais de port)." : "Pièces détachées NeoDrive, tarif revendeur.\nMode : ENVOI RAPIDE depuis notre stock en France (frais d'envoi en plus).", 40, cy + 21, { width: 240 });

    const cols = [{ h: "Désignation", w: 285 }, { h: "Qté", w: 40, a: "right" }, { h: "PU HT", w: 90, a: "right" }, { h: "Total HT", w: 100, a: "right" }];
    let y = cy + 115;
    const row = (cells: string[], bold = false, bg?: string, size = 9) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
      const h = Math.max(18, ...cells.map((t, i) => doc.heightOfString(t, { width: cols[i].w - 10 }) + 8));
      if (y + h > 780) { doc.addPage(); y = 40; }
      if (bg) doc.rect(40, y, 515, h).fill(bg);
      let x = 40; cells.forEach((t, i) => { doc.fillColor(ink).font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size).text(t, x + 5, y + 4, { width: cols[i].w - 10, align: (cols[i].a as "right") || "left" }); x += cols[i].w; });
      doc.moveTo(40, y + h).lineTo(555, y + h).lineWidth(0.4).stroke("#ccc"); y += h;
    };
    const ht = (ttc: number) => Math.round(ttc / 1.2 * 100) / 100;
    row(cols.map(c => c.h), true, "#f1f1f1");
    for (const p of d.packs) {
      row([p.name, String(p.qty), eur(ht(p.unit_ttc)), eur(ht(p.unit_ttc) * p.qty)], true);
      row([`Contenu : ${p.content.map(c => `${c.qty > 1 ? `${c.qty} x ` : ""}${c.name}`).join(", ")}.`, "", "", ""], false, undefined, 7.5);
    }
    for (const l of d.lines) row([`${l.name} (réf. ${l.sku})`, String(l.qty), eur(ht(l.unit_ttc)), eur(ht(l.unit_ttc) * l.qty)]);

    const totHt = ht(d.totalTtc);
    y += 10; if (y > 700) { doc.addPage(); y = 40; }
    const tot = (k: string, v: string, b = false) => { doc.font(b ? "Helvetica-Bold" : "Helvetica").fontSize(b ? 11 : 9.5).fillColor(ink).text(k, 340, y, { width: 120 }).text(v, 460, y, { width: 95, align: "right" }); y += b ? 18 : 14; };
    tot("Total HT", eur(totHt)); tot("TVA 20 %", eur(Math.round((d.totalTtc - totHt) * 100) / 100)); tot("Total TTC", eur(d.totalTtc), true);
    doc.font("Helvetica").fontSize(8.5).fillColor(grey).text(d.mode === "stock" ? "Livré avec vos voitures : pas de frais de port." : "Frais d'envoi en plus, confirmés avant la commande.", 300, y, { width: 255, align: "right" }); y += 18;

    y += 6; if (y > 620) { doc.addPage(); y = 40; }
    doc.font("Helvetica-Bold").fontSize(10).fillColor(ink).text("Conditions", 40, y); y += 14;
    doc.font("Helvetica").fontSize(8.5).fillColor(ink).text([
      d.mode === "stock" ? "Commande stock : pièces expédiées avec vos voitures (même transport, sans frais de port), délai " + PARTS_LEAD_TIME + " (direct usine), minimum 1 500 € TTC." : "Envoi rapide : pièces disponibles dans notre stock en France, frais d'envoi en plus, délai confirmé à la commande.",
      "Commande ferme à réception du devis signé et du règlement par virement. Les pièces sont réservées dès réception du paiement.",
    ].join("\n"), 40, y, { width: 515 }); y = doc.y + 10;

    if (y > 650) { doc.addPage(); y = 40; }
    doc.roundedRect(40, y, 250, 80, 6).lineWidth(0.6).stroke("#bbb");
    doc.font("Helvetica-Bold").fontSize(9).text("Règlement par virement", 50, y + 8);
    doc.font("Helvetica").fontSize(8.5).text(`Titulaire : ${BANK.holder}\nBanque : ${BANK.bank}\nIBAN : ${BANK.iban}\nBIC : ${BANK.bic}\nRéférence : ${num}`, 50, y + 21, { width: 230 });
    doc.roundedRect(305, y, 250, 80, 6).lineWidth(0.6).stroke("#bbb");
    doc.font("Helvetica-Bold").fontSize(9).text("Bon pour accord", 315, y + 8);
    doc.font("Helvetica").fontSize(8.5).fillColor(grey).text("Date, cachet de l'entreprise et signature :", 315, y + 21, { width: 230 });
    doc.end();
  });
}
