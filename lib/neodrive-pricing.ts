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
export const REGISTRATION_PRICE = 150;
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
 * Frais de mise à la route : offerts pour toute commande passée jusqu'au 31/12/2026 inclus (heure de Paris),
 * facturés ensuite. Pour changer la date ou le prix, modifier uniquement ces constantes.
 */
export const MISE_A_LA_ROUTE_PRICE = 199;
export const MISE_A_LA_ROUTE_FREE_UNTIL = "2026-12-31";
export const MISE_A_LA_ROUTE_LABEL = "Frais de mise à la route";
export const MISE_A_LA_ROUTE_PRESTATIONS = [
  "Contrôle des serrages (roues, direction, suspensions, freins)",
  "Contrôle du freinage et des niveaux",
  "Contrôle de la batterie, de la charge et de l'éclairage",
  "Pression des pneus",
  "Montage et réglage des rétroviseurs",
  "Essai routier et mise à la route du véhicule",
] as const;
const parisDay = (d: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};
/** Prix des frais de mise à la route pour une commande passée à cette date (0 = offerts). */
export function miseALaRoutePrice(orderDate: Date | string = new Date()): number {
  const d = typeof orderDate === "string" ? new Date(orderDate) : orderDate;
  if (Number.isNaN(d.getTime())) return MISE_A_LA_ROUTE_PRICE;
  return parisDay(d) <= MISE_A_LA_ROUTE_FREE_UNTIL ? 0 : MISE_A_LA_ROUTE_PRICE;
}
export function calculateQuote(vehicle:VehicleKey, postal:string, registration:boolean, orderDate: Date = new Date()) {
  const delivery=quoteDelivery(postal, orderDate);
  const vehiclePrice=VEHICLES[vehicle].price;
  const registrationPrice=registration?REGISTRATION_PRICE:0;
  const miseALaRoute=miseALaRoutePrice(orderDate);
  return {vehiclePrice,registrationPrice,miseALaRoute,delivery,total:delivery.status==="estimated"?vehiclePrice+registrationPrice+miseALaRoute+delivery.price:null};
}
