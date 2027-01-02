/** Fabrique TikTok : chaque jour ~10 propositions (angle, accroche, script, extraits de rushes analysés) puis rendu 9:16 une par une
 * (assemblage des extraits, voix off, sous-titres dynamiques, bips sur les infos personnelles). Serveur uniquement. */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import OpenAI, { toFile } from "openai";
import type { crmDatabase } from "./crm-agent";
import { APPORT, APPORT_LOAN, FINANCE, monthlyPayment } from "./neodrive-finance";
import { AVAILABILITY, VEHICLES, AUTONOMY, CURRENT_DELIVERY_GRID, REGISTRATION_PRICE, DELIVERY_FLAT_PRICE, CONFORT_DELIVERED_TOTAL } from "./neodrive-pricing";
import { BUCKET, PAD, defaultPlan, ffmpegPath, probe, renderVideo, sanitizePlan, type Transcript } from "./studio-video";
import type { Analysis } from "./video-analysis";
import { LIB_MODEL } from "./video-analysis";
import { getItem, listItems, type LibItem } from "./video-library";
import { pickTemplates, templatesPrompt } from "./fabrique-templates";
import { BEAT_LABELS, COMPARISONS, CTA_BANK, FAMILY_IDS, HOOK_BANK, HOOK_FAMILIES, PRICE_FIGURES, PRICE_FROM, REHOOKS, SOCIETY_TOPICS, STRUCTURES, STRUCTURE_IDS, THEMATIQUES, THEME_IDS, TOTAL_FACT, ctaKinds, familyOf, openingKey, publicCheck, sameOpening, weakOpening, type Beat } from "./social-rules";
import { insightsPrompt, socialInsights } from "./social-metrics";

const run = promisify(execFile);
type Db = ReturnType<typeof crmDatabase>;
export const PER_DAY = 10;
const META = "fabrique/";

// ───────────── faits vérifiés (seule source des chiffres) ─────────────
const eur = (n: number) => n.toLocaleString("fr-FR").replace(/ /g, " ");
const MONTHS = Math.max(...FINANCE.durations);
/** Mensualité « dès » affichée par le site (simulateur, durée la plus longue). Seul chiffre de financement autorisé. */
const FROM_MONTHLY = Math.ceil(monthlyPayment(APPORT_LOAN, MONTHS));
/** Mention obligatoire, à l'écran et dans la légende, dès qu'une mensualité est citée (règle de la stratégie contenu). */
export const CREDIT_ONSCREEN = `Confort seulement. Avec ${APPORT} € d'apport, exemple : ${APPORT_LOAN} € sur ${MONTHS} mois, TAEG fixe ${FINANCE.taeg.toLocaleString("fr-FR")} %, sous réserve d'acceptation. Un crédit vous engage et doit être remboursé.`;
export const CREDIT_MENTION = `${CREDIT_ONSCREEN} Vérifiez vos capacités de remboursement avant de vous engager.`;
export const FACTS = [
  `Marque NeoDrive : voitures sans permis neuves, 100 % électriques, 2 places, 45 km/h, accessibles dès 14 ans avec le permis AM. Société MK HOLDING (Muret, Haute-Garonne), vente directe en ligne et par téléphone.`,
  `Prix : toujours écrit « ${PRICE_FROM} » (prix de départ TTC de la gamme ; jamais « à partir de dès »), jamais d'autre montant de voiture. La NeoDrive Confort (caméra de recul, chauffage, Bluetooth, alarme) est ${AVAILABILITY.confort.short.toLowerCase()}.`,
  `Carrosserie en acier, habitacle fermé avec ceintures, chauffage sur la Confort. Garantie 2 ans. Le fondateur s'appelle Mansour ; l'entreprise est près de Toulouse (Muret).`,
  `Financement (NeoDrive Confort seulement) : « dès ${FROM_MONTHLY} €/mois avec ${APPORT} € d'apport » uniquement, toujours présenté comme un exemple, sous réserve d'acceptation (la mention légale est ajoutée automatiquement à l'écran et dans la légende). Aucun autre chiffre de crédit (durée, taux).`,
  `Livraison à domicile partout en France métropolitaine : pour la Confort et la Confort Plus, « Livraison et préparation » ${DELIVERY_FLAT_PRICE} € partout ; pour l'Essentielle, tarif selon le département, calculé sur le site ; Corse et outre-mer sur devis.`,
  `Réservation sans acompte, paiement à la livraison. Recharge sur une prise 220 V classique (environ 6 heures). Autonomie selon la version : Essentielle ${AUTONOMY.essentielle.text} ; Confort ${AUTONOMY.confort.text} ; Confort Plus ${AUTONOMY.confortPlus.text}.`,
  `Positionnement : vente directe usine. La voiture vient en direct de l'usine, sans intermédiaire, sans concession, puis elle est préparée et livrée chez le client par l'équipe NeoDrive. NeoDrive n'est PAS le fabricant : jamais « notre usine », « nous fabriquons ». Site : www.easydrive-auto.fr.`,
  TOTAL_FACT,
  `100 % électrique : pas de carburant, vignette Crit'Air des véhicules électriques (la plus favorable pour circuler dans les ZFE, selon les règles de chaque ville).`,
  `Comparaisons autorisées (chiffres génériques, toujours nuancés, jamais de marque) :\n${COMPARISONS.map(c => "  - " + c).join("\n")}`,
].join("\n");
const ALLOWED = new Set<number>([
  VEHICLES.confort.price, VEHICLES.essentielle.price, FROM_MONTHLY,
  // Tarif 3 : carte grise, « Livraison et préparation » (Confort et Confort Plus), totaux livrés de la Confort et de la Confort Plus,
  // grille de livraison par zone (Essentielle seulement) et totaux livrés de l'Essentielle par zone.
  VEHICLES.confortPlus.price, REGISTRATION_PRICE, DELIVERY_FLAT_PRICE,
  CONFORT_DELIVERED_TOTAL, VEHICLES.confortPlus.price + DELIVERY_FLAT_PRICE + REGISTRATION_PRICE,
  ...CURRENT_DELIVERY_GRID, ...CURRENT_DELIVERY_GRID.map(d => VEHICLES.essentielle.price + d + REGISTRATION_PRICE),
  AUTONOMY.essentielle.km, AUTONOMY.confort.km, AUTONOMY.confortPlus.km,
  45, 14, 220, 50, 70, 100, 2026, 24, 1988, ...PRICE_FIGURES,
]);
const COMPETITORS = /\b(aixam|ligier|microcar|chatenet|bellier|jdm|casalini|citro[eë]n|ami\b|topolino|fiat|twizy|mobilize|opel|rocks-e|renault|dacia|tesla|silence\s*s0[14])/i;

export const ANGLES: Record<string, string> = {
  face_voiture: "Le fondateur face caméra à côté de la voiture, sans montage : un seul plan continu, sa vraie voix (le format qui marche le mieux sur notre TikTok)",
  prix_velo: `Le prix d'un bon vélo électrique… et t'as une voiture (${PRICE_FROM})`,
  pourquoi_prix: "Pourquoi ce prix : vente directe usine, en direct de l'usine, sans intermédiaire ni concession, livrée chez vous (sans se dire « les moins chers »)",
  prix_total: "Prix total pour ceux qui comparent : neuve, livrée et immatriculée (dès 3 990 € + carte grise 150 € + livraison 450 à 890 € selon la zone pour l'Essentielle ; livraison et préparation 350 € partout en France métropolitaine pour la Confort et la Confort Plus) face à « en concession, souvent plus de 8 000 € hors frais de mise à la route »",
  comparaison_prix: "Comparaison de prix surprenante : permis B, scooter + assurance, trottinette, smartphone haut de gamme, voiture d'occasion et ses réparations, abonnement de transport (chiffres nuancés de la liste uniquement)",
  societe: `Sujet de société : ${SOCIETY_TOPICS.join(" ; ")} (respectueux, sans politique, sans faire peur)`,
  electrique: "Électrique : pas de station-service, recharge sur une prise 220 V (qualitatif, aucun coût d'énergie chiffré)",
  concession: "Ce que les concessionnaires ne vous disent pas (questions à poser avant d'acheter, sans attaquer personne)",
  financement: `Confort à crédit dès ${FROM_MONTHLY} €/mois avec ${APPORT} € d'apport (exemple, sous réserve d'acceptation)`,
  livraison: "Livraison partout en France, chez vous (Confort et Confort Plus : livraison et préparation 350 € partout en France métropolitaine ; Essentielle : tarif réel par zone)",
  temoignage: "Témoignage / livraison client (seulement avec des clips dont le client a donné son accord)",
  coulisses: "Coulisses : préparation, contrôle, chargement sur la remorque, l'équipe sur la route pour livrer (jamais « arrivage », « conteneur » ni « on reçoit les voitures »)",
  permis_am: "Dès 14 ans avec le permis AM : liberté pour les ados et les parents",
  faq: "Réponse à une question qu'on nous pose tout le temps",
  idees_recues: "Idées reçues / débat : « Tout le monde pense que… mais », « Ils disent que c'est un jouet », « Unpopular opinion » (toujours vrai, jamais insultant), finir par « Vous en pensez quoi ? »",
  lifestyle: "Liberté et mode de vie : un ado qui va au lycée seul, un senior qui garde son autonomie, la vie à la campagne sans bus (sans inventer de client)",
  avant_apres: "Avant / après : la voiture en préparation ou sur la remorque, puis prête à rouler ou livrée chez le client, seulement avec les images qui le montrent",
  reponse_commentaire: "Réponse aux commentaires : une question qu'on lit souvent sous nos vidéos (« ça roule à combien ? », « il faut une borne ? »), sans pseudo ni commentaire inventé",
  revendeurs: "Revendeurs (B2B) : garages et concessions qui veulent vendre la voiture sans permis (lots, marges, volume), sans aucun prix affiché",
  remix: "Remix : un passage d'un rush où le fondateur parle (sa vraie voix, sans voix off), sous-titré, avec une accroche en haut",
};
/** Angle réservé à la vidéo « Revendeurs » de la liste du jour : jamais proposé dans les séries ordinaires. */
export const DEALER_ANGLE = "revendeurs";
/** Angle des remix (voir planRemix) : jamais écrit par l'IA dans les séries ordinaires. */
export const REMIX_ANGLE = "remix";
const planAngles = () => Object.entries(ANGLES).filter(([k]) => k !== DEALER_ANGLE && k !== REMIX_ANGLE);
/** Angles écartés de la sélection TikTok et des réseaux (mention légale du crédit). */
const NOT_PUBLIC = new Set(["financement"]);

/** Version du rendu : 2 = son d'origine coupé dès qu'il y a une voix off. */
export const RENDER_V = 2;
/** Son conforme : voix d'origine seule (face caméra), ou voix off rendue en version 2 (son d'origine coupé). */
export const audioOk = (p: Proposal) => p.voice === "original" || (p.render_v || 0) >= RENDER_V;
/** Clé des extraits (rush + secondes de début et de fin) et clé anti-doublon extraits + accroche : jamais fabriquée deux fois. */
export const segKey = (segs: { clip: string; start: number; end: number }[]) => segs.map(x => `${x.clip}@${Math.round(x.start)}-${Math.round(x.end)}`).join("+");
const hookNorm = (h: string) => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const comboKey = (segs: { clip: string; start: number; end: number }[], hook: string) => createHash("sha1").update(`${segKey(segs)}|${hookNorm(hook)}`).digest("hex").slice(0, 20);
/** Voix off : voix FÉMININES (demande du fondateur), « coral » (la plus expressive) en priorité, variée d'après l'identifiant de la
 * proposition. OPENAI_TTS_VOICE (facultatif) impose une voix unique. */
const TTS_VOICES = ["coral", "coral", "nova", "shimmer"];
const pickVoice = (id: string) => process.env.OPENAI_TTS_VOICE || TTS_VOICES[parseInt(createHash("md5").update(id).digest("hex").slice(0, 6), 16) % TTS_VOICES.length];
/** Débit un peu plus rapide qu'une lecture normale (vidéos courtes, énergie). */
const TTS_SPEED = 1.1;
/** Direction de jeu de la voix off (gpt-4o-mini-tts) : expressive, souriante, jamais monotone. */
const TTS_STYLE = `Langue : français de France, accent neutre. Voix : une jeune femme naturelle et souriante, créatrice de contenu TikTok qui parle à une amie, pas une annonceuse.
Ton : expressif, énergique, complice, un brin provocateur sur l'accroche. Intonation très variée, jamais monotone, jamais robotique.
Rythme : vif (un peu plus rapide qu'une lecture normale), phrases courtes bien détachées ; vraie montée sur les questions ; courte pause avant la réponse ou le chiffre.
Appuie sur les prix (« dès 3 990 € ») et les mots forts. Fin : appel à l'action dit avec le sourire, clair et posé.
À éviter : ton publicitaire criard, emphase forcée, lecture plate.`;
export type Segment = { clip: string; start: number; end: number; why: string; beat?: Beat };
export type ProposalStatus = "draft" | "rendering" | "rendered" | "error";
export type Proposal = {
  id: string; day: string; angle: string; title: string; hook: string; script: string; voice: "tts" | "original";
  segments: Segment[]; caption: string; hashtags: string[]; status: ProposalStatus;
  render_path: string | null; duration: number | null; error: string | null; feedback: string | null; published: boolean;
  attempts: number; created_at: string; updated_at: string;
  /** Famille d'accroche (anti-répétition, voir social-rules) et sélection quotidienne « À publier sur TikTok ». */
  hook_family?: string | null; tiktok_pick?: boolean; tiktok_rank?: number | null;
  /** Légendes prêtes à publier sur Facebook et Instagram (colonne captions, facultative). */
  captions?: { facebook?: string; instagram?: string } | null;
  /** File « à réécrire » (colonne regen_reason) : la consigne est passée à « Refaire », puis la vidéo est refabriquée. */
  regen_reason?: string | null;
  /** Thématique de société (social-rules THEMATIQUES), colonne thematique : elles tournent comme les familles d'accroche. */
  thematique?: string | null;
  /** Version du rendu (RENDER_V) ; clé anti-doublon extraits + accroche ; envoi automatique en brouillon TikTok. */
  render_v?: number | null; combo_key?: string | null;
  tiktok_inbox_at?: string | null; tiktok_inbox_error?: string | null; tiktok_inbox_tries?: number | null;
  /** Relance affichée à mi-vidéo (re-hook) et structure de script (social-rules STRUCTURES). */
  rehook?: string | null; structure?: string | null;
  /** « Les vidéos du jour » : jour (Paris) où la vidéo est montrée, rang 1 à 5 (1 à 4 grand public, 5 revendeurs),
   * et proposition écrite exprès pour cette liste (texte débat + prix, voix off, son d'origine coupé). */
  daily_date?: string | null; daily_rank?: number | null; daily_candidate?: boolean | null;
};
export const parisDay = (d = new Date()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const pid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ───────────── stockage (table video_proposals, sinon JSON dans le bucket) ─────────────
let tableMissing: boolean | null = null;
async function hasTable(db: Db) {
  if (tableMissing !== null) return !tableMissing;
  const { error } = await db.from("video_proposals").select("id").limit(1);
  tableMissing = !!error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message || ""));
  return !tableMissing;
}
let captionsColumn = true;
export async function saveProposal(db: Db, p: Proposal) {
  p.updated_at = new Date().toISOString();
  if (await hasTable(db)) {
    const row: Partial<Proposal> = { ...p };
    if (!captionsColumn) delete row.captions;
    let { error } = await db.from("video_proposals").upsert(row, { onConflict: "id" });
    if (error && captionsColumn && /captions/i.test(error.message || "")) {
      // Colonne captions pas encore créée (migration 20261127120000) : légendes FB / IG gardées à part dans le stockage.
      captionsColumn = false; delete row.captions;
      ({ error } = await db.from("video_proposals").upsert(row, { onConflict: "id" }));
    }
    if (error) throw new Error(error.message);
    if (!captionsColumn && p.captions) await db.storage.from(BUCKET).upload(`${META}captions/${p.id}.json`, Buffer.from(JSON.stringify(p.captions)), { contentType: "application/json", upsert: true }).catch(() => null);
    return p;
  }
  const { error } = await db.storage.from(BUCKET).upload(`${META}${p.day}/${p.id}.json`, Buffer.from(JSON.stringify(p)), { contentType: "application/json", upsert: true });
  if (error) throw new Error(error.message);
  return p;
}
/** Légendes FB / IG gardées à part quand la colonne captions n'existe pas encore. */
async function withSideCaptions(db: Db, ps: Proposal[]) {
  if (captionsColumn && ps.some(p => "captions" in p)) return ps;
  return Promise.all(ps.map(async p => {
    if (p.captions) return p;
    const { data } = await db.storage.from(BUCKET).download(`${META}captions/${p.id}.json`);
    if (!data) return p;
    try { return { ...p, captions: JSON.parse(await data.text()) as Proposal["captions"] }; } catch { return p; }
  }));
}
export async function listProposals(db: Db, day: string): Promise<Proposal[]> {
  if (await hasTable(db)) {
    const { data } = await db.from("video_proposals").select("*").eq("day", day).order("created_at", { ascending: true });
    return withSideCaptions(db, (data as Proposal[] | null) || []);
  }
  const { data } = await db.storage.from(BUCKET).list(`${META}${day}`, { limit: 200 });
  const out = await Promise.all((data || []).filter(f => f.name.endsWith(".json")).map(async f => {
    const { data: b } = await db.storage.from(BUCKET).download(`${META}${day}/${f.name}`);
    try { return b ? JSON.parse(await b.text()) as Proposal : null; } catch { return null; }
  }));
  return out.filter((x): x is Proposal => !!x).sort((a, b) => a.created_at.localeCompare(b.created_at));
}
export async function getProposal(db: Db, id: string, day?: string): Promise<Proposal | null> {
  if (await hasTable(db)) { const { data } = await db.from("video_proposals").select("*").eq("id", id).maybeSingle(); return data ? (await withSideCaptions(db, [data as Proposal]))[0] : null; }
  if (!day) return null;
  return (await listProposals(db, day)).find(p => p.id === id) || null;
}
export async function listDays(db: Db): Promise<string[]> {
  if (await hasTable(db)) {
    const { data } = await db.from("video_proposals").select("day").order("day", { ascending: false }).limit(400);
    return Array.from(new Set(((data as { day: string }[] | null) || []).map(d => d.day))).slice(0, 30);
  }
  const { data } = await db.storage.from(BUCKET).list(META.slice(0, -1), { limit: 100, sortBy: { column: "name", order: "desc" } });
  return (data || []).map(f => f.name).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort().reverse().slice(0, 30);
}

