/**
 * Stratégie de prix revendeurs 2027 (proposition du 25/12/2026, à régler par le fondateur).
 * Les chiffres vivent dans finance_settings (clé « revendeurs_2027 ») : on les modifie depuis la page
 * /strategie-revendeurs-2027 sans remettre le site en ligne. La page revendeur /offre-revendeurs-2027
 * reste fermée tant que « published » est faux.
 */
export const REV27_KEY = "revendeurs_2027";
export type Palier = { min: number; max: number | null; prix: number };
export type Rev27 = {
  published: boolean; cout: number; prixPublicTTC: number; paliers: Palier[]; premierLot: number; reassortMin: number; acomptePct: number;
  achatExpo: number; commissionA: number; commissionB: number; depotJours: number; depotMaxPoints: number; apporteur: number;
  zoneKm: number; zoneMinSemestre: number; ecartDirectMax: number; remisePieces: number; revision: string;
  fraisPrepStock: number; transportGroupe: number; carteGrise: number; livraisonDomicile: number; notes: string;
};
export const REV27_DEFAULTS: Rev27 = {
  published: false, cout: 2700, prixPublicTTC: 6490,
  paliers: [{ min: 1, max: 8, prix: 3990 }, { min: 9, max: 19, prix: 3870 }, { min: 20, max: 39, prix: 3750 }, { min: 40, max: null, prix: 3650 }],
  premierLot: 3, reassortMin: 2, acomptePct: 30, achatExpo: 3990, commissionA: 400, commissionB: 300, depotJours: 60, depotMaxPoints: 6, apporteur: 150,
  zoneKm: 50, zoneMinSemestre: 6, ecartDirectMax: 300, remisePieces: 40, revision: "1er juillet 2027",
  fraisPrepStock: 50, transportGroupe: 250, carteGrise: 115, livraisonDomicile: 450, notes: "",
};
const num = (v: unknown, d: number, min = 0, max = 100000) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : d; };
const txt = (v: unknown, d: string, n = 600) => typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : d;

/** Nettoie les réglages lus ou reçus : toute valeur absente ou aberrante reprend la valeur par défaut. */
export function cleanRev27(raw: unknown): Rev27 {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>; const d = REV27_DEFAULTS;
  const pal = Array.isArray(r.paliers) ? r.paliers.slice(0, 6).map((p, i) => {
    const o = (p || {}) as Record<string, unknown>; const base = d.paliers[Math.min(i, d.paliers.length - 1)];
    return { min: num(o.min, base.min, 1, 1000), max: o.max === null || o.max === "" || o.max === undefined ? null : num(o.max, base.max ?? 999, 1, 1000), prix: num(o.prix, base.prix, 1000, 20000) };
  }) : d.paliers;
  return {
    published: r.published === true, cout: num(r.cout, d.cout, 500, 20000), prixPublicTTC: num(r.prixPublicTTC, d.prixPublicTTC, 1000, 30000),
    paliers: pal.length ? pal : d.paliers, premierLot: num(r.premierLot, d.premierLot, 1, 50), reassortMin: num(r.reassortMin, d.reassortMin, 1, 50),
    acomptePct: num(r.acomptePct, d.acomptePct, 0, 100), achatExpo: num(r.achatExpo, d.achatExpo, 1000, 20000), commissionA: num(r.commissionA, d.commissionA, 0, 5000),
    commissionB: num(r.commissionB, d.commissionB, 0, 5000), depotJours: num(r.depotJours, d.depotJours, 1, 365), depotMaxPoints: num(r.depotMaxPoints, d.depotMaxPoints, 0, 500),
    apporteur: num(r.apporteur, d.apporteur, 0, 5000), zoneKm: num(r.zoneKm, d.zoneKm, 0, 500), zoneMinSemestre: num(r.zoneMinSemestre, d.zoneMinSemestre, 0, 500),
    ecartDirectMax: num(r.ecartDirectMax, d.ecartDirectMax, 0, 5000), remisePieces: num(r.remisePieces, d.remisePieces, 0, 90), revision: txt(r.revision, d.revision, 60),
    fraisPrepStock: num(r.fraisPrepStock, d.fraisPrepStock, 0, 2000), transportGroupe: num(r.transportGroupe, d.transportGroupe, 0, 3000), carteGrise: num(r.carteGrise, d.carteGrise, 0, 1000),
    livraisonDomicile: num(r.livraisonDomicile, d.livraisonDomicile, 0, 3000), notes: txt(r.notes, d.notes, 2000),
  };
}
/** Ce qu'un revendeur a le droit de voir : jamais le coût de revient ni les marges de NeoDrive. */
export type Rev27Public = Omit<Rev27, "cout" | "fraisPrepStock" | "transportGroupe" | "carteGrise" | "livraisonDomicile" | "notes" | "ecartDirectMax" | "depotMaxPoints">;
export function publicRev27(s: Rev27): Rev27Public {
  const { cout: _c, fraisPrepStock: _f, transportGroupe: _t, carteGrise: _g, livraisonDomicile: _l, notes: _n, ecartDirectMax: _e, depotMaxPoints: _d, ...pub } = s;
  return pub;
}
export const publicHT = (s: { prixPublicTTC: number }) => Math.round(s.prixPublicTTC / 1.2);
/** Marge du revendeur par voiture, au prix public conseillé. */
export const margeRevendeur = (s: { prixPublicTTC: number }, prix: number) => publicHT(s) - prix;
/** Marge de NeoDrive par voiture vendue à un revendeur. */
export const margeNeoStock = (s: Rev27, prix: number) => prix - s.cout - s.fraisPrepStock;
/** Marge de NeoDrive par voiture vendue par un point de vente à commission. */
export const margeNeoCommission = (s: Rev27, commission: number) => publicHT(s) - s.cout - s.transportGroupe - s.carteGrise - s.fraisPrepStock - commission;
/** Marge de NeoDrive par voiture vendue en direct, livrée à domicile. */
export const margeNeoDirect = (s: Rev27) => publicHT(s) - s.cout - s.livraisonDomicile - s.carteGrise - s.fraisPrepStock;
export const eur = (n: number) => n.toLocaleString("fr-FR").replace(/\u202f/g, " ") + " €";
export const tranche = (p: Palier) => p.max === null ? `${p.min} et plus` : p.min === p.max ? `${p.min}` : `${p.min} à ${p.max}`;
