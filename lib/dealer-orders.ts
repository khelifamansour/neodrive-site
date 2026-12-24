/**
 * Espace revendeur, onglet « Mes clients » : bon de commande et bon de livraison que le REVENDEUR fait signer à SON client.
 * Le vendeur est la société du revendeur (pas NeoDrive, qui n'apparaît que comme marque du véhicule) : c'est lui qui encaisse et qui doit les garanties légales.
 * Serveur uniquement (pdfkit).
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import PDFDocument from "pdfkit";
import { safeText } from "./pdf-text";
import { CONFORT_DELIVERED_TOTAL, DELIVERY_FLAT_PRICE, REGISTRATION_PRICE, RESELLER_PICKUP_FEE } from "./neodrive-pricing";

export type Seller = { company: string; forme: string; capital: string; siren: string; rcs: string; tva: string; address: string; cp: string; city: string; phone: string; email: string; mediateur: string; signataire: string };
export type Client = { prenom: string; nom: string; adresse: string; cp: string; ville: string; telephone: string; email: string };
export type Vehicle = { modele: string; couleur: string; vin: string };
export type Line = { label: string; amount: number };
export type Terms = { lines: Line[]; acompte: number; paiement: string; delivery_limit: string; delivery_place: string; place: "etablissement" | "hors"; comptant: boolean; note: string };
export type Delivery = { km: number; checks: Record<string, boolean>; reserves: string; paid: number; pay_mode: string };

const str = (v: unknown, n = 160) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const money = (v: unknown) => { const n = Math.round(Number(String(v ?? "").replace(/\s/g, "").replace(",", ".")) * 100) / 100; return Number.isFinite(n) && n >= 0 && n < 200000 ? n : 0; };
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;

export const SELLER_FIELDS: { key: keyof Seller; label: string; hint?: string; required?: boolean }[] = [
  { key: "company", label: "Raison sociale", required: true },
  { key: "forme", label: "Forme juridique", hint: "SARL, SAS, EI…" },
  { key: "capital", label: "Capital social", hint: "ex. 5 000 €" },
  { key: "siren", label: "SIREN ou SIRET", required: true },
  { key: "rcs", label: "Ville du RCS", hint: "ex. RCS Fréjus" },
  { key: "tva", label: "N° de TVA intracommunautaire" },
  { key: "address", label: "Adresse", required: true },
  { key: "cp", label: "Code postal", required: true },
  { key: "city", label: "Ville", required: true },
  { key: "phone", label: "Téléphone", required: true },
  { key: "email", label: "E-mail", required: true },
  { key: "mediateur", label: "Médiateur de la consommation", hint: "Nom et site du médiateur auquel vous adhérez (obligatoire pour vendre à des particuliers)" },
  { key: "signataire", label: "Nom du signataire", hint: "La personne qui signe pour la société" },
];
export const PAY_LABEL: Record<string, string> = { virement: "Virement bancaire", carte: "Carte bancaire", cheque: "Chèque", especes: "Espèces (dans la limite légale)", financement: "Financement" };
export const PLACE_LABEL: Record<string, string> = { retrait: "Remise dans l'établissement du vendeur", domicile: "Livraison à l'adresse de l'acheteur" };
export const DELIVERY_CHECKS = [
  { id: "conforme", label: "Le véhicule correspond à ma commande (modèle, couleur)" },
  { id: "etat", label: "J'ai fait le tour du véhicule : état extérieur et intérieur vérifiés" },
  { id: "demo", label: "La prise en main m'a été expliquée (conduite, recharge)" },
  { id: "cles", label: "J'ai reçu les clés" },
  { id: "chargeur", label: "J'ai reçu le câble de recharge" },
  { id: "documents", label: "J'ai reçu les documents du véhicule (certificat de conformité, facture)" },
] as const;

/** Prix proposé par défaut : prix public NeoDrive livré + rémunération du revendeur (accueil, présentation, remise). Le revendeur reste libre de ses prix. */
export function defaultLines(): Line[] {
  return [
    { label: "NeoDrive Confort, véhicule neuf", amount: CONFORT_DELIVERED_TOTAL - DELIVERY_FLAT_PRICE - REGISTRATION_PRICE },
    { label: "Préparation et mise à disposition", amount: DELIVERY_FLAT_PRICE },
    { label: "Carte grise (démarches d'immatriculation)", amount: REGISTRATION_PRICE },
    { label: "Accueil, présentation, essai et remise chez votre revendeur", amount: RESELLER_PICKUP_FEE },
  ];
}
export const totalOf = (t: Terms) => Math.round(t.lines.reduce((a, l) => a + l.amount, 0) * 100) / 100;

