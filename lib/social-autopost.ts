/** Publication automatique Facebook / Instagram (jusqu'à 3 par jour et par réseau : ~8 h 30, ~12 h 30, ~18 h 30) à partir de VRAIS médias :
 * photos et vidéos de la bibliothèque réseaux sociaux (social_media_assets, envoyées depuis /social-upload ou /studio)
 * et vidéos de la Fabrique que le fondateur a validées (« Publiée sur TikTok »).
 *
 * - Vidéos montées par la Fabrique et choisies pour TikTok (« À publier sur TikTok ») : elles viennent des rushes de la bibliothèque vidéo.
 * - Rotation des types de contenu (livraison client, témoignage, question fréquente, prix / stock, comparaison, coulisses, idées reçues / débat,
 *   liberté au quotidien, avant / après, réponses aux commentaires) : un même sujet n'est pas repris sur un réseau pendant 2 jours,
 *   une même famille d'accroche pendant les 6 dernières publications, un même thème d'accroche (prix, acompte, recharge…) pendant les 3 dernières.
 * - Jamais le même média ni la même accroche sur un réseau pendant 14 jours (historique : social_content_queue), y compris
 *   une même vidéo envoyée deux fois (même nom de fichier de la galerie). Pas assez de médias neufs : on publie moins, jamais une répétition.
 * - Rushes bruts du fondateur (bibliothèque vidéo, video_library) publiés TELS QUELS, son d'origine : ceux jamais publiés sur le réseau
 *   passent en premier (RAW_PER_DAY par jour tant qu'il en reste au moins RAW_PLENTY, puis 1 par jour jusqu'au dernier), les vidéos de la
 *   Fabrique comblent le reste. Jamais un rush avec un client sans accord, une info personnelle, un conteneur ou une parole non conforme.
 * - Les vidéos réelles les plus récentes passent en premier.
 * - Légende écrite par l'IA avec contraintes de variété, contrôlée (chiffres, concurrents, type de batterie, citations),
 *   sinon modèle de secours. Serveur uniquement. */
import "server-only";
import OpenAI from "openai";
import { crmDatabase } from "./crm-agent";
import { audioOk, checkText, listDays, listProposals, parisDay, rawIgSafe, rawPostable, rawScore, rawSpeech, videoApproved, type Proposal } from "./fabrique";
import { TEMPLATES } from "./fabrique-templates";
import { AVAILABILITY, VEHICLES } from "./neodrive-pricing";
import { BUCKET } from "./studio-video";
import { listItems, type LibItem } from "./video-library";
import { DEBATE_QUOTE, HOOK_FAMILIES, PRICE_FIGURES, PRICE_FROM, publicCheck, themesOf } from "./social-rules";
import { insightsPrompt, socialInsights, type Insights } from "./social-metrics";

type Db = ReturnType<typeof crmDatabase>;
export type Platform = "facebook" | "instagram";
export type PillarId = "livraison" | "temoignage" | "faq" | "prix_stock" | "comparaison" | "coulisses" | "debat" | "lifestyle" | "avant_apres" | "reponse_commentaire";
type Kind = "image" | "video";

export const NO_REPEAT_DAYS = 14;
/** Média dont la publication a échoué : mis de côté ce nombre de jours sur ce réseau. */
const FAILED_DAYS = 3;
/** Un même sujet n'est pas repris sur un réseau pendant ce nombre de jours (sauf s'il ne reste aucun autre sujet avec un média neuf). */
export const PILLAR_GAP_DAYS = 2;
/** Publications automatiques par jour et par réseau, et écart minimal entre deux (évite un doublon si la tâche repasse). */
export const PER_DAY = 6;
const MIN_GAP_MS = 100 * 60000; // créneaux 8 h 30, 10 h 30, 12 h 30, 14 h 30, 16 h 30, 19 h 30 (Paris, hiver) : 1 h 40 au moins entre deux
const SITE = "https://www.easydrive-auto.fr";

export type Media = {
  key: string;
  /** Identité du contenu : le nom de fichier de la galerie (1000160849.mp4) pour une vidéo envoyée plusieurs fois, sinon la clé. */
  approved?: boolean; sig: string; source: "bibliotheque" | "fabrique" | "brut"; assetId: string | null; url: string; kind: Kind; created_at: string;
  title: string; evidence: string; text: string; angle: string | null; timesUsed: number;
  /** Légendes relues par le fondateur dans la Fabrique (prioritaires si elles passent les contrôles). */
  prewritten?: Partial<Record<Platform, string>>;
  /** Classement des vidéos de la Fabrique (rang TikTok, publiée, accroche « débat ») : départage les médias aussi récents. */
  rank?: number;
  /** Vidéo de « Les vidéos du jour » d'aujourd'hui : publiée en priorité sur Facebook / Instagram. */
  daily?: boolean;
  /** Publiable sur Instagram (rush brut : 1920 px et 25 Mb/s au plus). */
  igSafe?: boolean;
  /** Autres identités du même contenu (clé et URL de sa copie dans la bibliothèque réseaux sociaux) : son historique compte aussi. */
  aliases?: string[];
  /** Noms de fichier des doublons du même rush (même parole), écartés au profit de celui-ci. */
  altSigs?: string[];
};

type Pillar = {
  id: PillarId; label: string; prefer: Kind | null;
  /** Le média doit correspondre (null : n'importe quelle vraie photo / vidéo de la voiture). */
  match: RegExp | null; angles: string[]; bank: string[]; path: string; brief: string;
  fallback: { hook: string; body: string }[];
};

function facts() {
  return [
    `NeoDrive (MK HOLDING, Muret près de Toulouse) : voitures sans permis neuves, 100 % électriques, 2 places, 45 km/h, dès 14 ans avec le permis AM. Vente directe usine : en direct de l'usine, sans intermédiaire, sans concession (NeoDrive n'est pas le fabricant : jamais « notre usine », « nous fabriquons » ; jamais « arrivage », « conteneur », « on reçoit les voitures »).`,
    `Prix : toujours écrit « ${PRICE_FROM} » (prix de départ TTC), aucun autre montant. La Confort est ${AVAILABILITY.confort.short.toLowerCase()}.`,
    `Confort : caméra de recul, chauffage, Bluetooth, alarme.`,
    `Livraison à domicile partout en France. 0 € d'acompte : on paie à la livraison. Garantie 2 ans.`,
    `Recharge sur une prise 220 V classique (environ 6 heures). Autonomie jusqu'à 70 km avec la Confort, selon conditions.`,
  ].join("\n");
}

