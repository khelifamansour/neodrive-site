import { NextResponse } from "next/server";
import { REGISTRATION_DETAIL } from "../../../../lib/neodrive-pricing";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { commercialPages } from "../../../../lib/seo-commercial";
import { TOPIC_PLAN, isDuplicateTopic, pillarFor, DUPLICATE_THRESHOLD, topicSimilarity } from "../../../../lib/seo-topic-plan";
import { OFFER_CANONICAL, isConsolidatedArticle } from "../../../../lib/seo-canonicals";
import { STATIC_GUIDES } from "../../../../lib/seo-blog-static";
import { PILLARS, RIVALS } from "../../../../lib/seo-pillars";
import { seoCities } from "../../../../lib/seo-cities";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Moins d'articles, plus complets : au plus un article automatique tous les 3 jours. */
const MIN_DAYS_BETWEEN_AUTO = 3;
/** En dessous de ce volume de texte (hors balises), l'article est refusé : ≈ 1 200 mots minimum, on vise 2 000 et plus. */
const MIN_TEXT_CHARS = 7500;
/** Règles éditoriales du fondateur : termes interdits dans tout contenu publié. */
const FORBIDDEN = [/no[eë]l/i, /r[ée]gion parisienne/i, /entrep[ôo]t/i, /moins ch[èe]re de france/i, /prix (usine|revendeur|d'usine|de gros)/i, /tarif (usine|revendeur)/i];
const textLength = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;

const URL = "https://tzlsdjzcxdjaatcpwqwn.supabase.co";

function slugify(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
}
function keyOf(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function safeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function errText(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  try { return JSON.stringify(e); } catch { return "Erreur inconnue"; }
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const oa = process.env.OPENAI_API_KEY;
  if (!sk || !oa) return NextResponse.json({ ok: false, error: "Configuration incomplete" }, { status: 503 });

  const sb = createClient(URL, sk, { auth: { persistSession: false } });
  const requestUrl = new globalThis.URL(req.url);
  const requestedTopic = requestUrl.searchParams.get("topic")?.trim().slice(0, 240) || "";
  const triggerSource = requestUrl.searchParams.get("source") === "manual" ? "manual" : "auto";
  const startedMs = Date.now();
  if (triggerSource === "auto") {
    const since = new Date(Date.now() - (MIN_DAYS_BETWEEN_AUTO * 24 - 2) * 3600 * 1000).toISOString();
    const { data: published, error: dailyError } = await sb.from("seo_articles").select("id,slug").eq("status", "published").eq("publish_source", "auto").gte("published_at", since).limit(1);
    if (dailyError) return NextResponse.json({ ok: false, error: dailyError.message }, { status: 500 });
    if (published?.length) {
      const reason = `Un article automatique a déjà été publié ces ${MIN_DAYS_BETWEEN_AUTO} derniers jours`;
      // Passage tracé (statut « skipped ») : un jour sans article reste visible et expliqué dans le tableau de bord SEO.
      const at = new Date().toISOString();
      await sb.from("seo_publish_runs").insert({ trigger_source: triggerSource, status: "skipped", started_at: at, completed_at: at, duration_ms: Date.now() - startedMs, error_message: `${reason} (${published[0].slug})` });
      console.log("[SEO-AUTO] skipped", reason, published[0].slug);
      return NextResponse.json({ ok: true, skipped: true, reason, article: published[0] });
    }
  }


  const { data: run } = await sb.from("seo_publish_runs").insert({ trigger_source: triggerSource, status: "running", topic: requestedTopic || null }).select("id").single();
  const fail = async (error: unknown, status = 500) => {
    const message = errText(error).slice(0, 3000);
    if (run?.id) await sb.from("seo_publish_runs").update({ status: "failed", completed_at: new Date().toISOString(), duration_ms: Date.now() - startedMs, error_message: message }).eq("id", run.id);
    return NextResponse.json({ ok: false, error: message }, { status });
  };

  try {
    const [{ data: topics }, { data: recentArticles }, { data: photos }, { data: videos }] = await Promise.all([
      sb.from("marketing_topics").select("id,topic,angle,target_audience,primary_keyword,secondary_keywords,business_priority,times_used,created_by,created_at").eq("status", "idea").order("times_used", { ascending: true }).order("business_priority", { ascending: false }).order("created_at", { ascending: false }).limit(100),
      sb.from("seo_articles").select("slug,title,target_keyword,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(500),
      sb.from("social_media_assets").select("public_url,title,context,ai_summary,ai_tags,ai_quality_score,times_used").eq("status", "ready").eq("media_type", "image").not("storage_path", "like", "generated/%").order("ai_quality_score", { ascending: false, nullsFirst: false }).limit(150),
      sb.from("social_media_assets").select("id,public_url,title,context,created_at").eq("status", "ready").eq("media_type", "video").not("storage_path", "like", "generated/%").order("created_at", { ascending: false }).limit(40),
    ]);

    // Anti-doublon : on compare chaque sujet candidat à TOUS les titres et mots-clés déjà publiés (similarité de mots, pas seulement égalité exacte).
    // Anti-cannibalisation : sujets déjà couverts par un article OU par une page du site (piliers, comparatifs, guides, offres).
    const siteSubjects = [
      ...Object.values(PILLARS).flatMap(p => [p.title, p.metaTitle]),
      ...RIVALS.map(r => `${r.name} ou NeoDrive`),
      ...STATIC_GUIDES.map(g => g.title),
      ...commercialPages.map(p => p.title),
      "Citroën Ami ou NeoDrive", "Fiat Topolino ou NeoDrive", "Prix d'une voiture sans permis", "Voiture sans permis électrique",
      "Voiture sans permis d'occasion ou neuve", "Quelle voiture sans permis choisir", "Meilleure voiture sans permis électrique",
      "Assurance voiture sans permis", "Batterie lithium ou plomb voiture sans permis", "Budget voiture sans permis 2026", "Livraison voiture sans permis",
    ];
    const existingSubjects = [...(recentArticles || []).flatMap((item: any) => [String(item.title || ""), String(item.target_keyword || "")]), ...siteSubjects].filter(Boolean);
    const cityNames = seoCities.map(c => keyOf(c.city));
    const isCityTopic = (t: string) => { const k = ` ${keyOf(t)} `; return cityNames.some(c => c.length > 3 && k.includes(` ${c} `)); };
    const isNew = (t: string) => !isDuplicateTopic(t, existingSubjects) && !isCityTopic(t);
    const availableTopics = (topics || []).filter((item: any) => isNew(String(item.topic || "")) && isNew(String(item.primary_keyword || item.topic || "")));
    // Priorité au plan éditorial (intentions de recherche réelles), puis aux idées de marketing_topics.
    const planned = !requestedTopic ? TOPIC_PLAN.find(t => isNew(t.topic) && isNew(t.keyword)) : undefined;
    const chosen = requestedTopic
      ? topics?.find((item: any) => keyOf(String(item.topic || "")) === keyOf(requestedTopic) || keyOf(String(item.primary_keyword || "")) === keyOf(requestedTopic))
      : planned ? undefined : availableTopics[0];
    if (!requestedTopic && !chosen && !planned) return fail("Aucun sujet nouveau : tous les sujets disponibles sont déjà traités. Ajoutez des idées dans marketing_topics.", 409);

    const topic = requestedTopic || chosen?.topic || planned!.topic;
    const pillar = planned ? { pillar: planned.pillar, pillarLabel: planned.pillarLabel } : pillarFor(topic + " " + (chosen?.primary_keyword || ""));
    if (run?.id && !requestedTopic) await sb.from("seo_publish_runs").update({ topic }).eq("id", run.id);

    const offerLinks = commercialPages.filter(page => !OFFER_CANONICAL[page.slug]).map(page => `/offres/${page.slug} (${page.title})`).join("; ");
    const existingTitles = (recentArticles || []).map((item: any) => item.title).join(" | ");
    const relatedPool = (recentArticles || []).filter((item: any) => !isConsolidatedArticle(String(item.slug)));
    const prompt = `Rédige un article SEO français approfondi de 2000 à 2800 mots (jamais moins de 1800) pour un acheteur réel de voiture sans permis. L'article doit répondre complètement à UNE intention de recherche précise, mieux que les premiers résultats Google : données vérifiables, cas concrets, chiffres sourcés, pas de remplissage. Sujet: ${topic}. Angle: ${chosen?.angle || "guide d'achat concret"}. Public: ${chosen?.target_audience || "acheteurs en France"}. Mot-clé principal: ${chosen?.primary_keyword || planned?.keyword || topic}. Lien interne OBLIGATOIRE dans le premier tiers de l'article vers la page pilier ${pillar.pillar} (ancre naturelle autour de « ${pillar.pillarLabel} »). Mots-clés secondaires: ${(chosen?.secondary_keywords || []).join(", ")}. Articles et pages déjà publiés à NE PAS dupliquer ni paraphraser (choisir un angle différent, et renvoyer vers eux par lien si utile): ${existingTitles || "aucun"}. Ne jamais écrire d'article centré sur une ville ou un département : ces requêtes ont leurs pages dédiées sous /voiture-sans-permis (y faire un lien si pertinent).

Positionnement NeoDrive à intégrer quand pertinent: VSP électrique 2 places; gamme dès 3 990 € TTC (toujours écrire « dès 3 990 € »); Essentielle 3 990 € TTC sur commande avec délai confirmé par devis; Confort 5 990 € TTC en stock, livrée en 1 à 4 semaines, autonomie jusqu'à 70 km; Confort Plus 6 990 € TTC sur commande, autonomie jusqu'à 80 km; Essentielle : batterie plus petite, autonomie jusqu'à 15 km, pour les tout petits trajets; carte grise 150 € (${REGISTRATION_DETAIL.replace(/\.$/, "")}); livraison et préparation 350 € partout en France métropolitaine pour la Confort et la Confort Plus, soit 6 490 € pour une Confort livrée avec la carte grise; pour l'Essentielle seulement, livraison de 450 à 890 € selon le département; Corse et outre-mer sur devis; ne jamais présenter la version Essentielle comme disponible immédiatement; recharge sur prise 220 V; livraison en France; entreprise basée à Muret, près de Toulouse; distribution directe sans réseau de concessions/showrooms; approvisionnement direct auprès du fabricant (ne jamais citer de prix d'achat, prix usine ou prix revendeur); modèle économique visant à réduire les intermédiaires et les coûts fixes; paiement du véhicule à la livraison selon les modalités commerciales en vigueur; un agent livre le véhicule, présente son fonctionnement et répond aux questions; châssis acier; philosophie de conception simple visant la maintenabilité et l'absence de complexité inutile. Présenter le prix bas comme la conséquence du modèle de distribution et de la simplicité, jamais comme une baisse de qualité non démontrée.

Réparabilité/acier: expliquer que l'acier est bien connu des professionnels et peut, selon le dommage, être redressé ou soudé. Ne jamais affirmer qu'un châssis acier rend automatiquement NeoDrive plus sûre qu'une Citroën Ami ou qu'un véhicule aluminium/plastique/composite. La sécurité dépend de la conception globale, de l'homologation et des essais. Si des tests internes NeoDrive sont évoqués, les qualifier explicitement de tests internes et ne pas les présenter comme un crash-test indépendant ou une certification comparative.

Comparaison Citroën Ami: c'est un concurrent important, donc comparer utilement prix d'achat, équipements inclus, recharge, livraison, SAV, structure, réparabilité et coût total. Toute donnée Citroën (prix, équipement, garantie, matériau, leasing) doit être présentée seulement si elle est certaine; sinon écrire qu'elle doit être vérifiée sur la fiche officielle en vigueur. Ne jamais dénigrer Citroën ni inventer de défaut. Ne pas écrire « plus sûre » sans preuve comparative objective. On peut dire que NeoDrive cherche à proposer davantage d'équipements pour un prix d'entrée agressif uniquement en s'appuyant sur les équipements NeoDrive réellement confirmés et les fiches concurrentes vérifiées.

Leasing/LOA/LLD: expliquer que la mensualité n'est pas le coût total; rappeler de vérifier apport, kilométrage, assurance exigée par le contrat, état de restitution et éventuels frais de remise en état. Ne jamais dire que l'assurance tous risques est universellement obligatoire pour tous les leasings. Ne jamais annoncer 2 000 ou 3 000 € de frais de restitution comme montant automatique ou moyen sans source: dire seulement que des frais peuvent devenir importants selon le contrat et l'état du véhicule. Comparer avec l'achat où le client conserve le véhicule.

Exigences éditoriales: les photos et témoignages doivent être authentiques; pas de fausses livraisons, faux avis ou financement supposé. Inclure les mots-clés alternative Citroën Ami, Aixam, Ligier, Fiat Topolino seulement si utiles au sujet et vérifier les affirmations. Répondre précisément à l'intention; titre distinctif; introduction courte; H2/H3; exemples/scénarios pratiques; tableau comparatif HTML si pertinent; checklist; FAQ 5 questions; ton rassurant et transparent; expliquer les objections réelles des clients; intégrer naturellement 4 à 7 liens internes pertinents parmi /produit, /contact, /guide-voiture-sans-permis, /prix-voiture-sans-permis, /voiture-sans-permis, /videos, /voiture-sans-permis-occasion, /citroen-ami-ou-neodrive, /fiat-topolino-ou-neodrive, /blog et les pages commerciales suivantes: ${offerLinks}; conclusion utile avec appel à demander photos, vidéos et devis. Comparaisons Fiat Topolino, Aixam, Ligier: factuelles, nuancées, sans inventer prix/caractéristiques/défauts. Réglementation: quadricycle léger à partir de 14 ans avec catégorie AM lorsque requise; jamais avant 14 ans; personnes nées avant 1988: exception à vérifier; formation AM minimum 8 heures; citer Service-Public https://www.service-public.gouv.fr/particuliers/vosdroits/F2890. Pour assurance, suspension/retrait de permis: situation dépend de la catégorie et de la décision administrative/judiciaire, recommander vérification officielle; ne jamais promettre le droit de conduire. Aucun faux avis, fausse ville, faux stock, fausse autonomie, faux test ou fausse garantie. Pas de bourrage de mots-clés. Interdits absolus: les mots « Noël », « région parisienne », « entrepôt »; l'expression « la moins chère de France »; tout prix usine, prix revendeur ou marge; toute note, avis client, témoignage ou statistique de ventes NeoDrive inventés. Liens internes OBLIGATOIRES (ancres naturelles, chacun une fois): /produit, /catalogue, /comparatif, /livraison, plus la page pilier ci-dessus. Titre (balise title) de 60 caractères maximum contenant le mot-clé principal; description de 140 à 155 caractères avec le mot-clé et « dès 3 990 € » si pertinent. Retour JSON strict {title,description,content,keywords}; content HTML simple sans H1.`;

    // Jusqu'à 2 essais : si l'article est trop court ou contient un terme interdit, on redemande une version corrigée.
    const messages: { role: "user" | "assistant"; content: string }[] = [{ role: "user", content: prompt }];
    let out: any = {};
    let problem = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${oa}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: process.env.OPENAI_SEO_MODEL || "gpt-4o-mini", response_format: { type: "json_object" }, messages, temperature: 0.45 }),
      });
      const j = await r.json();
      if (!r.ok) return fail(j, 500);
      const raw = j.choices?.[0]?.message?.content || "{}";
      out = JSON.parse(raw);
      const all = `${out.title || ""} ${out.description || ""} ${out.content || ""}`;
      const banned = FORBIDDEN.find(re => re.test(all));
      const len = textLength(String(out.content || ""));
      problem = !out.title || !out.content ? "article incomplet" : banned ? `terme interdit (${banned.source})` : len < MIN_TEXT_CHARS ? `article trop court (${len} caractères de texte, minimum ${MIN_TEXT_CHARS})` : "";
      if (!problem) break;
      messages.push({ role: "assistant", content: raw }, { role: "user", content: `Problème : ${problem}. Réécris l'article complet en corrigeant ce point (développe chaque partie avec des exemples concrets et chiffrés si l'article est trop court), même format JSON.` });
    }
    if (problem) return fail(`Article refusé par le contrôle qualité : ${problem}`, 422);
    const near = existingSubjects.find(e => topicSimilarity(String(out.title), e) >= DUPLICATE_THRESHOLD + 0.15);
    if (near && !requestedTopic) return fail(`Article refusé : titre trop proche d'un article existant (« ${near} »)`, 409);
    if (!String(out.content).includes(`href="${pillar.pillar}"`)) out.content = `${out.content}\n<p><strong>À lire aussi :</strong> <a href="${pillar.pillar}">${pillar.pillarLabel}</a></p>`;

    // URL stable et lisible, sans date (un guide de fond est mis à jour, pas daté) ; date ajoutée seulement en cas de collision.
    const baseSlug = slugify(chosen?.primary_keyword || planned?.keyword || out.title || topic);
    const { data: already } = await sb.from("seo_articles").select("id").eq("slug", baseSlug).limit(1).maybeSingle();
    const slug = already ? `${baseSlug}-${new Date().toISOString().slice(0, 10)}` : baseSlug;
    const now = new Date().toISOString();
    const description = String(out.description || "").trim();

    const searchTerms = keyOf(topic + " " + (chosen?.primary_keyword || "")).split(" ").filter(t => t.length > 4 && !["voiture","permis","neodrive","electrique"].includes(t));
    const matchingPhotos = (photos || []).map((p: any) => {
      const description = keyOf([p.title,p.context,p.ai_summary,...(p.ai_tags||[])].filter(Boolean).join(" "));
      return {p, score: searchTerms.filter(t => description.includes(t)).length};
    }).filter(x => x.score > 0).sort((a,b) => b.score-a.score || Number(a.p.times_used||0)-Number(b.p.times_used||0));
    const photo = matchingPhotos[0]?.p || null;
    const image = photo?.public_url ? `<figure><img src="${safeHtml(String(photo.public_url))}" alt="${safeHtml(String(photo.title || "Voiture sans permis électrique NeoDrive"))}" loading="lazy" style="max-width:100%;height:auto;border-radius:16px"><figcaption>Photo réelle NeoDrive.</figcaption></figure>` : "";
    const video = (videos || []).find((v: any) => searchTerms.some(t => keyOf((v.title||"") + " " + (v.context||"")).includes(t))) || null;
    const videoBlock = video?.public_url && video?.id ? `<section><h2>Voir une NeoDrive réelle en vidéo</h2><p>Cette vidéo provient de notre bibliothèque réelle de véhicules et complète les informations du guide.</p><video controls preload="metadata" playsinline style="width:100%;max-height:650px;background:#000;border-radius:16px"><source src="${safeHtml(String(video.public_url))}" type="video/mp4"></video><p><a href="/videos/${safeHtml(String(video.id))}">Ouvrir la page dédiée à cette vidéo</a> · <a href="/videos">Voir toutes les vidéos NeoDrive</a></p></section>` : "";
    const subject = `${out.title} ${chosen?.primary_keyword || planned?.keyword || topic}`;
    const relatedArticles = [...relatedPool].sort((a: any, b: any) => topicSimilarity(subject, `${b.title} ${b.target_keyword || ""}`) - topicSimilarity(subject, `${a.title} ${a.target_keyword || ""}`)).slice(0, 4).map((item: any) => `<li><a href="/blog/${safeHtml(String(item.slug))}">${safeHtml(String(item.title))}</a></li>`).join("");
    const links = relatedArticles ? `<section><h2>Autres guides NeoDrive</h2><ul>${relatedArticles}</ul></section>` : "";
    const content = `${image}${String(out.content || "")}${videoBlock}${links}<p><a href="https://wa.me/33676192234">Demander les photos, vidéos et tarifs NeoDrive sur WhatsApp</a></p>`;

    const { data, error } = await sb.from("seo_articles").insert({ slug, title: out.title, meta_description: description, excerpt: description, description, content, target_keyword: chosen?.primary_keyword || planned?.keyword || topic, topic, keywords: Array.isArray(out.keywords) ? out.keywords : [], status: "published", published_at: now, publish_source: triggerSource }).select().single();
    if (error) return fail(error.message, 500);

    if (chosen?.id) {
      const { data: t } = await sb.from("marketing_topics").select("times_used").eq("id", chosen.id).single();
      await sb.from("marketing_topics").update({ times_used: Number(t?.times_used || 0) + 1, last_used_at: now, updated_at: now }).eq("id", chosen.id);
    }

    const articleUrl = `https://www.easydrive-auto.fr/blog/${slug}`;
    if (run?.id) await sb.from("seo_publish_runs").update({ status: "success", completed_at: now, duration_ms: Date.now() - startedMs, article_id: data.id, slug, title: data.title, url: articleUrl, error_message: null }).eq("id", run.id);

    revalidatePath("/blog");
    revalidatePath(`/blog/${slug}`);
    revalidatePath("/sitemap.xml");
    return NextResponse.json({ ok: true, article: data, url: articleUrl, triggerSource, embeddedVideo: video?.id || null, topicSource: requestedTopic ? "manual" : chosen ? "marketing_topics" : "fallback" });
  } catch (e) {
    return fail(e, 500);
  }
}
