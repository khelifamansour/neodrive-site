/** Barème central NeoDrive : ne jamais inventer un prix pour un code postal non vérifié. */
export const VEHICLES = {
  essentielle: { label: "NeoDrive Essentielle", price: 3990 },
  confort: { label: "NeoDrive Confort", price: 4990 },
  confortPlus: { label: "NeoDrive Confort Plus", price: 5990 },
} as const;
export type VehicleKey = keyof typeof VEHICLES;
/** Disponibilité affichée au client (à tenir à jour avec le stock réel). */
export const AVAILABILITY: Record<VehicleKey, { short: string; long: string; inStock: boolean }> = {
  essentielle: { short: "Sur commande : 6 à 8 mois", long: "Fabriquée sur commande : délai de 6 à 8 mois environ.", inStock: false },
  confort: { short: "En stock : livrée en 1 à 4 semaines", long: "En stock : livraison chez vous en 1 à 4 semaines selon la période et votre région. Nous vous appelons pour fixer la date avec vous.", inStock: true },
  confortPlus: { short: "Sur commande : délai à confirmer", long: "Fabriquée sur commande : délai confirmé par un conseiller.", inStock: false },
};
export const AVAILABILITY_NOTICE = "Confort en stock : livrée chez vous en 1 à 4 semaines · Essentielle sur commande : 6 à 8 mois";
/**
 * Carte grise. Commandes passées avant REGISTRATION_2_FROM (heure de Paris) : ligne « Carte grise », 150 € TTC.
 * Commandes passées à partir de cette date : ligne « Carte grise et mise à la route », 349 € TTC.
 * Une commande garde toujours le montant et le libellé du jour où elle a été passée : ne jamais recalculer
 * une réservation existante avec REGISTRATION_PRICE, utiliser registrationPriceForOrder / registrationLabelForOrder.
 */
export const REGISTRATION_2_FROM = "2026-12-06T16:20:00+01:00";
export const REGISTRATION_PRICE_OLD = 150;
export const REGISTRATION_LABEL_OLD = "Carte grise";
/** Tarif des nouvelles commandes. */
export const REGISTRATION_PRICE = 349;
export const REGISTRATION_LABEL = "Carte grise et mise à la route";
/**
 * Contenu de la ligne « Carte grise et mise à la route » (349 €) : SOURCE UNIQUE du texte vendeur, à réutiliser partout
 * (site, devis, PDF, e-mails, SMS, agents IA, formation). Ne promettre que ce qui est fait réellement :
 * la carte grise est demandée après la livraison et le paiement (COC + mandat) ; la carte grise définitive est
 * envoyée par l'administration (délai non maîtrisé) ; pas de plaques promises.
 * REGISTRATION_PITCH : phrase d'accroche, orientée bénéfice client.
 */
export const REGISTRATION_PITCH = "Vous n'avez aucune démarche à faire : nous nous occupons de votre carte grise, et votre voiture vous est remise préparée, contrôlée et prête à rouler.";
/** Détail en une phrase (minuscule initiale, point final) : s'insère après « Carte grise et mise à la route : 349 € — ». */
export const REGISTRATION_DETAIL = "démarches d'immatriculation faites pour vous, certificat provisoire d'immatriculation (CPI) pour rouler en attendant la carte grise définitive, environ 2 heures de préparation par un technicien (serrages, freinage, niveaux, batterie, éclairage, pneus, rétroviseurs) et essai routier avant de vous remettre la voiture.";
/** Libellé neutre pour les factures et documents comptables. */
export const REGISTRATION_INVOICE_DETAIL = "démarches d'immatriculation, certificat provisoire d'immatriculation (CPI), préparation et contrôles du véhicule par un technicien (environ 2 heures), essai routier et mise à la route.";
/** Version courte (SMS, légendes, tableaux étroits). */
export const REGISTRATION_SHORT = "immatriculation faite pour vous, CPI, 2 h de préparation et contrôles par un technicien, essai routier";
/** Phrase complète à afficher au client : « Carte grise et mise à la route : 349 € — démarches d'immatriculation faites pour vous, … ». */
export const REGISTRATION_SENTENCE = `${REGISTRATION_LABEL} : ${REGISTRATION_PRICE} € — ${REGISTRATION_DETAIL}`;
/** Taxes d'immatriculation reversées à l'État (débours, sans TVA), incluses dans le montant carte grise. */
export const REGISTRATION_STATE_TAX = 100;
/** Mention de la part reversée à l'État (à afficher sous le détail de la ligne 349 €). */
/** Démarches et saisie du dossier carte grise (part administrative, hors taxes de l'État). */
export const REGISTRATION_ADMIN_FEE = 50;
/** Préparation, contrôles et essai routier par un technicien : le reste de la ligne. */
export const REGISTRATION_PREP_FEE = REGISTRATION_PRICE - REGISTRATION_STATE_TAX - REGISTRATION_ADMIN_FEE;
/** Détail des 349 € en trois parts (demande du fondateur, 17/12) : le client doit voir que ce n'est pas « une carte grise à 349 € ». */
export const REGISTRATION_TAX_NOTE = `Détail des ${REGISTRATION_PRICE} € : ${REGISTRATION_STATE_TAX} € de taxes d'immatriculation reversées à l'État, ${REGISTRATION_ADMIN_FEE} € de démarches et saisie du dossier carte grise, ${REGISTRATION_PREP_FEE} € de préparation de votre voiture par un technicien (environ 2 heures : serrages, freins, charge, essai routier).`;
const toDate = (d: Date | string | null | undefined) => d == null || d === "" ? new Date() : typeof d === "string" ? new Date(d) : d;
/** true si une commande passée à cette date relève du tarif « Carte grise et mise à la route » (349 €). */
export function isNewRegistrationTariff(orderDate: Date | string | null = new Date()): boolean {
  const d = toDate(orderDate);
  return Number.isNaN(d.getTime()) || d.getTime() >= new Date(REGISTRATION_2_FROM).getTime();
}
export function registrationPriceAt(orderDate: Date | string | null = new Date()): number {
  return isNewRegistrationTariff(orderDate) ? REGISTRATION_PRICE : REGISTRATION_PRICE_OLD;
}
export function registrationLabel(orderDate: Date | string | null = new Date()): string {
  return isNewRegistrationTariff(orderDate) ? REGISTRATION_LABEL : REGISTRATION_LABEL_OLD;
}
type OrderLike = { created_at?: string | null; raw?: Record<string, unknown> | null } | null | undefined;
/**
 * Montant carte grise (unitaire) d'une réservation existante : le montant enregistré à la commande
 * (raw.carte_grise, 150 ou 349) s'il existe, sinon le tarif en vigueur à sa date de création.
 */