const pillars = (): Pillar[] => [
  {
    id: "livraison", label: "Livraison client", prefer: "video", path: "/livraison",
    match: /livr|remise|cl[eé]s|chez (le|la|un|une|nos) client|nouvelle propri|nouveau propri|client(e)? (re[cç]oit|d[eé]couvre)/i,
    angles: ["livraison"], bank: ["livraison"],
    brief: "Une vraie livraison chez un client : la voiture arrive chez lui, remise des clés, prise en main. Raconte ce que montre le média, sans inventer de prénom, de ville ni de réaction.",
    fallback: [
      { hook: "Encore une NeoDrive qui arrive à destination.", body: "Livraison à domicile partout en France, prise en main sur place, et le paiement se fait seulement à la livraison." },
      { hook: "Le jour J, c'est nous qui venons à vous.", body: "Pas besoin de traverser la France : la voiture est livrée chez vous, on vous montre la recharge et les commandes, et vous payez à ce moment-là." },
    ],
  },
  {
    id: "temoignage", label: "Témoignage client", prefer: "video", path: "/temoignage",
    match: /t[eé]moign|avis client|interview|raconte|son avis|leur avis|satisfait|contente?\b/i,
    angles: ["temoignage"], bank: ["temoignage", "témoignage"],
    brief: "Un client (qui a donné son accord) parle de son achat. Ne cite JAMAIS de paroles qui ne figurent pas mot pour mot dans le contexte. Pas d'avis inventé, pas de note, pas de nombre de clients.",
    fallback: [
      { hook: "Ce sont nos clients qui en parlent le mieux.", body: "Une vraie cliente, une vraie livraison : regardez la vidéo jusqu'au bout. Vous aussi, réservez sans acompte et payez à la livraison." },
      { hook: "Pas un acteur, pas une pub : une cliente NeoDrive.", body: "On préfère vous montrer de vraies livraisons plutôt que de longs discours. Garantie 2 ans, livraison partout en France." },
    ],
  },
  {
    id: "faq", label: "Question fréquente", prefer: null, path: "/faq",
    match: null, angles: ["faq", "permis_am", "electrique", "face_voiture", "remix"], bank: ["faq", "objection/réponse", "permis_am", "electrique"],
    brief: "Réponds à UNE question fréquente de futurs clients, au choix parmi : permis AM dès 14 ans, qui peut conduire sans permis, recharge sur prise 220 V, autonomie, paiement à la livraison sans acompte, garantie 2 ans, carte grise, livraison partout en France. Pose la question puis réponds clairement avec les faits.",
    fallback: [
      { hook: "« Il faut une borne pour la recharger ? » Non.", body: "Une prise 220 V classique suffit, environ 6 heures, par exemple la nuit. Autonomie jusqu'à 70 km avec la Confort, selon conditions." },
      { hook: "Dès 14 ans ? Oui, avec le permis AM.", body: "La voiture sans permis est accessible dès 14 ans avec le permis AM. 2 places, 45 km/h, au sec et au chaud pour aller au lycée." },
      { hook: "Faut-il payer avant d'être livré ? Non.", body: "0 € d'acompte : vous réservez, on livre chez vous, vous voyez la voiture et vous payez à la livraison." },
    ],
  },
  {
    id: "prix_stock", label: "Prix et stock", prefer: null, path: "/produit",
    match: null, angles: ["prix_velo", "prix_total", "comparaison_prix"], bank: ["prix", "choc/prix"],
    brief: `Message prix et disponibilité : voiture sans permis neuve ${PRICE_FROM} TTC (écris le prix exactement ainsi), la Confort est en stock et livrée en 1 à 4 semaines, 0 € d'acompte, paiement à la livraison. Direct et concret.`,
    fallback: [
      { hook: `Une voiture sans permis neuve, ${PRICE_FROM}.`, body: "100 % électrique, livrée chez vous partout en France. La Confort est en stock : caméra de recul, chauffage, Bluetooth, alarme. 0 € d'acompte, vous payez à la livraison." },
      { hook: `Neuve, électrique, ${PRICE_FROM}. Et en stock.`, body: "Garantie 2 ans, livraison à domicile partout en France, paiement seulement à la livraison." },
    ],
  },
  {
    id: "comparaison", label: "Comparaison", prefer: null, path: "/comparatif",
    match: null, angles: ["pourquoi_prix", "concession", "prix_total", "comparaison_prix"], bank: ["concession", "comparatif", "data"],
    brief: `Comparaison honnête : vente directe, pas de concession ni d'intermédiaire, livrée chez vous, ${PRICE_FROM}. Ne chiffre pas les prix des autres vendeurs, ne nomme aucune marque concurrente, ne dénigre personne, ne dis pas « la moins chère de France ».`,
    fallback: [
      { hook: "Pas de concession, pas d'intermédiaire.", body: `Nous vendons en direct et livrons chez vous : voiture sans permis neuve ${PRICE_FROM}, garantie 2 ans.` },
      { hook: "Pourquoi acheter en direct change tout ?", body: `Sans réseau de concessions, pas de marge en plus à payer : ${PRICE_FROM}, livrée chez vous partout en France, payée à la livraison.` },
    ],
  },
  {
    id: "coulisses", label: "Coulisses", prefer: "video", path: "/videos",
    match: /d[eé]charg|d[eé]pot|conteneur|container|camion|remorque|arrivage|sangle|quai|chargement|pr[eé]paration|atelier|entrep[oô]t|coulisse|transport/i,
    angles: ["coulisses"], bank: ["coulisses", "coulisses import Chine"],
    brief: "Les coulisses : préparation, contrôle, chargement sur la remorque, route jusqu'au client. Montre que c'est une vraie entreprise, en vente directe usine (en direct de l'usine, sans intermédiaire). Décris seulement ce que le contexte indique (n'écris jamais « entrepôt », « arrivage », « conteneur », « déchargement » ni « on reçoit les voitures »).",
    fallback: [
      { hook: "Les coulisses avant qu'une NeoDrive arrive chez vous.", body: "En direct de l'usine, sans intermédiaire : préparation, contrôle, transport. Chaque voiture passe entre nos mains avant d'être livrée." },
      { hook: "Ce que vous ne voyez pas sur le site.", body: "Avant la livraison, il y a la préparation et le contrôle de chaque voiture. Une vraie équipe, de vraies voitures, en vente directe depuis Muret près de Toulouse." },
    ],
  },
  {
    id: "debat", label: "Idées reçues / débat", prefer: "video", path: "/faq",
    match: null, angles: ["idees_recues", "concession"], bank: ["objection/réponse", "faq"],
    brief: "Une idée reçue sur les voitures sans permis, renversée avec des faits vrais (ex. « c'est un jouet », « c'est hors de prix », « il faut une borne », « c'est pour ceux qui ont perdu le permis »). Ton qui fait réagir mais jamais insultant, ni envers les clients, ni envers d'autres vendeurs. Termine par une question qui invite à commenter (ex. « Vous en pensez quoi ? »).",
    fallback: [
      { hook: "« Ils disent que c'est un jouet. » Vraiment ?", body: "2 places, 45 km/h, chauffage, caméra de recul, Bluetooth et garantie 2 ans sur la Confort. Un jouet, ça ? Vous en pensez quoi ?" },
      { hook: "Tout le monde pense qu'il faut une borne. Faux.", body: "Une prise 220 V classique suffit, environ 6 heures, par exemple la nuit. Et vous, vous pensiez quoi avant de le savoir ?" },
      { hook: "Unpopular opinion : à 14 ans, c'est une vraie liberté.", body: "Avec le permis AM, dès 14 ans : 2 places, 45 km/h, au sec et au chaud pour aller au lycée. Liberté ou mauvaise idée ? Dites-le en commentaire." },
    ],
  },
  {
    id: "lifestyle", label: "Liberté au quotidien", prefer: null, path: "/produit",
    match: null, angles: ["lifestyle", "permis_am", "societe"], bank: ["permis_am", "electrique"],
    brief: "La liberté que donne une voiture sans permis, au choix : un ado (dès 14 ans avec le permis AM) qui va au lycée sans dépendre de personne, un senior qui garde son autonomie pour ses courses et ses rendez-vous, la vie à la campagne là où il n'y a pas de bus. Parle à la personne concernée ou à sa famille. N'invente ni client, ni prénom, ni histoire vécue.",
    fallback: [
      { hook: "À la campagne, sans bus, comment on fait ?", body: "Une voiture sans permis électrique : 2 places, 45 km/h, au chaud, rechargée sur une prise 220 V. Pour les courses, le travail, les rendez-vous." },
      { hook: "Garder son autonomie, à tout âge.", body: "Pas besoin du permis B : la voiture sans permis permet de continuer à se déplacer seul, au sec et au chaud. Livrée chez vous, payée à la livraison." },
    ],
  },
  {
    id: "avant_apres", label: "Avant / après", prefer: "video", path: "/livraison",
    match: /livr|d[eé]charg|conteneur|container|remorque|arrivage|emball|carton|pr[eé]paration|remise|cl[eé]s/i,
    angles: ["avant_apres", "livraison", "coulisses"], bank: ["livraison", "coulisses"],
    brief: "Format avant / après, seulement à partir de ce que montre le média : par exemple la voiture en préparation ou sur la remorque, puis prête à rouler ou livrée. N'invente aucune étape qui n'est pas dans le contexte (jamais « arrivage », « conteneur », « déchargement »).",
    fallback: [
      { hook: "Avant : sur la remorque. Après : prête à rouler.", body: "Entre les deux : préparation, contrôle, puis livraison chez vous partout en France. En direct de l'usine, sans intermédiaire." },
      { hook: "Avant / après : le chemin d'une NeoDrive.", body: "En direct de l'usine, préparée puis livrée à domicile : vous ne payez qu'au moment où la voiture est chez vous." },
    ],
  },
  {
    id: "reponse_commentaire", label: "Réponse aux commentaires", prefer: null, path: "/faq",
    match: null, angles: ["reponse_commentaire", "faq", "electrique"], bank: ["faq", "objection/réponse"],
    brief: "Réponds à une question qu'on lit souvent sous nos vidéos (ça roule à combien ? il faut une borne ? dès quel âge ? on paie quand ? c'est garanti ?). Présente-la comme une question fréquente en commentaire, sans pseudo et sans prétendre citer un commentaire précis. Réponse claire avec les faits, puis invite à poser sa question en commentaire.",
    fallback: [
      { hook: "On nous demande souvent : ça roule à combien ?", body: "45 km/h maximum, c'est la règle des voitures sans permis. Parfait pour la ville, les routes de campagne et les trajets du quotidien. Une autre question ? Posez-la en commentaire." },
      { hook: "On nous demande souvent : on paie quand ?", body: "À la livraison. 0 € d'acompte : vous réservez, on livre chez vous, vous voyez la voiture, puis vous payez. D'autres questions ? En commentaire." },
    ],
  },
];
export const PILLAR_IDS = pillars().map(p => p.id);

