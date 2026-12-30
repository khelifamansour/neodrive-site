/**
 * Accompagnement des demandes de crédit (table financement_etudes).
 * NeoDrive n'est ni prêteur ni courtier : le client fait, valide et signe lui-même sa demande
 * auprès de l'organisme. Ici on l'aide à réunir ses pièces et on suit où il en est.
 */
import { monthlyPayment } from "./neodrive-finance";

export const CREDIT_STATUTS = ["devis", "pièces reçues", "demande envoyée", "accepté", "refusé", "vendu", "abandon"] as const;
export type CreditStatut = typeof CREDIT_STATUTS[number];
/** Les lignes créées à partir du devis portent encore l'ancien libellé « En étude Macif ». */
export const statutOf = (s: unknown): CreditStatut => (CREDIT_STATUTS as readonly string[]).includes(String(s)) ? s as CreditStatut : "devis";

export const PROFILS = {
  retraite: "Retraité(e)",
  cdi: "Salarié(e) en CDI ou fonctionnaire",
  cdd: "CDD ou intérim",
  independant: "Indépendant(e)",
  allocations: "Sans emploi ou allocations (AAH, chômage, RSA)",
} as const;
export type Profil = keyof typeof PROFILS;

export type Situation = {
  profil: Profil; naissance: number; revenu: number; autres: number; loyer: number; credits: number;
  enfants: number; co: boolean; coRevenu: number; apport: number; duree: number;
};

export const DUREES = [24, 36, 48, 60, 72, 84] as const;
/** Mention à afficher à côté de toute mensualité. */
export const EXEMPLE_TAUX = "Exemples indicatifs au TAEG fixe de 6,49 %, sans assurance (simulateur Macif, décembre 2026). L’organisme fixe son taux selon votre profil.";
export type Offre = { mois: number; mensualite: number; total: number; cout: number };
/** Du remboursement rapide (grosses mensualités) au plus étalé (petites mensualités). */
export function offres(montant: number): Offre[] {
  return DUREES.map(mois => {
    const mensualite = Math.round(monthlyPayment(montant, mois, TAUX) * 100) / 100;
    const total = Math.round(mensualite * mois * 100) / 100;
    return { mois, mensualite, total, cout: Math.round((total - montant) * 100) / 100 };
  });
}

export function readSituation(v: unknown): Situation | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const n = (x: unknown, max = 1_000_000) => Math.min(max, Math.max(0, Math.round(Number(String(x ?? "").replace(/[^\d.]/g, "")) || 0)));
  const profil = String(o.profil || "") as Profil;
  if (!(profil in PROFILS)) return null;
  const duree = (DUREES as readonly number[]).includes(Number(o.duree)) ? Number(o.duree) : 84;
  const co = o.co === true || o.co === "oui";
  return { profil, naissance: n(o.naissance, 2100), revenu: n(o.revenu), autres: n(o.autres), loyer: n(o.loyer), credits: n(o.credits), enfants: n(o.enfants, 20), co, coRevenu: co ? n(o.coRevenu) : 0, apport: n(o.apport), duree };
}

export type DocAsk = { key: string; label: string; optional?: boolean };
export function docsFor(s: Pick<Situation, "profil" | "co"> | null): DocAsk[] {
  const list: DocAsk[] = [
    { key: "identite", label: "Pièce d’identité (recto et verso)" },
    { key: "domicile", label: "Justificatif de domicile : facture de moins de 3 mois (pas une quittance de loyer)" },
    { key: "impots", label: "Dernier avis d’imposition complet" },
    { key: "releves", label: "3 derniers relevés de compte bancaire" },
  ];
  const p = s?.profil;
  if (p === "retraite") list.push({ key: "pension", label: "Dernier relevé ou attestation de pension" });
  if (p === "cdi" || p === "cdd") list.push({ key: "salaire", label: "3 derniers bulletins de salaire" }, { key: "contrat", label: "Contrat de travail ou attestation employeur", optional: p === "cdi" });
  if (p === "independant") list.push({ key: "impots2", label: "Avis d’imposition de l’année précédente" }, { key: "activite", label: "Extrait Kbis ou avis de situation Sirene" });
  if (p === "allocations") list.push({ key: "allocations", label: "Attestation de paiement (CAF, France Travail…)" });
  if (s?.co) list.push({ key: "co_identite", label: "Co-emprunteur : pièce d’identité" }, { key: "co_revenus", label: "Co-emprunteur : justificatifs de revenus" });
  list.push({ key: "rib", label: "RIB" });
  return list;
}

export type Doc = { key: string; path: string; name: string; at: string };

/** Taux de l'exemple relevé sur le simulateur Macif (indicatif seulement). */
const TAUX = 6.691;

export type Analyse = {
  niveau: "incomplet" | "favorable" | "à surveiller" | "difficile";
  montant: number; mensualite: number; revenus: number; charges: number; endettement: number | null; reste: number | null;
  manquantes: string[]; conseils: string[];
};

/** Indication interne pour préparer le dossier. Ce n'est pas une décision : seul l'organisme accepte ou refuse. */
export function analyse(total: number, modele: string, s: Situation | null, docs: Doc[]): Analyse {
  const manquantes = docsFor(s).filter(d => !d.optional && !docs.some(x => x.key === d.key)).map(d => d.label);
  const duree = s?.duree || 84;
  const montant = Math.max(0, total - (s?.apport || 0));
  const mensualite = Math.round(monthlyPayment(montant, duree, TAUX) * 100) / 100;
  const revenus = s ? s.revenu + s.autres + s.coRevenu : 0;
  const charges = s ? s.loyer + s.credits : 0;
  if (!s || !revenus) return { niveau: "incomplet", montant, mensualite, revenus, charges, endettement: null, reste: null, manquantes, conseils: [] };
  const endettement = Math.round(((charges + mensualite) / revenus) * 100);
  const reste = Math.round(revenus - charges - mensualite);
  const plancher = (s.co ? 1000 : 700) + 200 * s.enfants;
  const niveau = reste < plancher || endettement > 45 ? "difficile" : endettement > 33 ? "à surveiller" : "favorable";
  const conseils: string[] = [];
  if (niveau !== "favorable") {
    if (!s.co) conseils.push("Proposer un co-emprunteur dans la famille.");
    if (!s.apport) conseils.push("Un apport de 500 à 1 500 € baisse la mensualité.");
    if (duree < 84) conseils.push("Passer à 84 mois.");
    if (montant > 6000 && /confort$/i.test(modele.trim())) conseils.push("Emprunter la voiture seule (5 990 €) et payer livraison et carte grise à part.");
  }
  if (s.profil === "allocations" || s.profil === "cdd") conseils.push("Profil souvent refusé par les organismes en ligne : le dire au client avec tact.");
  if (s.naissance && new Date().getFullYear() - s.naissance >= 75) conseils.push("75 ans ou plus : certains organismes limitent l’âge en fin de prêt, envisager un co-emprunteur.");
  return { niveau, montant, mensualite, revenus, charges, endettement, reste, manquantes, conseils };
}