// ───────────── clips utilisables ─────────────
const A = (it: LibItem) => (it.analysis || {}) as Partial<Analysis>;
/** Un clip qui montre un client sans son accord n'est jamais utilisé. */
export const usable = (it: LibItem) => it.status === "analysed" && !!it.analysis && !(it.has_client && !it.consent) && (it.duration || 0) >= 1.5;

const BEATS: Beat[] = ["accroche", "detail", "route", "livraison", "preuve", "cta"];
/** Étiquetage léger (sans IA) des plans d'un rush : scènes de l'analyse, types de moments forts, parole et nom de fichier. */
export function clipBeats(it: LibItem): Beat[] {
  const a = A(it); const sc = [...(a.scenes || []), ...(it.tags || [])].join(" ").toLowerCase();
  const kinds = (a.best_moments || []).map(m => m.kind.normalize("NFD").replace(/[\u0300-\u036f]/g, "")).join(" ");
  const said = String(((it.transcript || {}) as Partial<Transcript>).text || "").toLowerCase() + " " + it.name.toLowerCase();
  const out = new Set<Beat>();
  if (/accroche|emotion/.test(kinds) || a.founder_on_camera) out.add("accroche");
  if (/voiture-interieur|atelier|garage/.test(sc) || /demo/.test(kinds) || /chauffage|camera de recul|caméra de recul|bluetooth|coffre|tableau de bord|recharge|prise/.test(said)) out.add("detail");
  if (/conduite|route|rue|parking/.test(sc) || /roule|conduis|au volant/.test(said)) out.add("route");
  if (/livraison|remorque|camion|client/.test(sc) || /livr/.test(said)) out.add("livraison");
  if (/preuve|demo/.test(kinds) || /voiture-exterieur/.test(sc)) out.add("preuve");
  if (a.founder_on_camera || /voiture-exterieur/.test(sc)) out.add("cta");
  return BEATS.filter(b => out.has(b));
}
/** Rushes jamais choisis automatiquement pour un plan de coupe (vocabulaire de stock interdit : conteneur, entrepôt). */
const stockLook = (it: LibItem) => /conteneur|entrepot|zone-logistique/.test([...(A(it).scenes || []), ...(it.tags || [])].join(" "));
/** Conteneurs : jamais montrés, même dans la vidéo revendeurs. */
const containerLook = (it: LibItem) => /conteneur|container/i.test([...(A(it).scenes || []), ...(it.tags || []), String(A(it).summary || "")].join(" "));
/** Plusieurs voitures ensemble (stock, lots, remorque chargée) : plans recherchés pour la vidéo revendeurs. */
const lotsLook = (it: LibItem) => /entrepot|zone-logistique|remorque|camion/.test((A(it).scenes || []).join(" "))
  || /(plusieurs|rang[ée]e?s?|align[ée]es|lots?|parc|stock|nombreuses|dizaines?) (de )?(voitures|v[ée]hicules|voiturettes)|voitures (align[ée]es|gar[ée]es|en rang|c[ôo]te [àa] c[ôo]te)/i.test(String(A(it).summary || ""));
/** Rushes des « vidéos du jour » : légers (rendu fiable sous 5 minutes), jamais le fondateur face caméra (le son d'origine est coupé,
 * on ne le voit pas parler sans l'entendre) ; grand public : pas de stock ; revendeurs : stock et lots autorisés, jamais de conteneur. */
export function dailyPool(items: LibItem[], dealer: boolean) {
  const light = (it: LibItem) => (it.width || 0) * (it.height || 0) <= 1920 * 1088 && (!it.size || it.size <= 160e6);
  // Rushes de moins de 3 s écartés (trop courts pour une coupe propre, souvent un faux départ ou un plan fixe).
  return items.filter(it => usable(it) && light(it) && (it.duration || 0) >= 3 && !A(it).founder_on_camera && !containerLook(it) && (dealer || !stockLook(it)));
}
/** Intérêt visuel d'un rush pour un montage voix off (sans IA, d'après l'analyse) : mouvement (conduite, route, livraison, remorque),
 * vraie voiture à l'image, qualité et moments forts ; plans fixes, sans voiture, de nuit ou très courts pénalisés. */
