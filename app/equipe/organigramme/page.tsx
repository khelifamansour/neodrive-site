import type { Metadata } from "next";

/**
 * Organigramme NeoDrive : qui fait quoi. Page statique, montrable à un client ou à un nouveau membre.
 * Vocabulaire client respecté (pas d'« usine », « entrepôt », « importation »).
 */
export const metadata: Metadata = { title: "Organigramme — NeoDrive", robots: { index: false, follow: false } };

const C = { bg: "#fbf7f1", card: "#fff", line: "#ece6dd", ink: "#16202e", mute: "#6f6a64", brand: "#e8592a", soft: "#fff1e8" };

type Role = { key: string; who: string; title: string; color: string; icon: string; resume: string; missions: string[]; plus?: string[] };

const ROLES: Role[] = [
  {
    key: "dir", who: "Mansour", title: "Fondateur — Direction", color: "#16202e", icon: "🧭",
    resume: "Fixe la stratégie, valide les décisions importantes et accompagne l'équipe.",
    missions: ["Stratégie, prix et nouveaux modèles", "Validation des grosses décisions (achats, partenaires, recrutements)", "Livraisons et relation avec les partenaires clés"],
  },
  {
    key: "coord", who: "Sandra", title: "Coordinatrice générale RH & service client", color: "#e8592a", icon: "🎯",
    resume: "Fait tourner la machine : elle coordonne l'équipe au quotidien, suit tout ce qui se passe et c'est l'interlocutrice unique du client après la livraison.",
    missions: [
      "Suit chaque jour les ventes (particuliers et professionnels) et donne les consignes à l'équipe",
      "Ressources humaines : recrutements pour le développement de l'entreprise, intégration des nouveaux, plannings",
      "Participe à la stratégie de développement avec Mansour",
      "Litiges : rappelle le client, apaise la situation et trouve une solution",
      "Fixe les objectifs de chaque membre, vérifie ce qui a été fait et communique avec toute l'équipe",
      "Gère les imprévus et les problèmes du quotidien",
      "Fait le point chaque semaine avec Mansour",
      "Service après-vente : seule personne qui rappelle le client, de la première alerte jusqu'à la solution",
      "Ouvre et suit les tickets SAV dans le système ; s'appuie sur Djina pour les pièces",
      "Appelle les clients livrés pour vérifier qu'ils sont satisfaits et leur envoie le lien d'avis Google",
      "Publie et met à jour les annonces Leboncoin",
      "Surveille TikTok, Facebook et Instagram : répond vite, rappelle les personnes intéressées",
      "Analyse marketing : ce qui marche, ce qui ne marche pas, propositions de stratégie",
      "Maîtrise des coûts : connaît le prix d'une livraison, d'un stockage, d'une pièce",
    ],
    plus: ["Quand elle a du temps : relance des anciens contacts de la base", "Propose aux clients déjà équipés de devenir ambassadeurs"],
  },
  {
    key: "adam", who: "Adam", title: "Ventes particuliers", color: "#15803d", icon: "📞",
    resume: "Répond aux appels et aux demandes, puis accompagne chaque client jusqu'à l'achat.",
    missions: ["Appels entrants et demandes du site, de Leboncoin et des réseaux", "Rappels des prospects à la date prévue", "Devis et réservation : conclut la vente puis passe la main à Djina pour la suite", "Note tout dans le CRM (résultat d'appel, prochain rappel)"],
  },
  {
    key: "chakib", who: "Leonardo", title: "Développement professionnels", color: "#2563eb", icon: "🤝",
    resume: "Ouvre de nouveaux réseaux : garages, agences, revendeurs, collectivités.",
    missions: ["Recherche et démarchage de professionnels", "Rendez-vous, présentations et devis pro", "Suivi des comptes professionnels jusqu'à la commande", "Développe le réseau de partenaires revendeurs"],
  },
  {
    key: "djina", who: "Djina", title: "Logistique, support commercial & coordination", color: "#7c3aed", icon: "🚚",
    resume: "Organise le trajet de chaque voiture au meilleur coût, appuie les ventes et aide Sandra à coordonner.",
    missions: [
      "Planning de chaque livraison et des arrivages",
      "Trouve les meilleurs transporteurs : contact, prix, devis, comparaison",
      "Choisit où stocker les voitures et chez quel partenaire dépôt",
      "Lien avec la marque pour les pièces détachées (en appui de Sandra sur le SAV)",
      "Propose des optimisations (regrouper les livraisons, nouveaux dépôts)",
      "Juste après chaque vente d'Adam : appelle le client, confirme son adresse et lui explique la livraison (contrôle de sécurité)",
      "Lui envoie le lien carte grise (pièce d'identité, justificatif de domicile) et s'assure qu'il a le RIB pour le virement à la livraison",
      "Dès que le dossier est complet : lance la livraison",
      "Cartes grises : suit chaque dossier, relance et récupère ce qui manque ; lancement uniquement après validation du paiement",
      "Support commercial : prospection, relances, préparation des rendez-vous",
      "Appuie Sandra sur la coordination de l'équipe",
    ],
    plus: ["À venir : ordres d'envoi de pièces depuis les dépôts partenaires"],
  },
  {
    key: "ia", who: "Agent IA", title: "Agent commercial IA — WhatsApp 7j/7", color: "#0891b2", icon: "🤖",
    resume: "Répond tout de suite sur WhatsApp, de jour comme de nuit, puis passe la main à l'équipe.",
    missions: ["Premières réponses aux questions courantes", "Transmet les demandes de rappel à Adam", "Passe tout problème technique à Sandra (il n'invente jamais une réponse)"],
  },
];