export function registrationPriceForOrder(r: OrderLike): number {
  const stored = Number(r?.raw && typeof r.raw === "object" ? (r.raw as Record<string, unknown>).carte_grise : NaN);
  if (stored === REGISTRATION_PRICE_OLD || stored === REGISTRATION_PRICE) return stored;
  return registrationPriceAt(r?.created_at ?? null);
}
export function registrationLabelForOrder(r: OrderLike): string {
  return registrationPriceForOrder(r) === REGISTRATION_PRICE ? REGISTRATION_LABEL : REGISTRATION_LABEL_OLD;
}
const Z1 = new Set(["31","81","82","32","09"]);
// 64 (Pau) reste volontairement en zone 4 (décision du fondateur, 19/12) : le tarif affiché ne bouge pas, le geste se fait par la case « Remise » de la réservation.
const Z2 = new Set(["11","12","46","47","33","65","66","34","30","40","24","19","87","15"]);
const Z3 = new Set(["75","92","93","94","95","77","78","91","13","69","63","16","17","86"]);
const DEPARTMENTS = new Set(("01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 21 22 23 24 25 26 27 28 29 2A 2B 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 87 88 89 90 91 92 93 94 95 971 972 973 974 975 976 977 978 984 986 987 988").split(" "));
export function departmentFromPostalCode(postal: string): string | null {
  if (!/^[0-9]{5}$/.test(postal)) return null;
  if (postal.startsWith("97") || postal.startsWith("98")) return postal.slice(0,3);
  const n = Number(postal);
  if (n >= 20000 && n <= 20190) return "2A";
  if (n >= 20200 && n <= 20999) return "2B";
  const dept = postal.slice(0,2);
  return DEPARTMENTS.has(dept) ? dept : null;
}
/**
 * Grille de livraison : +100 € (zones 2 à 4) pour les commandes passées à partir du 04/12/2026 16h30 (heure de Paris).
 * La zone 1 (autour de Toulouse) ne bouge pas. Une commande garde toujours le tarif du jour où elle a été passée.
 */