export function clipScore(it: LibItem) {
  const a = A(it); const sc = [...(a.scenes || []), ...(it.tags || [])].join(" ").toLowerCase();
  const sum = String(a.summary || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const D = it.duration || 0; let n = Number(a.quality) || 3;
  const motion = /conduite|route|rue|livraison|remise-des-cles|remorque|camion/.test(sc) || /\b(roule|roulent|rouler|conduit|conduis|avance|demarre|manoeuvr\w*|en mouvement|travelling|drone|charge(e|es|ment)? sur|monte sur la remorque|descend de la remorque|livre|livree?s?)\b/.test(sum);
  const car = (a.car_visible || []).length > 0 || /voiture-exterieur|voiture-interieur|conduite/.test(sc) || /\bvoitures?\b|\bvehicules?\b/.test(sum);
  if (motion) n += 3;
  if (car) n += 2; else n -= 3;
  if (/livraison|remise-des-cles|remorque|camion/.test(sc)) n += 2;
  if (!motion && /\b(plan fixe|statique|immobile|fixe|ecran|capture d'ecran|document|papier|bureau)\b/.test(sum)) n -= 3;
  if (!motion && /salon|autre/.test(sc) && !/voiture-exterieur/.test(sc)) n -= 1;
  if (a.light === "nuit") n -= 1;
  if (D < 4) n -= 3; else if (D < 6) n -= 1;
  const ms = a.best_moments || []; if (ms.length) n += Math.min(2, ms.reduce((t, m) => t + (Number(m.score) || 3), 0) / ms.length - 3);
  return Math.round(n * 10) / 10;
}
/** Rushes déjà montés dans les autres vidéos du jour (liste du jour et propositions écrites pour elle) : jamais le même rush deux fois
 * dans les 5 vidéos d'une journée, tant que la bibliothèque le permet. */
export async function dailyClipsUsed(db: Db, day: string, exceptId?: string) {
  const out = new Set<string>();
  if (!(await hasTable(db))) return out;
  const [a, b] = await Promise.all([
    db.from("video_proposals").select("id,segments").eq("daily_date", day).limit(20),
    db.from("video_proposals").select("id,segments").eq("day", day).eq("daily_candidate", true).eq("status", "rendered").limit(60),
  ]);
  for (const r of [...(a.data || []), ...(b.data || [])] as { id: string; segments: Segment[] }[]) if (r.id !== exceptId) for (const x of r.segments || []) out.add(x.clip);
  return out;
}

function catalog(items: LibItem[], used: Map<string, number>) {
  return items.map(it => {
    const a = A(it); const tr = (it.transcript || {}) as Partial<Transcript>;
    const speech = (tr.segments || []).slice(0, 14).map(s => `[${s.s.toFixed(1)}-${s.e.toFixed(1)}] ${s.t.slice(0, 110)}`).join(" ");
    const moments = (a.best_moments || []).map(m => `${m.start}-${m.end} ${m.kind}: ${m.why.slice(0, 80)}`).join(" ; ");
    const pii = (a.pii || []).map(p => `${p.start}-${p.end}${p.visual ? " (image)" : ""}`).join(", ");
    return `• ${it.id} | ${it.duration?.toFixed(1)} s | ${a.orientation || "?"} | qualité ${a.quality ?? "?"} | ${a.light || ""} | ${(a.scenes || []).join(",")}${a.founder_on_camera ? " | fondateur face caméra" : ""}${it.has_client ? " | client (accord donné)" : ""} | plans : ${clipBeats(it).join(",") || "—"} | intérêt ${clipScore(it)}${used.get(it.id) ? ` | déjà utilisé ${used.get(it.id)}×` : ""}
  ${String(a.summary || "").slice(0, 220)}
  moments : ${moments || "—"}
  parole : ${speech || "(aucune)"}${pii ? `\n  ⚠️ à éviter (infos perso) : ${pii}` : ""}`;
  }).join("\n");
}

// ───────────── contrôle des propositions ─────────────
function numbersIn(t: string) {
  return (t.match(/\d[\d\s  ]*(?:[.,]\d+)?/g) || []).map(x => Number(x.replace(/[\s  ]/g, "").replace(",", "."))).filter(n => Number.isFinite(n));
}
export function checkText(...texts: string[]) {
  const t = texts.join(" \n ");
  // Seule exception au « dès 3 990 € » : la mensualité de l'angle financement (mention légale ajoutée), jamais sélectionné pour la publication.
  const pub = publicCheck(t.replace(new RegExp(`(dès\\s+)?${FROM_MONTHLY}\\s*€\\s*(/|par)\\s*mois`, "gi"), "")); if (pub) return pub;
  const bad = numbersIn(t).filter(n => n > 10 && !ALLOWED.has(n));
  if (bad.length) return `chiffre non vérifié : ${bad.slice(0, 3).join(", ")}`;
  const c = COMPETITORS.exec(t); if (c) return `concurrent cité : ${c[0]}`;
  if (/\[[^\]]*\]/.test(t)) return "élément à vérifier ou trou à remplir ([…])";
  if (/(permis|licence)[^.!?]{0,60}(suspendu|suspension|annul|retir)|(suspendu|suspension|annul|retrait)[^.!?]{0,60}permis/i.test(t) && !/décision|decision|jugement|juge|avocat/i.test(t)) return "permis suspendu : il faut renvoyer à la décision de justice";
  if (/(permis|licence)[^.!?]{0,60}(suspendu|suspension|annul|retir)[^.!?]{0,80}(tu peux|vous pouvez|autoris|le droit de) conduire(?! pas)/i.test(t) && !/peut aussi t'interdire|peut vous interdire|interdire de conduire tout|ça dépend|cela dépend/i.test(t)) return "permis suspendu : ne jamais dire qu'on peut conduire";
  if (/(à partir de|a partir de|dès|des)\s+dès\b/i.test(t)) return "« à partir de dès » : écrire seulement « dès 3 990 € »";
  if (/\bles?\s+moins\s+chers?\b|\ble moins cher\b|\bmoins cher(e)? (de|en) france\b/i.test(t)) return "affirmation « les moins chers » non vérifiable";
  return null;
}
const s = (v: unknown, m: number) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, m);

function cleanSegments(raw: unknown, clips: Map<string, LibItem>, maxSeg = 15): Segment[] {
  const out: Segment[] = []; let total = 0;
  for (const r of (Array.isArray(raw) ? raw : []) as Record<string, unknown>[]) {
    const it = clips.get(String(r.clip || r.clip_id || "")); if (!it) continue;
    const D = it.duration || 0; let a = Math.max(0, Number(r.start) || 0); let b = Math.min(D, Number(r.end) || 0);
    if (!(b - a >= 1.2)) continue;
    if (b - a > maxSeg) b = a + maxSeg;
    const vis = (A(it).pii || []).filter(p => p.visual);
    if (vis.some(p => a < p.end + 0.5 && b > p.start - 0.5)) continue; // plaque, document visible : on n'utilise pas ce passage
    if (total + (b - a) > 40) b = a + Math.max(0, 40 - total);
    if (b - a < 1.2) break;
    a = Math.round(a * 10) / 10; b = Math.round(b * 10) / 10;
    const beat = BEATS.includes(String(r.beat) as Beat) ? String(r.beat) as Beat : undefined;
    out.push({ clip: it.id, start: a, end: b, why: s(r.why, 140), ...(beat ? { beat } : {}) }); total += b - a;
  }
  return out;
}

function toProposal(day: string, j: Record<string, unknown>, clips: Map<string, LibItem>): Proposal | { reject: string } {
  const angle = ANGLES[String(j.angle)] ? String(j.angle) : "faq";
  const voice = j.voice === "original" ? "original" : "tts";
  // Plan continu face caméra (voix d'origine) : un extrait peut durer jusqu'à 45 s, sans découpage.
  const segments = cleanSegments(j.segments, clips, voice === "original" ? 40 : 15);
  if (!segments.length) return { reject: "aucun extrait valide" };
  // Vidéos de 15 à 40 s : avec la voix d'origine, la durée est celle des extraits.
  if (voice === "original" && segments.reduce((n, x) => n + x.end - x.start, 0) < 14) return { reject: "vidéo trop courte (moins de 15 s)" };
  if (angle === "temoignage" && !segments.some(x => clips.get(x.clip)?.has_client)) { /* témoignage sans client : on garde, l'angle reste factuel */ }
  const p: Proposal = {
    id: pid(), day, angle, title: s(j.title, 90) || ANGLES[angle], hook: s(j.hook, 120), script: s(j.script, 700), voice,
    segments, caption: s(j.caption, 900), hashtags: (Array.isArray(j.hashtags) ? j.hashtags : []).map(h => "#" + String(h).replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter(h => h.length > 2).slice(0, 8),
    status: "draft", render_path: null, duration: null, error: null, feedback: null, published: false, attempts: 0,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    captions: { facebook: s(j.facebook, 1200) || undefined, instagram: s(j.instagram, 1500) || undefined },
    hook_family: FAMILY_IDS.includes(String(j.hook_family)) ? String(j.hook_family) : null, tiktok_pick: false, tiktok_rank: null,
    thematique: THEME_IDS.includes(String(j.thematique)) ? String(j.thematique) : null,
    rehook: voice === "tts" ? s(j.rehook, 60) || null : null, structure: STRUCTURE_IDS.includes(String(j.structure)) ? String(j.structure) : null,
  };
  p.combo_key = comboKey(p.segments, p.hook);
  // Voix off de 20 à 40 s (environ 2,5 mots par seconde).
  const nWords = p.script.split(/\s+/).filter(Boolean).length;
  if (p.voice === "tts" && nWords < 45) return { reject: "voix off trop courte (moins de 20 s)" };
  if (p.voice === "tts" && nWords > 110) return { reject: "voix off trop longue (plus de 40 s)" };
  const bad = checkText(p.hook, p.script, p.caption, p.title, p.rehook || "", p.hashtags.join(" "), p.captions?.facebook || "", p.captions?.instagram || "");
  if (bad) return { reject: bad };
  // Accroche : jamais d'ouverture faible (salutation, « Tu savais que », marque en premier, alarmiste, piège à clics) ; 3 à 12 mots.
  const weak = weakOpening(p.hook); if (weak) return { reject: weak };
  const hw = p.hook.split(/\s+/).filter(Boolean).length; if (hw < 3 || hw > 13) return { reject: `accroche de ${hw} mots (3 à 12)` };
  // Voix off : UN seul appel à l'action (le site OU une question pour les commentaires), à la fin.
  if (p.voice === "tts") {
    const k = ctaKinds(p.script); if (k.length > 1) return { reject: `plusieurs appels à l'action (${k.join(" + ")}) : un seul` };
    if (!k.length) return { reject: "aucun appel à l'action à la fin du script" };
  }
  // Voix d'origine : le script doit être ce que le fondateur dit vraiment dans les extraits. Si le texte proposé s'en éloigne
  // (moins de 45 % de ses mots entendus), il est remplacé par la transcription réelle des extraits.
  if (p.voice === "original") {
    const said: string[] = [];
    for (const x of segments) for (const w of ((clips.get(x.clip)?.transcript || {}) as Partial<Transcript>).words || []) if (w.s >= x.start - 0.5 && w.e <= x.end + 0.5) said.push(w.w.trim());
    const heard = new Set(said.map(hookNorm));
    const ws = hookNorm(p.script).split(" ").filter(w => w.length > 3);
    if (said.length && (!ws.length || ws.filter(w => heard.has(w)).length / ws.length < 0.45)) p.script = s(said.join(" "), 700);
  }
  if (/financ|€\s*\/\s*mois|par mois|mensualit/i.test(`${p.script} ${p.caption} ${p.hook} ${p.captions?.facebook || ""} ${p.captions?.instagram || ""}`)) {
    if (!p.caption.includes("sous réserve d'acceptation")) p.caption = `${p.caption}\n\n${CREDIT_MENTION}`.trim();
    for (const k of ["facebook", "instagram"] as const) { const c = p.captions?.[k]; if (c && !c.includes("sous réserve d'acceptation")) p.captions![k] = `${c}\n\n${CREDIT_MENTION}`; }
  }
  return p;
}

/** Principes de copywriting des vidéos courtes (sources : docs/marketing/STUDIO-COPYWRITING.md). */
const COPY_RULES = `Écriture (principes de persuasion des vidéos courtes, appliqués avec douceur) :
- Les 3 premières secondes décident : accroche = UNE promesse précise (un chiffre autorisé, une situation reconnaissable, une question concrète). Pas d'intro, pas de logo, pas de salutation, jamais la marque en premier mot.
- Écart de curiosité (curiosity gap) honnête : l'accroche ouvre une question précise, la vidéo y répond VRAIMENT avant la fin ; jamais de promesse non tenue.
- Rupture de schéma (pattern interrupt) : une phrase inattendue, une comparaison décalée, un contraste visuel au 1er plan ; mais jamais de cri, jamais de peur.
- Spécificité : un fait concret vaut mieux qu'un adjectif (« branchée sur une prise 220 V », « 2 places, 45 km/h », « dès 3 990 € ») ; une seule idée par vidéo.
- Relance à mi-vidéo (re-hook, vers 40 à 60 %) : une phrase courte qui rouvre la curiosité (ex. ${REHOOKS.slice(0, 4).map(r => `« ${r} »`).join(", ")}).
- Phrases de 4 à 10 mots, rythme parlé, une image par phrase (coupe toutes les 1,5 à 3 s). Sous-titres lisibles sans le son.
- Preuve sociale seulement si elle est réelle et visible dans les images (livraison filmée, voiture réelle) ; jamais d'avis, de nombre de clients ou de citation inventés.
- Aversion à la perte utilisée avec douceur : « ce que ça coûte vraiment, frais compris », « la question à poser avant de signer » ; JAMAIS d'urgence artificielle (« plus que 2 », « dernière chance »), jamais de peur, jamais de culpabilisation.
- Ton subtil et rassurant : on informe, on ne fait pas peur, on n'attaque personne. Jamais « arnaque », « voleurs », « scandale », « danger », « mortel ». Aucune promesse de sécurité (« 100 % sûre », « zéro risque »). Jamais d'incitation à conduire après avoir bu (rappeler que les règles d'alcoolémie sont les mêmes).
- UN seul appel à l'action, à la fin, au choix : ${CTA_BANK.map(c => `« ${c} »`).join(" ; ")}. Pas « abonne-toi » + site + commentaire à la fois.
- Ouvertures interdites : « Salut / Bonjour », « Aujourd'hui je vais », « Dans cette vidéo », « Tu savais que », « Regarde », « Voici », « Attention », « Incroyable », « Vous ne devinerez jamais », « NeoDrive… » en premier mot, « STOP ».
- Structures (varie : deux vidéos qui se suivent n'ont jamais la même ; champ "structure") :
${STRUCTURES.map(x => `  "${x.id}" ${x.label} : ${x.how}. Plans : ${x.beats.join(" → ")}`).join("\n")}
- Plans de montage ("beat" de chaque extrait) : ${Object.entries(BEAT_LABELS).map(([k, v]) => `${k} = ${v}`).join(" ; ")}.
- Banque d'accroches par angle (inspire-toi de leur précision, fais-les varier, ne les recopie pas toutes à l'identique) :
${Object.entries(HOOK_BANK).map(([k, hs]) => `  ${k} : ${hs.map(h => `« ${h} »`).join(" ")}`).join("\n")}`;

const RULES = `Faits vérifiés (SEULE source de chiffres ; n'invente aucun autre chiffre, aucun pourcentage, aucune économie chiffrée, aucune statistique) :
${FACTS}
Règles :
- Accroche : 3 à 12 mots, en français oral de TikTok (tutoiement possible), spécifique et vraie. Elle s'affiche en gros pendant les 3 premières secondes ET elle est dite dès la 1re seconde : le sujet doit être compris en 1 à 3 s, même sans le son.
- Originalité : pas d'accroche « monotone » (« Tu savais que… », « Regarde comment… », « 3 questions à poser… » sont usées). Ouvre souvent par une phrase ambiguë ou un manque de curiosité qui oblige à rester (« Pourquoi personne ne vous dit le vrai prix ? »), par une comparaison de prix inattendue (permis, scooter + assurance, trottinette, smartphone, occasion et ses réparations) ou par un sujet du quotidien (${SOCIETY_TOPICS.slice(0, 5).join(", ")}…). La réponse arrive dans la vidéo et elle est vraie : pas de piège à clics.
- Variété : deux propositions qui se suivent n'ont JAMAIS la même famille d'accroche, ni la même thématique, ni la même structure d'ouverture (les 3 premiers mots) ; fais tourner les familles et les thématiques.
- "thematique" (facultatif, au moins un tiers des propositions) : un sujet de société, ton empathique, jamais moqueur ni alarmiste. Inspire-toi des accroches d'exemple (ambiguës, la réponse vraie arrive dans la vidéo), sans les recopier toutes à l'identique :
${THEMATIQUES.map(t => `  "${t.id}" (${t.label}) : ${t.rule}. Exemples : ${t.hooks.map(h => `« ${h} »`).join(" ")}`).join("\n")}
- "hook_family" : la famille d'accroche, parmi :
${HOOK_FAMILIES.map(f => `  "${f.id}" (${f.label}${f.debate ? ", débat" : ""}) : ${f.how}`).join("\n")}
  Au moins la moitié des propositions utilisent une famille « débat ». Une accroche débat contredit une idée reçue ou une objection, elle reste VRAIE (que des faits ci-dessus) et n'insulte personne (ni clients, ni concurrents, ni métiers).
- Vidéo de 15 à 40 secondes. Script de voix off : 45 à 100 mots, phrases courtes, termine par UN appel à l'action (voir plus bas).
- Interdit dans tous les textes : Noël, Google, région parisienne, entrepôt, « STOP », numéro de téléphone, prix revendeur ou usine, « la moins chère de France », toute marque concurrente, tout témoignage ou citation inventés. Le prix d'une voiture s'écrit uniquement « ${PRICE_FROM} » (et le total « dès 4 590 € ») ; les seuls autres montants sont ceux du prix total et des comparaisons ci-dessus, recopiés tels quels avec leurs nuances (« souvent », « environ », « plus de »). Jamais de mensualité hors angle financement.
- Positionnement « vente directe usine » : dis « en direct de l'usine », « vente directe », « sans intermédiaire », « sans concession ». N'écris JAMAIS « on reçoit les voitures », « arrivage », « conteneur », « déchargement », « import » ni rien qui ressemble à un revendeur qui reçoit du stock ; et jamais « notre usine », « nous fabriquons », « nous sommes le fabricant » (NeoDrive n'est pas le fabricant). Ne dis jamais que le stock ou les voitures sont en région parisienne.
- Publicité comparative : ne cite AUCUNE marque ni aucun concurrent ; ne dis jamais « les moins chers » ; parle des concessionnaires en général seulement par des questions ou des faits vérifiables, sans dénigrer.
- Permis suspendu ou annulé : ne dis JAMAIS que la personne peut conduire une voiture sans permis ; dis « vérifie ta décision de justice » (le juge peut interdire tout véhicule à moteur).
- La polémique vise des pratiques (acompte, prix hors taxes, délais), jamais une marque nommée.
- Aucun trou à remplir ([X], [à vérifier]) : écris uniquement ce qui est sûr.
- Ne promets rien hors des faits (pas d'autre garantie que les 2 ans, pas de délai autre que ceux donnés, pas d'économie chiffrée).
- Jamais de nom, d'adresse ou de ville d'un client.
- "voice" : "tts" (voix off lue sur un montage de plusieurs rushes, le son d'origine est coupé) ou "original" (on garde la parole du fondateur face caméra, le script = ce qu'il dit dans les extraits).
- "segments" : avec "original" (plan continu) 1 à 3 extraits qui se suivent, 15 à 40 s au total ; avec "tts", un MONTAGE de 6 à 12 extraits de 1,5 à 3,5 s pris dans AU MOINS 3 rushes différents (idéalement 4 à 6), [{"clip":"id","start":s,"end":s,"beat":"accroche|detail|route|livraison|preuve|cta","why":"…"}] : chaque extrait illustre le temps du script qu'il accompagne (champ "beat", choisi parmi les « plans » indiqués pour chaque clip) dans l'ordre de la structure ; total ≥ durée de la voix off (≈ 2,5 mots par seconde) ; le 1er extrait est l'image la plus forte ; évite les passages marqués ⚠️ ; jamais deux extraits qui se suivent du même rush au même moment ; un clip « déjà utilisé » seulement si nécessaire, et à un autre moment.
- "caption" : légende TikTok (2 à 4 lignes, une question pour les commentaires) ; "hashtags" : 4 à 6 hashtags en français (#voituresanspermis…).
- "facebook" : post Facebook (2 à 4 phrases, ton conversationnel, termine par « Prix livré en 1 minute : easydrive-auto.fr », 1 ou 2 hashtags) ; "instagram" : légende Instagram (2 à 3 phrases, 1 à 3 emojis, puis 5 à 8 hashtags sur une ligne). Chaque texte a sa propre première phrase (pas un copier-coller de la légende TikTok).
${COPY_RULES}
Ce qui marche sur NOTRE compte (priorité absolue) :
- Le fondateur face caméra à côté de la voiture, SANS montage : "voice":"original" et un extrait continu (15 à 40 s) d'un clip « fondateur face caméra », du début d'une phrase à la fin d'une idée. C'est le format de la majorité des propositions quand de tels clips existent.
- Préfère les rushes les plus récents (en tête de liste).
- Les vraies livraisons et les témoignages de clients (seulement les clips avec accord) : aussi en plan continu avec la voix d'origine dès que la parole est bonne.
- Vidéos « voix off » ("tts") en montage multi-rushes : au moins 60 % des propositions (c'est ce qui permet de varier sans fin à partir de la bibliothèque). Une voix off française lit le script sur un montage
  rapide de rushes (coulisses, voiture, route, livraisons avec accord) ; les sous-titres suivent la voix. Script de 50 à 100 mots (20 à 40 s),
  construit selon les principes des vidéos courtes qui font réagir :
  1. Rupture dès la 1re seconde : l'accroche contredit ce que le spectateur croit (« Tout le monde pense que… », « Ils disent que c'est un jouet »),
     car sur TikTok la décision de rester se joue en 1 à 2 s.
  2. Boucle ouverte : annonce une réponse qui arrive plus tard (« … et la raison va vous surprendre », « attendez la fin »),
     l'envie de connaître la suite fait regarder jusqu'au bout (taux de visionnage complet = premier signal de l'algorithme).
  3. Mythe puis réalité : « Le mythe : … / La réalité : … » avec UN seul fait vérifié ci-dessus ; une seule idée par vidéo, pour rester clair en 30 s.
  4. Images qui changent toutes les 2 à 4 s (coupes rapides) pour garder l'attention.
  5. Fin sur UN appel à l'action : une question qui fait réagir (« Vous en pensez quoi ? ») OU le site, pas les deux.
  6. Ouverture de la voix off (grand public) : la 1re phrase dite = une QUESTION ou une PROVOCATION qui fait débattre, AVEC le prix
     « dès 3 990 € » (ex. « Une voiture neuve dès 3 990 € ? Oui, neuve. », « Souvent plus de 8 000 € en concession… et elle, dès 3 990 € ? »).
  7. Écrit pour l'oreille : on parle, on ne lit pas. Phrases de 3 à 10 mots (jamais plus de 15), tutoiement, mots simples, questions
     rhétoriques, contrastes (« Eux : … Elle : … »), une respiration par phrase ; pas de liste, pas de jargon, pas de phrase de brochure.
  La voix off ne cite jamais un client, n'invente aucun témoignage, aucun chiffre, aucune anecdote vécue.
  Champs en plus pour "tts" : "structure" (id de la structure suivie) et "rehook" (la relance de mi-vidéo, 3 à 8 mots, affichée à l'écran au milieu ; elle est AUSSI dite dans le script à cet endroit).
- Ne jamais inventer de paroles : avec "original", "script" = ce qui est réellement dit dans l'extrait (transcription), et l'accroche colle à ce qui est dit.`;

/** Prépare les propositions du jour (complète jusqu'à PER_DAY). */
export async function planDay(db: Db, client: OpenAI, day = parisDay(), wanted = PER_DAY) {
  const existing = await listProposals(db, day);
  const missing = wanted - existing.length;
  if (missing <= 0) return { created: 0, rejected: [] as string[], proposals: existing };
  // Les clips qui marchent passent devant : fondateur face caméra, livraisons et témoignages (avec accord), puis les plus récents.
  // Les rushes récents (moins de 10 jours) passent aussi devant : la bibliothèque grossit, on veut des images neuves.
  const fresh = (it: LibItem) => Date.now() - new Date(it.created_at).getTime() < 10 * 86400000 ? 3 : 0;
  const boost = (it: LibItem) => { const a = A(it); const sc = (a.scenes || []).join(" "); return (a.founder_on_camera ? 2 : 0) + (it.has_client && it.consent ? 2 : 0) + (/livraison|remise-des-cles|client/.test(sc) ? 1 : 0) + (a.quality || 3) + fresh(it); };
  const used = new Map<string, number>(); const used14 = new Map<string, number>(); const usedSegs = new Map<string, string[]>(); const pastSegKeys = new Set<string>();
  const pastHooks: string[] = []; const recentAngles = new Map<string, number>(); const recentFamilies = new Map<string, number>();
  for (let i = 1; i <= 14; i++) for (const p of await listProposals(db, parisDay(new Date(Date.now() - i * 86400000))).catch(() => [])) {
    if (i <= 3) for (const sg of p.segments) used.set(sg.clip, (used.get(sg.clip) || 0) + 1);
    for (const sg of p.segments) { used14.set(sg.clip, (used14.get(sg.clip) || 0) + 1); usedSegs.set(sg.clip, [...(usedSegs.get(sg.clip) || []), `${Math.round(sg.start)}-${Math.round(sg.end)}`]); }
    pastSegKeys.add(segKey(p.segments));
    // Anti-répétition sur le thème : angles et familles d'accroche des vidéos retenues pour TikTok ces derniers jours.
    if (i <= 3 && p.tiktok_pick) recentAngles.set(p.angle, (recentAngles.get(p.angle) || 0) + 1);
    if (i <= 7 && p.hook_family) recentFamilies.set(p.hook_family, (recentFamilies.get(p.hook_family) || 0) + 1);
    if (p.hook) pastHooks.push(p.hook);
  }
  for (const p of existing) { if (p.hook_family) recentFamilies.set(p.hook_family, (recentFamilies.get(p.hook_family) || 0) + 1); }
  for (const p of existing) for (const sg of p.segments) { used.set(sg.clip, (used.get(sg.clip) || 0) + 1); usedSegs.set(sg.clip, [...(usedSegs.get(sg.clip) || []), `${Math.round(sg.start)}-${Math.round(sg.end)}`]); }
  for (const p of existing) pastSegKeys.add(segKey(p.segments));
  // Toute la bibliothèque tourne (nouveaux envois compris) : 25 meilleurs rushes + 20 rushes les moins utilisés ces 14 jours,
  // tirés différemment à chaque série (« Générer plus », tâche planifiée) pour varier les images.
  const all = (await listItems(db, { status: ["analysed"], limit: 1000 })).filter(usable);
  if (!all.length) throw new Error("Aucune vidéo analysée et utilisable dans la bibliothèque (pensez à « Accord du client » pour les clips avec client).");
  const top = [...all].sort((a, b) => boost(b) - boost(a) || b.created_at.localeCompare(a.created_at)).slice(0, 25);
  const seed = createHash("md5").update(`${day}:${existing.length}:${Date.now()}`).digest();
  const shuffle = (it: LibItem) => seed[(it.id.charCodeAt(0) + it.id.length * 7 + (it.id.charCodeAt(it.id.length - 1) || 0)) % seed.length];
  const rest = all.filter(it => !top.includes(it)).sort((a, b) => (used14.get(a.id) || 0) - (used14.get(b.id) || 0) || shuffle(a) - shuffle(b)).slice(0, 30);
  const items = [...top, ...rest];
  const clips = new Map(items.map(i => [i.id, i]));
  const angles = planAngles().map(([k, v]) => `"${k}" : ${v}`).join("\n");
  // Ce qui marche sur nos réseaux (scores relevés chaque nuit sur Facebook et Instagram) : réinjecté dans la consigne.
  const perf = insightsPrompt(await socialInsights(db).catch(() => ({ topHooks: [], weakHooks: [], pillars: {}, styles: {}, scored: 0 })));
  const r = await client.responses.create({
    model: LIB_MODEL(), max_output_tokens: 9000, text: { format: { type: "json_object" } },
    instructions: `Tu es le directeur de contenu TikTok de NeoDrive. Tu fabriques ${missing + 2} propositions de vidéos courtes (9:16) à partir des rushes du fondateur.
Angles possibles (varie, au moins 6 angles différents) :
${angles}
${RULES}${templatesPrompt(pickTemplates(day, checkText))}
Réponds en json : {"proposals":[{"angle":"clé","hook_family":"famille","thematique":"id ou null","structure":"id (tts)","title":"titre interne court","hook":"…","rehook":"… (tts)","voice":"tts|original","script":"…","segments":[…],"caption":"…","hashtags":["…"],"facebook":"…","instagram":"…"}]}`,
    input: `Date : ${day}. Déjà proposé aujourd'hui : ${existing.map(p => `${p.angle} « ${p.hook} »`).join(" ; ") || "rien"}.
Angles déjà publiés sur TikTok ces 3 derniers jours (à éviter, prends d'autres angles) : ${[...recentAngles.keys()].join(", ") || "aucun"}.
Familles d'accroche les plus utilisées cette semaine (à varier) : ${[...recentFamilies.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ×${n}`).join(", ") || "aucune"}.
${perf ? perf + "\n" : ""}\nAccroches des 14 derniers jours (interdit de les reprendre ou de commencer pareil) : ${pastHooks.slice(0, 60).map(h => `« ${h} »`).join(" ; ") || "aucune"}.\nVariété des montages : prends d'autres points de départ que les extraits déjà utilisés (indiqués par clip), des durées différentes (15 à 40 s), et recombine 2 à 3 rushes différents dans un même montage quand c'est possible.\nExtraits déjà utilisés (à éviter) : ${[...usedSegs.entries()].filter(([id]) => clips.has(id)).map(([id, xs]) => `${id} : ${Array.from(new Set(xs)).slice(0, 6).join(", ")}`).join(" ; ") || "aucun"}.\nClips disponibles :\n${catalog(items, used)}\nRéponds en json.`,
  });
  const j = JSON.parse(r.output_text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/, "")) as { proposals?: Record<string, unknown>[] };
  // Anti-doublon : la même combinaison extraits + accroche n'est jamais fabriquée deux fois (toute la table), ni les mêmes extraits en 14 jours.
  const keys = (j.proposals || []).map(raw => { const x = toProposal(day, raw, clips); return "reject" in x ? null : x.combo_key; }).filter((k): k is string => !!k);
  const known = new Set<string>();
  if (keys.length && await hasTable(db)) { const { data } = await db.from("video_proposals").select("combo_key").in("combo_key", keys); for (const x of (data || []) as { combo_key: string }[]) known.add(x.combo_key); }
  const rejected: string[] = []; const created: Proposal[] = [];
  const recentSegs = await recentSegments(db, 3);
  // Originalité : une ouverture (3 premiers mots) ou une accroche trop proche d'une vidéo du jour ou des 14 derniers jours est refusée.
  const seen = [...existing.map(p => p.hook), ...pastHooks]; const ok: Proposal[] = [];
  for (const raw of j.proposals || []) {
    const p = toProposal(day, raw, clips);
    if ("reject" in p) { rejected.push(`${String(raw.angle)} : ${p.reject}`); continue; }
    if (seen.some(h => sameOpening(h, p.hook))) { rejected.push(`${p.angle} : ouverture trop proche d'une accroche récente (« ${p.hook} »)`); continue; }
    if (p.combo_key && known.has(p.combo_key)) { rejected.push(`${p.angle} : mêmes extraits et même accroche qu'une vidéo déjà fabriquée`); continue; }
    if (pastSegKeys.has(segKey(p.segments))) { rejected.push(`${p.angle} : mêmes extraits qu'une vidéo récente`); continue; }
    // Espacement : en montage voix off, au plus la moitié des extraits peut reprendre un passage utilisé ces 3 derniers jours.
    if (p.voice === "tts" && p.segments.length >= 2 && p.segments.filter(x => overlapsUsed(recentSegs, x)).length > p.segments.length / 2) { rejected.push(`${p.angle} : trop d'extraits déjà utilisés ces 3 derniers jours`); continue; }
    if (p.combo_key) known.add(p.combo_key); pastSegKeys.add(segKey(p.segments));
    seen.push(p.hook); ok.push(p);
  }
  // Variété : deux propositions qui se suivent n'ont jamais la même famille d'accroche ni la même ouverture.
  let prev = existing[existing.length - 1] || null; const t0 = Date.now();
  while (ok.length && created.length < missing) {
    const i = ok.findIndex(p => !prev || ((!p.hook_family || p.hook_family !== prev.hook_family) && (!p.thematique || p.thematique !== prev.thematique) && openingKey(p.hook) !== openingKey(prev.hook)));
    if (i < 0) { rejected.push(...ok.map(p => `${p.angle} : même famille d'accroche ou thématique que la vidéo précédente`)); break; }
    const p = ok.splice(i, 1)[0];
    p.created_at = new Date(t0 + created.length).toISOString();
    created.push(await saveProposal(db, p)); prev = p;
  }
  return { created: created.length, rejected, proposals: [...existing, ...created] };
}

/** « Refaire » : nouvelle version d'une proposition avec la remarque du fondateur. */
export async function redoProposal(db: Db, client: OpenAI, p: Proposal, feedback: string) {
  const items = (await listItems(db, { status: ["analysed"], limit: 300 })).filter(usable).slice(0, 45);
  const clips = new Map(items.map(i => [i.id, i]));
  // Voisines du jour : la nouvelle version ne reprend ni leur famille d'accroche (vidéos qui se suivent) ni leur ouverture.
  const sameDay = await listProposals(db, p.day).catch(() => [] as Proposal[]);
  const at = sameDay.findIndex(x => x.id === p.id);
  const near = [sameDay[at - 1], sameDay[at + 1]].filter((x): x is Proposal => !!x && at >= 0);
  const others = sameDay.filter(x => x.id !== p.id);
  const variety = `\nAutres vidéos du jour (ne reprends pas leur ouverture) : ${others.map(x => `${x.hook_family || "?"} « ${x.hook} »`).join(" ; ") || "aucune"}.\nFamilles interdites pour cette vidéo (vidéos voisines) : ${near.map(x => x.hook_family).filter(Boolean).join(", ") || "aucune"}. Thématiques interdites (voisines) : ${near.map(x => x.thematique).filter(Boolean).join(", ") || "aucune"} ; thématiques déjà prises ce jour : ${others.map(x => x.thematique).filter(Boolean).join(", ") || "aucune"}.`;
  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await client.responses.create({
      model: LIB_MODEL(), max_output_tokens: 2500, text: { format: { type: "json_object" } },
      instructions: `Tu es le directeur de contenu TikTok de NeoDrive. Refais UNE proposition de vidéo en tenant compte de la remarque du fondateur.\n${RULES}${templatesPrompt(pickTemplates(p.day, checkText, 4, 8))}${lastErr ? `\nLa version précédente a été refusée par le contrôle : ${lastErr}. Corrige.` : ""}\nRéponds en json : {"angle":"clé","hook_family":"famille","thematique":"id ou null","structure":"id (tts)","title":"…","hook":"…","rehook":"… (tts)","voice":"tts|original","script":"…","segments":[…],"caption":"…","hashtags":["…"],"facebook":"…","instagram":"…"}`,
      input: `Angles : ${p.angle === DEALER_ANGLE ? DEALER_ANGLE : planAngles().map(([k]) => k).join(", ")}.${variety}\nProposition actuelle : ${JSON.stringify({ angle: p.angle, title: p.title, hook: p.hook, voice: p.voice, script: p.script, segments: p.segments, caption: p.caption })}\nRemarque du fondateur : « ${feedback} »\nClips disponibles :\n${catalog(items, new Map())}\nRéponds en json.`,
    });
    const j = JSON.parse(r.output_text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/, "")) as Record<string, unknown>;
    const n = toProposal(p.day, j, clips);
    if ("reject" in n) { lastErr = n.reject; continue; }
    if (n.hook_family && near.some(x => x.hook_family === n.hook_family)) { lastErr = `même famille d'accroche (${n.hook_family}) qu'une vidéo voisine`; continue; }
    if (n.thematique && near.some(x => x.thematique === n.thematique)) { lastErr = `même thématique (${n.thematique}) qu'une vidéo voisine`; continue; }
    const twin = others.find(x => sameOpening(x.hook, n.hook)); if (twin) { lastErr = `ouverture trop proche de « ${twin.hook} »`; continue; }
    const saved = await saveProposal(db, { ...n, id: p.id, created_at: p.created_at, feedback, published: false, attempts: 0, tiktok_pick: p.tiktok_pick, tiktok_rank: p.tiktok_rank, daily_candidate: p.daily_candidate ?? false, ...(p.regen_reason !== undefined ? { regen_reason: null } : {}) });
    if (p.render_path) await db.storage.from(BUCKET).remove([p.render_path]).catch(() => null);
    return saved;
  }
  throw new Error("La nouvelle version ne respecte pas les règles (" + lastErr + "). Reformulez la remarque.");
}

