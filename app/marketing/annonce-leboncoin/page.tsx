"use client";
import { useEffect, useMemo, useState } from "react";
import { seoCities } from "../../../lib/seo-cities";

/**
 * Modèle d'annonce Leboncoin NeoDrive (organisation › Marketing) : on choisit une ville, le titre et le texte se remplissent
 * avec les communes voisines et le département ; boutons « Copier ». Pas de lien ni de numéro dans le texte (règles Leboncoin) :
 * le numéro QuickTalk va uniquement dans le champ téléphone de l'annonce. Accès : fondateur ou section « contenu ».
 */
const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28", green: "#15803d" };
const QUICKTALK_NOTE = "06 89 78 17 10 (portable de Mansour) dans le champ « téléphone » de l’annonce, jamais dans le texte.";

const MODELS = "Citroën Ami, Fiat Topolino, Aixam, Ligier, Microcar ou Chatenet";

function titles(city: string) {
  return [
    `Voiture sans permis électrique neuve dès 3 990 € – ${city}`,
    `Voiture sans permis neuve – ${city} – alternative Ami / Aixam / Ligier`,
    `Voiturette électrique suréquipée, prix usine, livrée à ${city}`,
  ];
}

const VARIANTS = ["A – équipement d'abord", "B – acier d'abord", "C – prix d'usine d'abord"] as const;
const SEP = "━━━━━━━━━━━━━━━";

/** Petit générateur déterministe : la même ville donne toujours le même texte, deux villes donnent des textes différents. */
function picker(seed: string) {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return <T,>(arr: readonly T[]) => { h = (Math.imul(h ^ (h >>> 13), 1103515245) + 12345) >>> 0; return arr[h % arr.length]; };
}

/**
 * Modèle validé par Mansour le 29/11 (annonce de Meaux) : Toulouse dès les premières lignes, comparatif acier/plastique,
 * garantie nationale. Chaque section a plusieurs formulations : le texte change d'une ville à l'autre (anti-doublon Leboncoin).
 */
function body(v: number, city: string, nearby: string[], department: string) {
  const pick = picker(`${city}|${v}`);
  const towns = [city, ...nearby].join(", ");

  const intro = `${pick([
    "🚗 VOITURE SANS PERMIS 100 % ÉLECTRIQUE, NEUVE, DÈS 3 990 € TTC",
    "🚗 VOITURETTE ÉLECTRIQUE SANS PERMIS NEUVE, À PARTIR DE 3 990 € TTC",
    "🚗 VOITURE SANS PERMIS NEUVE ET 100 % ÉLECTRIQUE, DÈS 3 990 € TTC",
    "🚗 NEUVE, ÉLECTRIQUE, SANS PERMIS : À PARTIR DE 3 990 € TTC",
  ])}

📍 ${pick([
    `NeoDrive est une marque basée à Toulouse. Nous n'avons pas de magasin à ${city} : nous livrons directement chez vous, à ${towns} et dans tout le département (${department}).`,
    `Nous sommes NeoDrive, une marque toulousaine. Pas de magasin à ${city} : la voiture vient à vous, livrée à domicile à ${towns} et partout dans le département (${department}).`,
    `NeoDrive est installée à Toulouse et livre dans toute la France. Vous habitez ${towns} ou ailleurs dans le département (${department}) ? Nous livrons devant chez vous.`,
    `Marque basée à Toulouse, NeoDrive n'a pas de concession à ${city} : nous livrons directement à votre domicile, à ${towns} et dans tout le département (${department}).`,
  ])}

💳 ${pick([
    "0 € d'acompte : vous payez uniquement quand la voiture est livrée devant chez vous.",
    "Aucun acompte : vous ne payez qu'une fois la voiture livrée devant votre porte.",
    "Rien à payer à la réservation : le paiement se fait à la livraison, voiture devant vous.",
  ])}`;

  const equip = `${pick([
    "⭐ L'ÉQUIPEMENT D'UNE VOITURETTE À 10 000 €, À MOITIÉ PRIX",
    "⭐ SURÉQUIPÉE : CE QU'ON TROUVE SUR UNE VOITURETTE À 10 000 €, POUR MOITIÉ MOINS",
    "⭐ LA PLUS ÉQUIPÉE DE SA CATÉGORIE, AU PRIX D'UNE ENTRÉE DE GAMME",
  ])}