export function cleanSeller(raw: unknown): Seller {
  const o = obj(raw); const out = {} as Seller;
  for (const f of SELLER_FIELDS) out[f.key] = str(o[f.key], f.key === "mediateur" ? 240 : 140);
  return out;
}
export const sellerMissing = (s: Seller) => SELLER_FIELDS.filter(f => f.required && !s[f.key]).map(f => f.label);
export function cleanClient(raw: unknown): Client {
  const o = obj(raw);
  return { prenom: str(o.prenom, 60), nom: str(o.nom, 80), adresse: str(o.adresse, 160), cp: str(o.cp, 10), ville: str(o.ville, 80), telephone: str(o.telephone, 24), email: str(o.email, 120).toLowerCase() };
}
export function cleanVehicle(raw: unknown): Vehicle {
  const o = obj(raw);
  return { modele: str(o.modele, 60) || "NeoDrive Confort", couleur: str(o.couleur, 40), vin: str(o.vin, 17).toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, "") };
}
export function cleanTerms(raw: unknown): Terms {
  const o = obj(raw);
  const lines = (Array.isArray(o.lines) ? o.lines : []).slice(0, 10).map(x => ({ label: str(obj(x).label, 120), amount: money(obj(x).amount) })).filter(l => l.label);
  const d = str(o.delivery_limit, 10);
  return {
    lines: lines.length ? lines : defaultLines(), acompte: money(o.acompte), paiement: PAY_LABEL[str(o.paiement, 20)] ? str(o.paiement, 20) : "virement",
    delivery_limit: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "", delivery_place: o.delivery_place === "domicile" ? "domicile" : "retrait",
    place: o.place === "hors" ? "hors" : "etablissement", comptant: o.comptant !== false, note: str(o.note, 600),
  };
}
export function cleanDelivery(raw: unknown): Delivery {
  const o = obj(raw); const c = obj(o.checks); const checks: Record<string, boolean> = {};
  for (const k of DELIVERY_CHECKS) checks[k.id] = c[k.id] === true;
  return { km: Math.max(0, Math.min(99999, Math.round(Number(o.km) || 0))), checks, reserves: str(o.reserves, 800), paid: money(o.paid), pay_mode: PAY_LABEL[str(o.pay_mode, 20)] ? str(o.pay_mode, 20) : "virement" };
}
/** Signature dessinée au doigt : data URL PNG → octets (null si absente ou trop lourde). */
export function signatureBytes(raw: unknown): Buffer | null {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(raw || ""));
  if (!m) return null;
  const b = Buffer.from(m[1], "base64");
  return b.length > 400 && b.length < 600_000 && b.subarray(1, 4).toString() === "PNG" ? b : null;
}
export const orderNumber = (id: number, date: string) => `BC-${date.slice(0, 4)}-${String(id).padStart(5, "0")}`;
export const deliveryNumber = (id: number, date: string) => `BL-${date.slice(0, 4)}-${String(id).padStart(5, "0")}`;