// ───────────── rendu ─────────────
async function ff(args: string[], timeout = 200000) {
  try { await run(await ffmpegPath(), ["-y", "-hide_banner", "-loglevel", "error", ...args], { timeout, maxBuffer: 8 * 1024 * 1024 }); }
  catch (e) {
    // Message lisible : la vraie cause (fin de stderr, délai dépassé, mémoire) au lieu de la ligne de commande tronquée.
    const x = e as { stderr?: string; killed?: boolean; signal?: string; code?: number };
    const why = x.killed || x.signal === "SIGTERM" ? `délai dépassé (${Math.round(timeout / 1000)} s)` : x.signal === "SIGKILL" ? "arrêté (mémoire insuffisante probable)" : `code ${x.code ?? "?"}`;
    const tail = String(x.stderr || "").trim().split("\n").slice(-3).join(" | ").slice(-260);
    throw new Error(`ffmpeg ${why}${tail ? " : " + tail : ""}`);
  }
}

async function tts(client: OpenAI, text: string, voice = "coral") {
  const model = process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
  // Voix expressive (direction de jeu + débit) ; sans le réglage de débit si le modèle le refuse ; en dernier recours tts-1 (voix féminine).
  const tries: Parameters<OpenAI["audio"]["speech"]["create"]>[0][] = [
    { model, voice, input: text, response_format: "mp3", instructions: TTS_STYLE, speed: TTS_SPEED },
    { model, voice, input: text, response_format: "mp3", instructions: TTS_STYLE },
    { model: "tts-1-hd", voice: voice === "coral" ? "nova" : voice, input: text, response_format: "mp3", speed: TTS_SPEED },
  ];
  let last: unknown = null;
  for (const t of tries) {
    try { const r = await client.audio.speech.create(t); return Buffer.from(await r.arrayBuffer()); }
    catch (e) { last = e; console.error("[fabrique] voix off", t.model, String((e as Error).message || e).slice(0, 200)); }
  }
  throw last instanceof Error ? last : new Error("Voix off impossible");
}

/** Allonge les extraits (dans les limites des clips) pour couvrir la voix off. */
function extend(segs: Segment[], clips: Map<string, LibItem>, need: number) {
  const out = segs.map(x => ({ ...x }));
  let total = out.reduce((a, x) => a + x.end - x.start, 0);
  for (let pass = 0; pass < 6 && total < need; pass++) {
    for (const x of out) {
      if (total >= need) break;
      const D = clips.get(x.clip)?.duration || x.end;
      const vis = (A(clips.get(x.clip)!).pii || []).filter(p => p.visual);
      const add = Math.min(need - total, 3, D - x.end);
      const ne = x.end + add;
      if (add > 0.2 && !vis.some(p => x.start < p.end + 0.5 && ne > p.start - 0.5)) { x.end = Math.round(ne * 10) / 10; total += add; }
    }
  }
  return { segs: out, total };
}

/** Passages de rushes utilisés ces derniers jours (espacement des réutilisations). */
export async function recentSegments(db: Db, days = 3, exceptId?: string) {
  const m = new Map<string, [number, number][]>();
  if (!(await hasTable(db))) return m;
  const { data } = await db.from("video_proposals").select("id,segments").gte("day", parisDay(new Date(Date.now() - days * 86400000))).limit(600);
  for (const r of (data || []) as { id: string; segments: Segment[] }[]) if (r.id !== exceptId) for (const x of r.segments || []) m.set(x.clip, [...(m.get(x.clip) || []), [x.start, x.end]]);
  return m;
}
const overlapsUsed = (used: Map<string, [number, number][]>, x: { clip: string; start: number; end: number }) => (used.get(x.clip) || []).some(([a, b]) => Math.min(b, x.end) - Math.max(a, x.start) > 1);

/** Montage voix off : coupes de 1,5 à 3,5 s, au moins 3 rushes différents, chaque plan choisi pour le temps du script
 * (structure → plans), passages récents évités. Complète avec les moments forts des autres rushes de la bibliothèque. */
export function fillCuts(segs: Segment[], clips: Map<string, LibItem>, pool: LibItem[], need: number, structure: string | null, used: Map<string, [number, number][]>, seedStr: string, opts: { stock?: boolean; avoid?: Set<string> } = {}) {
  const MAXCUT = 3.5;
  const out: Segment[] = [];
  // Les extraits longs proposés par l'IA sont découpés en coupes courtes (on garde le début, le meilleur du passage).
  for (const x of segs) {
    if (x.end - x.start <= MAXCUT + 0.5) { out.push({ ...x }); continue; }
    let a = x.start; let n = 0;
    while (a + 1.5 <= x.end && n < 2) { const b = Math.min(x.end, a + 3); out.push({ ...x, start: Math.round(a * 10) / 10, end: Math.round(b * 10) / 10 }); a = b + 0.5; n++; }
  }
  let total = out.reduce((t, x) => t + x.end - x.start, 0);
  const beats = (STRUCTURES.find(x => x.id === structure) || STRUCTURES[parseInt(createHash("md5").update(seedStr).digest("hex").slice(0, 4), 16) % STRUCTURES.length]).beats;
  const vis = (it: LibItem) => (A(it).pii || []).filter(q => q.visual);
  const taken = (clip: string, a: number, b: number) => out.some(x => x.clip === clip && Math.min(b, x.end) - Math.max(a, x.start) > 0.2);
  // Candidats : moments forts (puis débuts de rush) des rushes utilisables, hors stock, hors passages utilisés récemment.
  const h = (k: string) => parseInt(createHash("md5").update(seedStr + k).digest("hex").slice(0, 6), 16);
  // Rushes 4K exclus des plans ajoutés (leur décodage est trop lent pour la limite de 5 minutes de la fonction).
  const light = (it: LibItem) => (it.width || 0) * (it.height || 0) <= 1920 * 1088;
  const cands = pool.filter(it => usable(it) && (opts.stock ? !containerLook(it) : !stockLook(it)) && light(it) && !opts.avoid?.has(it.id)).flatMap(it => {
    const ms = (A(it).best_moments || []).map(m => [m.start, m.end, Number(m.score) || 3] as [number, number, number]);
    if (!ms.length) ms.push([0.5, Math.min(it.duration || 0, 4), 2]);
    return ms.map(([a, b, score]) => ({ it, a: Math.max(0, a), b: Math.min(it.duration || 0, Math.max(b, a + 2.5)), beats: clipBeats(it), score }));
  }).filter(c => c.b - c.a >= 1.5 && !vis(c.it).some(q => c.a < q.end + 0.5 && Math.min(c.b, c.a + MAXCUT) > q.start - 0.5) && !overlapsUsed(used, { clip: c.it.id, start: c.a, end: Math.min(c.b, c.a + MAXCUT) }))
    // Meilleurs plans d'abord (mouvement, vraie voiture, livraison, moment fort), avec une part de hasard pour varier d'une vidéo à l'autre.
    .map(c => ({ ...c, prio: clipScore(c.it) + (c.score - 3) + (h(c.it.id + c.a) % 1000) / 250 }))
    .sort((x, y) => y.prio - x.prio);
  let bi = Math.min(out.length, beats.length - 1);
  const distinct = () => new Set(out.map(x => x.clip)).size;
  for (let guard = 0; guard < 40 && out.length < 10 && (total < need || distinct() < 3); guard++) {
    // Temps de la structure dans l'ordre, puis les temps du milieu en boucle (le plan de fin reste le dernier).
    const beat = bi < beats.length - 1 ? beats[bi] : beats[1 + ((bi - 1) % Math.max(1, beats.length - 2))];
    const last = out[out.length - 1];
    // 3 à 6 rushes différents par vidéo : au-delà de 6, on reprend un rush déjà présent, à un autre moment.
    const inVideo = new Set(out.map(x => x.clip)); const full = inVideo.size >= 4;
    const ok = (c: typeof cands[number]) => c.it.id !== last?.clip && !taken(c.it.id, c.a, c.b) && (!full || inVideo.has(c.it.id));
    const c = cands.find(c => ok(c) && c.beats.includes(beat) && !out.slice(-3).some(x => x.clip === c.it.id)) || cands.find(ok)
      || cands.find(c => c.it.id !== last?.clip && !taken(c.it.id, c.a, c.b));
    if (!c) break;
    const len = Math.min(c.b - c.a, 2 + (h(c.it.id) % 15) / 10, need - total > 1.5 ? MAXCUT : Math.max(1.5, need - total));
    clips.set(c.it.id, c.it);
    // Les plans ajoutés s'insèrent avant le plan de fin (le dernier extrait reste le plan de l'appel à l'action).
    const seg: Segment = { clip: c.it.id, start: Math.round(c.a * 10) / 10, end: Math.round((c.a + len) * 10) / 10, why: `plan ${beat}`, beat };
    if (out.length >= 2 && total >= need * 0.5) out.splice(out.length - 1, 0, seg); else out.push(seg);
    total += seg.end - seg.start; bi++;
  }
  return total >= need ? { segs: out, total } : extend(out, clips, need);
}

