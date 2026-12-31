import { NextResponse } from "next/server";
import OpenAI from "openai";
import { authorizeSection, logSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { AI_DAILY_LIMIT } from "../../../../lib/academy-exercises";
import { MON_SCRIPT_HISTORY, MON_SCRIPT_MAX_CHARS, MON_SCRIPT_MIN_CHARS, forbiddenWords, monScriptExercise } from "../../../../lib/academy-mon-script";
import { visionModel } from "../../../../lib/vin-read";

/**
 * NeoDrive Academy — « ✍️ Mon script » (serveur uniquement).
 * POST { passcode?, action, ... } — actions :
 *   list                      → les textes de la personne (dernière version de chaque exercice).
 *   get     { exercise }      → le texte et son historique.
 *   save    { exercise, body }→ enregistre (nouvelle version si le texte a changé).
 *   correct { exercise, body }→ enregistre, puis correction par l’IA (même fournisseur et même modèle que les exercices IA
 *                               de l’Academy : OpenAI, clé OPENAI_API_KEY de l’environnement) ; la correction est gardée avec la version.
 * Accès : cookie d'équipe (même session que /equipe) + section « academy », ou code du fondateur (textes rangés sous member_id 0).
 * Compte de test du fondateur (team_members.view_as) : les textes sont ceux du membre vu (même règle que l’espace équipe).
 * Limite IA : la même que les autres exercices IA (table academy_ai_usage).
 * Tables : team_scripts, team_script_versions (supabase/sql/2026-12-15-academy-mon-script.sql). Aucune donnée client.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const MODEL = () => process.env.OPENAI_ACADEMY_MODEL || process.env.OPENAI_CRM_MODEL || visionModel();
const clean = (v: unknown) => String(v ?? "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").trim().slice(0, MON_SCRIPT_MAX_CHARS);

type ScriptRow = { id: number; member_id: number; exercise_key: string; body: string; ai_feedback: Feedback | null; ai_at: string | null; created_at: string; updated_at: string };
type Feedback = { bien: string[]; ameliorer: string[]; interdits: string[]; version: string; score: number | null };

const RULES = `RÈGLES NEODRIVE (seule source de vérité, à faire respecter) :
- NeoDrive : marque toulousaine de voitures sans permis électriques NEUVES, qui livre partout en France métropolitaine. Vente directe de la marque au particulier, sans intermédiaire, sans concession, première main.
- Interdit de dire au client : « importation », « import », « importé », « Chine » ou tout pays d'origine, « usine », « entrepôt », « occasion », « fabriquée en France », tout lieu de fabrication, présenter NeoDrive comme fabricant (« nous fabriquons », « notre usine »), « tout se fait à distance », « comme convenu », « pardon ».
- Prix : « dès 3 990 € » (Essentielle, sur commande). On conseille la Confort à 5 990 €, en stock, livrée en 1 à 4 semaines. Total de la Confort = 5 990 € + 350 € de livraison et préparation + 150 € de carte grise = 6 490 € partout en France métropolitaine, quel que soit le département. Pas de remise, pas de fausse urgence.
- Paiement : uniquement par virement instantané le jour de la livraison, après avoir vu et essayé la voiture. Aucun acompte, ni chèque, ni espèces, ni carte bancaire. Crédit : le client fait lui-même sa demande (Macif, page Financement), on ne promet jamais l'accord, jamais de taux ni de mensualité.
- Produit (seuls chiffres autorisés) : NeoDrive SWITCH, L6e, 45 km/h, 2 places, autonomie « jusqu'à 70 km » pour la Confort (Essentielle : « jusqu'à 15 km, pour les tout petits trajets » ; Confort Plus : « jusqu'à 80 km »), recharge sur une prise classique en environ 6 heures, structure et carrosserie en acier, garantie 2 ans. Aucun autre chiffre technique : « je vérifie et je vous rappelle ».
- Leboncoin : nous publions une annonce dans beaucoup de villes parce que nous livrons à domicile partout en France ; la voiture n'est pas dans la ville de l'annonce ; elle arrive sur une remorque jusqu'à la porte du client ; le prix est le même partout en France métropolitaine.
- « Pourquoi moins cher ? » : pas d'intermédiaire, pas de concession ni de garage entre la marque et le client, vente directe de la marque au particulier, tout est optimisé, on travaille sur le volume plutôt que sur la marge. Ton rassurant et sûr, jamais « pas cher » ni « bas de gamme ».
- Méthode : vouvoiement, phrases courtes faciles à dire au téléphone, écouter, reformuler, répondre avec un fait, finir par une question (closing : « On vous réserve la Confort ? » puis silence, ou un rappel daté).`;

async function ask(instructions: string, input: string) {
  if (!process.env.OPENAI_API_KEY) throw new Error("La correction par l’IA n’est pas encore activée (clé absente). Votre texte est bien enregistré.");
  const ai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const r = await ai.responses.create({ model: MODEL(), instructions, input, max_output_tokens: 1600 });
  return r.output_text.trim();
}
function parseJson(text: string): Record<string, unknown> {
  const m = text.match(/\{[\s\S]*\}/); if (!m) throw new Error("Réponse de correction illisible : réessayez.");
  return JSON.parse(m[0]);
}
const strings = (v: unknown, n: number) => (Array.isArray(v) ? v : []).map(x => String(x).trim()).filter(Boolean).slice(0, n);

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const who = await authorizeSection(req, b.passcode, "academy");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
  /** Propriétaire des textes : le membre (ou le membre vu par un compte de test du fondateur) ; 0 = fondateur par code. */
  const owner = who.who === "member" ? Number((who.member as { view_as?: number | null }).view_as || who.member.id) : 0;
  /** Compteur IA : la personne réellement connectée, comme les autres exercices IA. */
  const usageId = who.who === "member" ? who.member.id : 0;

  if (b.action === "list") {
    const { data, error } = await db.from("team_scripts").select("id,exercise_key,body,ai_feedback,ai_at,created_at,updated_at").eq("member_id", owner).order("updated_at", { ascending: false });
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true, scripts: data || [] });
  }

  const ex = monScriptExercise(b.exercise);
  if (!ex) return fail("Exercice inconnu");
  const current = async () => { const { data } = await db.from("team_scripts").select("*").eq("member_id", owner).eq("exercise_key", ex.key).maybeSingle(); return data as ScriptRow | null; };

  if (b.action === "get") {
    const row = await current();
    let versions: unknown[] = [];
    if (row) { const { data } = await db.from("team_script_versions").select("id,body,ai_feedback,created_at").eq("script_id", row.id).order("created_at", { ascending: false }).limit(MON_SCRIPT_HISTORY); versions = data || []; }
    return NextResponse.json({ ok: true, script: row, versions });
  }

  /** Enregistre le texte ; une nouvelle version seulement s'il a changé. Renvoie la ligne et l'id de la version. */
  const save = async (body: string) => {
    const now = new Date().toISOString();
    const prev = await current();
    if (prev && prev.body === body) {
      const { data: v } = await db.from("team_script_versions").select("id").eq("script_id", prev.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      return { row: prev, versionId: (v?.id as number | undefined) ?? null, changed: false };
    }
    const { data: row, error } = prev
      ? await db.from("team_scripts").update({ body, updated_at: now }).eq("id", prev.id).select("*").single()
      : await db.from("team_scripts").insert({ member_id: owner, exercise_key: ex.key, body, created_at: now, updated_at: now }).select("*").single();
    if (error || !row) throw new Error(error?.message || "Enregistrement impossible");
    const { data: v } = await db.from("team_script_versions").insert({ script_id: row.id, member_id: owner, exercise_key: ex.key, body }).select("id").single();
    return { row: row as ScriptRow, versionId: (v?.id as number | undefined) ?? null, changed: true };
  };

  const body = clean(b.body);

  try {
    if (b.action === "save") {
      if (!body) return fail("Le texte est vide.");
      const r = await save(body);
      if (r.changed) await logSection(who, "academy_mon_script_save", { exercise: ex.key, chars: body.length });
      return NextResponse.json({ ok: true, script: r.row, changed: r.changed });
    }

    if (b.action === "correct") {
      if (body.length < MON_SCRIPT_MIN_CHARS) return fail("Votre texte est trop court : écrivez au moins quelques phrases.");
      const day = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
      const limit = who.who === "owner" ? AI_DAILY_LIMIT.owner : AI_DAILY_LIMIT.member;
      const { data: u } = await db.from("academy_ai_usage").select("calls").eq("member_id", usageId).eq("day", day).maybeSingle();
      const used = Number(u?.calls || 0);
      const saved = await save(body);
      if (used >= limit) return fail(`Votre texte est enregistré, mais la limite du jour est atteinte (${limit} corrections IA). Revenez demain.`, 429);
      await db.from("academy_ai_usage").upsert({ member_id: usageId, day, calls: used + 1 }, { onConflict: "member_id,day" });

      const found = forbiddenWords(body);
      const out = parseJson(await ask(
        `Tu es le formateur commercial de NeoDrive. Un nouveau commercial (closer au téléphone) a écrit lui-même un passage de son script. Tu le corriges avec bienveillance et précision, en français. Tu gardes son style et sa personnalité : on l'aide à dire SES phrases mieux, on ne le remplace pas. Tout ce qui contredit les règles ou invente un fait doit être signalé.\n${RULES}\nRéponds uniquement en JSON : {"score": <entier de 0 à 20>, "bien": [2 à 4 points forts précis], "ameliorer": [2 à 5 conseils précis, en citant la phrase à changer et comment la dire], "interdits": [chaque mot ou promesse interdit trouvé, avec la formule correcte ; liste vide s'il n'y en a pas], "version": "<sa réponse réécrite, en français parlé naturel, phrases courtes, prête à être dite au téléphone, qui respecte toutes les règles>"}`,
        `EXERCICE : ${ex.title}\nCONSIGNE : ${ex.consigne}\nREPÈRES ATTENDUS : ${ex.reperes.join(" ; ")}\n\nTEXTE DU COMMERCIAL :\n${body}`));
      const interdits = [...found.map(f => `${f.label} : ${f.fix}`), ...strings(out.interdits, 8)];
      const score = Number.isFinite(Number(out.score)) ? Math.max(0, Math.min(20, Math.round(Number(out.score)))) : null;
      const feedback: Feedback = { score, bien: strings(out.bien, 5), ameliorer: strings(out.ameliorer, 6), interdits: Array.from(new Set(interdits)).slice(0, 10), version: String(out.version || "").trim().slice(0, MON_SCRIPT_MAX_CHARS) };
      const at = new Date().toISOString();
      await db.from("team_scripts").update({ ai_feedback: feedback, ai_at: at }).eq("id", saved.row.id);
      if (saved.versionId) await db.from("team_script_versions").update({ ai_feedback: feedback }).eq("id", saved.versionId);
      await logSection(who, "academy_mon_script_ai", { exercise: ex.key, score });
      return NextResponse.json({ ok: true, script: { ...saved.row, ai_feedback: feedback, ai_at: at }, feedback });
    }
  } catch (e) {
    return fail((e as Error).message || "Erreur", 500);
  }
  return fail("Action inconnue");
}