${pick([
    "La NeoDrive Confort est la voiture sans permis la plus équipée de sa catégorie :",
    "Sur la NeoDrive Confort, tout est de série :",
    "La NeoDrive Confort, c'est le confort d'une vraie voiture :",
  ])}
${pick([
    "• De vrais sièges confortables, rien à voir avec des coques en plastique",
    "• De vrais sièges rembourrés, pas des coques en plastique",
    "• Des sièges de vraie voiture, confortables même sur de longs trajets",
  ])}
${pick([
    "• Chauffage et ventilation : au chaud l'hiver, au frais l'été",
    "• Chauffage et ventilation pour rouler bien installé toute l'année",
    "• Chauffage l'hiver, ventilation l'été",
  ])}
• Caméra de recul + radar de recul
• ${pick(["Radio, Bluetooth, prises USB", "Bluetooth, radio et prises USB", "Prises USB, radio et Bluetooth pour votre téléphone"])}
• Toit ouvrant
• Alarme antivol
• Assistance au démarrage en côte
• ${pick(["Grand coffre", "Grand coffre pour les courses", "Un vrai coffre, spacieux"])}
• ${pick(["Jusqu'à 70 km d'autonomie, recharge sur une simple prise de maison", "Jusqu'à 70 km d'autonomie, se recharge sur une prise classique", "Autonomie jusqu'à 70 km, recharge sur la prise de votre garage"])}`;

  const steel = `${pick([
    "🛡️ EN TÔLE D'ACIER, PAS EN PLASTIQUE",
    "🛡️ UNE VRAIE CARROSSERIE EN ACIER",
    "🛡️ DE LA TÔLE, PAS DU PLASTIQUE",
  ])}

${pick([
    "Comparez avant d'acheter : la Citroën Ami et la Fiat Topolino ont une carrosserie en plastique, la plupart des Aixam et des Ligier ont des panneaux en plastique ou en composite.",
    "Regardez de près : Citroën Ami et Fiat Topolino sont habillées de plastique, et la plupart des Aixam et Ligier utilisent des panneaux en plastique ou en composite.",
    "Avant de choisir, touchez la carrosserie : plastique sur la Citroën Ami et la Fiat Topolino, panneaux plastique ou composite sur la plupart des Aixam et des Ligier.",
  ])}

${pick([
    "La NeoDrive, c'est un châssis et une carrosserie en vraie tôle d'acier :",
    "Sur la NeoDrive, châssis et carrosserie sont en tôle d'acier :",
    "La NeoDrive est construite en acier, châssis comme carrosserie :",
  ])}
${pick(["• Beaucoup plus solide au quotidien et en cas de choc", "• Bien plus résistante aux chocs et aux petits accrochages", "• Une structure rigide, beaucoup plus solide"])}
${pick(["• Meilleure protection pour vous et vos passagers", "• Plus rassurante pour vous et votre passager", "• Plus de sécurité pour vous et vos proches"])}
${pick(["• Pas de plastique qui se fend ou jaunit avec le temps", "• Pas de plastique qui casse, se raye ou vieillit mal", "• Elle vieillit bien : pas de plastique fendu ou décoloré"])}
${pick(["• Réparable par n'importe quel carrossier, pour pas cher", "• Un choc ? N'importe quel carrossier la répare, à petit prix", "• Réparation simple et peu chère chez le carrossier du coin"])}

${pick(["✅ ET EN PLUS, ELLE EST NEUVE", "✅ NEUVE, PAS D'OCCASION", "✅ ET ELLE EST NEUVE"])}

