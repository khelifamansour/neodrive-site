/**
 * Barème professionnel NeoDrive (Confort uniquement). Montants HT, véhicule au dépôt de Gennevilliers.
 * Décision du fondateur (29/11) : minimum 3 voitures, plus de voiture de démonstration à prix coûtant,
 * marge NeoDrive d'au moins 1 000 € par voiture. Transport à la charge du partenaire (notre transporteur, ou enlèvement
 * gratuit au dépôt). Prix de revente conseillé 6 490 € TTC (le client en direct paie 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 €).
 * Vendu sans garantie constructeur. Pièces : −40 % ; pièces défectueuses −50 % pendant 2 ans après la vente au client final.
 */
import { departmentFromPostalCode } from "./neodrive-pricing";

export const TVA = 0.2;
export const DEPOSIT_RATE = 0.3; // acompte à la commande, solde avant le départ du camion
/** Prix de revente conseillé (TTC), clé en main. Indicatif. */
// Décision du fondateur (24/12/2026) : 6 490 € TTC, le total que paie le client en vente directe (5 990 € + livraison et préparation 350 € + carte grise 150 €).
export const RESALE = { lowTTC: 6490, highTTC: 6490 };
/** Carte grise faite par NeoDrive pour le partenaire, en option (TTC par voiture). */
export const REGISTRATION_OPTION_TTC = 150;
/** Remise revendeur sur le catalogue de pièces détachées. */
export const PARTS_DISCOUNT = 0.4;
export const DEFECT_PARTS_DISCOUNT = 0.5;

export const PRO_OFFERS = [
  { key: "lot3", label: "Lot de 3", short: "3 voitures", qty: 3, priceHT: 3990, note: "Minimum de commande" },
  { key: "lot9", label: "Lot de 9", short: "9 voitures", qty: 9, priceHT: 3870, note: "Un conteneur complet" },
  { key: "lot13", label: "Lot de 13", short: "13 voitures", qty: 13, priceHT: 3750, note: "Camion complet, meilleur prix" },
] as const;
export type ProOfferKey = typeof PRO_OFFERS[number]["key"];

/** Transport depuis le dépôt de Gennevilliers, payé par le partenaire à notre transporteur : estimation par voiture (HT) en camion complet, selon la distance. */
export const TRANSPORT_ZONES = {
  A: { label: "moins de 500 km", priceHT: 250, depts: "75 77 78 91 92 93 94 95 02 03 08 10 14 18 21 27 28 35 36 37 41 44 45 49 50 51 52 53 54 55 57 58 59 60 61 62 71 72 76 79 80 85 86 88 89" },
  B: { label: "500 à 900 km", priceHT: 300, depts: "01 07 12 15 16 17 19 22 23 24 25 26 29 33 38 39 42 43 46 47 48 56 63 67 68 69 70 73 74 87 90" },
  C: { label: "plus de 900 km", priceHT: 400, depts: "04 05 06 09 11 13 30 31 32 34 40 64 65 66 81 82 83 84" },
} as const;
export function transportZone(dept: string | null) {
  if (!dept) return null;
  for (const [key, z] of Object.entries(TRANSPORT_ZONES)) if (z.depts.split(" ").includes(dept)) return { key, ...z };
  return null; // Corse, outre-mer : sur devis
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function proQuote(offerKey: string, postal: string, pickup = false) {
  const offer = PRO_OFFERS.find(o => o.key === offerKey);
  const department = departmentFromPostalCode(postal);
  if (!offer) return { ok: false as const, reason: "Offre inconnue" };
  if (!department) return { ok: false as const, reason: "Code postal à vérifier" };
  const zone = transportZone(department);
  if (!zone && !pickup) return { ok: false as const, department, reason: "Transport sur devis (Corse, outre-mer)" };
  const transportHT = pickup ? 0 : zone!.priceHT;
  const perCarHT = offer.priceHT + transportHT;
  const totalHT = perCarHT * offer.qty;
  const totalTVA = totalHT * TVA;
  const totalTTC = totalHT + totalTVA;
  const marginLowHT = RESALE.lowTTC / (1 + TVA) - perCarHT;
  const marginHighHT = RESALE.highTTC / (1 + TVA) - perCarHT;
  return {
    ok: true as const, offer, department, pickup, zone: zone ? { key: zone.key, label: zone.label } : null,
    perCar: { vehicleHT: offer.priceHT, transportHT, totalHT: round2(perCarHT) },
    totalHT: round2(totalHT), totalTVA: round2(totalTVA), totalTTC: round2(totalTTC), depositTTC: round2(totalTTC * DEPOSIT_RATE),
    resale: RESALE,
    marginLowHT: round2(marginLowHT), marginHighHT: round2(marginHighHT),
    marginTotalLowHT: round2(marginLowHT * offer.qty), marginTotalHighHT: round2(marginHighHT * offer.qty),
  };
}

/** Contrôle de clé d'un SIREN (algorithme de Luhn). */
export function validSiren(v: string) {
  const s = (v || "").replace(/\s/g, "");
  if (!/^\d{9}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) { let d = Number(s[8 - i]); if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; } sum += d; }
  return sum % 10 === 0;
}

/** Exclusivité départementale : marché estimé (prorata de la population), objectif annuel de 10 %, premier achat d'un lot de 13, point d'étape à 6 mois. */
import { DEPARTEMENTS, METRO_POP } from "./departements";
export const EXCLU = { usedMultiplier: 2.5, nationalMarket: 25000, shareTarget: 0.1, minAnnual: 13, firstOrder: 13, checkpointMonths: 6, lossThreshold: 0.7 };
export function exclusivityFor(dept: string | null) {
  if (!dept || !DEPARTEMENTS[dept]) return null;
  const [name, pop] = DEPARTEMENTS[dept];
  const market = Math.round(EXCLU.nationalMarket * pop / METRO_POP);
  const annualTarget = Math.max(EXCLU.minAnnual, Math.round(market * EXCLU.shareTarget));
  const sixMonthTarget = Math.max(EXCLU.firstOrder, Math.ceil(annualTarget / 2));
  const usedMarket = Math.round(market * EXCLU.usedMultiplier);
  return { dept, name, market, usedMarket, annualTarget, sixMonthTarget, firstOrder: EXCLU.firstOrder };
}