export const DELIVERY_GRID_2_FROM = "2026-12-04T16:30:00+01:00";
const OLD_GRID = [450, 590, 690, 790];
const NEW_GRID = [450, 690, 790, 890];
export function zonePrice(zone: number, orderDate: Date | string = new Date()): number {
  const d = typeof orderDate === "string" ? new Date(orderDate) : orderDate;
  const grid = !Number.isNaN(d.getTime()) && d.getTime() < new Date(DELIVERY_GRID_2_FROM).getTime() ? OLD_GRID : NEW_GRID;
  return grid[Math.min(4, Math.max(1, zone)) - 1];
}
/** Grille en vigueur pour les nouvelles commandes, zone 1 à 4 (index 0 à 3). Source unique pour l'affichage public. */
export const CURRENT_DELIVERY_GRID: readonly number[] = NEW_GRID;
export const DELIVERY_PRICE_MIN = Math.min(...NEW_GRID);
export const DELIVERY_PRICE_MAX = Math.max(...NEW_GRID);
/** Départements des zones 1 à 3 (la zone 4 = reste de la France métropolitaine ; Corse et outre-mer sur devis). */
export const DELIVERY_ZONE_DEPARTMENTS: Record<1 | 2 | 3, readonly string[]> = { 1: [...Z1], 2: [...Z2], 3: [...Z3] };
/** Zone de livraison (1 à 4) d'un département métropolitain, null si sur devis (Corse, outre-mer, inconnu). */
export function deliveryZoneForDepartment(dept: string): number | null {
  const d = (dept || "").trim().toUpperCase();
  if (!d || d === "2A" || d === "2B" || d === "20" || d.length === 3 || !DEPARTMENTS.has(d)) return null;
  return Z1.has(d) ? 1 : Z2.has(d) ? 2 : Z3.has(d) ? 3 : 4;
}
export type DeliveryQuote = { status:"estimated"; department:string; price:number; zone:number } | { status:"manual"; department:string|null; reason:string };
export function quoteDelivery(postal:string, orderDate: Date | string = new Date()): DeliveryQuote {
  const dept=departmentFromPostalCode(postal);
  if (!dept) return {status:"manual",department:null,reason:"Code postal à vérifier"};
  if (dept==="2A" || dept==="2B" || dept.length===3) return {status:"manual",department:dept,reason:"Transport spécifique : devis personnalisé"};
  if (!DEPARTMENTS.has(dept)) return {status:"manual",department:dept,reason:"Destination à confirmer"};
  const zone=Z1.has(dept)?1:Z2.has(dept)?2:Z3.has(dept)?3:4;
  return {status:"estimated",department:dept,zone,price:zonePrice(zone, orderDate)};
}
/** Tarif de livraison pour un département (même barème que la réservation). null = sur devis. */
export function deliveryPriceForDepartment(dept: string, orderDate: Date | string = new Date()): number | null {
  const d = (dept || "").trim().toUpperCase();
  if (!d) return null;
  if (d === "2A" || d === "2B" || d === "20" || d.length === 3 || !DEPARTMENTS.has(d)) return null;
  const zone = Z1.has(d) ? 1 : Z2.has(d) ? 2 : Z3.has(d) ? 3 : 4;
  return zonePrice(zone, orderDate);
}
/**
 * Frais de mise à la route : n'existent plus comme ligne séparée. La mise à la route est incluse dans la ligne
 * « Carte grise et mise à la route » (REGISTRATION_PRICE). Constantes conservées pour compatibilité (anciens documents).
 */
export const MISE_A_LA_ROUTE_PRICE = 199;
/** Ancienne date de fin d'offre (historique, plus utilisée dans le calcul). */
export const MISE_A_LA_ROUTE_FREE_UNTIL = "2026-12-07T18:00:00+01:00";
export const MISE_A_LA_ROUTE_LABEL = "Frais de mise à la route";
export const MISE_A_LA_ROUTE_PRESTATIONS = [
  "Contrôle des serrages (roues, direction, suspensions, freins)",
  "Contrôle du freinage et des niveaux",
  "Contrôle de la batterie, de la charge et de l'éclairage",
  "Pression des pneus",
  "Montage et réglage des rétroviseurs",
  "Essai routier et mise à la route du véhicule",
] as const;
/** Partie administrative de la ligne « Carte grise et mise à la route ». */
export const REGISTRATION_ADMIN_PRESTATIONS = [
  "Démarches d'immatriculation faites pour vous : vous signez le mandat, nous nous occupons de tout le dossier",
  "Certificat provisoire d'immatriculation (CPI) : vous roulez en attendant la carte grise définitive",
  "Carte grise définitive envoyée par l'administration, taxes d'immatriculation comprises",
] as const;
/** Ce que comprend la ligne 349 €, en deux blocs (démarches + préparation) : liste à afficher sous le prix. */
export const REGISTRATION_INCLUDES: readonly { title: string; items: readonly string[] }[] = [
  { title: "Les démarches, faites pour vous", items: REGISTRATION_ADMIN_PRESTATIONS },
  { title: "La préparation de votre voiture : environ 2 heures par un technicien", items: MISE_A_LA_ROUTE_PRESTATIONS },
];
/** Texte brut multi-lignes (e-mails texte, agents IA, formation). */
export const REGISTRATION_INCLUDES_TEXT = REGISTRATION_INCLUDES.map(g => `${g.title} :\n${g.items.map(i => `- ${i}`).join("\n")}`).join("\n");
/** Ligne séparée « frais de mise à la route » : toujours 0 (incluse dans « Carte grise et mise à la route »). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function miseALaRoutePrice(_orderDate: Date | string = new Date()): number {
  return 0;
}
export function calculateQuote(vehicle:VehicleKey, postal:string, registration:boolean, orderDate: Date = new Date()) {
  const delivery=quoteDelivery(postal, orderDate);
  const vehiclePrice=VEHICLES[vehicle].price;
  const registrationPrice=registration?registrationPriceAt(orderDate):0;
  const miseALaRoute=miseALaRoutePrice(orderDate);
  return {vehiclePrice,registrationPrice,miseALaRoute,delivery,total:delivery.status==="estimated"?vehiclePrice+registrationPrice+miseALaRoute+delivery.price:null};
}
