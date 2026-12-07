/** Espace RH : constantes partagées (client et serveur). Aucune donnée personnelle ici. */

export const RH_MAX_BYTES = 10 * 1024 * 1024;
export const RH_EXT = ["jpg", "jpeg", "png", "webp", "heic", "heif", "pdf"];
export const RH_MIME = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;

export const RH_DOCS = [
  { id: "identite_recto", label: "Pièce d'identité : recto", hint: "Carte d'identité ou passeport (page avec la photo). Photo nette ou PDF.", required: true },
  { id: "identite_verso", label: "Pièce d'identité : verso", hint: "Le dos de la carte. Pour un passeport, la page de signature.", required: true },
  { id: "domicile", label: "Justificatif de domicile", hint: "Facture, certificat de résidence… de moins de 3 mois.", required: true },
  { id: "paiement", label: "RIB / coordonnées de paiement", hint: "RIB bancaire, ou justificatif du compte Wise / Payoneer… à votre nom (le compte qui recevra vos paiements).", required: true },
  { id: "auto_entrepreneur", label: "Carte d'auto-entrepreneur / NIF (facultatif, plus tard)", hint: "Carte d'auto-entrepreneur, attestation NIF ou affiliation CASNOS, dès que vous l'avez. Pas obligatoire pour commencer.", required: false },
  { id: "autre", label: "Autre document", hint: "Diplôme, CV, attestation… (facultatif).", required: false },
] as const;
export type RhDocKind = (typeof RH_DOCS)[number]["id"];
export const RH_DOC_IDS = RH_DOCS.map(d => d.id) as string[];
export const RH_REQUIRED_DOCS = RH_DOCS.filter(d => d.required).map(d => d.id) as string[];

export const PAY_MODES: Record<string, string> = { virement: "Virement bancaire", wise: "Wise", payoneer: "Payoneer", autre: "Autre" };

export type RhProfile = {
  nom: string; prenom: string; date_naissance: string; lieu_naissance: string; adresse: string;
  telephone: string; email: string; nif: string; paiement_mode: string; paiement_identifiant: string;
};
export const EMPTY_PROFILE: RhProfile = { nom: "", prenom: "", date_naissance: "", lieu_naissance: "", adresse: "", telephone: "", email: "", nif: "", paiement_mode: "", paiement_identifiant: "" };

export const PROFILE_FIELDS: [keyof RhProfile, string][] = [
  ["nom", "Nom"], ["prenom", "Prénom"], ["date_naissance", "Date de naissance"], ["lieu_naissance", "Lieu de naissance"],
  ["adresse", "Adresse complète"], ["telephone", "Téléphone"], ["email", "E-mail"], ["nif", "NIF / n° d'auto-entrepreneur (facultatif)"],
  ["paiement_mode", "Moyen de paiement"], ["paiement_identifiant", "Identifiant de paiement (IBAN, RIB, e-mail Wise…)"],
];
export const OPTIONAL_FIELDS: (keyof RhProfile)[] = ["nif"];
export const missingProfile = (p: Partial<RhProfile> | null) => PROFILE_FIELDS.filter(([k]) => !OPTIONAL_FIELDS.includes(k) && !String(p?.[k] ?? "").trim()).map(([, l]) => l);

const frDate = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : iso;
export const TODO = "[à compléter]";
/** Remplace les champs {{...}} du contrat par les informations du profil RH. */
export function fillContract(body: string, p: Partial<RhProfile> | null) {
  const v = (s?: string) => (s || "").trim() || TODO;
  const map: Record<string, string> = {
    NOM_COMPLET: [p?.prenom, p?.nom].map(x => (x || "").trim()).filter(Boolean).join(" ") || TODO,
    DATE_NAISSANCE: p?.date_naissance ? frDate(p.date_naissance) : TODO,
    LIEU_NAISSANCE: v(p?.lieu_naissance), ADRESSE: v(p?.adresse?.replace(/\s*\n\s*/g, ", ")), NIF: (p?.nif || "").trim() || "en cours d'obtention",
    TELEPHONE: v(p?.telephone), EMAIL: v(p?.email),
    MOYEN_PAIEMENT: p?.paiement_mode ? PAY_MODES[p.paiement_mode] || p.paiement_mode : TODO,
  };
  return body.replace(/\{\{([A-Z_]+)\}\}/g, (m, k: string) => map[k] ?? m);
}
/** Ligne qui marque un projet : la publication est refusée tant qu'elle est dans le texte. */
export const DRAFT_MARKER = "PROJET À RELIRE PAR LE FONDATEUR";
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
