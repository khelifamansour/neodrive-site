/**
 * Pièces : commande à l'usine (prix d'achat en USD, liste usine CM du 07/08/2026) et packs revendeurs.
 * Partagé client + serveur. Les prix d'achat ne doivent JAMAIS être affichés aux revendeurs ni aux clients.
 */

/** Taux de change indicatif et coefficient « coût rendu France » appliqué au prix usine : douane 10 % + manutention/stockage ~15 % (pièces transportées dans les voitures, pas de fret à part). */
export const EUR_PER_USD = 0.92;
export const LANDED_COEF = 1.25;
/** Délai à annoncer pour toute commande de pièces (fabrication + bateau). */
export const PARTS_LEAD_TIME = "environ 4 mois";
export const FACTORY_EMAIL = "order@haibaoev.com";

export type FactoryPart = {
  sku: string; name: string; category: string | null; image_url: string | null;
  sale_price: number | null; purchase_usd: number | null; factory_ref: string | null;
  name_zh: string | null; name_en: string | null; qty_per_vehicle: number | null;
};
export type FactoryLine = { sku: string; qty: number; ref: string | null; name: string; name_en: string | null; name_zh: string | null; unit_usd: number | null; image_url: string | null };
export type FactoryOrder = { id: number; created_at: string; created_by: string | null; status: string; vehicles: number | null; lines: FactoryLine[]; total_usd: number | null; note: string | null; sent_at: string | null; sent_to: string | null };

export const round2 = (n: number) => Math.round(n * 100) / 100;
/** Coût rendu estimé en euros (HT) d'une pièce. */
export const landedEur = (usd: number | null) => (usd == null ? null : round2(usd * EUR_PER_USD * LANDED_COEF));
/** Prix usine estimés (USD) des pièces sans prix connu, pour le calcul de marge interne uniquement. À remplacer par les vrais prix de Kevin. */
export const ESTIMATED_USD: Record<string, number> = { "ND-119": 45, "ND-114": 8, "ND-115": 8, "ND-114C": 2, "ND-115C": 2 };
/** Prix public HT (le catalogue est en TTC). */
export const publicHt = (ttc: number | null) => (ttc == null ? null : round2(ttc / 1.2));

/** Quantité suggérée pour une commande de N voitures : taux de pièces de rechange (en %) × quantité par voiture, au moins 1. */
export const suggestQty = (p: FactoryPart, vehicles: number, ratePct: number) =>
  p.purchase_usd == null ? 0 : Math.max(1, Math.ceil((p.qty_per_vehicle || 1) * vehicles * ratePct / 100));

export type PackItem = { sku: string; qty: number };
export type Pack = { key: string; name: string; when: string; discount: number; priceTtc: number; forCars: number; tagline: string; color: string; items: PackItem[]; note?: string; fullCatalogue?: { exclude: string[] } };
/** Contenu réel d'un pack : ses pièces + (pack « catalogue complet ») une pièce de chaque autre référence du catalogue. */
export function expandPack(pack: Pack, catalogueSkus: string[]): PackItem[] {
  if (!pack.fullCatalogue) return pack.items;
  const seen = new Set(pack.items.map(i => i.sku)); const ex = new Set(pack.fullCatalogue.exclude);
  return [...pack.items, ...catalogueSkus.filter(s => !seen.has(s) && !ex.has(s)).map(sku => ({ sku, qty: 1 }))];
}

