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
    `Voiturette électrique sans permis neuve, livrée à ${city}`,
    `VSP électrique neuve, payée à la livraison – ${city}`,
    `Voiture sans permis dès 14 ans, neuve, 3 990 € – ${city}`,
  ];
}

const VARIANTS = ["A – la voiture d'abord", "B – la confiance d'abord", "C – la question du prix d'abord"] as const;

function body(v: number, city: string, nearby: string[], department: string) {
  const towns = [city, ...nearby].join(", ");
  const near = nearby.slice(0, 2).join(", ");

  const intro = [
    `🚗 Voiture sans permis 100 % électrique, NEUVE, à partir de 3 990 € TTC, livrée chez vous à ${city}${near ? `, ${near}` : ""} et dans tout le département (${department}).`,
    `💳 Vous ne payez rien avant d'avoir la voiture devant chez vous. Voiture sans permis électrique neuve, à partir de 3 990 € TTC, livrée à ${city}${near ? `, ${near}` : ""} et dans tout le département (${department}).`,
    `💡 Une voiture sans permis neuve à 3 990 € ? Oui, et voici pourquoi. Voiture sans permis électrique neuve, livrée chez vous à ${city}${near ? `, ${near}` : ""} et dans tout le département (${department}).`,
  ][v];

  const trust = `🇫🇷 QUI SOMMES-NOUS ?
NeoDrive est une marque française basée à Toulouse, 7 ans de métier dans la voiture sans permis. Nous n'avons pas de concession dans chaque ville : nous livrons directement chez vous, partout en France.

✅ 0 € d'acompte pour la Confort en stock
✅ Vous voyez la voiture, vous l'essayez, puis vous payez
✅ Carte grise faite pour vous
✅ Plus de 40 clients livrés, avis vérifiables sur Google : tapez « NeoDrive voiture sans permis »`;

  const price = `💰 POURQUOI CE PRIX ?
Nous vendons directement de l'usine au particulier, sans concession ni intermédiaire. Pas de showroom à payer, pas de marge de revendeur : vous roulez en voiture sans permis neuve pour bien moins cher qu'une ${MODELS}.`;

  const versions = `🚙 TROIS VERSIONS

⭐ Confort, 4 990 € : notre best-seller, EN STOCK, livrée en 2 à 3 semaines, paiement à la livraison
• Jusqu'à 70 km d'autonomie, recharge sur une simple prise de maison
• Chauffage et ventilation, confortable toute l'année
• Caméra et radar de recul
• Assistance au démarrage en côte
• Radio, Bluetooth, USB
• Toit ouvrant, alarme antivol, grand coffre

Essentielle, 3 990 € : version de base sans ces équipements, fabriquée sur commande (6 à 8 mois)
Confort Plus, 5 990 € : plus d'autonomie et finition supérieure, fabriquée sur commande (6 à 8 mois)`;

  const steel = `🛡️ EN TÔLE D'ACIER, PAS EN PLASTIQUE
Comparez avant d'acheter : la Citroën Ami et la Fiat Topolino ont une carrosserie en plastique, la plupart des Aixam et des Ligier ont des panneaux en plastique ou en composite.
La NeoDrive, c'est un châssis et une carrosserie en vraie tôle d'acier :
• Beaucoup plus solide au quotidien et en cas de choc
• Meilleure protection pour vous et vos passagers
• Pas de plastique qui se fend ou jaunit avec le temps
• Réparable par n'importe quel carrossier, pour pas cher

✅ ET EN PLUS, ELLE EST NEUVE
Pour le prix d'une Aixam ou d'une Ligier d'occasion, vous avez une voiture NEUVE, extrêmement fiable, garantie 2 ans. Mécanique électrique simple : pas de vidange, pas d'embrayage, presque aucun entretien.
Un souci ? Diagnostic en visio, pièce envoyée ou technicien qui vient chez vous.`;

  const daily = `📅 POUR TOUS LES JOURS
Courses, travail, rendez-vous médicaux ou lycée dès 14 ans avec le permis AM (BSR), et sans permis pour les personnes nées avant 1988. Cabine fermée et chauffée, à l'abri de la pluie, facile à garer.`;

  const how = `📦 COMMENT ÇA SE PASSE ?
1. Vous nous écrivez ici, nous vous envoyons des vidéos de la voiture et le prix livré chez vous
2. Vous réservez sans rien payer
3. Nous livrons devant chez vous à ${city} ou alentour
4. Vous vérifiez la voiture, puis vous payez

🚚 Livraison à domicile de 490 € à 890 € selon la distance. Carte grise : 150 €.`;

  const zone = `📍 Nous livrons à ${towns} et dans tout le département (${department}).

Une alternative neuve et moins chère à la ${MODELS} : voiture sans permis, voiturette électrique, VSP, quadricycle léger 45 km/h.

✉️ Écrivez-nous par message ici : réponse rapide, vidéos et prix livré chez vous.`;

  const order = [
    [intro, versions, trust, price, steel, daily, how, zone],
    [intro, trust, versions, how, price, steel, daily, zone],
    [intro, price, trust, versions, steel, how, daily, zone],
  ][v];
  return order.join("\n\n");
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
            <p style={{ margin: "6px 0 0", fontSize: 13, color: C.mute }}>Même contenu, ordre et accroche différents. Une variante est proposée automatiquement pour chaque ville, pour que deux annonces voisines ne se ressemblent pas.</p>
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