${pick([
    "Pour le prix d'une Aixam ou d'une Ligier d'occasion, vous avez une voiture NEUVE, extrêmement fiable, garantie 2 ans.",
    "Au prix d'une Aixam ou d'une Ligier d'occasion fatiguée, vous roulez en voiture NEUVE, ultra fiable, garantie 2 ans.",
    "Pourquoi acheter une Aixam ou une Ligier d'occasion au même prix ? Ici, la voiture est NEUVE, extrêmement fiable et garantie 2 ans.",
  ])} ${pick([
    "Mécanique électrique simple : pas de vidange, pas d'embrayage, presque aucun entretien.",
    "Moteur électrique : pas de vidange, pas d'embrayage, quasiment pas d'entretien.",
    "Électrique et simple : ni vidange ni embrayage, un entretien réduit au minimum.",
  ])}`;

  const price = `${pick(["💰 POURQUOI SI PEU CHÈRE ?", "💰 COMMENT UN TEL PRIX ?", "💰 POURQUOI CE PRIX ?"])}

${pick([
    "C'est un prix d'usine.",
    "Parce que vous achetez au prix d'usine.",
    "Tout simplement parce que c'est le prix usine.",
  ])} ${pick([
    "NeoDrive est une marque française basée à Toulouse, qui existe depuis 2020.",
    "NeoDrive est une marque toulousaine, créée en 2020.",
    "Depuis 2020, NeoDrive est une marque française installée à Toulouse.",
  ])} ${pick([
    "Nous vendons directement de l'usine à vous : pas de concession, pas de showroom, pas de marge de revendeur.",
    "Nous vendons en direct, sans concession ni showroom, sans marge de revendeur.",
    "Pas de concession, pas de showroom, pas d'intermédiaire : vente directe de l'usine à votre porte.",
  ])} ${pick([
    "Tout ce que vous ne payez pas en intermédiaires, vous le gardez dans votre poche.",
    "L'argent économisé sur les intermédiaires reste dans votre poche.",
    "Ce que vous ne payez pas aux intermédiaires, c'est pour vous.",
  ])}`;

  const trust = `${pick(["✅ ACHETEZ L'ESPRIT TRANQUILLE", "✅ ZÉRO RISQUE POUR VOUS", "✅ VOUS ÊTES COUVERT"])}

• ${pick([
    "Garantie nationale 2 ans : en cas de problème, nous nous déplaçons jusqu'à votre porte, partout en France",
    "Garantie 2 ans sur tout le territoire : un souci, nous venons jusqu'à chez vous",
    "2 ans de garantie nationale, avec intervention à domicile partout en France",
  ])}
• ${pick(["Carte grise faite pour vous", "Nous nous occupons de la carte grise", "Démarches de carte grise prises en charge"])}
• ${pick([
    "Avis clients vérifiables sur Google : tapez « NeoDrive voiture sans permis »",
    "Nos avis clients sont sur Google : cherchez « NeoDrive voiture sans permis »",
    "Vérifiez-nous sur Google : « NeoDrive voiture sans permis »",
  ])}`;

  const versions = `🚙 ${pick(["TROIS VERSIONS", "3 VERSIONS AU CHOIX", "CHOISISSEZ VOTRE VERSION"])}