export async function renderProposal(db: Db, client: OpenAI, p: Proposal) {
  const dir = path.join(tmpdir(), "fabrique", p.id);
  await mkdir(dir, { recursive: true });
  const relays: { close: () => void }[] = [];
  // Durée de chaque étape du rendu (journal Vercel) : repérer ce qui ralentit avant la limite de 5 minutes.
  const T0 = Date.now(); const laps: string[] = []; const lap = (k: string) => { laps.push(`${k} ${((Date.now() - T0) / 1000).toFixed(1)}s`); console.info("[fabrique] étape", p.id, laps[laps.length - 1]); };
  try {
    const clips = new Map<string, LibItem>();
    for (const sg of p.segments) if (!clips.has(sg.clip)) { const it = await getItem(db, sg.clip); if (it && usable(it)) clips.set(it.id, it); }
    let segs = p.segments.filter(sg => clips.has(sg.clip));
    if (!segs.length) throw new Error("Les extraits ne sont plus disponibles (vidéo supprimée ou sans accord client).");

    // Voix off d'abord : sa durée fixe la longueur de la vidéo.
    let voice: { file: string; duration: number } | null = null; let voiceWords: Transcript | null = null;
    if (p.voice === "tts" && p.script) {
      const buf = await tts(client, p.script, pickVoice(p.id + (p.combo_key || "")));
      const vf = path.join(dir, "voix.mp3"); await writeFile(vf, buf);
      voice = { file: vf, duration: (await probe(vf)).duration || 20 }; lap("voix");
      try {
        const tr = await client.audio.transcriptions.create({ file: await toFile(buf, "voix.mp3"), model: "whisper-1", language: "fr", response_format: "verbose_json", timestamp_granularities: ["word"] });
        voiceWords = { text: tr.text || "", words: (tr.words || []).map(w => ({ w: w.word, s: Math.round((w.start + 0.3) * 100) / 100, e: Math.round((w.end + 0.3) * 100) / 100 })), segments: [] };
      } catch { voiceWords = null; }
      lap("transcription");
      // Montage multi-rushes : coupes courtes calées sur les temps du script, complétées depuis toute la bibliothèque.
      let pool = (await listItems(db, { status: ["analysed"], limit: 1000 })).filter(usable);
      // Vidéos du jour : jamais de plan où le fondateur parle face caméra sous la voix off ; revendeurs : plans de stock (lots) en priorité.
      const dealer = p.angle === DEALER_ANGLE;
      let avoid: Set<string> | undefined;
      if (p.daily_candidate) {
        const d = dailyPool(pool, dealer); const lots = d.filter(lotsLook); pool = dealer && lots.length >= 4 ? lots : d;
        // Pas le même rush dans deux vidéos du jour : extraits de l'IA et plans ajoutés pris ailleurs, si la bibliothèque le permet.
        const other = await dailyClipsUsed(db, p.day, p.id).catch(() => new Set<string>());
        if (other.size && pool.filter(it => !other.has(it.id)).length >= 6) {
          avoid = other;
          const fresh = segs.filter(x => !other.has(x.clip)); if (fresh.length >= 2) segs = fresh;
        }
      }
      segs = fillCuts(segs, clips, pool, voice.duration + 0.9, p.structure || null, await recentSegments(db, 3, p.id), p.id + (p.combo_key || ""), { stock: dealer, avoid }).segs; lap(`montage ${segs.length} coupes`);
    }

    // Assemblage des extraits en une vidéo 1080x1920 (fond flou si horizontal). Lire un rush par requêtes de plages sur le stockage
    // est très lent (chaque saut de lecture rouvre une connexion) : chaque rush est TÉLÉCHARGÉ d'un bloc dans /tmp, découpé en
    // une passe (tous ses extraits), puis effacé avant le suivant (place limitée). Avec une voix off, le son d'origine n'est pas lu.
    const hasAudio = new Map<string, boolean>();
    const download = async (id: string) => {
      const it = clips.get(id)!;
      const { data } = await db.storage.from(BUCKET).createSignedUrl(it.path, 3600);
      if (!data?.signedUrl) throw new Error("Vidéo introuvable : " + it.name);
      const r = await fetch(data.signedUrl, { cache: "no-store" });
      if (!r.ok || !r.body) throw new Error(`Téléchargement impossible (${r.status}) : ${it.name}`);
      const file = path.join(dir, `rush-${id}.mp4`);
      await pipeline(Readable.fromWeb(r.body as unknown as import("node:stream/web").ReadableStream), createWriteStream(file));
      if (!voice) hasAudio.set(id, (await probe(file, "5M")).hasAudio);
      lap(`téléchargé ${id.slice(-4)} ${((await stat(file)).size / 1e6).toFixed(0)} Mo`);
      return file;
    };
    const urls = new Map<string, string>();
    // Groupes : extraits d'un même rush qui se suivent presque, lus en une seule passe.
    const groups: { clip: string; a: number; b: number; idx: number[] }[] = [];
    for (const [i, x] of segs.entries()) {
      // Fichier local : un saut de lecture ne coûte rien, on ne décode que les extraits (regroupés seulement s'ils se touchent presque).
      const g = groups.find(g => g.clip === x.clip && x.start < g.b + 1 && x.end > g.a - 1 && Math.max(g.b, x.end) - Math.min(g.a, x.start) <= 8);
      if (g) { g.a = Math.min(g.a, x.start); g.b = Math.max(g.b, x.end); g.idx.push(i); } else groups.push({ clip: x.clip, a: x.start, b: x.end, idx: [i] });
    }
    const partOf = new Map<number, string>(); const segErr: string[] = [];
    const cutGroup = async (g: typeof groups[number]) => {
      const ci = clips.get(g.clip); const vertical = !!ci?.width && !!ci?.height && Math.abs(ci.width / ci.height - 9 / 16) < 0.03;
      const audio = hasAudio.get(g.clip); const span = (g.b - g.a).toFixed(2); const n = g.idx.length;
      // Rush déjà vertical 9:16 : simple mise à l'échelle (plus rapide) ; sinon fond flou.
      const f: string[] = [vertical ? `[0:v]fps=30,scale=1080:1920:flags=fast_bilinear,setsar=1,format=yuv420p,split=${n}${g.idx.map((_, k) => `[s${k}]`).join("")}`
        : `[0:v]fps=30,scale='min(iw,1080)':-2:flags=fast_bilinear,split[b][m];[b]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=10:2,scale=1080:1920,setsar=1[bg];[m]scale=1080:1920:force_original_aspect_ratio=decrease,setsar=1[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuv420p,split=${n}${g.idx.map((_, k) => `[s${k}]`).join("")}`,
        `${audio ? "[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad" : "[1:a]anull"},asplit=${n}${g.idx.map((_, k) => `[t${k}]`).join("")}`];
      const outs: string[] = [];
      g.idx.forEach((si, k) => {
        const x = segs[si]; const s0 = (x.start - g.a).toFixed(2), s1 = (x.end - g.a).toFixed(2); const part = path.join(dir, `part${si}.ts`);
        f.push(`[s${k}]trim=start=${s0}:end=${s1},setpts=PTS-STARTPTS[v${k}]`, `[t${k}]atrim=start=${s0}:end=${s1},asetpts=PTS-STARTPTS[a${k}]`);
        outs.push("-map", `[v${k}]`, "-map", `[a${k}]`, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-r", "30", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", part);
        partOf.set(si, part);
      });
      try {
        // Plan continu long (face caméra, 15 à 40 s) : le délai suit la durée de l'extrait (avant : 90 s fixes, dépassés sur les rushes
        // lourds) ; décodage sur tous les cœurs.
        const limit = Math.min(170000, Math.max(90000, Math.round((g.b - g.a) * 5000)));
        await ff(["-threads", "0", "-skip_loop_filter", "all", "-ss", g.a.toFixed(2), "-t", span, "-i", urls.get(g.clip)!, ...(audio ? [] : ["-f", "lavfi", "-t", span, "-i", "anullsrc=r=48000:cl=stereo"]), "-filter_complex", f.join(";"), ...outs], limit);
      } catch (e) { for (const si of g.idx) partOf.delete(si); segErr.push(`${g.clip}@${g.a}: ${(e as Error).message.slice(0, 160)}`); console.error("[fabrique] extraits écartés", p.id, segErr[segErr.length - 1]); }
      lap(`rush ${g.clip.slice(-4)} (${n} extraits)`);
    };
    // Téléchargement du rush suivant pendant le découpage du rush en cours ; fichier effacé dès qu'il est découpé.
    const order = [...new Set(groups.map(g => g.clip))];
    let nextDl: Promise<string> | null = order.length ? download(order[0]) : null;
    for (const [k, id] of order.entries()) {
      let file: string | null = null;
      try { file = await nextDl!; } catch (e) { segErr.push(`${id}: ${(e as Error).message.slice(0, 160)}`); }
      // /tmp est limité (512 Mo) : le rush suivant n'est pris d'avance que si les deux tiennent ensemble.
      const next = k + 1 < order.length ? order[k + 1] : null;
      const fits = !!next && (clips.get(id)!.size || 0) + (clips.get(next)!.size || 0) < 350e6;
      nextDl = next && fits ? download(next) : null;
      nextDl?.catch(() => null);
      if (!file) { for (const g of groups.filter(g => g.clip === id)) for (const si of g.idx) partOf.delete(si); if (next && !nextDl) { await rm(path.join(dir, `rush-${id}.mp4`), { force: true }).catch(() => null); nextDl = download(next); nextDl.catch(() => null); } continue; }
      urls.set(id, file);
      for (const g of groups.filter(g => g.clip === id)) await cutGroup(g);
      await rm(file, { force: true }).catch(() => null);
      if (next && !nextDl) { nextDl = download(next); nextDl.catch(() => null); }
    }
    const kept = segs.filter((_, i) => partOf.has(i)); const parts = segs.map((_, i) => partOf.get(i)).filter((x): x is string => !!x);
    const keptLen = kept.reduce((a, x) => a + x.end - x.start, 0);
    if (!kept.length || (voice ? keptLen < voice.duration - 0.3 : keptLen < 12)) throw new Error(`Assemblage impossible : ${segErr.join(" ; ").slice(0, 400) || "aucun extrait"}`);
    segs = kept;
    const list = path.join(dir, "parts.txt"); await writeFile(list, parts.map(f => `file '${f}'`).join("\n"));
    const joined = path.join(dir, "assemble.mp4");
    await ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-bsf:a", "aac_adtstoasc", "-movflags", "+faststart", joined], 60000);
    lap("collage");
    // Le rendu final prend 1 à 2 minutes : au-delà de 3 minutes déjà passées, on s'arrête proprement (erreur notée, nouvel essai plus tard)
    // plutôt que d'être coupé par la limite de 5 minutes de la fonction sans rien enregistrer.
    if (Date.now() - T0 > 180000) throw new Error(`Rendu trop long (${laps.join(" · ")})`);
    const D = (await probe(joined)).duration || segs.reduce((a, x) => a + x.end - x.start, 0);

    // Ligne de temps assemblée : parole d'origine et infos personnelles parlées à masquer.
    const words: Transcript["words"] = []; const masks: { start: number; end: number; label: string }[] = [];
    let off = 0;
    for (const x of segs) {
      const it = clips.get(x.clip)!; const tr = (it.transcript || {}) as Partial<Transcript>;
      for (const w of tr.words || []) if (w.s >= x.start && w.e <= x.end) words.push({ w: w.w, s: Math.round((w.s - x.start + off) * 100) / 100, e: Math.round((w.e - x.start + off) * 100) / 100 });
      for (const m of A(it).pii || []) if (!m.visual && m.start < x.end && m.end > x.start) masks.push({ start: Math.max(0, Math.max(m.start, x.start) - x.start + off - PAD), end: Math.min(x.end, m.end) - x.start + off + PAD, label: m.label || "Info personnelle" });
      off += x.end - x.start;
    }
    const useVoice = !!voice;
    const overlays: { text: string; start: number; end: number | null; position: "top" | "center" | "bottom" }[] = [];
    if (p.hook) overlays.push({ text: p.hook, start: 0, end: Math.min(3.5, D), position: "top" });
    // Relance à mi-vidéo (re-hook) : 2 secondes à l'écran vers 45 % de la vidéo.
    if (p.rehook && D > 14) overlays.push({ text: p.rehook, start: Math.round(D * 0.45 * 10) / 10, end: Math.round((D * 0.45 + 2.2) * 10) / 10, position: "top" });
    const credit = /financ|€\s*\/\s*mois|par mois|mensualit/i.test(`${p.script} ${p.hook}`);
    if (credit) overlays.push({ text: CREDIT_ONSCREEN, start: 0, end: null, position: "bottom" });
    // Carton de fin : l'adresse du site pendant les 2,5 dernières secondes.
    if (D > 8) overlays.push({ text: "www.easydrive-auto.fr", start: Math.max(3.6, D - 2.5), end: D, position: "center" });
    const plan = sanitizePlan({
      ...defaultPlan(), cuts: [], subtitles: true, frame: "auto", maskMode: useVoice ? "silence" : "beep",
      // Avec une voix off, le son d'origine est entièrement coupé (renderVideo) : on n'entend jamais le fondateur sous la voix.
      masks: useVoice ? [] : masks.map((m, i) => ({ id: `p${i}`, ...m, kind: "autre", source: "ia", on: true })),
      overlays: overlays.map((o, i) => ({ id: `o${i}`, ...o })),
      originalVolume: useVoice ? 0 : 1, music: { enabled: true, volume: useVoice ? 0.1 : 0.06 },
      voiceover: { enabled: false, scenario: "libre", text: "", voice: "coral", audioPath: null, audioText: null, duck: 0.15 },
    }, D);
    plan.voiceover = { ...plan.voiceover, duck: 0 };
    const out = path.join(dir, "rendu.mp4");
    // Musique : départ et volume variés d'une vidéo à l'autre.
    const h = parseInt(createHash("md5").update(p.id).digest("hex").slice(0, 6), 16);
    plan.music = { ...plan.music, volume: useVoice ? [0.08, 0.1, 0.12][h % 3] : 0.06 };
    const base = { src: joined, out, work: dir, plan, D, musicOffset: h % 90, width: 1080, height: 1920, hasAudio: true, voice, transcript: useVoice ? voiceWords : { text: "", words, segments: [] }, subtitlesUnmasked: useVoice };
    let res: { duration: number };
    try { res = await renderVideo({ ...base, burnText: true }); }
    catch (e) { console.error("[fabrique] rendu avec textes", String((e as { stderr?: string }).stderr || e).slice(0, 300)); res = await renderVideo({ ...base, burnText: false }); }
    lap("rendu final");
    console.info("[fabrique] étapes", p.id, laps.join(" · "));
    const buf = await readFile(out);
    const renderPath = `fabrique/${p.day}/${p.id}-${Date.now()}.mp4`;
    const { error } = await db.storage.from(BUCKET).upload(renderPath, buf, { contentType: "video/mp4", upsert: true });
    if (error) throw new Error("Enregistrement du rendu impossible : " + error.message);
    if (p.render_path) await db.storage.from(BUCKET).remove([p.render_path]).catch(() => null);
    // render_v 2 : rendu avec le son d'origine entièrement coupé sous la voix off (contrôle « son » avant publication).
    return saveProposal(db, { ...p, segments: segs, status: "rendered", render_path: renderPath, duration: Math.round(res.duration * 10) / 10, error: null, render_v: RENDER_V });
  } catch (e) { console.error("[fabrique] étapes avant échec", p.id, laps.join(" · ")); throw e; } finally {
    relays.forEach(r => r.close());
    await rm(dir, { recursive: true, force: true }).catch(() => null);
  }
}