const STARTER: PackItem[] = [
  { sku: "ND-115", qty: 1 }, { sku: "ND-114", qty: 1 },                     // rétroviseurs gauche / droit
  { sku: "ND-115C", qty: 1 }, { sku: "ND-114C", qty: 1 },                   // coques de rétroviseurs
  { sku: "131.2.45.101.0840", qty: 1 },                                     // pare-brise
  { sku: "131.2.45.301.0460", qty: 1 },                                     // vitre de porte gauche
  { sku: "131.2.21.300.0040", qty: 1 },                                     // convertisseur DC/DC
  { sku: "HS20500-31120", qty: 1 },                                         // câble caméra de recul
  { sku: "HS20400-31110", qty: 1 },                                         // compteur (écran d'affichage)
  { sku: "131.2.32.110.0920", qty: 1 }, { sku: "131.2.32.120.0790", qty: 1 }, // phares avant
  { sku: "131.2.32.210.0610", qty: 1 }, { sku: "131.2.32.220.0630", qty: 1 }, // feux arrière
  { sku: "131.2.41.210.0150", qty: 1 },                                     // barres de toit (galerie)
  { sku: "ND-119", qty: 2 },                                                // chargeurs
];
/** Stock de départ du distributeur : une fois, quand il passe aux lots (après environ 3 mois), puis réassort anticipé. */
const STOCK: PackItem[] = [
  { sku: "ND-115", qty: 2 }, { sku: "ND-114", qty: 2 }, { sku: "ND-115C", qty: 2 }, { sku: "ND-114C", qty: 2 }, // rétroviseurs + coques
  { sku: "131.2.45.101.0840", qty: 2 },                                     // pare-brise
  { sku: "131.2.45.301.0460", qty: 1 }, { sku: "131.2.45.302.0490", qty: 1 }, // vitres de porte
  { sku: "131.2.32.110.0920", qty: 1 }, { sku: "131.2.32.120.0790", qty: 1 }, // phares
  { sku: "131.2.32.210.0610", qty: 1 }, { sku: "131.2.32.220.0630", qty: 1 }, // feux arrière
  { sku: "131.2.21.300.0040", qty: 1 }, { sku: "HS20400-31110", qty: 1 }, { sku: "HS20400-21010", qty: 1 }, // convertisseur, écran, contrôleur
  { sku: "ND-119", qty: 2 }, { sku: "131.2.21.503.0400", qty: 1 }, { sku: "131.2.21.501.0050", qty: 1 },   // chargeurs, prise, disjoncteur
  { sku: "131.2.23.103.0020", qty: 4 }, { sku: "131.2.23.403.0710", qty: 1 }, { sku: "131.2.31.504.0070", qty: 2 }, // freinage
  { sku: "131.2.29.210.0040", qty: 2 },                                     // amortisseurs avant
  { sku: "131.2.47.017.0070", qty: 4 }, { sku: "131.2.47.018.0030", qty: 2 }, { sku: "131.2.31.410.0020", qty: 1 }, // essuie-glace
  { sku: "131.2.47.410.0370", qty: 1 }, { sku: "131.2.47.420.0380", qty: 1 }, // moteurs lève-vitre
  { sku: "131.2.30.220.0450", qty: 1 }, { sku: "HS20500-31120", qty: 1 },   // caméra + câble
  { sku: "131.2.31.511.0010", qty: 2 }, { sku: "131.2.31.310.0110", qty: 1 }, { sku: "131.2.21.410.0410", qty: 1 }, // relais, klaxon, pédale
  { sku: "131.2.41.210.0150", qty: 1 },                                     // barres de toit
];

/**
 * Parcours revendeur :
 * 1) 1 à 3 voitures les 3 premiers mois : pièces à l'unité depuis notre stock en France (délai court), Pack Nouveau conseillé ;
 * 2) dès qu'il passe aux lots (environ 3 mois) : Pack Médium obligatoire UNE FOIS (son stock de départ) ;
 * 3) ensuite il réassortit à l'avance, directement usine (3 à 4 mois), au prix le plus bas.
 */
