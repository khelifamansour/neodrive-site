/** Plan éditorial SEO par cluster d'intention, avec la page pilier vers laquelle chaque article doit pointer. */
export type PlannedTopic = { topic: string; keyword: string; cluster: string; pillar: string; pillarLabel: string };

/**
 * Clusters d'intentions de recherche réelles. Chaque article approfondit une question précise (longue traîne)
 * et renvoie vers LA page pilier du cluster, qui reste la seule page à viser la requête principale.
 * Les villes ne sont jamais traitées en article : elles ont leurs pages /voiture-sans-permis/<ville>.
 */
const C = {
  prix: { pillar: "/prix-voiture-sans-permis", pillarLabel: "prix d'une voiture sans permis en 2026" },
  budget: { pillar: "/budget-voiture-sans-permis-2026", pillarLabel: "budget complet d'une voiture sans permis" },
  electrique: { pillar: "/voiture-sans-permis-electrique", pillarLabel: "la voiture sans permis électrique" },
  am: { pillar: "/blog/permis-am-voiturette-electrique", pillarLabel: "permis AM et voiture sans permis" },
  ado: { pillar: "/blog/voiture-sans-permis-14-ans", pillarLabel: "voiture sans permis à 14 ans" },
  senior: { pillar: "/offres/voiture-sans-permis-senior", pillarLabel: "voiture sans permis pour senior" },
  suspension: { pillar: "/offres/voiture-sans-permis-suspension-permis", pillarLabel: "suspension de permis et voiture sans permis" },
  reglementation: { pillar: "/guide-voiture-sans-permis", pillarLabel: "guide complet de la voiture sans permis" },
  aides: { pillar: "/aides-voiture-sans-permis-electrique-2026", pillarLabel: "aides 2026 pour une voiture sans permis électrique" },
  assurance: { pillar: "/assurance-voiture-sans-permis", pillarLabel: "assurance d'une voiture sans permis" },
  loa: { pillar: "/offres/voiture-sans-permis-leasing-ou-achat", pillarLabel: "leasing ou achat d'une voiture sans permis" },
  occasion: { pillar: "/voiture-sans-permis-occasion", pillarLabel: "voiture sans permis d'occasion ou neuve" },
  choisir: { pillar: "/quelle-voiture-sans-permis-choisir", pillarLabel: "quelle voiture sans permis choisir" },
  chinoise: { pillar: "/voiture-sans-permis-chinoise", pillarLabel: "voiture sans permis électrique chinoise : ce qu'il faut vérifier" },
};

const T = (cluster: keyof typeof C, topic: string, keyword: string): PlannedTopic => ({ topic, keyword, cluster, ...C[cluster] });

/** Ordre = priorité de publication. Sujets choisis pour ne pas recouvrir une page existante (vérifié à chaque publication). */
export const TOPIC_PLAN: PlannedTopic[] = [
  T("reglementation", "Contrôle technique des voitures sans permis : qui est concerné et quand ?", "contrôle technique voiture sans permis"),
  T("reglementation", "Où peut-on rouler en voiture sans permis ? Routes, voies rapides et autoroutes", "voiture sans permis autoroute route nationale"),
  T("am", "Permis AM : coût de la formation, durée et démarches en ligne", "permis AM coût formation"),
  T("ado", "Assurance d'une voiture sans permis pour un ado de 14 à 17 ans : ce qui fait varier le prix", "assurance voiture sans permis jeune conducteur"),
  T("electrique", "Voiture sans permis électrique ou diesel : le coût comparé sur 5 ans", "voiture sans permis électrique ou diesel"),
  T("electrique", "Voiture sans permis électrique en hiver : autonomie, chauffage et désembuage", "voiture sans permis hiver froid chauffage"),
  T("electrique", "Recharger une voiture sans permis en appartement ou en copropriété", "recharger voiture sans permis appartement"),
  T("electrique", "Durée de vie d'une batterie de voiture sans permis : usure, garantie et entretien", "batterie voiture sans permis durée de vie"),
  T("occasion", "Revendre une voiture sans permis : décote et prix de revente selon l'âge", "revente voiture sans permis décote"),
  T("prix", "Prix d'une voiture sans permis électrique d'occasion en 2026 : la cote par âge et par marque", "cote occasion voiture sans permis électrique"),
  T("budget", "Combien coûte une voiture sans permis par an ? Assurance, recharge, entretien, pneus", "coût annuel entretien pneus voiture sans permis"),
  T("suspension", "Suspension ou retrait de permis : peut-on conduire une voiture sans permis ?", "suspension retrait permis voiture sans permis"),
  T("aides", "Prime CEE et voiture sans permis électrique : comment ça marche ?", "prime CEE voiture sans permis"),
  T("aides", "Aides des régions et des communes pour un véhicule électrique léger : où se renseigner ?", "aide région commune voiture sans permis"),
  T("assurance", "Voiture sans permis volée ou accidentée : quelles garanties d'assurance comptent ?", "vol accident garanties assurance voiture sans permis"),
  T("loa", "LOA voiture sans permis sans apport : calculer le vrai coût total", "LOA voiture sans permis sans apport"),
  T("choisir", "Voiture sans permis 2 places ou 4 places : que dit la réglementation ?", "voiture sans permis 4 places réglementation"),
  T("choisir", "Vitesse d'une voiture sans permis : pourquoi 45 km/h et que risque-t-on à la débrider ?", "vitesse voiture sans permis débridage"),
  T("chinoise", "Acheter une voiture sans permis sur une marketplace : les risques à connaître", "voiture sans permis marketplace"),
];

/** Mots vides ignorés dans la comparaison de sujets. */
const STOP = new Set(["voiture", "voitures", "sans", "permis", "electrique", "neodrive", "les", "des", "une", "pour", "est", "que", "qui", "quoi", "comment", "avec", "dans", "sur", "aux", "vos", "votre", "faut", "savoir", "2026", "2025", "guide", "tout", "plus", "moins", "quel", "quelle", "quels", "quelles", "bien", "vrai"]);
export function topicTokens(s: string): Set<string> {
  const k = s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return new Set(k.split(" ").filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/s$/, "")));
}
/** Similarité de Jaccard entre deux sujets (0 à 1). */
export function topicSimilarity(a: string, b: string) {
  const A = topicTokens(a), B = topicTokens(b); if (!A.size || !B.size) return 0;
  let inter = 0; for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}
export const DUPLICATE_THRESHOLD = 0.5;
export const isDuplicateTopic = (candidate: string, existing: string[]) => existing.some(e => topicSimilarity(candidate, e) >= DUPLICATE_THRESHOLD);

/** Page pilier la plus proche d'un sujet libre (pour le lien obligatoire). */
export function pillarFor(topic: string): { pillar: string; pillarLabel: string } {
  let best = TOPIC_PLAN[0], score = -1;
  for (const t of TOPIC_PLAN) { const s = topicSimilarity(topic, t.topic + " " + t.keyword); if (s > score) { score = s; best = t; } }
  return { pillar: best.pillar, pillarLabel: best.pillarLabel };
}