/** Rend la prochaine proposition en attente du jour (une par appel). */
export async function renderNext(db: Db, client: OpenAI, day = parisDay()) {
  let list = await listProposals(db, day);
  const stale = Date.now() - 8 * 60000;
  // « Les vidéos du jour » d'abord : propositions écrites pour la liste du jour, en attente ou à réessayer.
  let next = list.find(p => p.daily_candidate && p.status === "draft") || list.find(p => p.daily_candidate && p.status === "error" && p.attempts < 3)
    || list.find(p => p.status === "draft") || list.find(p => p.status === "rendering" && new Date(p.updated_at).getTime() < stale && p.attempts < 3)
    || list.find(p => p.status === "error" && p.attempts < 2);
  // File de re-fabrication : vidéos des 6 jours précédents remises en brouillon (réécrites, ou son corrigé), non publiées.
  for (let i = 1; i <= 6 && !next; i++) {
    const l = await listProposals(db, parisDay(new Date(Date.now() - i * 86400000))).catch(() => [] as Proposal[]);
    const n = l.find(p => !p.published && (p.status === "draft" || (p.status === "rendering" && new Date(p.updated_at).getTime() < stale && p.attempts < 3)));
    if (n) { list = l; next = n; }
  }
  if (!next) return { rendered: null as Proposal | null, remaining: 0 };
  await saveProposal(db, { ...next, status: "rendering", attempts: (next.attempts || 0) + 1 });
  try {
    const done = await renderProposal(db, client, next);
    return { rendered: done, remaining: list.filter(p => p.id !== next.id && (p.status === "draft" || p.status === "rendering")).length };
  } catch (e) {
    const m = (e as Error).message.slice(0, 300);
    console.error("[fabrique] rendu", next.id, m, String((e as { stderr?: string }).stderr || "").slice(0, 300));
    await saveProposal(db, { ...next, status: "error", error: m, attempts: (next.attempts || 0) + 1 });
    throw e;
  }
}

/** File « à réécrire » (regen_reason) : réécrit UNE proposition non publiée des 7 derniers jours avec « Refaire »,
 * puis renderNext la refabrique. Si la réécriture échoue, une voix off est quand même refabriquée (son d'origine coupé). */
export async function regenNext(db: Db, client: OpenAI) {
  if (!(await hasTable(db))) return null;
  const { data, error } = await db.from("video_proposals").select("*").not("regen_reason", "is", null).eq("published", false)
    .gte("day", parisDay(new Date(Date.now() - 7 * 86400000))).order("day", { ascending: false }).order("created_at", { ascending: true }).limit(1);
  if (error || !data?.length) return null;
  const p = (await withSideCaptions(db, [data[0] as Proposal]))[0];
  try { return await redoProposal(db, client, p, String(p.regen_reason)); }
  catch (e) {
    await saveProposal(db, { ...p, regen_reason: null, ...(p.voice === "tts" && p.status === "rendered" ? { status: "draft" as const } : {}) });
    throw e;
  }
}

// ───────────── sélection quotidienne « À publier sur TikTok » ─────────────
export const TIKTOK_PER_DAY = 4;
const pubText = (p: Proposal) => [p.hook, p.script, p.caption, p.hashtags.join(" "), p.captions?.facebook || "", p.captions?.instagram || ""].join("\n");
/** Vidéo publiable telle quelle : fabriquée, 15 à 40 s (tolérance), hors financement, textes conformes aux règles du fondateur. */
export function publishable(p: Proposal) {
  if (p.status !== "rendered" || !p.render_path || NOT_PUBLIC.has(p.angle)) return false;
  if ((p.duration || 0) < 12 || (p.duration || 0) > 45) return false;
  if (/€\s*\/\s*mois|par mois|mensualit|financ/i.test(pubText(p))) return false;
  if (!audioOk(p)) return false;
  return !publicCheck(pubText(p)) && !checkText(pubText(p));
}

/** Choisit 3 à 4 vidéos du jour à publier sur TikTok (puis Facebook / Instagram) : angles et familles d'accroche tous différents,
 * angles peu publiés ces 3 derniers jours d'abord, accroches « débat » privilégiées. Ne retire jamais une vidéo déjà choisie. */
export async function pickForTikTok(db: Db, day = parisDay(), wanted = TIKTOK_PER_DAY) {
  const list = await listProposals(db, day);
  const picked = list.filter(p => p.tiktok_pick).sort((a, b) => (a.tiktok_rank || 0) - (b.tiktok_rank || 0));
  if (picked.length >= wanted) return { picked, added: 0 };
  const recent = new Map<string, number>(); const recentHooks: string[] = [];
  for (let i = 1; i <= 3; i++) for (const p of await listProposals(db, parisDay(new Date(Date.now() - i * 86400000))).catch(() => [])) if (p.tiktok_pick) { recent.set(p.angle, (recent.get(p.angle) || 0) + 1); recentHooks.push(p.hook); }
  // Pénalité de similarité sur l'accroche d'ouverture (déjà choisies aujourd'hui et ces 3 derniers jours) : pas deux débuts pareils.
  const alike = (p: Proposal) => [...picked.map(x => x.hook), ...recentHooks].some(h => sameOpening(h, p.hook));
  const score = (p: Proposal) => (p.voice === "tts" && picked.filter(x => x.voice === "tts").length < 2 ? 3 : 0) + (familyOf(p.hook_family)?.debate ? 3 : 0) + (p.hook_family ? 1 : 0) - 2 * (recent.get(p.angle) || 0)
    + ((p.duration || 0) >= 15 && (p.duration || 0) <= 40 ? 2 : 0) + (p.voice === "original" ? 1 : 0) - (alike(p) ? 4 : 0);
  const pool = list.filter(p => !p.tiktok_pick && p.angle !== DEALER_ANGLE && publishable(p)).sort((a, b) => score(b) - score(a) || a.created_at.localeCompare(b.created_at));
  const angles = new Set(picked.map(p => p.angle)); const fams = new Set(picked.map(p => p.hook_family).filter(Boolean));
  let added = 0;
  for (const pass of [0, 1]) for (const p of pool) {
    if (picked.length >= wanted) break;
    if (picked.some(x => x.id === p.id) || angles.has(p.angle)) continue;
    if (pass === 0 && ((p.hook_family && fams.has(p.hook_family)) || (p.thematique && picked.some(x => x.thematique === p.thematique)) || picked.some(x => sameOpening(x.hook, p.hook)))) continue;
    const n = await saveProposal(db, { ...p, tiktok_pick: true, tiktok_rank: picked.length + 1 });
    picked.push(n); angles.add(p.angle); if (p.hook_family) fams.add(p.hook_family); added++;
  }
  return { picked, added };
}

/** Réserve visée : environ 20 vidéos fraîches (5 derniers jours), fabriquées, publiables, ni publiées ni envoyées sur TikTok. */
export const BUFFER = 20;
/** Production continue : au moins DAILY_TARGET nouvelles vidéos chaque jour (même si la réserve est pleine), au plus DAILY_MAX
 * tant que la réserve n'est pas pleine. */
export const DAILY_TARGET = 8;
export const DAILY_MAX = 16;
/** Plafond de propositions par jour (« Générer plus » et tâche planifiée). */
export const MAX_PER_DAY = 60;
/** Vidéos fraîches prêtes (réserve) : candidates à l'envoi automatique dans la boîte de réception TikTok. */
export async function freshReady(db: Db, days = 5) {
  const out: Proposal[] = [];
  if (await hasTable(db)) {
    const { data } = await db.from("video_proposals").select("*").eq("status", "rendered").eq("published", false).is("tiktok_inbox_at", null)
      .gte("day", parisDay(new Date(Date.now() - days * 86400000))).order("created_at", { ascending: false }).limit(300);
    out.push(...((data || []) as Proposal[]));
  } else for (let i = 0; i <= days; i++) out.push(...(await listProposals(db, parisDay(new Date(Date.now() - i * 86400000))).catch(() => [])).filter(p => p.status === "rendered" && !p.published && !p.tiktok_inbox_at));
  return out.filter(publishable);
}

/** Vidéos choisies pour TikTok sur les derniers jours (page « À publier sur TikTok »). */
export async function listTikTokPicks(db: Db, days = 7) {
  const out: Proposal[] = [];
  for (let i = 0; i < days; i++) out.push(...(await listProposals(db, parisDay(new Date(Date.now() - i * 86400000))).catch(() => [])).filter(p => (p.tiktok_pick || p.tiktok_inbox_at) && p.render_path));
  return out.sort((a, b) => b.day.localeCompare(a.day) || (a.tiktok_rank || 0) - (b.tiktok_rank || 0));
}

/** Légende TikTok complète (texte + hashtags) prête à coller. */
export const tiktokCaption = (p: Proposal) => `${p.caption.trim()}${p.hashtags.length ? "\n\n" + p.hashtags.join(" ") : ""}`;

// ───────────── Remix : rushes où le fondateur parle, sa vraie voix (pas de voix off) ─────────────
/** Rangs de « Les vidéos du jour » réservés aux remix (environ 2 vidéos sur 5), délai avant de remixer à nouveau le même rush,
 * durée visée après coupe des silences (publiable : 12 à 45 s). */
export const REMIX_RANKS = [1, 3];
const REMIX_GAP_DAYS = 14;
const REMIX_MIN = 20, REMIX_MAX = 42;
/** Phrases que Whisper invente sur une piste sans parole (musique, bruit) : jamais comptées comme parole. */
const WHISPER_JUNK = /sous-titr|amara\.org|merci d'avoir regard|abonnez-vous|n'oubliez pas de vous abonner/i;
const trOf = (it: LibItem) => (it.transcript || {}) as Partial<Transcript>;

/** Rush où quelqu'un parle vraiment. La transcription mot à mot est faite UNE fois à l'analyse du rush (video-analysis, Whisper) et
 * gardée dans la fiche de la bibliothèque : rien n'est retranscrit ici. Fondateur face caméra (ou parole sur au moins la moitié du rush,
 * sans client), au moins 20 s de parole, débit d'une vraie parole. */
export function talkingClip(it: LibItem) {
  // Sa vraie voix est publiée : seulement les vidéos vérifiées (pas de message privé).
  if (!videoApproved(it) || !usable(it) || containerLook(it) || (it.size || 0) > 300e6) return false;
  const tr = trOf(it); const lines = (tr.segments || []).filter(x => !WHISPER_JUNK.test(x.t));
  const speech = lines.reduce((n, x) => n + Math.max(0, x.e - x.s), 0);
  const words = (tr.words || []).length;
  const a = A(it); const face = !!a.founder_on_camera || (a.scenes || []).includes("fondateur-face-camera");
  return speech >= REMIX_MIN && words >= 50 && words / Math.max(1, speech) >= 1.6 && (face || (!it.has_client && speech >= 0.5 * (it.duration || 0)));
}

/** Vidéo du téléphone vérifiée avant publication (pas un message privé, pas de client, prix et mots à jour). */
export const videoApproved = (it: Pick<LibItem, "tags">) => (it.tags || []).includes("ok-publication");

/** Rush publiable TEL QUEL (sans montage, son d'origine) sur Facebook / Instagram : aucune personne qui pourrait être un client
 * sans accord (fiche, analyse ou étiquettes), aucune info personnelle (rien n'est bipé ni flouté), jamais de conteneur ni de stock,
 * format accepté par Instagram, et parole conforme aux règles publiques (mots interdits, prix « dès 3 990 € », concurrents).
 * Renvoie la raison du refus, ou null. */
export function rawPostable(it: LibItem): string | null {
  if (!usable(it)) return "pas analysé ou client sans accord";
  const a = A(it); const look = [...(a.scenes || []), ...(it.tags || [])].join(" ");
  if ((it.has_client || a.client_present || /\bclient/.test(look)) && !it.consent) return "client sans accord";
  if ((a.pii || []).length) return "info personnelle (non bipée en brut)";
  if (containerLook(it) || stockLook(it)) return "conteneur ou stock";
  if (!/\.(mp4|m4v|mov)$/i.test(it.path) || (it.duration || 0) < 3 || (it.duration || 0) > 180 || (it.size || 0) > 250e6) return "format ou durée";
  if ((Number(a.quality) || 3) < 3) return "qualité";
  const said = (trOf(it).segments || []).filter(x => !WHISPER_JUNK.test(x.t)).map(x => x.t).join(" ") || (WHISPER_JUNK.test(String(trOf(it).text || "")) ? "" : String(trOf(it).text || ""));
  const spoken = normSpeech(said);
  const bad = publicCheck(spoken) || (COMPETITORS.exec(spoken)?.[0] ? "concurrent cité" : null);
  return bad ? `parole : ${bad}` : null;
}
/** Instagram (Reels) : 1920 px de côté au plus et 25 Mb/s au plus ; Facebook accepte plus. */
export const rawIgSafe = (it: LibItem) => Math.max(it.width || 0, it.height || 0) <= 1920 && (!it.duration || (it.size || 0) * 8 / it.duration <= 25e6);
/** Intérêt d'un rush publié tel quel : intérêt visuel, fondateur face caméra (il parle, le son est gardé), qualité. */
export const rawScore = (it: LibItem) => clipScore(it) + (A(it).founder_on_camera ? 2 : 0) + ((Number(A(it).quality) || 3) - 3);
/** Texte dit dans le rush (sans les phrases inventées par Whisper), pour la légende. */
export const rawSpeech = (it: LibItem) => normSpeech((trOf(it).segments || []).filter(x => !WHISPER_JUNK.test(x.t)).map(x => x.t).join(" "));

/** Prix dit à l'oral (« à partir de 3990 euros ») réécrit dans la seule forme autorisée, « dès 3 990 € » (texte et contrôles). */
const normSpeech =(t: string) => t.replace(/(?<![\p{L}\p{N}])(?:(?:à|a) partir de\s+|(?:dès|des|à|a|pour|de)\s+)?3[\s  .]?990\s*(?:€|euros?(?!\p{L}))/giu, " dès 3 990 €").replace(/\s+/g, " ").trim();
const FILLER = /^(euh|heu|bon|donc|alors|et|voilà|voila|ouais|ok|okay|bah|ben)\b/i;
const STRONG = /dès 3 990 €|prix|\bneuves?\b|permis|14 ans|livr|électrique|recharge|garantie|acompte|usine|intermédiaire|concession|pourquoi|vraiment|jamais|tout le monde|sans permis/gi;
/** Force d'une phrase d'ouverture : question, mots qui accrochent (prix, neuve, permis…), longueur parlée ; « euh, donc… » pénalisé. */
function lineScore(t: string) {
  const n = t.split(/\s+/).filter(Boolean).length;
  return (/\?/.test(t) ? 2 : 0) + Math.min(3, (normSpeech(t).match(STRONG) || []).length) + (n >= 4 && n <= 16 ? 1 : 0) - (FILLER.test(t.trim()) ? 2 : 0) - (n < 3 ? 2 : 0);
}
/** Passages parlés de [a, b] d'après les mots horodatés : les silences de plus de `gap` secondes sont retirés. */
function speechPieces(words: Transcript["words"], a: number, b: number, D: number, gap: number): [number, number][] {
  const ws = words.filter(w => w.s >= a - 0.05 && w.e <= b + 0.05 && w.e > w.s);
  if (!ws.length) return [[a, b]];
  const out: [number, number][] = []; let s0 = ws[0].s, e0 = ws[0].e;
  for (const w of ws.slice(1)) { if (w.s - e0 > gap) { out.push([s0, e0]); s0 = w.s; } e0 = Math.max(e0, w.e); }
  out.push([s0, e0]);
  return out.map(([x, y]) => [Math.max(0, Math.round((x - 0.12) * 100) / 100), Math.min(D, Math.round((y + 0.2) * 100) / 100)]);
}
export type RemixWin = { start: number; end: number; pieces: [number, number][]; len: number; text: string; score: number };
/** Fenêtres de 20 à 42 s (silences coupés) qui commencent au début d'une phrase et finissent en fin de phrase, classées : phrase
 * d'ouverture forte, moments forts de l'analyse, débit ; passages avec une info personnelle dite (bip) ou visible écartés ou pénalisés. */
