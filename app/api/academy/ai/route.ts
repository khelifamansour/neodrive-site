import { NextResponse } from "next/server";
import { DELIVERY_FLAT_DETAIL, REGISTRATION_DETAIL, REGISTRATION_PITCH } from "../../../../lib/neodrive-pricing";
import OpenAI from "openai";
import { authorizeSection, logSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { ARGUMENTAIRE } from "../../../../lib/academy";
import { AI_DAILY_LIMIT, REPLY_MAX_CHARS, ROLEPLAY_MAX_TURNS, ROLEPLAY_PROFILES, SCRIPT_MAX_CHARS, SCRIPT_SCENARIOS } from "../../../../lib/academy-exercises";
import { visionModel } from "../../../../lib/vin-read";

/**
 * NeoDrive Academy — exercices IA (serveur uniquement).
 * POST { passcode?, action, ... } — actions : script, roleplay_turn, roleplay_end, question, usage.
 * « question » (20/12/2026) : l'assistant répond aux questions d'un membre avec les faits NeoDrive et les connaissances de Hana ;
 * s'il ne sait pas, il le dit et la question part dans les retours de l'équipe (team_feedback), que le fondateur lit en une fois.
 * Accès : section « academy » (cookie d'équipe) ou fondateur. Limite d'appels par personne et par jour (academy_ai_usage).
 * Aucune donnée client n'est envoyée : les scénarios et profils sont fictifs (lib/academy-exercises.ts).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const MODEL = () => process.env.OPENAI_ACADEMY_MODEL || process.env.OPENAI_CRM_MODEL || visionModel();
const clean = (v: unknown, n: number) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, n);

const FACTS = `FAITS NEODRIVE (seule source de vérité) :
- Marque toulousaine (MK HOLDING), voitures sans permis électriques neuves, vente directe, en direct de l'usine, sans intermédiaire, sans concession. Origine : « marque toulousaine » seulement ; jamais de pays ou de lieu de fabrication, jamais « fabriquée en France », jamais d'importation, jamais « notre usine », « nous fabriquons », « nous sommes le fabricant ». Prix : « dès 3 990 € » ; jamais de prix usine, de prix revendeur ni de marge.
- NeoDrive SWITCH, L6e, 45 km/h, 2 places, 3 kW, recharge prise 220 V environ 6 h. Essentielle dès 3 990 € (sur commande, 6 à 8 mois environ, batterie plus petite : autonomie « jusqu'à 15 km, pour les tout petits trajets ») ; Confort 5 990 € (en stock, livrée en 1 à 4 semaines selon la région et la période, autonomie « jusqu'à 70 km ») ; Confort Plus 6 990 € (sur commande, délai confirmé par un conseiller, autonomie « jusqu'à 80 km »). On oriente vers la Confort.
- Confort : chauffage, caméra et radar de recul, assistance en côte, radio Bluetooth USB, toit ouvrant, alarme. Autonomie de la Confort « jusqu'à 70 km » (jamais 50 km). Structure et carrosserie en acier. Garantie 2 ans.
- Pièces détachées disponibles pendant 15 ans, toutes sur le site (/pieces), achetables à tout moment. Pendant la garantie, pièce défaillante remplacée gratuitement ; après la garantie ou en cas de casse, le client l'achète.
- Tarif depuis le 24 décembre 2026 : Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 € partout en France métropolitaine, un seul total quel que soit le département (Confort Plus : 7 490 €). Livraison et préparation (350 €) : ${DELIVERY_FLAT_DETAIL.replace(/\.$/, "")}. Carte grise (150 €) : ${REGISTRATION_DETAIL.replace(/\.$/, "")} ; dont 100 € de taxes reversées à l'État. Pour la vendre : « ${REGISTRATION_PITCH} » Pour l'Essentielle seulement, la livraison dépend de la zone (450, 690, 790 ou 890 €). Corse et outre-mer : sur devis. Une commande passée avant le 24 décembre 2026 garde son ancien prix (Confort 4 990 € + livraison selon la zone + carte grise). Pas de remise, pas de fausse urgence, pas de reprise, pas de paiement en plusieurs fois NeoDrive (crédit via banque, assureur ou page Financement, jamais de taux ni de mensualité donnés, mention « Un crédit vous engage et doit être remboursé »).
- Paiement (toutes versions) uniquement par virement instantané le jour de la livraison, après avoir vu et essayé la voiture : jamais d'espèces, jamais de chèque, pas de carte bancaire, aucun acompte. Conseil : ajouter le RIB en bénéficiaire quelques jours avant (jusqu'à 48 h selon les banques) et vérifier son plafond de virement instantané. Droit de rétractation 14 jours. Pas d'accueil du public : livraison jusqu'à la porte.
- Aucun chiffre inventé (batterie : capacité, durée de vie, prix ; assurance ; mensualités ; taux) : « un conseiller vous précise ». Mots interdits avec le client : « entrepôt », « pardon », « comme convenu », « occasion » ; éviter « tout se fait à distance » ; pas de liste de marques concurrentes. Personne ne signe ni ne valide à la place du client. Une vente = signée, livrée et payée.
- Confirmation ferme avant toute livraison : 1) modèle et total, 2) c'est bien lui qui sera présent et paiera, 3) virement instantané prêt. Le client signe lui-même la réservation avec le lien.
- Phrase clé : « Vous ne payez qu'à la livraison, quand vous avez le sourire. »
ARGUMENTAIRE :
${ARGUMENTAIRE.map(a => `- ${a.objection} → ${a.reponse}`).join("\n")}`;

const METHOD = `TECHNIQUES ATTENDUES : se présenter, questions ouvertes (méthode SPIN), écoute et reformulation, bénéfices plutôt que caractéristiques, rassurer d'abord (enlever la peur), traiter le vrai frein, question test, closing par alternative ou récapitulatif, silence, demande de réservation claire, aucune pression ni fausse urgence, ton chaleureux, vouvoiement, jamais « pardon », « entrepôt », « comme convenu » ni « occasion ».`;

async function ask(instructions: string, input: string, maxTokens: number) {
  if (!process.env.OPENAI_API_KEY) throw new Error("Les exercices IA ne sont pas encore activés (clé absente).");
  const ai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const r = await ai.responses.create({ model: MODEL(), instructions, input, max_output_tokens: maxTokens });
  return r.output_text.trim();
}
function parseJson(text: string): Record<string, unknown> {
  const m = text.match(/\{[\s\S]*\}/); if (!m) throw new Error("Réponse de correction illisible : réessayez.");
  return JSON.parse(m[0]);
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const who = await authorizeSection(req, b.passcode, "academy");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
  const memberId = who.who === "member" ? who.member.id : 0;
  const limit = who.who === "owner" ? AI_DAILY_LIMIT.owner : AI_DAILY_LIMIT.member;
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  const used = async () => { const { data } = await db.from("academy_ai_usage").select("calls").eq("member_id", memberId).eq("day", day).maybeSingle(); return Number(data?.calls || 0); };
  const spend = async (n: number) => { await db.from("academy_ai_usage").upsert({ member_id: memberId, day, calls: n }, { onConflict: "member_id,day" }); };

  if (b.action === "usage") return NextResponse.json({ ok: true, used: await used(), limit });

  const n = await used();
  if (n >= limit) return fail(`Limite du jour atteinte (${limit} exercices IA). Revenez demain : en attendant, faites vos révisions !`, 429);

  try {
    if (b.action === "script") {
      const sc = SCRIPT_SCENARIOS.find(s => s.id === b.scenario); if (!sc) return fail("Scénario inconnu");
      const text = clean(b.text, SCRIPT_MAX_CHARS); if (text.length < 80) return fail("Votre script est trop court : écrivez l’appel complet (au moins quelques phrases).");
      await spend(n + 1);
      const out = parseJson(await ask(
        `Tu es le formateur commercial de NeoDrive. Tu corriges le script d'appel téléphonique d'une commerciale débutante qui vend des voitures sans permis à des particuliers français. Sois bienveillant, précis et concret. Vérifie que rien ne contredit les faits ; signale toute promesse interdite. Le closing est le critère le plus important.\n${FACTS}\n${METHOD}\nRéponds uniquement en JSON : {"score": <entier de 0 à 20>, "forces": [3 points forts courts], "corrections": [3 à 6 corrections précises, citant la phrase à changer], "closing": "<une phrase sur la qualité du closing>", "version": "<le script amélioré, complet, naturel, prêt à dire>"}`,
        `SCÉNARIO : ${sc.brief}\n\nSCRIPT DE LA COMMERCIALE :\n${text}`, 1800));
      const score = Math.max(0, Math.min(20, Math.round(Number(out.score) || 0)));
      const feedback = { forces: (out.forces as string[] || []).slice(0, 5).map(String), corrections: (out.corrections as string[] || []).slice(0, 8).map(String), closing: String(out.closing || ""), version: String(out.version || "") };
      if (memberId) await db.from("academy_ai").insert({ member_id: memberId, kind: "script", scenario: sc.id, score, feedback });
      await logSection(who, "academy_ai_script", { scenario: sc.id, score });
      return NextResponse.json({ ok: true, score, ...feedback });
    }

    if (b.action === "question") {
      const q = clean(b.text, 600); if (q.length < 8) return fail("Écrivez votre question en une phrase complète.");
      await spend(n + 1);
      const { data: kn } = await db.from("hana_knowledge").select("topic,fact").eq("active", true).limit(80);
      const knowledge = (kn || []).map(k => `- ${k.topic} : ${k.fact}`).join("\n").slice(0, 16000);
      const out = parseJson(await ask(
        `Tu es l'assistant de formation interne de NeoDrive. Une personne de l'équipe (pas un client) te pose une question pour savoir quoi répondre ou quoi faire. Tu réponds UNIQUEMENT avec les faits et les règles ci-dessous. Si la réponse n'y est pas clairement, tu ne devines pas : tu mets "sure": false et tu expliques en une phrase ce qui manque. Jamais de taux, de mensualité, de date ferme, de chiffre technique ou de promesse qui ne soit pas écrit ci-dessous. Réponse courte : 2 à 6 phrases simples, en français, avec si utile la phrase exacte à dire au client entre guillemets.\n${FACTS}\nRÈGLES ET RÉPONSES OFFICIELLES (connaissances de Hana) :\n${knowledge}\nRéponds uniquement en JSON : {"sure": true ou false, "answer": "<ta réponse, ou ce qui manque>"}`,
        `QUESTION : ${q}`, 500));
      const sure = out.sure === true; const answer = clean(out.answer, 1500);
      if (memberId) {
        await db.from("academy_ai").insert({ member_id: memberId, kind: "question", scenario: sure ? "repondu" : "transmis", feedback: { question: q, answer } });
        if (!sure) await db.from("team_feedback").insert({ member_id: memberId, category: "entreprise", body: `❓ Question restée sans réponse (assistant de formation) : ${q}`.slice(0, 2000) });
      }
      await logSection(who, "academy_ai_question", { sure });
      return NextResponse.json({ ok: true, sure, answer, forwarded: !sure && !!memberId });
    }

    const prof = ROLEPLAY_PROFILES.find(p => p.id === b.profile);
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(0, ROLEPLAY_MAX_TURNS * 2 + 1).map(m => ({ role: (m as { role?: string }).role === "client" ? "client" : "commerciale", text: clean((m as { text?: unknown }).text, REPLY_MAX_CHARS) })).filter(m => m.text);
    const transcript = msgs.map(m => `${m.role === "client" ? "CLIENT" : "COMMERCIALE"} : ${m.text}`).join("\n");

    if (b.action === "roleplay_turn") {
      if (!prof) return fail("Profil inconnu");
      if (msgs.filter(m => m.role === "commerciale").length > ROLEPLAY_MAX_TURNS) return fail("Le jeu de rôle est terminé : demandez votre bilan.");
      await spend(n + 1);
      const reply = await ask(
        `Tu joues un client particulier français au téléphone avec une commerciale de NeoDrive (voitures sans permis électriques). ${prof.persona}\nTes objections possibles (utilise-les une à une, de façon naturelle, et ajoute-en d'autres réalistes si besoin) : ${prof.objections.join(" | ")}\nRègles : réponds en 1 à 3 phrases, à l'oral, en français naturel. Ne sors jamais du personnage. Si la commerciale te rassure bien avec des faits et pose une bonne question, tu avances ; si elle met la pression, invente ou ne répond pas à ta question, tu te refermes. Si elle demande clairement la réservation et que tes peurs sont levées, tu peux accepter. Ne donne jamais de vraies coordonnées.\n${FACTS}`,
        transcript ? `Conversation jusqu'ici :\n${transcript}\n\nRéponds en tant que client.` : "La commerciale vient de t'appeler et de se présenter. Commence par une réponse courte et ta première inquiétude.", 220);
      return NextResponse.json({ ok: true, reply });
    }

    if (b.action === "roleplay_end") {
      if (!prof) return fail("Profil inconnu");
      if (msgs.filter(m => m.role === "commerciale").length < 2) return fail("Échangez au moins deux répliques avant de demander le bilan.");
      await spend(n + 1);
      const out = parseJson(await ask(
        `Tu es le formateur commercial de NeoDrive. Tu évalues un jeu de rôle téléphonique entre une commerciale débutante et un client (profil : ${prof.label}). Le critère principal est le closing : a-t-elle rassuré, traité le vrai frein, et demandé clairement la réservation sans pression ? Vérifie aussi les faits.\n${FACTS}\n${METHOD}\nRéponds uniquement en JSON : {"score": <entier de 0 à 20>, "forces": [2 à 4 points forts], "ameliorations": [2 à 5 conseils précis], "closing": "<la phrase de closing idéale qu'elle aurait pu dire>"}`,
        transcript, 900));
      const score = Math.max(0, Math.min(20, Math.round(Number(out.score) || 0)));
      const feedback = { forces: (out.forces as string[] || []).slice(0, 5).map(String), ameliorations: (out.ameliorations as string[] || []).slice(0, 6).map(String), closing: String(out.closing || "") };
      if (memberId) await db.from("academy_ai").insert({ member_id: memberId, kind: "roleplay", scenario: prof.id, score, feedback });
      await logSection(who, "academy_ai_roleplay", { profile: prof.id, score });
      return NextResponse.json({ ok: true, score, ...feedback });
    }
  } catch (e) {
    return fail((e as Error).message || "Erreur de l’exercice IA", 500);
  }
  return fail("Action inconnue");
}
