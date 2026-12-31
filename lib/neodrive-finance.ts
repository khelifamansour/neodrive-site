import { CONFORT_DELIVERED_TOTAL } from "./neodrive-pricing";

/**
 * Paramètres des exemples de mensualités NeoDrive (décision du fondateur, 30/12/2026).
 * Exemple INDICATIF au TAEG fixe de 7,90 % : volontairement prudent, l'organisme fixe le vrai taux.
 * Le crédit n'est proposé que pour la NeoDrive Confort (en stock) ; les autres versions se paient comptant.
 */
export const FINANCE = {
  taeg: 7.9,            // TAEG fixe indicatif (%)
  tauxDebiteur: 7.63,   // taux débiteur annuel fixe indicatif (%)
  fraisDossier: 0,
  durations: [12, 24, 36, 48, 60, 72, 84] as const,
};
/** Durées affichées au client. */
export const CREDIT_DURATIONS = [24, 36, 48, 60, 72, 84] as const;
/** Le comparateur avance par tranches de 500 € : Confort livrée (6 490 €) → demander 6 500 €. */
export const loanFor = (total: number) => Math.ceil(total / 500) * 500;
export const CONFORT_LOAN = loanFor(CONFORT_DELIVERED_TOTAL);
/** Mensualité mise en avant sur le site (fondateur, 30/12) : avec 1 500 € d'apport, payés à la livraison. */
export const APPORT = 1500;
export const APPORT_LOAN = loanFor(CONFORT_DELIVERED_TOTAL - APPORT);

/** Comparateur de prêt personnel Chrome Advisor (courtier, ORIAS 19 004 324). Le client remplit seul sa demande. */
export const CHROME_URL = "https://chrome-advisor.ecredit.eloa.io/eimmo/57fea31b-182a-4ece-b9c2-f2d6807ff961";
/** Mention demandée par Chrome Advisor à côté du lien ou du comparateur. */
export const CHROME_MENTION = "Attention ! Un crédit coûte de l’argent et doit être remboursé.";

export function monthlyPayment(amount: number, months: number, annualRate = FINANCE.tauxDebiteur) {
  if (amount <= 0 || months <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return amount / months;
  return (amount * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

/** Mention obligatoire de toute publicité pour un crédit (art. L312-5 du Code de la consommation). */
export const CREDIT_WARNING = "Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.";

/** Exemple représentatif « dès » : durée la plus longue du simulateur, sans apport, montant = prix affiché. */
export function representativeExample(amount: number) {
  const months = FINANCE.durations[FINANCE.durations.length - 1];
  const monthly = Math.round(monthlyPayment(amount, months) * 100) / 100;
  const totalDue = Math.round((monthly * months + FINANCE.fraisDossier) * 100) / 100;
  return { amount, months, monthly, totalDue, cost: Math.round((totalDue - amount) * 100) / 100, taeg: FINANCE.taeg, tauxDebiteur: FINANCE.tauxDebiteur, fraisDossier: FINANCE.fraisDossier };
}

const fr = (n: number, d = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u202f/g, "\u00a0");
/** Exemple complet (montant, durée, taux, coût) à afficher avec toute mensualité (art. L312-6 C. conso). */
export function creditExampleText() {
  const ex = representativeExample(APPORT_LOAN), full = representativeExample(CONFORT_LOAN);
  return `Exemple indicatif avec ${fr(APPORT)} € d’apport, payés à la livraison : prêt personnel de ${fr(ex.amount)} € sur ${ex.months} mois (NeoDrive Confort 5 990 €, livraison et préparation 350 €, carte grise 150 €), ${ex.months} mensualités de ${fr(ex.monthly, 2)} €, TAEG fixe ${fr(ex.taeg, 2)} %, taux débiteur fixe ${fr(ex.tauxDebiteur, 2)} %, frais de dossier ${fr(ex.fraisDossier)} €, coût total du crédit ${fr(ex.cost, 2)} €, montant total dû ${fr(ex.totalDue, 2)} €. Sans apport : prêt de ${fr(full.amount)} €, ${full.months} mensualités de ${fr(full.monthly, 2)} €, montant total dû ${fr(full.totalDue, 2)} €. Hors assurance facultative. Le taux réel dépend de votre profil ; sous réserve d’acceptation par l’organisme prêteur. Délai de rétractation de 14 jours.`;
}