export function remixWindows(it: LibItem): RemixWin[] {
  const tr = trOf(it); const D = it.duration || 0; const a = A(it); const words = tr.words || [];
  const lines = (tr.segments || []).filter(x => x.t && x.e > x.s && !WHISPER_JUNK.test(x.t));
  const vis = (a.pii || []).filter(p => p.visual); const spoken = (a.pii || []).filter(p => !p.visual);
  const out: RemixWin[] = [];
  for (let i = 0; i < lines.length; i++) {
    let best: RemixWin | null = null;
    for (let j = i; j < lines.length && lines[j].e - lines[i].s <= REMIX_MAX * 1.6; j++) {
      const st = lines[i].s, en = lines[j].e;
      if (vis.some(p => st < p.end + 0.5 && en > p.start - 0.5)) break;
      let pieces = speechPieces(words, st, en, D, 0.6); if (pieces.length > 14) pieces = speechPieces(words, st, en, D, 1.2);
      const len = pieces.reduce((n, [x, y]) => n + y - x, 0);
      if (len > REMIX_MAX) break;
      const endOk = /[.!?…]$/.test(lines[j].t.trim()) || j === lines.length - 1 || lines[j + 1].s - lines[j].e > 0.6;
      if (len < REMIX_MIN || !endOk) continue;
      const text = normSpeech(lines.slice(i, j + 1).map(x => x.t).join(" "));
      const ms = (a.best_moments || []).filter(m => m.start < en && m.end > st);
      const score = 2 * lineScore(lines[i].t) + ms.reduce((n, m) => n + (Number(m.score) || 3) - 2.5, 0) + (ms.some(m => /accroche/.test(m.kind) && Math.abs(m.start - st) < 3) ? 2 : 0)
        + Math.min(2, text.split(/\s+/).length / Math.max(1, len) - 1.5) - 3 * spoken.filter(p => p.start < en && p.end > st).length + (len >= 25 && len <= 38 ? 1 : 0);
      best = { start: st, end: en, pieces, len: Math.round(len * 10) / 10, text, score: Math.round(score * 10) / 10 };
      if (len >= 30) break;
    }
    if (best) out.push(best);
  }
  return out.sort((x, y) => y.score - x.score);
}

const REMIX_TAGS = ["#voituresanspermis", "#neodrive", "#voitureelectrique", "#permisam"];
/** Accroche (en haut de l'écran) et légendes d'un remix, écrites sur ce que le fondateur dit vraiment ; mêmes contrôles que les autres
 * vidéos. Repli : une accroche proposée à l'analyse du rush, si elle passe les contrôles. */
async function remixTexts(client: OpenAI, it: LibItem, w: RemixWin) {
  const hookIssue = (h: string) => { const n = h.split(/\s+/).filter(Boolean).length; return checkText(h) || weakOpening(h) || (n < 3 || n > 13 ? `accroche de ${n} mots (3 à 12)` : null); };
  let lastErr = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await client.responses.create({
        model: LIB_MODEL(), max_output_tokens: 1500, text: { format: { type: "json_object" } },
        instructions: `Tu es le directeur de contenu TikTok de NeoDrive. La vidéo est un extrait où le fondateur parle face caméra avec SA VRAIE VOIX (aucune voix off), sous-titré. Tu écris seulement l'accroche affichée en haut de l'écran pendant les 3 premières secondes, et les légendes.\n${RULES}\nAccroche : 3 à 12 mots, fidèle à ce qu'il dit dans l'extrait (n'invente rien), une question ou une provocation vraie qui donne envie de rester ; seul prix permis : « ${PRICE_FROM} » ; jamais Noël, Google, région parisienne, entrepôt, « le moins cher », numéro de téléphone, prix revendeur ou usine.${lastErr ? `\nVersion précédente refusée par le contrôle : ${lastErr}. Corrige.` : ""}\nRéponds en json : {"hook":"…","hook_family":"${FAMILY_IDS.join("|")}","title":"titre interne court","caption":"2 à 3 lignes TikTok qui finissent par une question, puis « Ton prix livré : easydrive-auto.fr »","hashtags":["…"],"facebook":"…","instagram":"…"}`,
        input: `Ce qu'il dit dans l'extrait (${Math.round(w.len)} s) : « ${w.text.slice(0, 1500)} »\nRésumé du rush : ${String(A(it).summary || "").slice(0, 300)}\nRéponds en json.`,
      });
      const j = JSON.parse(r.output_text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/, "")) as Record<string, unknown>;
      const t = {
        hook: s(j.hook, 120), title: s(j.title, 90), caption: s(j.caption, 900),
        hashtags: (Array.isArray(j.hashtags) ? j.hashtags : []).map(h => "#" + String(h).replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter(h => h.length > 2).slice(0, 8),
        hook_family: FAMILY_IDS.includes(String(j.hook_family)) ? String(j.hook_family) : null,
        facebook: s(j.facebook, 1200) || undefined, instagram: s(j.instagram, 1500) || undefined,
      };
      const bad = hookIssue(t.hook) || checkText(t.title, t.caption, t.hashtags.join(" "), t.facebook || "", t.instagram || "")
        || (/financ|mensualit|par mois|€\s*\/\s*mois|cr[ée]dit/i.test(`${t.hook} ${t.caption} ${t.facebook || ""} ${t.instagram || ""}`) ? "pas de financement" : null);
      if (!bad && t.caption) return t;
      lastErr = bad || "légende vide";
    } catch (e) { lastErr = (e as Error).message.slice(0, 120); }
  }
  const h = (A(it).hooks || []).map(x => s(x, 120)).find(x => !hookIssue(x));
  if (!h) throw new Error(lastErr || "aucune accroche conforme");
  return { hook: h, title: h, caption: `${h}\n\nEt toi, t'en penses quoi ?\nTon prix livré : easydrive-auto.fr`, hashtags: REMIX_TAGS, hook_family: null, facebook: undefined, instagram: undefined };
}

/** Écrit jusqu'à `count` remix pour la liste du jour (brouillons prioritaires, fabriqués par renderNext avec le son d'origine) :
 * rushes parlés jamais remixés ces 14 derniers jours, meilleure fenêtre de chacun (phrase la plus forte en premier, silences coupés),
 * texte dit conforme aux règles (prix, mots interdits, chiffres). Sous-titres : transcription du rush ; accroche en haut. */
export async function planRemix(db: Db, client: OpenAI, day: string, count: number) {
  const rejected: string[] = []; let created = 0;
  if (count <= 0 || !(await hasTable(db))) return { created, rejected };
  const talking = (await listItems(db, { status: ["analysed"], limit: 1000 })).filter(talkingClip);
  if (!talking.length) return { created, rejected: ["aucun rush parlé dans la bibliothèque"] };
  const { data } = await db.from("video_proposals").select("segments").eq("angle", REMIX_ANGLE).gte("day", parisDay(new Date(Date.now() - REMIX_GAP_DAYS * 86400000))).limit(300);
  const recent = new Set(((data || []) as { segments: Segment[] }[]).flatMap(r => (r.segments || []).map(x => x.clip)));
  const seed = createHash("md5").update(`${day}:remix`).digest();
  const jitter = (id: string) => seed[(id.charCodeAt(id.length - 1) + id.length * 7) % seed.length] / 255;
  const cands = talking.filter(it => !recent.has(it.id)).map(it => {
    const wins = remixWindows(it).filter(w => { const bad = checkText(w.text); if (bad) rejected.push(`${it.id} : ${bad}`); return !bad; });
    return { it, w: wins[0], rank: wins.length ? wins[0].score + (Number(A(it).quality) || 3) - 3 + jitter(it.id) : -1e9 };
  }).filter(c => c.w).sort((a, b) => b.rank - a.rank);
  if (!cands.length) return { created, rejected: [`aucun rush parlé disponible (${talking.length} rushes parlés, tous remixés ces ${REMIX_GAP_DAYS} jours ou sans passage conforme)`, ...rejected.slice(0, 4)] };
  for (const { it, w } of cands.slice(0, count + 3)) {
    if (created >= count) break;
    let t: Awaited<ReturnType<typeof remixTexts>>;
    try { t = await remixTexts(client, it, w); } catch (e) { rejected.push(`${it.id} : ${(e as Error).message}`); continue; }
    const now = new Date().toISOString();
    const p: Proposal = {
      id: pid(), day, angle: REMIX_ANGLE, title: t.title || t.hook, hook: t.hook, script: s(w.text, 700), voice: "original",
      segments: w.pieces.map(([a, b]) => ({ clip: it.id, start: a, end: b, why: "parole du fondateur" })),
      caption: t.caption, hashtags: t.hashtags.length ? t.hashtags : REMIX_TAGS, status: "draft", render_path: null, duration: null, error: null, feedback: null,
      published: false, attempts: 0, created_at: now, updated_at: now, captions: { facebook: t.facebook, instagram: t.instagram },
      hook_family: t.hook_family, tiktok_pick: false, tiktok_rank: null, thematique: null, rehook: null, structure: null, daily_candidate: true,
    };
    p.combo_key = comboKey(p.segments, p.hook);
    await saveProposal(db, p); created++;
  }
  return { created, rejected };
}

// ───────────── « Les vidéos du jour » : 5 vidéos par jour (4 grand public + 1 revendeurs) ─────────────
/** Rangs 1 à 4 : grand public (ce sont elles qui partent dans la boîte de réception TikTok) ; rang 5 : revendeurs (Facebook / Instagram). */
export const DAILY_CLIENT = 4;
export const DAILY_DEALER_RANK = 5;
export const DAILY_COUNT = DAILY_CLIENT + 1;
/** Plafond de propositions « vidéos du jour » écrites par jour (si l'IA ou le rendu échouent souvent). */
const DAILY_MAX_TRIES = 24;
const nb = (t: string) => t.replace(/[  ]/g, " ");
const DEBATE_IDS = HOOK_FAMILIES.filter(f => f.debate).map(f => f.id);
const CLIENT_ANGLES = ["prix_total", "comparaison_prix", "pourquoi_prix", "societe", "idees_recues", "electrique", "permis_am", "prix_velo"];
const DEALER_THEMES = [
  "les marges et le volume : acheter par lots, en direct de l'usine, sans intermédiaire",
  "la qualité du produit : voiture neuve 100 % électrique, stable, châssis et carrosserie en acier, garantie 2 ans",
  "l'accompagnement du revendeur et les pièces détachées",
  "la récupération des voitures par lots, préparées, prêtes à vendre",
  "un marché qui grandit : ados dès 14 ans avec le permis AM, seniors, ZFE, prix du carburant",
  "la vente directe : en direct de l'usine, sans intermédiaire, un concept qui fonctionne déjà",
];

/** Texte d'une vidéo du jour conforme à la demande du fondateur. Renvoie la raison du refus, ou null.
 * Grand public : voix off, accroche « débat » avec un prix, « dès 3 990 € » dans le script, un seul appel : demander son prix (site / rappel).
 * Revendeurs : voix off, AUCUN prix ni montant, jamais « fabricant », un seul appel : nous contacter (site). */
export function dailyCopyIssue(p: Pick<Proposal, "voice" | "angle" | "hook" | "script" | "caption" | "hook_family" | "captions" | "title" | "rehook">): string | null {
  if (p.voice !== "tts") return "voix off obligatoire (son d'origine coupé)";
  const all = nb([p.hook, p.script, p.caption, p.title, p.rehook || "", p.captions?.facebook || "", p.captions?.instagram || ""].join("\n"));
  const k = ctaKinds(p.script);
  if (p.angle === DEALER_ANGLE) {
    if (/€|\beuros?\b|%|\bHT\b|\bTTC\b/i.test(all)) return "revendeurs : aucun prix ni montant";
    if (/fabricant|constructeur|notre usine|nos usines/i.test(all)) return "revendeurs : jamais « fabricant » ni « notre usine »";
    if (/entrep[oô]t|conteneur|container|arrivage/i.test(all)) return "revendeurs : ni entrepôt, ni conteneur, ni arrivage (dire « récupérer par lots »)";
    if (k.join() !== "site") return "revendeurs : un seul appel, nous contacter sur le site";
    return null;
  }
  if (/financ|mensualit|par mois|€\s*\/\s*mois|cr[ée]dit/i.test(all)) return "pas de financement ni de crédit dans les vidéos du jour (aucun #financement)";
  if (!DEBATE_IDS.includes(String(p.hook_family))) return "accroche « débat » obligatoire";
  if (!/dès (3 990|4 590) €/.test(nb(p.script))) return "le script doit citer « dès 3 990 € »";
  // Ouverture : le prix est dit dans la 1re ou la 2e phrase de la voix off (question ou provocation avec « dès 3 990 € »).
  const sentences = nb(p.script).split(/(?<=[.!?…])\s+/).filter(Boolean);
  if (!/dès (3 990|4 590) €/.test(sentences.slice(0, 2).join(" "))) return "la voix off doit ouvrir sur une question ou une provocation avec « dès 3 990 € » (1re ou 2e phrase)";
  const long = sentences.find(x => x.split(/\s+/).filter(Boolean).length > 18);
  if (long) return `phrase trop longue pour la voix off (« ${long.slice(0, 60)}… ») : phrases courtes, style parlé`;
  if (!/€|prix|pay|paie|co[uû]t|cher/i.test(p.hook)) return "accroche sans prix (« dès 3 990 € », « plus de 8 000 € », « prix »…)";
  if (k.join() !== "site") return "un seul appel à l'action : demander son prix (site ou rappel)";
  return null;
}
/** Vidéo prête pour la liste du jour : fabriquée avec le son d'origine coupé, publiable, texte conforme ; ou remix écrit pour la liste
 * (voix d'origine du fondateur, publiable). */
export const dailyReady = (p: Proposal) => p.status === "rendered" && !p.published && !p.tiktok_inbox_at && (p.angle === REMIX_ANGLE
  ? p.voice === "original" && !!p.daily_candidate && publishable(p)
  : p.voice === "tts" && (p.render_v || 0) >= RENDER_V
    && (p.angle === DEALER_ANGLE ? !!p.render_path && (p.duration || 0) >= 12 && (p.duration || 0) <= 45 && !publicCheck(pubText(p)) && !checkText(pubText(p)) : publishable(p)) && !dailyCopyIssue(p));