/** Familles d'accroche (le numéro est gardé dans media_brief : auto|sujet|famille|média). Les 6 premières sont les anciens styles. */
const STYLE_IDS = ["question", "fait", "liste", "fondateur", "fait", "histoire", "idee_recue", "unpopular", "contradiction", "jouet", "question_debat", "reponse_commentaire", "avant_apres"];
const STYLES = STYLE_IDS.map(id => HOOK_FAMILIES.find(f => f.id === id)!.how);
const DEBATE_STYLES = new Set(STYLE_IDS.map((id, i) => HOOK_FAMILIES.find(f => f.id === id)!.debate ? i : -1).filter(i => i >= 0));
/** Familles naturelles par sujet (les autres restent possibles). */
const PILLAR_STYLES: Partial<Record<PillarId, string[]>> = {
  debat: ["idee_recue", "unpopular", "contradiction", "jouet", "question_debat"],
  reponse_commentaire: ["reponse_commentaire", "question"],
  avant_apres: ["avant_apres", "histoire"],
  lifestyle: ["question_debat", "histoire", "question", "unpopular"],
  prix_stock: ["contradiction", "idee_recue", "fait", "question"],
  comparaison: ["idee_recue", "question_debat", "liste", "question"],
  faq: ["question", "reponse_commentaire", "idee_recue", "liste"],
};

const HASHTAGS: Record<PillarId, string[]> = {
  livraison: ["#Livraison", "#LivraisonADomicile", "#NouvelleVoiture", "#VoitureNeuve"],
  temoignage: ["#AvisClient", "#Temoignage", "#ClientContent", "#VraiClient"],
  faq: ["#PermisAM", "#Conseils", "#VoitureElectrique", "#Questions"],
  prix_stock: ["#EnStock", "#PrixDirect", "#VoitureNeuve", "#BonPlan"],
  comparaison: ["#VenteDirecte", "#Comparatif", "#PrixDirect", "#SansIntermediaire"],
  coulisses: ["#Coulisses", "#VenteDirecte", "#SansIntermediaire", "#Toulouse"],
  debat: ["#IdeesRecues", "#Debat", "#VraiOuFaux", "#VoitureElectrique"],
  lifestyle: ["#Liberte", "#PermisAM", "#Autonomie", "#Campagne"],
  avant_apres: ["#AvantApres", "#Livraison", "#Coulisses", "#VoitureNeuve"],
  reponse_commentaire: ["#VosQuestions", "#Questions", "#Conseils", "#PermisAM"],
};

// ───────────── contrôle des textes ─────────────
const COMPETITORS = /\b(aixam|ligier|microcar|chatenet|bellier|jdm|casalini|citro[eë]n|topolino|fiat|twizy|mobilize|opel|rocks-e|renault|dacia|tesla|silence\s*s0[14])\b/i;
const BATTERY = /lithium|li-?ion|lifepo|plomb|\bagm\b|\bgel\b|\bkwh\b/i;
const ALLOWED = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 14, 15, 45, 50, 70, 80, 100, 150, 220, 350, 10000, ...PRICE_FIGURES,
  VEHICLES.essentielle.price, VEHICLES.confort.price, VEHICLES.confortPlus.price, new Date().getFullYear()]);
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const words = (s: string) => new Set(norm(s).split(" ").filter(w => w.length > 3));
function jaccard(a: string, b: string) {
  const A = words(a), B = words(b); if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n);
}
const firstLine = (s: string) => s.split("\n").map(x => x.trim()).find(Boolean) || "";

