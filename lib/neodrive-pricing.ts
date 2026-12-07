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
  confort: { short: "En stock : livrée en 2 à 3 semaines", long: "En stock : livraison chez vous en 2 à 3 semaines environ.", inStock: true },
  confortPlus: { short: "Sur commande : délai à confirmer", long: "Fabriquée sur commande : délai confirmé par un conseiller.", inStock: false },
};
export const AVAILABILITY_NOTICE = "Confort en stock : livrée chez vous en 2 à 3 semaines · Essentielle sur commande : 6 à 8 mois";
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
export const REGISTRATION_DETAIL = "production du certificat provisoire d'immatriculation (CPI), immatriculation, préparation du véhicule, contrôle des serrages, environ 2 heures de travail, mise à la route.";
/** Phrase complète à afficher au client : « Carte grise et mise à la route : 349 € — production du CPI, … ». */
export const REGISTRATION_SENTENCE = `${REGISTRATION_LABEL} : ${REGISTRATION_PRICE} € — ${REGISTRATION_DETAIL}`;
/** Taxes d'immatriculation reversées à l'État (débours, sans TVA), incluses dans le montant carte grise. */
export const REGISTRATION_STATE_TAX = 100;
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