export const PACKS: Pack[] = [
  { key: "decouverte", name: "Pack Démarrage", tagline: "Vos premières voitures", color: "#0ea5e9", priceTtc: 849, forCars: 3, when: "Les pièces qui cassent le plus, pour dépanner tout de suite vos premiers clients.", discount: 0.45, items: STARTER },
  { key: "distributeur", name: "Pack SAV", tagline: "Pour vos lots de voitures", color: "#e8592a", priceTtc: 1690, forCars: 10, when: "Votre stock de dépannage complet : vitrage, éclairage, freinage, électronique, chargeurs.", discount: 0.5, items: STOCK },
  { key: "assurance", name: "Pack Assurance", tagline: "Une pièce de chaque", color: "#059669", priceTtc: 4490, forCars: 25, when: "Une pièce de chaque référence du catalogue, moteur et batteries compris : vous êtes couvert pour toutes les pannes.", discount: 0.55,
    items: [{ sku: "ND-119", qty: 2 }], fullCatalogue: { exclude: ["ND-PORTE", "ND-118-U", "131.2.21.508.0160"] } },
  { key: "volume", name: "Pack Atelier", tagline: "Le stock des gros revendeurs", color: "#7c3aed", priceTtc: 5990, forCars: 50, when: "Toutes les pièces du catalogue, avec les pièces d’usure en double : vous réparez tout sur place, en volume.", discount: 0.55,
    items: STOCK.map(i => ({ ...i, qty: i.qty * 2 })), fullCatalogue: { exclude: ["ND-PORTE", "ND-118-U", "131.2.21.508.0160"] },
    note: "Moteur de traction et pack batterie inclus. Porte complète sur demande." },
];
/** Deux façons de commander pour un revendeur :
 *  - « stock » : commande anticipée, livrée avec les voitures (≈ 4 mois) ; packs ou pièces au choix à −40 %, minimum 1 500 € TTC ;
 *  - « rapide » : envoi depuis le stock France, −10 % seulement, frais d'envoi en plus. */
export const DEALER_UNIT_DISCOUNT = 0.10;
export const DEALER_STOCK_DISCOUNT = 0.40;
export const DEALER_STOCK_MIN_TTC = 1500;
export type DealerMode = "stock" | "rapide";
export const dealerUnitDiscount = (mode: DealerMode) => (mode === "stock" ? DEALER_STOCK_DISCOUNT : DEALER_UNIT_DISCOUNT);

export function packTotals(pack: Pack, parts: Map<string, FactoryPart>) {
  let publicTtc = 0, cost = 0, costKnown = true;
  const lines = expandPack(pack, [...parts.values()].filter(p => p.sale_price != null).map(p => p.sku)).map(i => {
    const p = parts.get(i.sku);
    const ttc = p?.sale_price ?? 0;
    const c = landedEur(p?.purchase_usd ?? ESTIMATED_USD[i.sku] ?? null);
    if (c == null) costKnown = false; else cost += c * i.qty;
    publicTtc += ttc * i.qty;
    return { ...i, part: p || null, public_ttc: ttc, dealer_ttc: 0, landed: c };
  });
  const dealerTtc = pack.priceTtc;
  return { lines, publicTtc: round2(publicTtc), discount: publicTtc ? 1 - dealerTtc / publicTtc : 0, dealerTtc, dealerHt: round2(dealerTtc / 1.2), saving: round2(publicTtc - dealerTtc), cost: round2(cost), costKnown, marginHt: round2(dealerTtc / 1.2 - cost) };
}

/** CSV (séparateur « ; », compatible Excel) d'une commande usine. */
export function factoryCsv(o: Pick<FactoryOrder, "id" | "lines" | "total_usd" | "created_at">) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["No.", "Factory ref / 编码", "品名", "Description", "Qty", "Unit USD", "Total USD"].map(esc).join(";")];
  o.lines.forEach((l, i) => rows.push([i + 1, l.ref || l.sku, l.name_zh || "", l.name_en || l.name, l.qty, l.unit_usd ?? "", l.unit_usd != null ? round2(l.unit_usd * l.qty) : ""].map(esc).join(";")));
  rows.push(["", "", "", "TOTAL", o.lines.reduce((a, l) => a + l.qty, 0), "", o.total_usd ?? ""].map(esc).join(";"));
  return "﻿" + rows.join("\r\n");
}