export function checkCaption(text: string, evidence: string, recent: string[], recentThemes: string[] = []) {
  const pub = publicCheck(text); if (pub) return pub;
  const nums = (text.match(/\d[\d\s  .]*\d|\d/g) || []).map(x => Number(x.replace(/[\s  .]/g, ""))).filter(Number.isFinite);
  const bad = nums.filter(n => !ALLOWED.has(n));
  if (bad.length) return `chiffre non vérifié : ${bad.slice(0, 3).join(", ")}`;
  const c = COMPETITORS.exec(text); if (c) return `concurrent cité : ${c[0]}`;
  if (BATTERY.test(text)) return "type de batterie mentionné";
  if (/\ble moins cher|\bles moins chers|moins chere? de france/i.test(norm(text))) return "« le moins cher » non vérifiable";
  const ev = norm(evidence);
  for (const q of text.match(/«([^»]{6,})»|"([^"]{6,})"/g) || []) {
    const inner = norm(q.replace(/[«»"]/g, ""));
    if (inner && !ev.includes(inner) && !/^(il faut|faut il|est ce|on paie|je peux|peut on|combien|ca roule)/.test(inner) && !DEBATE_QUOTE.test(inner)) return "citation absente du contexte";
  }
  const head = firstLine(text);
  // Même idée d'accroche que les dernières publications (prix, acompte, recharge, comparaison…) : refusée.
  const same = themesOf(head).filter(t => recentThemes.includes(t));
  if (same.length) return `accroche sur le même thème que les dernières publications (${same.join(", ")})`;
  for (const r of recent) {
    if (jaccard(head, firstLine(r)) > 0.5) return "accroche trop proche d'une publication récente";
    if (jaccard(text, r) > 0.45) return "légende trop proche d'une publication récente";
  }
  return null;
}

// ───────────── médias ─────────────
const isVideo = (type: string, url: string) => /video|reel/i.test(type || "") || /\.(mp4|mov|m4v)(\?|$)/i.test(url || "");
const clean = (v: unknown, n = 400) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** Nom de fichier d'origine (galerie du téléphone), sans le préfixe uuid ajouté à l'envoi : même vidéo = même nom. */
const galleryName = (n: string) => n.trim().toLowerCase().split("/").pop()!.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/, "");
const fileSig = (name: string | null | undefined, fallback: string) => {
  const g = galleryName(name || "");
  return /^(?!(video|image|img|photo|movie)\.)[\w.-]{6,}\.(mp4|mov|m4v|jpe?g|png|heic)$/i.test(g) ? `file:${g}` : fallback;
};

type AssetRow = { id: string; storage_path: string; public_url: string; media_type: string; title: string | null; context: string | null; ai_summary: string | null; ai_tags: string[] | null; times_used: number | null; created_at: string };

async function libraryMedia(db: Db): Promise<Media[]> {
  const { data } = await db.from("social_media_assets")
    .select("id,storage_path,public_url,media_type,title,context,ai_summary,ai_tags,times_used,created_at")
    .eq("status", "ready").order("created_at", { ascending: false }).limit(1000);
  return ((data || []) as AssetRow[])
    // Jamais d'affiche ni de visuel générés : seulement les photos et vidéos réelles envoyées par l'équipe.
    .filter(a => a.public_url && !/^generated\//.test(a.storage_path || "") && (isVideo(a.media_type, a.public_url) || /\.(jpe?g|png)(\?|$)/i.test(a.public_url)))
    .map(a => {
      const evidence = [a.context && `Note de l'équipe : ${clean(a.context)}`, a.ai_summary && `Analyse du média : ${clean(a.ai_summary)}`,
        a.ai_tags?.length && `Tags : ${a.ai_tags.slice(0, 8).join(", ")}`, a.title && `Nom du fichier : ${clean(a.title, 120)}`].filter(Boolean).join("\n");
      return {
        key: `asset:${a.id}`, sig: fileSig(a.title || a.storage_path, `asset:${a.id}`), source: "bibliotheque" as const, assetId: a.id, url: a.public_url, kind: isVideo(a.media_type, a.public_url) ? "video" as const : "image" as const,
        created_at: a.created_at, title: clean(a.title, 120), evidence, text: `${a.context || ""} ${a.title || ""} ${a.ai_summary || ""} ${(a.ai_tags || []).join(" ")}`, angle: null, timesUsed: Number(a.times_used || 0),
      };
    });
}

/** Rushes bruts du fondateur (video_library) publiables tels quels (rawPostable) : vidéo d'origine, son compris, sans montage.
 * Renvoie aussi les noms (sig) des rushes à ne JAMAIS publier (client sans accord, info personnelle…) : leur copie éventuelle dans
 * la bibliothèque réseaux sociaux est écartée elle aussi. */
async function rawMedia(db: Db): Promise<{ media: Media[]; blocked: Set<string> }> {
  let items: LibItem[] = [];
  try { items = await listItems(db, { status: ["analysed"], limit: 1000 }); } catch { return { media: [], blocked: new Set() }; }
  const blocked = new Set<string>(); const ok: LibItem[] = [];
  for (const it of items) {
    const why = rawPostable(it);
    // Format, durée ou parole : la copie de la bibliothèque réseaux sociaux reste soumise à ses propres règles ; client ou info perso : jamais.
    if (why && /client|personnelle|conteneur/.test(why)) blocked.add(fileSig(it.name, `raw:${it.id}`));
    else if (!why) ok.push(it);
  }
  // Même rush exporté deux fois sous deux noms (VID_… et 2026-12-01-…) : même parole = même vidéo, une seule fiche gardée (la meilleure, puis la plus ancienne).
  ok.sort((a, b) => rawScore(b) - rawScore(a) || a.created_at.localeCompare(b.created_at));
  const bySpeech = new Map<string, LibItem>(); const alt = new Map<string, string[]>();
  for (const it of [...ok]) {
    const w = norm(rawSpeech(it)).split(" ").filter(Boolean);
    if (w.length < 12) continue;
    const k = w.slice(0, 25).join(" "); const first = bySpeech.get(k);
    if (!first) { bySpeech.set(k, it); continue; }
    alt.set(first.id, [...(alt.get(first.id) || []), fileSig(it.name, `raw:${it.id}`)]);
    ok.splice(ok.indexOf(it), 1);
  }
  if (!ok.length) return { media: [], blocked };
  const { data: signed } = await db.storage.from(BUCKET).createSignedUrls(ok.map(it => it.path), 6 * 3600);
  const urls = new Map((signed || []).map(s => [s.path, s.signedUrl]));
  const media = ok.flatMap(it => {
    const url = urls.get(it.path); if (!url) return [];
    const a = (it.analysis || {}) as { summary?: string; scenes?: string[]; topics?: string[]; founder_on_camera?: boolean };
    const said = rawSpeech(it);
    const evidence = [`Vidéo brute filmée par le fondateur, publiée telle quelle avec le son d'origine${a.founder_on_camera ? " (le fondateur parle face caméra)" : ""}.`,
      a.summary && `Ce qu'on voit : ${clean(a.summary, 500)}`, said && `Ce qui est dit dans la vidéo : ${clean(said, 700)}`,
      a.topics?.length && `Sujets : ${a.topics.slice(0, 8).join(", ")}`].filter(Boolean).join("\n");
    return [{ key: `raw:${it.id}`, sig: fileSig(it.name, `raw:${it.id}`), source: "brut" as const, assetId: null, url, kind: "video" as const, created_at: it.created_at,
      title: clean(it.name, 120), evidence, text: `${it.name} ${a.summary || ""} ${(a.scenes || []).join(" ")} ${(it.tags || []).join(" ")} ${(a.topics || []).join(" ")} ${said}`,
      angle: null, timesUsed: 0, rank: rawScore(it), igSafe: rawIgSafe(it), altSigs: alt.get(it.id), approved: videoApproved(it) }];
  });
  return { media, blocked };
}

/** Toutes les vidéos fabriquées par le Studio (Fabrique), hors financement (mention légale du crédit), qui passent les contrôles :
 * mots interdits et prix (publicCheck, dont le vocabulaire « arrivage / on reçoit les voitures »), chiffres et concurrents (checkText),
 * et son conforme (son d'origine coupé sous la voix off, rendu version 2). Classées par rang TikTok, publiées, accroches « débat ». */
async function fabriqueMedia(db: Db): Promise<Media[]> {
  const out: Proposal[] = [];
  try {
    const { data, error } = await db.from("video_proposals").select("*").eq("status", "rendered").not("render_path", "is", null).order("created_at", { ascending: false }).limit(300);
    if (!error) out.push(...((data || []) as Proposal[]));
    else for (const d of (await listDays(db)).slice(0, 21)) out.push(...(await listProposals(db, d)).filter(p => p.status === "rendered"));
  } catch { return []; }
  // Pas de vidéo de plus de 21 jours choisie automatiquement (prix, disponibilités) ; mêmes règles de texte que les légendes.
  const old = Date.now() - 21 * 86400000;
  const ok = out.filter(p => p.render_path && p.angle !== "financement" && !/€\s*\/\s*mois|par mois|mensualit/i.test(`${p.script} ${p.caption} ${p.hook}`)
    && (p.published || new Date(p.created_at).getTime() >= old) && !publicCheck(`${p.hook}\n${p.script}\n${p.caption}`) && !checkText(p.hook, p.script, p.caption) && audioOk(p));
  if (!ok.length) return [];
  const { data: signed } = await db.storage.from(BUCKET).createSignedUrls(ok.map(p => p.render_path as string), 6 * 3600);
  const urls = new Map((signed || []).map(s => [s.path, s.signedUrl]));
  return ok.flatMap(p => {
    const url = urls.get(p.render_path as string); if (!url) return [];
    const evidence = [`Vidéo montée à partir de nos rushes réels${p.published ? ", validée par le fondateur" : ""}.`, `Accroche à l'écran : ${clean(p.hook, 160)}`, `Texte de la vidéo : ${clean(p.script, 700)}`].join("\n");
    return [{ key: `fabrique:${p.id}`, sig: `fabrique:${p.id}`, source: "fabrique" as const, assetId: null, url, kind: "video" as const, created_at: p.created_at, title: clean(p.title, 120), evidence, text: `${p.title} ${p.hook} ${p.script}`, angle: p.angle, timesUsed: 0, prewritten: { facebook: p.captions?.facebook, instagram: p.captions?.instagram },
      daily: p.daily_date === parisDay(), rank: (p.daily_date === parisDay() ? 20 - (p.daily_rank || 5) : 0) + (p.tiktok_pick ? 10 - Math.min(9, p.tiktok_rank || 5) : 0) + (p.published ? 4 : 0) + (HOOK_FAMILIES.find(f => f.id === p.hook_family)?.debate ? 1 : 0) }];
  });
}

const matches = (p: Pillar, m: Media) => m.angle ? p.angles.includes(m.angle) : !!p.match && p.match.test(m.text);
const specific = (m: Media) => pillars().some(p => p.match && matches(p, m));

// ───────────── historique ─────────────
type HistRow = { media_url: string | null; media_brief: string | null; hook: string | null; caption: string | null; updated_at: string; publish_at?: string | null; created_at?: string | null };
/** Heure réelle de publication : publish_at (puis created_at). Jamais updated_at, que la mesure des scores Meta (chaque nuit) remet à jour. */
const postedAt = (r: HistRow) => new Date(r.publish_at || r.created_at || r.updated_at).getTime();
export type History = {
  rows: HistRow[]; usedKeys: Set<string>; usedUrls: Set<string>; usedSigs: Set<string>; recentTexts: string[]; pillarsOrder: PillarId[]; lastTags: string; today: number; lastAt: number;
  /** 20 dernières accroches publiées sur le réseau (injectées dans la consigne « à ne pas reprendre »). */
  recentHooks: string[];
  /** Sujets publiés ces PILLAR_GAP_DAYS derniers jours, familles d'accroche des 6 dernières publications, thèmes des 3 dernières accroches. */
  recentPillars: Set<PillarId>; recentStyles: number[]; recentThemes: string[];
  /** Ce qui marche (scores relevés sur Meta) : sujets et familles forts remontés, faibles descendus. */
  perf?: Insights;
  /** Vidéos du Studio (Fabrique) publiées aujourd'hui sur ce réseau. */
  studioToday: number;
  /** Rushes bruts publiés aujourd'hui sur ce réseau. */
  rawToday?: number;
  /** Tout ce qui a déjà été publié sur ce réseau, depuis toujours (clés de média et URL) : rushes jamais publiés en premier. */
  everKeys?: Set<string>; everUrls?: Set<string>;
};

export function parseBrief(b: string | null) {
  const m = /^auto\|([a-z_]+)\|(\d+)\|(.+)$/.exec(b || "");
  if (m) return { pillar: m[1] as PillarId, style: Number(m[2]), key: m[3] };
  const old = /^(?:fresh-library|real-upload):(.+)$/.exec(b || "");
  return old ? { pillar: null, style: null, key: `asset:${old[1]}` } : null;
}

export async function loadHistory(db: Db, platform: Platform, now = new Date()): Promise<History> {
  const since = new Date(now.getTime() - 30 * 86400000).toISOString();
  // Historique daté par publish_at : la tâche de mesure (scores Meta, 3 h 20) touche updated_at de toutes les publications,
  // ce qui faisait croire à « 40 publications aujourd'hui » et bloquait toute publication de la journée.
  const { data } = await db.from("social_content_queue").select("media_url,media_brief,hook,caption,updated_at,publish_at,created_at")
    .eq("platform", platform).in("status", ["published", "publishing"]).gte("publish_at", since).order("publish_at", { ascending: false }).limit(120);
  const rows = ((data || []) as HistRow[]).sort((a, b) => postedAt(b) - postedAt(a));
  const cutoff = now.getTime() - NO_REPEAT_DAYS * 86400000;
  const recent = rows.filter(r => postedAt(r) >= cutoff);
  const usedKeys = new Set(recent.map(r => parseBrief(r.media_brief)?.key).filter((x): x is string => !!x));
  // Échec de publication ces FAILED_DAYS derniers jours (format refusé par Meta…) : média mis de côté, pour ne pas bloquer chaque créneau.
  const { data: failed } = await db.from("social_content_queue").select("media_brief").eq("platform", platform).eq("status", "failed")
    .like("media_brief", "auto|%").gte("publish_at", new Date(now.getTime() - FAILED_DAYS * 86400000).toISOString()).limit(200);
  for (const r of (failed || []) as { media_brief: string | null }[]) { const k = parseBrief(r.media_brief)?.key; if (k) usedKeys.add(k); }
  const { data: ever } = await db.from("social_content_queue").select("media_url,media_brief").eq("platform", platform).in("status", ["published", "publishing"]).limit(5000);
  const everRows = (ever || []) as { media_url: string | null; media_brief: string | null }[];
  const usedUrls = new Set(recent.map(r => (r.media_url || "").split("?")[0]).filter(Boolean));
  const pillarsOrder = rows.map(r => parseBrief(r.media_brief)?.pillar).filter((x): x is PillarId => !!x);
  const today = parisDay(now);
  const gap = now.getTime() - PILLAR_GAP_DAYS * 86400000;
  const heads = rows.map(r => (r.hook || firstLine(r.caption || "")).trim()).filter(Boolean);
  return {
    rows, usedKeys, usedUrls, usedSigs: new Set<string>(), pillarsOrder, lastAt: rows[0] ? postedAt(rows[0]) : 0,
    recentHooks: heads.slice(0, 20),
    recentPillars: new Set(rows.filter(r => postedAt(r) >= gap).map(r => parseBrief(r.media_brief)?.pillar).filter((x): x is PillarId => !!x)),
    recentStyles: rows.slice(0, 6).map(r => parseBrief(r.media_brief)?.style).filter((x): x is number => typeof x === "number"),
    recentThemes: Array.from(new Set(heads.slice(0, 3).flatMap(themesOf))),
    recentTexts: recent.map(r => `${r.hook || ""}\n${r.caption || ""}`.trim()).filter(Boolean).slice(0, 30),
    lastTags: rows[0]?.caption?.match(/#\w+/g)?.join(" ") || "",
    today: rows.filter(r => parisDay(new Date(postedAt(r))) === today).length,
    studioToday: rows.filter(r => parisDay(new Date(postedAt(r))) === today && /^fabrique:/.test(r.media_url || "")).length,
    rawToday: rows.filter(r => parisDay(new Date(postedAt(r))) === today && /^raw:/.test(r.media_url || "")).length,
    everKeys: new Set(everRows.map(r => parseBrief(r.media_brief)?.key).filter((x): x is string => !!x)),
    everUrls: new Set(everRows.map(r => (r.media_url || "").split("?")[0]).filter(Boolean)),
  };
}

// ───────────── choix du sujet et du média ─────────────
export type Choice = { pillar: Pillar; media: Media; style: number };

/** Vidéos du Studio (Reels) par jour et par réseau, après les rushes bruts jamais publiés (voir choose) : elles comblent les jours sans rushes neufs. */
export const STUDIO_PER_DAY = 3;

/** Rushes bruts jamais publiés sur le réseau : jusqu'à RAW_PER_DAY par jour tant qu'il en reste au moins RAW_PLENTY, puis 1 par jour. */
export const RAW_PER_DAY = 5;
export const RAW_PLENTY = 20;

/** Rushes bruts jamais publiés sur ce réseau (ni eux, ni la même vidéo envoyée dans la bibliothèque réseaux sociaux). */
export function unpostedRaw(media: Media[], h: History) {
  const keys = h.everKeys || new Set<string>(), urls = h.everUrls || new Set<string>();
  const posted = new Set(media.filter(m => keys.has(m.key) || urls.has(m.url.split("?")[0]) || (m.aliases || []).some(a => keys.has(a) || urls.has(a))).map(m => m.sig));
  return media.filter(m => m.source === "brut" && !posted.has(m.sig) && !keys.has(m.key));
}

export function choose(media: Media[], h: History, platform: Platform): Choice | null {
  if (platform === "instagram") media = media.filter(m => m.igSafe !== false);
  // 1. Rushes bruts du fondateur jamais publiés sur ce réseau (les meilleurs d'abord).
  const raw = unpostedRaw(media, h);
  const rawTarget = raw.length >= RAW_PLENTY ? RAW_PER_DAY : raw.length ? 1 : 0;
  if ((h.rawToday ?? 0) < rawTarget) { const c = chooseFrom(raw, h, platform, true); if (c) return c; }
  // 2. Vidéos de la Fabrique (IA / remix) : elles comblent les jours sans rushes neufs.
  if ((h.studioToday ?? 0) < STUDIO_PER_DAY) {
    const studio = media.filter(m => m.source === "fabrique");
    if (studio.length) { const c = chooseFrom(studio, h, platform, true); if (c) return c; }
  }
  return chooseFrom(media, h, platform, false);
}

/** restricted : le lot est déjà choisi (rushes bruts ou vidéos du Studio) ; sur les sujets généraux, toute vidéo du lot convient. */
function chooseFrom(media: Media[], h: History, platform: Platform, restricted: boolean): Choice | null {
  const used = (m: Media) => h.usedKeys.has(m.key) || h.usedUrls.has(m.url.split("?")[0]) || (m.aliases || []).some(a => h.usedKeys.has(a) || h.usedUrls.has(a));
  // Même contenu (même vidéo envoyée deux fois) déjà publié : exclu aussi.
  for (const m of media) if (used(m)) h.usedSigs.add(m.sig);
  const seen = new Set<string>();
  const fresh = media.filter(m => !used(m) && !h.usedSigs.has(m.sig) && !seen.has(m.sig) && (seen.add(m.sig), true));
  if (!fresh.length) return null;
  // Sujet publié le moins récemment d'abord ; à égalité, ordre décalé selon le réseau pour que Facebook et Instagram diffèrent le même jour.
  const offset = platform === "instagram" ? 3 : 0;
  const since = (id: PillarId) => { const i = h.pillarsOrder.indexOf(id); return i < 0 ? 1e6 : i; };
  const all = pillars();
  const order = all.map((p, i) => ({ p, i: (i + offset) % all.length }))
    .filter(x => x.p.id !== "prix_stock" || AVAILABILITY.confort.inStock)
    .sort((a, b) => since(b.p.id) - since(a.p.id) || a.i - b.i).map(x => x.p);
  // Vraies vidéos récentes (moins de 10 jours) d'abord, puis les plus récentes, puis les moins utilisées.
  const recentVideo = (m: Media) => m.kind === "video" && Date.now() - new Date(m.created_at).getTime() < 10 * 86400000 ? 0 : 1;
  // Vidéos de la Fabrique du même jour : la mieux classée d'abord (rang TikTok, publiée, accroche « débat »).
  // Rushes bruts entre eux : le meilleur d'abord (intérêt visuel, fondateur face caméra, qualité), puis le plus ancien.
  const newest = (a: Media, b: Media) => (a.source === "brut" && b.source === "brut" ? (b.rank || 0) - (a.rank || 0) || a.created_at.localeCompare(b.created_at) : 0) || recentVideo(a) - recentVideo(b) || Number(!!b.daily) - Number(!!a.daily) || (a.daily && b.daily ? (b.rank || 0) - (a.rank || 0) : 0) || (a.source === "fabrique" && b.source === "fabrique" && a.created_at.slice(0, 10) === b.created_at.slice(0, 10) ? (b.rank || 0) - (a.rank || 0) : 0)
    || b.created_at.localeCompare(a.created_at) || a.timesUsed - b.timesUsed;
  const poolFor = (p: Pillar) => {
    // Vidéos du Studio en priorité : sur les sujets généraux, toute vidéo du Studio convient (la mieux classée d'abord).
    if (restricted) return fresh.filter(m => matches(p, m) || !p.match).sort((a, b) => (matches(p, b) ? 1 : 0) - (matches(p, a) ? 1 : 0) || newest(a, b));
    let pool = fresh.filter(m => matches(p, m));
    // Sujets généraux (question, prix, comparaison, débat…) : n'importe quelle vraie photo / vidéo, en gardant les livraisons et témoignages pour leur sujet.
    if (!p.match) pool = [...pool.sort(newest), ...fresh.filter(m => !m.angle && !specific(m)).sort(newest)];
    else pool.sort(newest);
    if (p.prefer) pool.sort((a, b) => (a.kind === p.prefer ? 0 : 1) - (b.kind === p.prefer ? 0 : 1));
    return pool;
  };
  const pickStyle = (p: Pillar) => {
    const natural = (PILLAR_STYLES[p.id] || []).map(id => STYLE_IDS.indexOf(id)).filter(i => i >= 0);
    // Familles d'accroche mesurées comme faibles (moins de 0,6 × la moyenne) écartées tant qu'il reste d'autres choix.
    const weak = (i: number) => (h.perf?.styles[String(i)] ?? 1) < 0.6;
    const free = (xs: number[]) => { const f = xs.filter(i => !h.recentStyles.includes(i)); return f.filter(i => !weak(i)).length ? f.filter(i => !weak(i)) : f; };
    // Une publication sur deux au moins en accroche « débat » quand la précédente ne l'était pas.
    const lastDebate = DEBATE_STYLES.has(h.recentStyles[0] ?? -1);
    const candidates = [free(natural), lastDebate ? [] : free([...DEBATE_STYLES]), free(STYLES.map((_, i) => i).filter(i => i !== 4)), natural].find(x => x.length) || [0];
    return candidates[Math.floor(Math.random() * candidates.length)];
  };
  // Pas le même sujet sur ce réseau pendant PILLAR_GAP_DAYS jours ; s'il ne reste rien, le sujet le moins récent.
  for (const strict of [true, false]) {
    const options = order.filter(p => !strict || !h.recentPillars.has(p.id)).map(p => ({ p, m: poolFor(p)[0] })).filter(x => x.m);
    if (!options.length) continue;
    // Parmi les 3 sujets les moins récents : le mieux noté sur nos réseaux (scores Meta), puis celui qui a la vidéo réelle la plus récente.
    const perf = (id: PillarId) => { const v = h.perf?.pillars[id] ?? 1; return v >= 1.3 ? 0 : v < 0.6 ? 2 : 1; };
    const top = options.slice(0, 3).sort((a, b) => perf(a.p.id) - perf(b.p.id) || newest(a.m!, b.m!))[0];
    return { pillar: top.p, media: top.m!, style: pickStyle(top.p) };
  }
  return null;
}

// ───────────── légende ─────────────
function hashtags(p: Pillar, platform: Platform, last: string) {
  const pool = HASHTAGS[p.id].filter(t => !last.includes(t));
  const extra = (pool.length >= 2 ? pool : HASHTAGS[p.id]).slice().sort(() => Math.random() - 0.5).slice(0, platform === "instagram" ? 3 : 1);
  return ["#NeoDrive", "#VoitureSansPermis", ...extra].join(" ");
}

function cta(p: Pillar, platform: Platform) {
  const url = `${SITE}${p.path}?utm_source=${platform}&utm_medium=organic_social&utm_campaign=auto_${p.id}`;
  return platform === "instagram" ? "Prix livré chez vous en 1 minute : lien en bio (easydrive-auto.fr)." : `Prix livré chez vous en 1 minute : ${url}`;
}

function fallbackCaption(c: Choice, platform: Platform, recent: string[], themes: string[] = []) {
  const fresh = c.pillar.fallback.filter(f => !recent.some(r => jaccard(f.hook, firstLine(r)) > 0.5));
  const noTheme = fresh.filter(f => !themesOf(f.hook).some(t => themes.includes(t)));
  const options = noTheme.length ? noTheme : fresh;
  const f = (options.length ? options : c.pillar.fallback)[Math.floor(Math.random() * (options.length || c.pillar.fallback.length))];
  return { hook: f.hook, text: `${f.hook}\n\n${f.body}`, ai: false };
}

export async function writeCaption(c: Choice, platform: Platform, h: History) {
  const recent = h.recentTexts;
  const tags = hashtags(c.pillar, platform, h.lastTags);
  const finish = (x: { hook: string; text: string; ai: boolean }, why: string | null = null) =>
    ({ hook: x.hook.slice(0, 180), caption: `${x.text.trim()}\n\n${cta(c.pillar, platform)}\n\n${tags}`, ai: x.ai, rejected: why });
  const pre = c.media.prewritten?.[platform]?.trim();
  if (pre && !checkCaption(pre, c.media.evidence + "\n" + pre, recent, h.recentThemes)) {
    const hook = firstLine(pre);
    return { hook: hook.slice(0, 180), caption: /easydrive-auto\.fr/.test(pre) ? pre : `${pre}\n\n${cta(c.pillar, platform)}`, ai: false, rejected: null };
  }
  const key = process.env.OPENAI_API_KEY;
  if (!key) return finish(fallbackCaption(c, platform, recent, h.recentThemes), "IA non configurée");
  const bank = (TEMPLATES.hooks || []).filter(x => c.pillar.bank.includes(x.type) && !/\[[^\]]*\]/.test(x.text) && !checkCaption(x.text, "", [])).map(x => `- ${x.text}`).slice(0, 6).join("\n");
  const avoid = (h.recentHooks.length ? h.recentHooks : recent.map(firstLine)).slice(0, 20).map(t => `- ${t.slice(0, 140)}`).join("\n");
  const debate = DEBATE_STYLES.has(c.style);
  const client = new OpenAI({ apiKey: key });
  let why: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt = `Tu rédiges une publication ${platform === "instagram" ? "Instagram" : "Facebook"} pour NeoDrive, vendeur français de voitures sans permis électriques neuves.
Sujet du jour : ${c.pillar.label}. ${c.pillar.brief}
Média publié (${c.media.kind === "video" ? "vidéo" : "photo"} réelle) :
${c.media.evidence || "Aucune description : reste général, ne décris pas l'image."}

Faits autorisés (aucun autre chiffre, aucune autre promesse) :
${facts()}

Style d'accroche imposé : ${STYLES[c.style]}.${debate ? `\nC'est une accroche « débat » : elle contredit une idée reçue ou une objection pour faire réagir, mais elle reste VRAIE (seulement les faits ci-dessous) et n'insulte personne. Termine la légende par une question qui invite à commenter.` : ""}
${bank ? `Accroches qui marchent sur notre compte (inspire-toi, ne recopie pas) :\n${bank}\n` : ""}Les 20 dernières accroches publiées (NE PAS les répéter, ni leur idée, ni leur début) :
${avoid || "- aucune"}
${h.perf ? insightsPrompt(h.perf, { style: id => STYLE_IDS[Number(id)] || id }) + "\n" : ""}${h.recentThemes.length ? `Thèmes interdits pour l'accroche (déjà utilisés juste avant) : ${h.recentThemes.join(", ")}. Parle d'autre chose dans la première phrase.\n` : ""}
${why ? `\nTa proposition précédente a été refusée : ${why}. Corrige.\n` : ""}
Règles : interdits : Noël, Google, région parisienne, entrepôt, numéro de téléphone, prix revendeur ou usine, « la moins chère de France », tout autre montant que « ${PRICE_FROM} » ; français naturel et chaleureux, phrases courtes ; ${platform === "instagram" ? "50 à 90 mots, 1 à 3 emojis" : "50 à 110 mots, 0 à 2 emojis"} ; aucune marque concurrente ; ne parle jamais du type de batterie ; n'invente ni client, ni prénom, ni ville, ni avis, ni citation, ni chiffre ; pas de « le moins cher » ; pas de hashtags ni de lien (ajoutés automatiquement) ; pas de mots anxiogènes (panne, arnaque).
Réponds uniquement en JSON : {"hook":"première phrase (max 12 mots)","caption":"texte complet, qui commence par l'accroche"}`;
    try {
      const r = await client.responses.create({ model: process.env.OPENAI_SOCIAL_MODEL || "gpt-4.1-mini", input: prompt, max_output_tokens: 600 });
      const j = JSON.parse((r.output_text || "").trim().replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim()) as { hook?: unknown; caption?: unknown };
      const hook = clean(j.hook, 180), text = String(j.caption || "").replace(/#\w+/g, "").replace(/https?:\/\/\S+/g, "").trim();
      if (!hook || text.length < 40 || text.length > 1500) { why = "réponse incomplète"; continue; }
      why = checkCaption(`${hook}\n${text}`, c.media.evidence, recent, h.recentThemes);
      if (!why) return finish({ hook, text: text.toLowerCase().startsWith(hook.toLowerCase().slice(0, 20)) ? text : `${hook}\n\n${text}`, ai: true });
    } catch (e) { why = "IA indisponible : " + (e as Error).message.slice(0, 80); }
  }
  return finish(fallbackCaption(c, platform, recent, h.recentThemes), why);
}

// ───────────── point d'entrée ─────────────
export type Plan = { skip: string } | { choice: Choice; hook: string; caption: string; brief: string; ai: boolean; rejected: string | null };

/** Tous les médias candidats : rushes bruts, bibliothèque réseaux sociaux, vidéos de la Fabrique. */
export async function loadMedia(db: Db): Promise<Media[]> {
  const raw = await rawMedia(db);
  // Copie d'un rush dans la bibliothèque réseaux sociaux : jamais si le rush est interdit (client sans accord, info perso), et
  // pas en double du rush brut (même vidéo, même nom de fichier).
  const bySig = new Map(raw.media.flatMap(m => [m.sig, ...(m.altSigs || [])].map(x => [x, m] as const)));
  const lib = (await libraryMedia(db)).filter(m => {
    if (raw.blocked.has(m.sig)) return false;
    const twin = m.kind === "video" ? bySig.get(m.sig) : undefined;
    if (twin) twin.aliases = [...(twin.aliases || []), m.key, m.url.split("?")[0]];
    return !twin;
  });
  // Règle du fondateur (02/01/2027) : aucune vidéo de son téléphone ne part sans avoir été vérifiée (étiquette « ok-publication »).
  return [...raw.media.filter(m => m.approved), ...lib, ...await fabriqueMedia(db)];
}

export async function planAutoPost(platform: Platform, opts: { manual?: boolean } = {}): Promise<Plan> {
  const db = crmDatabase();
  // Anciens créneaux de l'ancien planificateur (4 par jour) : on les retire pour qu'ils ne repassent jamais.
  await db.from("social_content_queue").delete().eq("platform", platform).eq("status", "scheduled").like("media_brief", "real-upload:%");
  const h = await loadHistory(db, platform);
  h.perf = await socialInsights(db).catch(() => undefined);
  if (!opts.manual && h.today >= PER_DAY) return { skip: `Déjà ${h.today} publications aujourd'hui sur ${platform} (${PER_DAY} par jour maximum).` };
  if (!opts.manual && h.lastAt && Date.now() - h.lastAt < MIN_GAP_MS) return { skip: `Dernière publication sur ${platform} il y a moins de 1 h 40 : on attend le prochain créneau.` };
  const media = await loadMedia(db);
  if (!media.length) return { skip: "Aucune vraie photo ou vidéo dans la bibliothèque." };
  const choice = choose(media, h, platform);
  if (!choice) return { skip: `Tous les médias ont déjà été publiés sur ${platform} ces ${NO_REPEAT_DAYS} derniers jours : ajoutez de nouvelles vidéos (/social-upload).` };
  const copy = await writeCaption(choice, platform, h);
  return { choice, hook: copy.hook, caption: copy.caption, ai: copy.ai, rejected: copy.rejected, brief: `auto|${choice.pillar.id}|${choice.style}|${choice.media.key}` };
}

/** Après une publication réussie : historique (anti-répétition) et compteur d'usage du média. */
export async function recordAutoPost(platform: Platform, plan: Extract<Plan, { choice: Choice }>, externalId: string) {
  const db = crmDatabase(); const now = new Date().toISOString();
  const m = plan.choice.media;
  const { error } = await db.from("social_content_queue").insert({
    platform, content_type: m.kind === "video" ? "reel" : "post", hook: plan.hook, caption: plan.caption, hashtags: plan.caption.match(/#\w+/g) || [],
    media_brief: plan.brief, media_url: m.source === "fabrique" ? `fabrique:${m.key.slice(9)}` : m.source === "brut" ? m.key : m.url, cta: "easydrive-auto.fr",
    publish_at: now, status: "published", requires_human_review: false, external_post_id: externalId, retry_count: 0, max_retries: 3, updated_at: now,
  });
  if (m.assetId) await db.from("social_media_assets").update({ times_used: m.timesUsed + 1, last_used_at: now, updated_at: now }).eq("id", m.assetId);
  if (error) throw new Error("Publication réussie mais enregistrement impossible : vérifier le réseau avant de relancer");
}

/** Échec de publication : gardé dans l'historique (status failed) pour que le même média ne bloque pas les créneaux suivants. */
export async function recordAutoPostFailure(platform: Platform, plan: Extract<Plan, { choice: Choice }>, message: string) {
  const m = plan.choice.media; const now = new Date().toISOString();
  await crmDatabase().from("social_content_queue").insert({
    platform, content_type: m.kind === "video" ? "reel" : "post", hook: plan.hook, caption: plan.caption, hashtags: [],
    media_brief: plan.brief, media_url: m.source === "bibliotheque" ? m.url : m.key, cta: "easydrive-auto.fr",
    publish_at: now, status: "failed", requires_human_review: false, retry_count: 3, max_retries: 3, error_message: message.slice(0, 500), updated_at: now,
  });
}

/** Aperçu sans publier (?dry=1&once=…) autorisé par un jeton à usage unique (admin_once_tokens, purpose « social-dry »). */
export async function consumeDryToken(token: string | null) {
  if (!token || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  const { data } = await crmDatabase().from("admin_once_tokens").update({ used_at: new Date().toISOString() }).eq("token", token).eq("purpose", "social-dry").is("used_at", null).gt("expires_at", new Date().toISOString()).select("token");
  return !!data?.length;
}

/** Un seul envoi par réseau et par créneau horaire, même si la tâche est lancée plusieurs fois à la même minute
 * (le dépôt est relié à plusieurs projets Vercel) : la clé primaire de admin_once_tokens sert de verrou. */
export async function claimSlot(platform: Platform, now = new Date()) {
  const token = `autopost-${platform}-${now.toISOString().slice(0, 13)}`;
  const { error } = await crmDatabase().from("admin_once_tokens").insert({ token, purpose: "autopost-slot", payload: {}, expires_at: new Date(now.getTime() + 2 * 86400000).toISOString(), used_at: now.toISOString() });
  return !error;
}
