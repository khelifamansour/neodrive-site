/**
 * Simulateur de coût de livraison : transporteur (modèle calé sur les devis Rabouin de nov.-déc. 2026)
 * contre tournée en remorque faite par le fondateur.
 *
 * Calage Rabouin (prix HT, TGO comprise) :
 *  - 1 voiture : Compiègne ~85 km 250 € ; Monnerie ~430 km 420 € ; Guingamp ~490 km 467 € ;
 *    Le Conquet ~610 km 467 € ; La Coquille ~440 km 545 € (zone isolée) ; Carentan ~310 km 667 € (urgent avant Noël).
 *  - Lot de 5 Fos → Muret ~400 km : 259 €/voiture.  Camion complet 13-14 Gennevilliers → Muret ~690 km : ~180 €/voiture.
 * Modèle : prix 1 voiture = 230 € + 0,48 €/km, × 1,2 si zone isolée, × 1,35 si urgent (fêtes),
 * puis coefficient de groupage selon le nombre de voitures du même trajet.
 */

export const RABOUIN = { base: 230, perKm: 0.48, isole: 1.2, urgent: 1.35 };

/** Coefficient par voiture selon la taille du lot (même départ, même zone). */
export function groupage(n: number) {
  if (n >= 13) return 0.33;
  if (n >= 9) return 0.45;
  if (n >= 5) return 0.62;
  if (n >= 3) return 0.75;
  if (n === 2) return 0.85;
  return 1;
}

export type Stop = { label: string; km: number; isole?: boolean; urgent?: boolean; devis?: number | null };

/** Prix Rabouin estimé pour une voiture (ou devis réel s'il est connu). */
export function rabouinVoiture(s: Stop, lot = 1) {
  if (s.devis && s.devis > 0) return s.devis;
  let p = RABOUIN.base + RABOUIN.perKm * Math.max(0, s.km);
  if (s.isole) p *= RABOUIN.isole;
  if (s.urgent) p *= RABOUIN.urgent;
  return Math.round(p * groupage(lot));
}

export type Remorque = {
  km: number; nuits: number; jours: number;
  conso: number;        // L/100 km avec remorque
  gasoil: number;       // €/L
  peageKm: number;      // €/km (classe 2 avec remorque, ~80 % autoroute)
  hotel: number;        // €/nuit
  repas: number;        // €/jour
  valeurJour: number;   // valeur d'une journée du fondateur (0 = non comptée)
};

export const REMORQUE_DEFAUT: Omit<Remorque, "km" | "nuits" | "jours"> = { conso: 12.5, gasoil: 1.7, peageKm: 0.13, hotel: 70, repas: 25, valeurJour: 0 };

export function coutRemorque(r: Remorque) {
  const carburant = (r.km * r.conso / 100) * r.gasoil;
  const peages = r.km * r.peageKm;
  const hotels = r.nuits * r.hotel;
  const repas = r.jours * r.repas;
  const temps = r.jours * r.valeurJour;
  const total = carburant + peages + hotels + repas + temps;
  return { carburant: Math.round(carburant), peages: Math.round(peages), hotels: Math.round(hotels), repas: Math.round(repas), temps: Math.round(temps), total: Math.round(total) };
}

export type Tournee = { nom: string; stops: Stop[]; km: number; nuits: number; jours: number; note: string };

/** Tournées réelles ou prévues, pour comparer. Km depuis le dépôt de départ (Gennevilliers ou Toulouse). */
export const TOURNEES: Tournee[] = [
  {
    nom: "Tournée 09-12/12 (faite)",
    note: "Toulouse → Gaillac → Carbon-Blanc → Gennevilliers. Puis Carentan et retour. Puis La Coquille → Thiers → La Monnerie → Paris.",
    km: 2680, nuits: 4, jours: 4,
    stops: [
      { label: "Gaillac (81), depuis Toulouse", km: 60 },
      { label: "Carbon-Blanc (33), depuis Toulouse", km: 240 },
      { label: "Carentan (50)", km: 310, devis: 667.03 },
      { label: "La Coquille (24)", km: 440, devis: 545.39 },
      { label: "La Monnerie-le-Montel (63)", km: 430, devis: 420.28 },
    ],
  },
  {
    nom: "Tournée 14-19/12 (prévue)",
    note: "Gennevilliers → Saint-Paul-en-Born → Grenade → Muret → Gennevilliers → Arc-sur-Tille → Pfastatt → Gennevilliers → Rumilly → Muret.",
    km: 3900, nuits: 4, jours: 6,
    stops: [
      { label: "Saint-Paul-en-Born (40)", km: 720, isole: true },
      { label: "Grenade (31)", km: 690 },
      { label: "Arc-sur-Tille (21)", km: 320 },
      { label: "Pfastatt (68)", km: 480 },
      { label: "Rumilly (74)", km: 550 },
    ],
  },
];
