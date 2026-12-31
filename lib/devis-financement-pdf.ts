/** Devis NeoDrive pour une demande de crédit (page /financement). Généré côté client avec jsPDF. */
import { REGISTRATION_LABEL, REGISTRATION_DETAIL, REGISTRATION_TAX_NOTE, DELIVERY_FLAT_LABEL } from "./neodrive-pricing";

export type DevisInput = {
  ref: string; modele: string; prixVehicule: number; carteGrise: number; livraison: number | null; total: number | null;
  prenom: string; nom: string; email: string; telephone: string; adresse: string; codePostal: string; ville: string;
};

const amount = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n).replace(/[  ]/g, " ") + " €";

export async function makeFinanceDevis(d: DevisInput) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const W = 210, m = 17, right = 193;
  const t = (v: string, x: number, y: number, max = 176) => pdf.text(v, x, y, { maxWidth: max });
  pdf.setFillColor(248, 250, 253); pdf.rect(0, 0, W, 297, "F");
  pdf.setFillColor(255, 255, 255); pdf.roundedRect(11, 12, 188, 272, 5, 5, "F");
  pdf.setFillColor(232, 89, 42); pdf.roundedRect(17, 18, 17, 17, 4, 4, "F");
  pdf.setTextColor(255, 255, 255); pdf.setFont("helvetica", "bold"); pdf.setFontSize(19); t("N", 22, 30);
  pdf.setTextColor(30, 40, 59); pdf.setFontSize(20); t("NeoDrive", 40, 29);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(100, 112, 128); t("Mobilité électrique accessible", 40, 35);
  pdf.setDrawColor(234, 236, 242); pdf.line(m, 43, right, 43);

  pdf.setFont("helvetica", "bold"); pdf.setFontSize(17); pdf.setTextColor(25, 36, 53); t("DEVIS", m, 55);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.setTextColor(92, 102, 115);
  const today = new Date(); const until = new Date(today.getTime() + 30 * 864e5);
  t(`N° ${d.ref} · Date : ${today.toLocaleDateString("fr-FR")} · Valable jusqu'au ${until.toLocaleDateString("fr-FR")}`, m, 63);

  pdf.setFont("helvetica", "bold"); pdf.setFontSize(10); pdf.setTextColor(38, 48, 64); t("VENDEUR", m, 76); t("CLIENT", 111, 76);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10);
  t("MK HOLDING SAS - NeoDrive", m, 83, 87); t("SIREN 908 645 393", m, 89, 87); t("Muret (31)", m, 95, 87);
  t(`${d.prenom} ${d.nom}`, 111, 83, 78);
  const addr = pdf.splitTextToSize([d.adresse, `${d.codePostal} ${d.ville}`.trim()].filter(Boolean).join(", "), 78); pdf.text(addr, 111, 89);
  pdf.text([d.email, d.telephone].filter(Boolean).join(" · "), 111, 89 + addr.length * 5, { maxWidth: 78 });

  pdf.setFillColor(246, 248, 252); pdf.roundedRect(m, 108, 176, 72, 3, 3, "F");
  pdf.setFont("helvetica", "bold"); pdf.setTextColor(33, 45, 62); pdf.setFontSize(11); t("DÉTAIL", 22, 117);
  const row = (label: string, v: string, y: number) => { pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.setTextColor(58, 68, 82); t(label, 22, y, 115); pdf.setFont("helvetica", "bold"); pdf.setTextColor(28, 40, 58); pdf.text(v, 187, y, { align: "right" }); };
  row(d.modele + " (véhicule neuf)", amount(d.prixVehicule), 126);
  row(`${/essentiel/i.test(d.modele) ? "Livraison à domicile" : DELIVERY_FLAT_LABEL} (${d.codePostal})`, d.livraison === null ? "Sur devis" : amount(d.livraison), 134);
  row(REGISTRATION_LABEL, amount(d.carteGrise), 142);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(7); pdf.setTextColor(100, 112, 128);
  pdf.text(pdf.splitTextToSize(REGISTRATION_DETAIL.charAt(0).toUpperCase() + REGISTRATION_DETAIL.slice(1) + " " + REGISTRATION_TAX_NOTE, 160), 22, 146.5);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); pdf.setTextColor(38, 48, 64); t("CARACTÉRISTIQUES DU VÉHICULE", 22, 160);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); pdf.setTextColor(58, 68, 82);
  pdf.text(pdf.splitTextToSize("Marque DOUYA · type HB15W01A · CNIT L6EXFL4M000P002 · réception e13*168/2013*02123*01 · quadricycle léger L6e, 100 % électrique, sans permis. N° de série communiqué à la livraison (certificat de conformité).", 160), 22, 165.5);

  pdf.setFillColor(22, 32, 46); pdf.roundedRect(m, 186, 176, 20, 3, 3, "F");
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.setTextColor(255, 255, 255); t("TOTAL TTC", 22, 199);
  pdf.setFontSize(18); pdf.text(d.total === null ? "Sur devis" : amount(d.total), 187, 199, { align: "right" });

  pdf.setFont("helvetica", "bold"); pdf.setFontSize(10); pdf.setTextColor(45, 55, 72); t("MODALITÉS", m, 218);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(88, 97, 109);
  pdf.text(pdf.splitTextToSize("Devis établi pour une demande de financement. Le crédit est conclu directement entre le client et l'organisme prêteur de son choix, indépendant de NeoDrive. Paiement du prix à la livraison, sans acompte. Livraison à domicile après accord du financement, selon les tournées et la disponibilité du véhicule.", 170), m, 224);
  pdf.setDrawColor(226, 229, 234); pdf.line(m, 250, right, 250);
  pdf.setFontSize(8); pdf.setTextColor(112, 119, 128); t("MK HOLDING SAS (NeoDrive) · SIREN 908 645 393 · www.easydrive-auto.fr", m, 257);
  return pdf;
}