const eur = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;
const frDay = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "long", year: "numeric" });
const frStamp = (d: string | Date) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Conditions générales de vente imprimées au dos du bon de commande : rédigées au nom du revendeur. */
export function conditions(s: Seller, t: Terms): { title: string; text: string }[] {
  const out: { title: string; text: string }[] = [
    { title: "1. Objet et parties", text: `Le présent bon de commande est conclu entre ${s.company} (« le vendeur »), professionnel indépendant qui vend le véhicule en son nom et pour son compte, et l'acheteur désigné au recto. NeoDrive est la marque du véhicule ; elle n'est pas partie à la vente.` },
    { title: "2. Véhicule", text: "Le véhicule est neuf, n'a jamais été immatriculé et affiche un kilométrage de livraison (déplacements de préparation et de transport uniquement). Il s'agit d'un quadricycle léger à moteur électrique (catégorie L6e), deux places, dont la vitesse est limitée à 45 km/h. Sa conduite exige d'avoir 14 ans révolus et, pour les personnes nées à partir du 1er janvier 1988, le permis AM (ou le BSR) ; elle est interdite sur autoroute et voie rapide. L'autonomie annoncée est indicative : elle dépend du relief, de la température, de la charge et du style de conduite." },
    { title: "3. Prix", text: "Les prix sont indiqués en euros, toutes taxes comprises (TVA au taux en vigueur incluse). Le prix figurant au recto est ferme et définitif jusqu'à la livraison, sauf modification demandée par l'acheteur et acceptée par écrit par le vendeur." },
    { title: "4. Paiement et acompte", text: `${t.acompte > 0 ? "La somme versée à la commande est un acompte : elle engage définitivement les deux parties et s'impute sur le prix." : "Aucune somme n'est versée à la commande."} Le solde est payable au plus tard à la remise du véhicule, par le moyen indiqué au recto. Le véhicule reste la propriété du vendeur jusqu'au paiement complet du prix (clause de réserve de propriété, articles 2367 et suivants du code civil) ; les risques sont transférés à l'acheteur dès la remise du véhicule.` },
    { title: "5. Livraison", text: "Le vendeur s'engage à livrer le véhicule au plus tard à la date limite indiquée au recto. En cas de dépassement, l'acheteur peut, après avoir mis le vendeur en demeure de livrer dans un délai supplémentaire raisonnable resté sans effet, résoudre le contrat par lettre recommandée avec accusé de réception ou par écrit sur un autre support durable (articles L. 216-1 et L. 216-6 du code de la consommation). Les sommes versées lui sont alors remboursées dans les quatorze jours. L'acheteur vérifie le véhicule à la remise et note ses réserves éventuelles sur le bon de livraison." },
    { title: "6. Immatriculation et assurance", text: "Lorsque les démarches d'immatriculation sont comprises dans le prix, l'acheteur remet au vendeur les pièces nécessaires (pièce d'identité, justificatif de domicile de moins de six mois, mandat signé). Le véhicule ne peut circuler sur la voie publique qu'immatriculé et assuré : l'assurance est à la charge de l'acheteur dès la remise du véhicule." },
    { title: "7. Droit de rétractation", text: t.place === "hors"
      ? "Le présent contrat est conclu à distance ou hors de l'établissement du vendeur : l'acheteur consommateur dispose d'un délai de quatorze jours à compter de la livraison du véhicule pour se rétracter, sans avoir à donner de motif (articles L. 221-18 et suivants du code de la consommation). Il en informe le vendeur par une déclaration écrite dénuée d'ambiguïté, par exemple au moyen du formulaire ci-dessous, envoyée à l'adresse du vendeur. Le vendeur rembourse les sommes reçues dans les quatorze jours suivant la récupération du véhicule. Les frais de retour du véhicule sont à la charge de l'acheteur, qui répond de la dépréciation résultant de manipulations autres que celles nécessaires pour s'assurer de la nature et du bon fonctionnement du véhicule."
      : "Le présent contrat est signé dans l'établissement du vendeur : l'acheteur ne bénéficie pas d'un droit de rétractation. La commande est ferme dès la signature." },
    { title: "8. Financement", text: t.comptant
      ? "L'acheteur déclare payer le prix au comptant, sans recourir à un crédit. S'il sollicitait néanmoins un crédit pour financer cet achat, il lui appartiendrait d'en informer le vendeur par écrit avant la livraison."
      : "L'acheteur déclare financer tout ou partie du prix par un crédit. La vente est alors conclue sous la condition de l'obtention de ce crédit : si le crédit est refusé, ou si l'acheteur se rétracte du contrat de crédit dans le délai légal, la vente est résolue de plein droit et les sommes versées sont remboursées (articles L. 312-48 et suivants du code de la consommation)." },
    { title: "9. Garanties légales", text: `Le vendeur est tenu de la garantie légale de conformité (articles L. 217-3 et suivants du code de la consommation) et de la garantie des vices cachés (articles 1641 à 1649 du code civil). Le consommateur dispose d'un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en œuvre de la garantie légale de conformité en cas d'apparition d'un défaut de conformité. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité et non la date d'apparition de celui-ci. La garantie légale de conformité donne au consommateur droit à la réparation ou au remplacement du bien dans un délai de trente jours suivant sa demande, sans frais et sans inconvénient majeur pour lui. Si le bien est réparé dans le cadre de la garantie légale de conformité, le consommateur bénéficie d'une extension de six mois de la garantie initiale. Si le consommateur demande la réparation du bien, mais que le vendeur impose le remplacement, la garantie légale de conformité est renouvelée pour une période de deux ans à compter de la date de remplacement du bien. Le consommateur peut obtenir une réduction du prix d'achat en conservant le bien ou mettre fin au contrat en se faisant rembourser intégralement contre restitution du bien, si : 1° le professionnel refuse de réparer ou de remplacer le bien ; 2° la réparation ou le remplacement du bien intervient après un délai de trente jours ; 3° la réparation ou le remplacement du bien occasionne un inconvénient majeur pour le consommateur ; 4° la non-conformité du bien persiste en dépit de la tentative de mise en conformité du vendeur restée infructueuse. Le consommateur a également droit à une réduction du prix du bien ou à la résolution du contrat lorsque le défaut de conformité est si grave qu'il justifie que la réduction du prix ou la résolution du contrat soit immédiate. Le consommateur ne peut résoudre la vente si le défaut de conformité est mineur. Toute période d'immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie qui restait à courir jusqu'à la délivrance du bien remis en état. Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt une amende civile d'un montant maximal de 300 000 euros, qui peut être porté jusqu'à 10 % du chiffre d'affaires moyen annuel (article L. 241-5 du code de la consommation). Le consommateur bénéficie également de la garantie légale des vices cachés pendant deux ans à compter de la découverte du défaut : elle donne droit à une réduction de prix si le bien est conservé ou à un remboursement intégral contre restitution du bien. Pour toute demande au titre de ces garanties, l'acheteur s'adresse au vendeur : ${s.company}, ${s.address}, ${s.cp} ${s.city}${s.phone ? `, ${s.phone}` : ""}${s.email ? `, ${s.email}` : ""}. L'usure normale (pneus, plaquettes, balais, ampoules), le défaut d'entretien, l'usage non conforme à la notice et les modifications du véhicule ne sont pas des défauts de conformité.` },
    { title: "10. Entretien et pièces", text: "L'entretien et les réparations sont assurés par le vendeur, qui dispose des pièces détachées du véhicule. L'acheteur respecte les consignes de recharge et d'entretien de la notice remise avec le véhicule." },
    { title: "11. Données personnelles", text: `Les informations recueillies sont nécessaires à l'exécution de la commande, à l'immatriculation et au suivi du véhicule ; elles sont conservées par le vendeur pendant la durée légale. L'acheteur dispose d'un droit d'accès, de rectification, d'effacement et d'opposition, qu'il exerce auprès du vendeur${s.email ? ` (${s.email})` : ""}. Il peut s'inscrire gratuitement sur la liste d'opposition au démarchage téléphonique Bloctel (www.bloctel.gouv.fr).` },
    { title: "12. Réclamations, médiation et litiges", text: `Toute réclamation est adressée par écrit au vendeur. À défaut de solution dans un délai de deux mois, l'acheteur consommateur peut saisir gratuitement le médiateur de la consommation dont relève le vendeur${s.mediateur ? ` : ${s.mediateur}` : " (coordonnées communiquées par le vendeur sur simple demande)"}. Le contrat est soumis au droit français ; le consommateur peut saisir, à son choix, la juridiction du lieu où il demeurait lors de la conclusion du contrat ou de la survenance du fait dommageable.` },
  ];
  if (t.place === "hors") out.push({ title: "Formulaire de rétractation", text: `À compléter et à renvoyer uniquement si vous souhaitez vous rétracter. À l'attention de ${s.company}, ${s.address}, ${s.cp} ${s.city} : je vous notifie par la présente ma rétractation du contrat portant sur la vente du véhicule ci-dessus. Commandé le : ………… Reçu le : ………… Nom de l'acheteur : ………… Adresse : ………… Date : ………… Signature : …………` });
  return out;
}