⭐ Confort, 4 990 € : ${pick(["notre best-seller, EN STOCK, livrée en 2 à 3 semaines", "la plus demandée, EN STOCK, livrée sous 2 à 3 semaines", "EN STOCK, notre modèle phare, chez vous en 2 à 3 semaines"])}, paiement à la livraison
Essentielle, 3 990 € : version de base, fabriquée sur commande (6 à 8 mois)
Confort Plus, 5 990 € : plus d'autonomie, finition supérieure, sur commande (6 à 8 mois)`;

  const how = `📦 ${pick(["COMMENT ÇA SE PASSE ?", "SIMPLE COMME TOUT", "EN 4 ÉTAPES"])}

1. ${pick(["Vous nous écrivez ici : nous vous envoyons des vidéos de la voiture et le prix livré chez vous", "Un message ici : vous recevez des vidéos de la voiture et votre prix livré", "Écrivez-nous : vidéos de la voiture et prix livré chez vous en retour"])}
2. ${pick(["Vous réservez sans rien payer", "Vous réservez, sans verser un centime", "Réservation gratuite, sans engagement d'argent"])}
3. ${pick([`Nous livrons depuis Toulouse, devant chez vous à ${city} ou alentour`, `Nous partons de Toulouse et livrons devant votre porte, à ${city} ou autour`, `Livraison depuis Toulouse jusque devant chez vous, à ${city} ou alentour`])}
4. ${pick(["Vous vérifiez la voiture, puis vous payez", "Vous regardez la voiture, et seulement ensuite vous payez", "Vous contrôlez tout, puis vous réglez"])}

🚚 ${pick(["Livraison à domicile de 590 € à 890 € selon la distance.", "Livraison à domicile : de 590 € à 890 € selon la distance.", "Frais de livraison à domicile : 590 € à 890 € selon la distance."])}`;

  const end = `${pick([
    "Une alternative neuve, plus solide et moins chère à la Citroën Ami, Fiat Topolino, Aixam, Ligier, Microcar ou Chatenet",
    "L'alternative neuve, en acier et moins chère à Citroën Ami, Fiat Topolino, Aixam, Ligier, Microcar et Chatenet",
    "Vous hésitez avec une Citroën Ami, une Fiat Topolino, une Aixam, une Ligier, une Microcar ou une Chatenet ? Comparez",
  ])} : voiture sans permis, voiturette électrique, VSP, 45 km/h, dès 14 ans avec le permis AM.

✉️ ${pick(["Écrivez-nous par message : réponse rapide, vidéos et prix livré chez vous.", "Envoyez-nous un message : nous répondons vite, avec vidéos et prix livré.", "Un message suffit : réponse rapide, vidéos et prix livré chez vous."])}`;

  const middle = [
    [equip, steel, price, trust, versions, how],
    [steel, equip, price, trust, versions, how],
    [price, equip, steel, trust, versions, how],
  ][v];
  return [intro, ...middle, end].join(`\n\n${SEP}\n\n`);
}

/** Variante proposée par défaut : change d'une ville à l'autre pour que Leboncoin ne voie pas de doublons. */
function defaultVariant(slug: string) { let h = 0; for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % VARIANTS.length; }

const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 16, marginTop: 14 };
const btn = (bg: string): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 800, font: "inherit", cursor: "pointer" });