function Box({ x, y, w, r }: { x: number; y: number; w: number; r: Role }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={74} rx={14} fill="#fff" stroke={r.color} strokeWidth={2.5} />
      <rect x={x} y={y} width={w} height={8} rx={4} fill={r.color} />
      <text x={x + w / 2} y={y + 36} textAnchor="middle" fontSize={17} fontWeight={800} fill={C.ink}>{r.icon} {r.who}</text>
      <text x={x + w / 2} y={y + 58} textAnchor="middle" fontSize={12.5} fill={C.mute}>{r.title.split(" & ")[0].split(" — ")[0]}</text>
    </g>
  );
}

function Chart() {
  const R = Object.fromEntries(ROLES.map((r) => [r.key, r])) as Record<string, Role>;
  const line = { stroke: "#c9c0b4", strokeWidth: 2, fill: "none" } as const;
  return (
    <svg viewBox="0 0 760 380" role="img" aria-label="Organigramme NeoDrive" style={{ width: "100%", height: "auto", display: "block" }}>
      {/* liens */}
      <path d="M380 84 V124" {...line} />
      <path d="M380 198 V236 M130 236 H630 M130 236 V262 M380 236 V262 M630 236 V262" {...line} />
      <path d="M510 161 H570" {...line} strokeDasharray="5 5" />
      <Box x={280} y={10} w={200} r={R.dir} />
      <Box x={250} y={124} w={260} r={R.coord} />
      <Box x={570} y={124} w={180} r={R.ia} />
      <Box x={30} y={262} w={200} r={R.adam} />
      <Box x={280} y={262} w={200} r={R.chakib} />
      <Box x={530} y={262} w={200} r={R.djina} />
      <text x={380} y={368} textAnchor="middle" fontSize={12} fill={C.mute}>Ventes · Développement pro · Logistique — coordonnés par Sandra</text>
    </svg>
  );
}

export default function Page() {
  const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16, margin: "12px 0" };
  return (
    <main style={{ background: C.bg, minHeight: "100vh", color: C.ink, fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif" }}>
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "20px 16px 40px" }}>
        <p style={{ margin: 0, color: C.brand, fontWeight: 800, letterSpacing: 0.5 }}>NEODRIVE</p>
        <h1 style={{ margin: "4px 0 6px", fontSize: 28 }}>Organigramme de l&apos;entreprise</h1>
        <p style={{ margin: 0, color: C.mute }}>Qui fait quoi chez NeoDrive, marque toulousaine de voitures sans permis.</p>

        <section style={card}><Chart /></section>

        <section style={{ ...card, background: C.soft, borderColor: "#f8c8b0" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>🛠️ Un souci après la livraison ?</h2>
          <p style={{ margin: "0 0 6px" }}>Une seule interlocutrice du début à la fin : <b>Sandra</b>.</p>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Vous appelez ou écrivez : Sandra ouvre un ticket.</li>
            <li>Si une pièce est nécessaire, Djina l&apos;organise avec la marque et le transport.</li>
            <li>Sandra vous rappelle avec la solution et suit le ticket jusqu&apos;au bout.</li>
          </ol>
          <p style={{ margin: "10px 0 0", fontWeight: 700 }}>📞 06 89 78 17 10</p>
        </section>

        <h2 style={{ fontSize: 20, margin: "22px 0 4px" }}>Les missions de chacun</h2>
        {ROLES.map((r) => (
          <section key={r.key} style={{ ...card, borderLeft: `6px solid ${r.color}` }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>{r.icon} {r.who} <span style={{ color: C.mute, fontWeight: 600, fontSize: 15 }}>· {r.title}</span></h3>
            <p style={{ margin: "6px 0 8px", color: C.mute }}>{r.resume}</p>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.65 }}>{r.missions.map((m) => <li key={m}>{m}</li>)}</ul>
            {r.plus && <p style={{ margin: "8px 0 0", fontSize: 14 }}><b>En plus :</b> {r.plus.join(" · ")}</p>}
          </section>
        ))}
        <section style={{ ...card, background: "#f3f1ee" }}>
          <p style={{ margin: 0 }}><b>À savoir :</b> ces listes ne sont pas limitatives. Chaque membre prend aussi en charge toute tâche utile au bon fonctionnement de NeoDrive dans son domaine, à la demande de la coordination ou de la direction. Personne ne laisse un client ou un problème sans réponse : on traite, ou on transmet tout de suite à la bonne personne.</p>
        </section>
        <p style={{ color: C.mute, fontSize: 12, marginTop: 20 }}>NeoDrive — vente directe de la marque au particulier, sans intermédiaire.</p>
      </div>
    </main>
  );
}