export type OrderDoc = { id: number; created_at: string; seller: Seller; client: Client; vehicle: Vehicle; terms: Terms; signed_at: string; sign_ip: string; signature: Buffer };

function pdf(title: string, author: string, draw: (doc: any) => void): Promise<Buffer> { // eslint-disable-line @typescript-eslint/no-explicit-any
  return new Promise<Buffer>((resolve, reject) => {
    const doc = safeText(new PDFDocument({ size: "A4", margin: 40, info: { Title: title, Author: author } }));
    const chunks: Buffer[] = [];
    doc.on("data", (b: Buffer) => chunks.push(b)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    draw(doc); doc.end();
  });
}
const INK = "#111", GREY = "#666", ACCENT = "#e8592a", LINE = "#d9d4cb";

function header(doc: any, s: Seller, title: string, num: string, date: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
  doc.font("Helvetica-Bold").fontSize(15).fillColor(INK).text(s.company, 40, 40, { width: 300 });
  const legal = [[s.forme, s.capital ? `au capital de ${s.capital}` : ""].filter(Boolean).join(" "), `${s.address}, ${s.cp} ${s.city}`, [s.siren ? `SIREN/SIRET ${s.siren}` : "", s.rcs].filter(Boolean).join(" · "), s.tva ? `TVA ${s.tva}` : "", [s.phone, s.email].filter(Boolean).join(" · ")].filter(Boolean);
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY).text(legal.join("\n"), 40, doc.y + 3, { width: 300 });
  const yLeft = doc.y;
  doc.font("Helvetica-Bold").fontSize(13).fillColor(ACCENT).text(title, 350, 40, { width: 205, align: "right" });
  doc.font("Helvetica").fontSize(9).fillColor(INK).text(`N° ${num}\nDate : ${frDay(date)}`, 350, doc.y + 4, { width: 205, align: "right" });
  doc.font("Helvetica").fontSize(8).fillColor(GREY).text("Véhicule de marque NeoDrive", 350, doc.y + 4, { width: 205, align: "right" });
  doc.y = Math.max(yLeft, doc.y) + 12;
  doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor(LINE).lineWidth(1).stroke(); doc.y += 10;
}
function block(doc: any, title: string, rows: string[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
  doc.font("Helvetica-Bold").fontSize(9).fillColor(ACCENT).text(title.toUpperCase(), 40, doc.y, { characterSpacing: .6 });
  doc.font("Helvetica").fontSize(10).fillColor(INK).text(rows.filter(Boolean).join("\n"), 40, doc.y + 3, { width: 515, lineGap: 1.5 });
  doc.y += 9;
}
function signBox(doc: any, label: string, name: string, stamp: string, png: Buffer | null, x: number, y: number, w: number) { // eslint-disable-line @typescript-eslint/no-explicit-any
  doc.rect(x, y, w, 96).strokeColor(LINE).lineWidth(1).stroke();
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(INK).text(label, x + 8, y + 6, { width: w - 16 });
  doc.font("Helvetica").fontSize(8).fillColor(GREY).text(name, x + 8, y + 18, { width: w - 16 });
  if (png) { try { doc.image(png, x + 8, y + 30, { fit: [w - 16, 48] }); } catch { /* image illisible : la mention écrite reste */ } }
  doc.font("Helvetica").fontSize(7.5).fillColor(GREY).text(stamp, x + 8, y + 82, { width: w - 16 });
}

/** Bon de commande signé (recto : commande ; verso : conditions générales du revendeur). */
export function orderPdf(d: OrderDoc): Promise<Buffer> {
  const num = orderNumber(d.id, d.created_at); const total = totalOf(d.terms); const solde = Math.max(0, Math.round((total - d.terms.acompte) * 100) / 100);
  return pdf(`Bon de commande ${num}`, d.seller.company, doc => {
    header(doc, d.seller, "BON DE COMMANDE", num, d.signed_at);
    block(doc, "Acheteur", [`${d.client.prenom} ${d.client.nom}`.trim(), d.client.adresse, `${d.client.cp} ${d.client.ville}`.trim(), [d.client.telephone, d.client.email].filter(Boolean).join(" · ")]);
    block(doc, "Véhicule commandé", [
      `Marque : NeoDrive · Modèle : ${d.vehicle.modele}${d.vehicle.couleur ? ` · Couleur : ${d.vehicle.couleur}` : ""}`,
      "Véhicule neuf, jamais immatriculé · Quadricycle léger à moteur électrique (L6e), 2 places, 45 km/h",
      d.vehicle.vin ? `Numéro de série (VIN) : ${d.vehicle.vin}` : "Numéro de série (VIN) : communiqué à la livraison",
    ]);
    doc.font("Helvetica-Bold").fontSize(9).fillColor(ACCENT).text("PRIX", 40, doc.y, { characterSpacing: .6 }); doc.y += 4;
    for (const l of d.terms.lines) {
      const y = doc.y; doc.font("Helvetica").fontSize(10).fillColor(INK).text(l.label, 40, y, { width: 400 });
      const yEnd = doc.y; doc.text(eur(l.amount), 440, y, { width: 115, align: "right" }); doc.y = Math.max(yEnd, doc.y) + 3;
    }
    doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor(LINE).stroke(); doc.y += 5;
    const yT = doc.y; doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text("Total à payer, toutes taxes comprises", 40, yT, { width: 380 }); doc.text(eur(total), 420, yT, { width: 135, align: "right" });
    doc.font("Helvetica").fontSize(8.5).fillColor(GREY).text(`Dont TVA à 20 % : ${eur(Math.round((total - total / 1.2) * 100) / 100)}`, 40, doc.y + 2); doc.y += 9;
    block(doc, "Paiement", [
      d.terms.acompte > 0 ? `Acompte versé à la commande : ${eur(d.terms.acompte)} · Solde à la remise du véhicule : ${eur(solde)}` : `Aucun acompte. Prix payable en totalité à la remise du véhicule : ${eur(total)}`,
      `Moyen de paiement : ${PAY_LABEL[d.terms.paiement] || d.terms.paiement}`,
      d.terms.comptant ? "Achat au comptant, sans recours à un crédit." : "Achat financé par un crédit : vente conclue sous condition d'obtention du crédit.",
    ]);
    block(doc, "Livraison", [`Date limite de livraison : ${d.terms.delivery_limit ? frDay(d.terms.delivery_limit) : "—"}`, PLACE_LABEL[d.terms.delivery_place] || ""]);
    if (d.terms.note) block(doc, "Précisions", [d.terms.note]);
    doc.font("Helvetica").fontSize(8.5).fillColor(INK).text(`${d.terms.place === "hors" ? "Contrat conclu à distance ou hors établissement : l'acheteur dispose d'un délai de rétractation de 14 jours à compter de la livraison (article 7 et formulaire au verso)." : "Contrat signé dans l'établissement du vendeur : pas de droit de rétractation."} L'acheteur reconnaît avoir reçu, avant de signer, les caractéristiques essentielles du véhicule, le prix, la date limite de livraison et les conditions générales de vente figurant au verso, qu'il accepte.`, 40, doc.y, { width: 515, lineGap: 1.2 });
    if (doc.y > 660) doc.addPage();
    const y = doc.y + 12;
    signBox(doc, "Le vendeur", `${d.seller.company}${d.seller.signataire ? ` – ${d.seller.signataire}` : ""}`, `Bon émis le ${frStamp(d.signed_at)}`, null, 40, y, 250);
    signBox(doc, "L'acheteur – « Lu et approuvé, bon pour commande »", `${d.client.prenom} ${d.client.nom}`.trim(), `Signé sur écran le ${frStamp(d.signed_at)}${d.sign_ip ? ` · IP ${d.sign_ip}` : ""}`, d.signature, 305, y, 250);
    doc.addPage();
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text(`Conditions générales de vente – ${d.seller.company}`, 40, 40);
    doc.font("Helvetica").fontSize(8).fillColor(GREY).text(`Bon de commande ${num}`, 40, doc.y + 2); doc.y += 8;
    for (const c of conditions(d.seller, d.terms)) {
      doc.font("Helvetica-Bold").fontSize(8.5).fillColor(INK).text(c.title, 40, doc.y, { width: 515 });
      doc.font("Helvetica").fontSize(7.8).fillColor("#222").text(c.text, 40, doc.y + 1, { width: 515, align: "justify", lineGap: .6 }); doc.y += 5;
    }
  });
}

export type DeliveryDoc = { id: number; created_at: string; seller: Seller; client: Client; vehicle: Vehicle; total: number; delivery: Delivery; delivered_at: string; sign_ip: string; signature: Buffer };

/** Bon de livraison signé par le client à la remise des clés. */
export function deliveryPdf(d: DeliveryDoc): Promise<Buffer> {
  const num = deliveryNumber(d.id, d.created_at);
  return pdf(`Bon de livraison ${num}`, d.seller.company, doc => {
    header(doc, d.seller, "BON DE LIVRAISON", num, d.delivered_at);
    block(doc, "Client", [`${d.client.prenom} ${d.client.nom}`.trim(), d.client.adresse, `${d.client.cp} ${d.client.ville}`.trim(), [d.client.telephone, d.client.email].filter(Boolean).join(" · ")]);
    block(doc, "Véhicule remis", [
      `Marque : NeoDrive · Modèle : ${d.vehicle.modele}${d.vehicle.couleur ? ` · Couleur : ${d.vehicle.couleur}` : ""}`,
      `Numéro de série (VIN) : ${d.vehicle.vin || "—"} · Kilométrage à la remise : ${d.delivery.km} km`,
      `Bon de commande : ${orderNumber(d.id, d.created_at)} · Prix total : ${eur(d.total)} TTC`,
    ]);
    doc.font("Helvetica-Bold").fontSize(9).fillColor(ACCENT).text("CONTRÔLES FAITS AVEC LE CLIENT", 40, doc.y, { characterSpacing: .6 }); doc.y += 4;
    for (const c of DELIVERY_CHECKS) doc.font("Helvetica").fontSize(10).fillColor(INK).text(`${d.delivery.checks[c.id] ? "[x]" : "[  ]"}  ${c.label}`, 40, doc.y + 2, { width: 515 });
    doc.y += 10;
    block(doc, "Réserves du client", [d.delivery.reserves || "Aucune réserve."]);
    block(doc, "Règlement", [d.delivery.paid > 0 ? `Reçu ce jour : ${eur(d.delivery.paid)} (${PAY_LABEL[d.delivery.pay_mode] || d.delivery.pay_mode}).` : "Aucun règlement reçu ce jour.", "Le véhicule reste la propriété du vendeur jusqu'au paiement complet du prix. Les risques sont transférés au client dès la remise."]);
    doc.font("Helvetica").fontSize(8.5).fillColor(INK).text("Le client reconnaît avoir reçu ce jour le véhicule désigné ci-dessus, en bon état apparent sous les réserves éventuellement notées. Le véhicule doit être assuré dès sa remise ; il ne peut circuler sur la voie publique qu'immatriculé. Les garanties légales de conformité et des vices cachés, dues par le vendeur, courent à compter de ce jour.", 40, doc.y, { width: 515, lineGap: 1.2 });
    const y = doc.y + 12;
    signBox(doc, "Le vendeur", `${d.seller.company}${d.seller.signataire ? ` – ${d.seller.signataire}` : ""}`, `Remise le ${frStamp(d.delivered_at)}`, null, 40, y, 250);
    signBox(doc, "Le client – « Véhicule reçu »", `${d.client.prenom} ${d.client.nom}`.trim(), `Signé sur écran le ${frStamp(d.delivered_at)}${d.sign_ip ? ` · IP ${d.sign_ip}` : ""}`, d.signature, 305, y, 250);
  });
}