export default function AnnonceLeboncoin() {
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [slug, setSlug] = useState("toulouse");
  const [copied, setCopied] = useState("");
  const [variant, setVariant] = useState(-1);
  const [custom, setCustom] = useState({ city: "", nearby: "", department: "" });
  useEffect(() => {
    (async () => {
      let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ }
      const r = await fetch("/api/organisation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "me", passcode: pc }) }).catch(() => null);
      const j = r ? await r.json().catch(() => null) : null;
      setState(!!j?.ok && (j.who === "owner" || (Array.isArray(j.sections) && j.sections.includes("contenu"))) ? "ok" : "denied");
    })();
  }, []);
  const cities = useMemo(() => [...seoCities].sort((a, b) => a.city.localeCompare(b.city, "fr")), []);
  const isCustom = slug === "__autre";
  const c0 = cities.find(x => x.slug === slug) || cities[0];
  const c = isCustom ? { slug: custom.city.toLowerCase(), city: custom.city.trim() || "Votre ville", nearby: custom.nearby.split(/[,;]/).map(x => x.trim()).filter(Boolean), department: custom.department.trim() || "votre département", departmentCode: "" } : c0;
  const v = variant >= 0 ? variant : defaultVariant(c.slug || "x");
  const dep = c.departmentCode ? `${c.department} – ${c.departmentCode}` : c.department;
  const text = body(v, c.city, c.nearby, dep);
  const copy = async (k: string, v: string) => { try { await navigator.clipboard.writeText(v); } catch { prompt("À copier", v); } setCopied(k); setTimeout(() => setCopied(""), 1500); };

  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "20px 16px 80px" }}>
      <a href="/organisation" style={{ color: C.ink, textDecoration: "none", fontWeight: 800 }}>← NeoDrive · Organisation</a>
      {state === "loading" ? <p style={{ color: C.mute }}>Chargement…</p> : state === "denied" ? <div style={card}>Accès réservé. <a href="/organisation" style={{ color: C.brand }}>Connectez-vous sur la page Organisation</a>.</div> : <>
        <h1 style={{ fontSize: 26, margin: "18px 0 4px" }}>Annonce Leboncoin type</h1>
        <p style={{ color: C.mute, margin: 0 }}>Le modèle d’annonce de référence : choisissez la ville, le titre et le texte se remplissent avec les communes voisines et les mots-clés (Ami, Topolino, Aixam, Ligier). Une ville = une annonce, jamais deux fois la même.</p>

        <section style={card}>
          <label style={{ fontWeight: 800 }}>Ville
            <select value={slug} onChange={e => setSlug(e.target.value)} style={{ display: "block", width: "100%", marginTop: 6, padding: 12, borderRadius: 12, border: `1px solid ${C.line}`, font: "inherit" }}>
              {cities.map(x => <option key={x.slug} value={x.slug}>{x.city} ({x.departmentCode})</option>)}
              <option value="__autre">Autre ville (à saisir)…</option>
            </select>
          </label>
          {isCustom ? <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
            {([["city", "Ville (ex. : Haguenau)"], ["nearby", "Communes voisines, séparées par des virgules"], ["department", "Département (ex. : Bas-Rhin – 67)"]] as const).map(([k, ph]) => <input key={k} value={custom[k]} onChange={e => setCustom({ ...custom, [k]: e.target.value })} placeholder={ph} style={{ padding: 12, borderRadius: 12, border: `1px solid ${C.line}`, font: "inherit" }} />)}
          </div> : null}
          <div style={{ marginTop: 12 }}>
            <b>Variante du texte</b>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {VARIANTS.map((name, i) => <button key={name} onClick={() => setVariant(i)} style={{ ...btn(v === i ? C.brand : "#fff"), color: v === i ? "#fff" : C.ink, border: `1px solid ${C.line}`, fontWeight: 700 }}>{name}</button>)}
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 13, color: C.mute }}>Les phrases changent automatiquement d’une ville à l’autre et l’ordre change avec la variante : Leboncoin ne voit pas de doublons.</p>
          </div>
          <ul style={{ margin: "12px 0 0", paddingLeft: 20, color: C.mute, lineHeight: 1.5, fontSize: 14 }}>
            <li><b>Prix de l’annonce :</b> 3 990 € (« dès 3 990 € »). La Confort à 4 990 € est présentée dans le texte et au téléphone.</li>
            <li><b>Au téléphone :</b> « Nous sommes une marque toulousaine, nous livrons partout en France, et vous ne payez qu’à la livraison. »</li>
            <li><b>Téléphone :</b> {QUICKTALK_NOTE}</li>
            <li><b>Photo principale :</b> une photo différente pour chaque ville (livraison client de préférence), sinon Leboncoin supprime le doublon.</li>
            <li>Pas de lien ni de numéro dans le texte : Leboncoin bloque l’annonce.</li>
          </ul>
        </section>

        <section style={card}>
          <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>Titre (au choix)</h2>
          <div style={{ display: "grid", gap: 8 }}>
            {titles(c.city).map((t, i) => <div key={t} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", border: `1px solid ${C.line}`, borderRadius: 12, padding: "8px 10px" }}>
              <span style={{ fontSize: 15 }}>{t}</span>
              <button onClick={() => copy("t" + i, t)} style={btn(copied === "t" + i ? C.green : C.ink)}>{copied === "t" + i ? "Copié ✓" : "Copier"}</button>
            </div>)}
          </div>
        </section>

        <section style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h2 style={{ fontSize: 18, margin: 0 }}>Description</h2>
            <button onClick={() => copy("b", text)} style={btn(copied === "b" ? C.green : C.brand)}>{copied === "b" ? "Copié ✓" : "Copier le texte"}</button>
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: text.length > 4000 ? "#b91c1c" : C.mute }}>{text.length} caractères (maximum Leboncoin : 4 000)</p>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 14.5, lineHeight: 1.5, margin: "12px 0 0" }}>{text}</pre>
        </section>
      </>}
    </div>
  </main>;
}