function dailyPrompt(kind: "client" | "dealer", n: number, day: string) {
  if (kind === "dealer") {
    const theme = DEALER_THEMES[Math.floor(new Date(day + "T12:00:00Z").getTime() / 86400000) % DEALER_THEMES.length];
    return `MISSION DU JOUR (prioritaire sur toutes les consignes ci-dessus) : ${n} propositions pour la vidéo « Revendeurs » (B2B) du jour, "angle":"revendeurs", "voice":"tts" (voix de synthèse, le son d'origine est coupé).
Public : garages, concessions, vendeurs de motos et scooters qui veulent vendre la voiture sans permis. Vouvoiement.
Base (texte du fondateur, à retravailler et à varier chaque jour, jamais recopié à l'identique) : « Vous avez une concession ou un garage et vous voulez prendre la vague de la voiture sans permis ? Vous êtes au bon endroit. Voitures sans permis neuves, vendues par lots, à prix de gros, en direct de l'usine, sans intermédiaire : vous achetez très bas, vous faites de belles marges et du volume. Un concept qui fonctionne déjà. Un produit de qualité, stable, châssis en acier. Vous pouvez récupérer les voitures directement par lots. Vous voulez vous développer dans la voiture sans permis ces deux prochaines années ? Contactez-nous. »
Thème principal du jour : ${theme}.
Règles revendeurs : AUCUN prix, AUCUN montant, AUCUN pourcentage, aucune marge ni gain chiffrés ; jamais « fabricant », « constructeur », « notre usine », « nous fabriquons » (dire « en direct de l'usine, sans intermédiaire ») ; jamais « entrepôt » (dire « récupérer les voitures par lots ») ; jamais conteneur, arrivage, import ; ne commence pas par « Bonjour » ; aucune marque.
Ouverture de la voix off : une question ou une provocation qui interpelle les pros dès la 1re phrase (ex. « Votre garage vend-il déjà de la sans permis ? », « Vos clients vous la demandent. Vous l'avez ? »), puis phrases courtes (3 à 10 mots), ton direct et conversationnel, jamais un texte de brochure.
Accroche (3 à 12 mots) qui interpelle les pros, ex. « Garagistes : la sans permis, c'est maintenant. », « Concession ou garage ? Faites du volume en sans permis. » ; "hook_family" : "question", "fait" ou "fondateur".
Script : 60 à 95 mots ; termine par UN seul appel : « Contactez-nous sur easydrive-auto.fr, rubrique Devenir partenaire. » (aucune question pour les commentaires).
Extraits : 6 à 10 coupes, en priorité les rushes marqués « LOTS » (plusieurs voitures ensemble, stock, remorque chargée).
"caption", "facebook", "instagram" : ton professionnel B2B pour garages et concessions, ils finissent par « Devenir partenaire : easydrive-auto.fr/devenir-partenaire » ; hashtags pro (#garage #concession #voituresanspermis #partenaire #revendeur).`;
  }
  return `MISSION DU JOUR (prioritaire sur toutes les consignes ci-dessus) : ${n} propositions GRAND PUBLIC pour « Les vidéos du jour » du fondateur. Voix off de synthèse obligatoire ("voice":"tts") : le son d'origine est coupé, on n'entend jamais le fondateur. But : faire débattre ET faire demander son prix (appeler, être rappelé).
- "angle" parmi : ${CLIENT_ANGLES.join(", ")} (tous différents) ; "hook_family" OBLIGATOIREMENT une famille « débat » : ${DEBATE_IDS.join(", ")}.
- Débat / polémique assumé, toujours vrai et respectueux (une idée par vidéo, toutes différentes) :
  1) le vrai prix : « souvent plus de 8 000 € en concession » face à « dès 3 990 € en direct de l'usine, sans intermédiaire » ;
  2) le carburant : le plein augmente, elle se recharge sur une prise 220 V (aucun coût chiffré) ;
  3) le permis B : souvent plus de 1 500 € d'auto-école et des mois d'attente, ou une voiture neuve dès 14 ans avec le permis AM ;
  4) le pouvoir d'achat : réservation sans acompte, paiement à la livraison, dès 4 590 € tout compris livrée et immatriculée ;
  5) les comparaisons : scooter 50 cm³ (souvent environ 2 000 € plus l'assurance, sous la pluie), voiture d'occasion (souvent plus de 1 000 € par an de frais), leasing (des mensualités pour une voiture qui ne vous appartient pas, SANS chiffre), smartphone (souvent plus de 1 000 €).
- Accroche (3 à 12 mots, affichée en gros) : une question ou une provocation avec un prix (idéalement « dès 3 990 € ») qui fait réagir dès la 1re seconde. Exemples à varier (ne pas recopier) : « Pourquoi payer souvent plus de 8 000 € ? Elle : dès 3 990 € », « Voiture neuve dès 3 990 € : t'y crois ? », « Scooter ou voiture neuve dès 3 990 € ? », « Une voiture neuve au prix d'un scooter ? », « Ton permis B ou une voiture dès 3 990 € ? ».
- OUVERTURE OBLIGATOIRE du script (c'est ce qu'on entend en premier) : une question ou une provocation qui fait débattre, avec « dès 3 990 € » dans la 1re phrase (au plus tard la 2e). Exemples à varier (ne pas recopier) : « Une voiture neuve dès 3 990 € ? Oui, neuve. » ; « Dès 3 990 €, une vraie voiture. Tu me crois ? » ; « Tu paierais souvent plus de 8 000 € ? Elle, c'est dès 3 990 €. » ; « Ton scooter, ou une voiture neuve dès 3 990 € ? ».
- CHAQUE script contient mot pour mot « dès 3 990 € » (ou « dès 4 590 € » pour le prix tout compris), 55 à 95 mots, relance à mi-vidéo ("rehook").
- Style parlé, pas robotique : phrases de 3 à 10 mots (jamais plus de 15), tutoiement, questions rhétoriques, contrastes courts (« Eux : souvent plus de 8 000 €. Elle : dès 3 990 €. »), un rythme qui claque ; jamais de phrase de brochure ni d'énumération.
- Positionnement : « en direct de l'usine, sans intermédiaire, sans concession » ; jamais « notre usine », « nous fabriquons », « nous sommes le fabricant » ; jamais de prix revendeur ; jamais région parisienne, Noël ni Google.
- Jamais de financement, de crédit ni de mensualité (ni dans les textes, ni en hashtag).
- Les SEULS montants permis, à recopier EXACTEMENT avec leur mot d'avant : « dès 3 990 € », « dès 4 590 € », « souvent plus de 8 000 € », « souvent plus de 1 500 € », « souvent environ 2 000 € », « souvent plus de 1 000 € », « 150 € » (carte grise), « 350 € » (livraison et préparation de la Confort et de la Confort Plus), « 450 à 890 € » (livraison de l'Essentielle selon la zone). Jamais « à 3 990 € », « de 3 990 € », « pour 3 990 € », « de 8 000 € » sans « souvent plus de ».
- Provocation oui, mais jamais insultant ni moqueur (ni les gens, ni les métiers, ni les concessions), jamais de peur, jamais de fausse urgence (« plus que », « dernière chance »), jamais « les moins chers ».
- Fin du script : UN seul appel à l'action pour demander son prix, au choix : « Ton prix livré chez toi en une minute sur easydrive-auto.fr, ou demande à être rappelé. » ; « Demande ton prix livré sur easydrive-auto.fr : on te rappelle. ». Pas de question pour les commentaires dans le script.
- "caption" TikTok : 2 à 3 lignes qui lancent le débat et finissent par une question (« Et toi, tu choisis quoi ? », « Team scooter ou team voiture ? ») puis « Ton prix livré : easydrive-auto.fr ».
- Extraits : 6 à 10 coupes dans au moins 3 rushes différents (la liste ne contient aucun plan du fondateur face caméra).`;
}

/** Écrit de nouvelles propositions pour la liste du jour (grand public ou revendeurs), enregistrées en brouillon prioritaire. */
export async function planDaily(db: Db, client: OpenAI, day: string, kind: "client" | "dealer", count: number) {
  const dealer = kind === "dealer";
  let pool = dailyPool((await listItems(db, { status: ["analysed"], limit: 1000 })).filter(usable), dealer);
  if (pool.length < 3) throw new Error("Pas assez de rushes légers et utilisables pour les vidéos du jour.");
  // Rushes déjà montés dans une autre vidéo du jour : retirés du catalogue tant qu'il en reste assez.
  const today = await dailyClipsUsed(db, day).catch(() => new Set<string>());
  if (today.size && pool.filter(it => !today.has(it.id)).length >= 12) pool = pool.filter(it => !today.has(it.id));
  const recent = await recentSegments(db, 14);
  const usedN = (it: LibItem) => (recent.get(it.id) || []).length;
  const seed = createHash("md5").update(`${day}:${kind}:${Date.now()}`).digest();
  const mix = (it: LibItem) => seed[(it.id.charCodeAt(it.id.length - 1) + it.id.length * 13) % seed.length];
  // Plans en mouvement, vraies voitures et livraisons d'abord ; un rush souvent utilisé ces 14 jours recule ; une part de hasard pour varier.
  const rank = (it: LibItem) => clipScore(it) - 1.5 * Math.min(4, usedN(it)) + mix(it) / 128;
  const order = (xs: LibItem[]) => [...xs].sort((a, b) => rank(b) - rank(a));
  const lots = dealer ? order(pool.filter(lotsLook)).slice(0, 30) : [];
  const items = dealer ? [...lots, ...order(pool.filter(it => !lots.includes(it))).slice(0, 15)] : order(pool).slice(0, 45);
  const clips = new Map(items.map(i => [i.id, i]));
  const { data: hk } = await db.from("video_proposals").select("hook").gte("day", parisDay(new Date(Date.now() - 14 * 86400000))).order("created_at", { ascending: false }).limit(120);
  const pastHooks = ((hk || []) as { hook: string }[]).map(x => x.hook).filter(Boolean);
  const rejected: string[] = []; const created: Proposal[] = []; const seen = [...pastHooks]; const t0 = Date.now();
  // Jusqu'à 3 séries d'écriture dans le même passage (moins de 2 minutes) : les refus de la série précédente sont renvoyés à l'IA.
  for (let round = 0; round < 3 && created.length < count && (round === 0 || Date.now() - t0 < 110000); round++) {
  const r = await client.responses.create({
    model: LIB_MODEL(), max_output_tokens: 9000, text: { format: { type: "json_object" } },
    instructions: `Tu es le directeur de contenu TikTok de NeoDrive.\n${RULES}\n\n${dailyPrompt(kind, count - created.length + 3, day)}${rejected.length ? `\nRefusées par le contrôle à la série précédente (corrige ces erreurs) : ${rejected.slice(-8).join(" ; ")}.` : ""}${created.length ? `\nDéjà retenues (ne pas reprendre leur idée ni leur ouverture) : ${created.map(p => `« ${p.hook} »`).join(" ; ")}.` : ""}\nRéponds en json : {"proposals":[{"angle":"clé","hook_family":"famille","thematique":"id ou null","structure":"id","title":"titre interne court","hook":"…","rehook":"…","voice":"tts","script":"…","segments":[…],"caption":"…","hashtags":["…"],"facebook":"…","instagram":"…"}]}`,
    input: `Date : ${day}.\nAccroches des 14 derniers jours (interdit de les reprendre ou de commencer pareil) : ${pastHooks.slice(0, 60).map(h => `« ${h} »`).join(" ; ") || "aucune"}.\n${dealer ? `Rushes « LOTS » (plusieurs voitures ensemble) : ${lots.map(i => i.id).join(", ") || "aucun"}.\n` : ""}Clips disponibles :\n${catalog(items, new Map())}\nRéponds en json.`,
  });
  const j = JSON.parse(r.output_text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/, "")) as { proposals?: Record<string, unknown>[] };
  for (const raw of j.proposals || []) {
    if (created.length >= count) break;
    const p = toProposal(day, { ...raw, voice: "tts", ...(dealer ? { angle: DEALER_ANGLE } : {}) }, clips);
    if ("reject" in p) { rejected.push(`${String(raw.angle)} : ${p.reject}`); continue; }
    const why = dailyCopyIssue(p); if (why) { rejected.push(`${p.angle} : ${why}`); continue; }
    if (seen.some(h => sameOpening(h, p.hook))) { rejected.push(`${p.angle} : ouverture trop proche (« ${p.hook} »)`); continue; }
    if (p.combo_key) { const { data } = await db.from("video_proposals").select("id").eq("combo_key", p.combo_key).limit(1); if (data?.length) { rejected.push(`${p.angle} : déjà fabriquée`); continue; } }
    p.daily_candidate = true; p.created_at = new Date(t0 + created.length).toISOString();
    created.push(await saveProposal(db, p)); seen.push(p.hook);
  }
  }
  return { created: created.length, rejected };
}

/** Complète la liste du jour (jamais retirée, jamais montrée deux fois) : rang 5 = revendeurs, rangs 1 à 4 = grand public, accroches et
 * familles variées. Candidates : vidéos voix off fabriquées depuis moins de 36 h, son d'origine coupé, textes conformes. Rangs REMIX_RANKS :
 * un remix (voix du fondateur) ; s'il n'y en a aucun de prêt ni en fabrication, une vidéo voix off. */
export async function selectDaily(db: Db, day = parisDay()) {
  if (!(await hasTable(db))) return [] as Proposal[];
  const { data: cur } = await db.from("video_proposals").select("*").eq("daily_date", day).order("daily_rank", { ascending: true });
  const sel = (cur || []) as Proposal[];
  if (sel.length >= DAILY_COUNT) return sel;
  const { data } = await db.from("video_proposals").select("*").is("daily_date", null).eq("status", "rendered").eq("published", false)
    .is("tiktok_inbox_at", null).gte("created_at", new Date(Date.now() - 36 * 3600000).toISOString()).order("created_at", { ascending: true }).limit(200);
  const pool = ((data || []) as Proposal[]).filter(dailyReady).sort((a, b) => Number(!!b.daily_candidate) - Number(!!a.daily_candidate) || a.created_at.localeCompare(b.created_at));
  const claim = async (p: Proposal, rank: number) => {
    const { data: ok, error } = await db.from("video_proposals").update({ daily_date: day, daily_rank: rank, updated_at: new Date().toISOString() }).eq("id", p.id).is("daily_date", null).select("*");
    if (!error && ok?.length) { sel.push(ok[0] as Proposal); return true; }
    return false;
  };
  const taken = () => new Set(sel.map(p => p.daily_rank));
  if (!taken().has(DAILY_DEALER_RANK)) { const d = pool.find(p => p.angle === DEALER_ANGLE); if (d) await claim(d, DAILY_DEALER_RANK); }
  const clientPool = pool.filter(p => p.angle !== DEALER_ANGLE && p.angle !== REMIX_ANGLE);
  const remixPool = pool.filter(p => p.angle === REMIX_ANGLE);
  const { data: rl } = await db.from("video_proposals").select("status,attempts").eq("day", day).eq("angle", REMIX_ANGLE).is("daily_date", null).limit(20);
  const remixLive = ((rl || []) as { status: string; attempts: number }[]).some(r => r.status === "draft" || r.status === "rendering" || (r.status === "error" && r.attempts < 3));
  for (let rank = 1; rank <= DAILY_CLIENT; rank++) {
    if (taken().has(rank)) continue;
    if (REMIX_RANKS.includes(rank)) {
      const r = remixPool.find(p => !sel.some(x => x.id === p.id));
      if (r) { if (!(await claim(r, rank))) break; continue; }
      if (remixLive) continue; // remix en fabrication : la place l'attend
    }
    const others = sel.filter(x => x.angle !== DEALER_ANGLE);
    const free = clientPool.filter(p => !sel.some(x => x.id === p.id));
    const p = free.find(p => !others.some(x => (p.hook_family && x.hook_family === p.hook_family) || x.angle === p.angle || sameOpening(x.hook, p.hook)))
      || free.find(p => !others.some(x => sameOpening(x.hook, p.hook))) || free[0];
    if (!p) break;
    if (!(await claim(p, rank))) break;
  }
  return sel.sort((a, b) => (a.daily_rank || 0) - (b.daily_rank || 0));
}

/** Étape « vidéos du jour » de la tâche planifiée : sélection, puis, s'il manque des vidéos et qu'aucune n'est en cours de
 * fabrication pour combler, écriture de nouvelles propositions prioritaires. Renvoie l'étape faite (null : rien à écrire, renderNext
 * fabrique les brouillons du jour en priorité). */
export async function dailyPlanStep(db: Db, client: OpenAI, day = parisDay()) {
  if (!(await hasTable(db))) return null;
  const sel = await selectDaily(db, day);
  const free = Array.from({ length: DAILY_CLIENT }, (_, i) => i + 1).filter(r => !sel.some(p => p.daily_rank === r));
  const freeRemix = free.filter(r => REMIX_RANKS.includes(r)).length;
  let needClient = free.length - freeRemix;
  const needDealer = sel.some(p => p.daily_rank === DAILY_DEALER_RANK) ? 0 : 1;
  if (!free.length && needDealer <= 0) return null;
  const { data } = await db.from("video_proposals").select("id,angle,status,attempts,updated_at").eq("day", day).eq("daily_candidate", true);
  const rows = (data || []) as Pick<Proposal, "id" | "angle" | "status" | "attempts" | "updated_at">[];
  if (rows.length >= DAILY_MAX_TRIES) return null;
  const live = rows.filter(r => r.status === "draft" || r.status === "rendering" || (r.status === "error" && r.attempts < 3));
  const liveRemix = live.filter(r => r.angle === REMIX_ANGLE).length; const liveDealer = live.filter(r => r.angle === DEALER_ANGLE).length;
  const liveClient = live.length - liveRemix - liveDealer;
  // Remix d'abord (au plus quelques essais par jour) ; s'il n'y a aucun rush parlé disponible, ces places passent à la voix off.
  if (freeRemix > liveRemix) {
    const tried = rows.filter(r => r.angle === REMIX_ANGLE).length;
    const r = tried < REMIX_RANKS.length + 3 ? await planRemix(db, client, day, freeRemix - liveRemix).catch(e => ({ created: 0, rejected: [(e as Error).message.slice(0, 200)] })) : { created: 0, rejected: [] as string[] };
    if (r.created) return { step: "jour_remix", ...r, rejected: r.rejected.slice(0, 6) };
    if (r.rejected.length) console.info("[fabrique] remix impossible", r.rejected.slice(0, 4).join(" | "));
    needClient += freeRemix - liveRemix;
  }
  if (needClient > liveClient) { const r = await planDaily(db, client, day, "client", Math.min(6, needClient - liveClient + 1)); return { step: "jour_ecriture_grand_public", need: needClient, ...r, rejected: r.rejected.slice(0, 6) }; }
  if (needDealer > liveDealer) { const r = await planDaily(db, client, day, "dealer", 1); return { step: "jour_ecriture_revendeurs", ...r, rejected: r.rejected.slice(0, 6) }; }
  return null;
}

/** Vidéos du jour des derniers jours (page Studio), du plus récent au plus ancien, par rang. */
export async function listDaily(db: Db, days = 7) {
  if (!(await hasTable(db))) return [] as Proposal[];
  const { data } = await db.from("video_proposals").select("*").not("daily_date", "is", null).gte("daily_date", parisDay(new Date(Date.now() - (days - 1) * 86400000)))
    .order("daily_date", { ascending: false }).order("daily_rank", { ascending: true });
  return (data || []) as Proposal[];
}
