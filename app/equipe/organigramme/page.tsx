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
    key: "coord", who: "Service client", title: "Coordinatrice générale & relation client", color: "#e8592a", icon: "🎯",
    resume: "Gère chaque client de A à Z une fois la vente conclue, et coordonne toute l'équipe.",
    missions: [
      "Après la vente, la direction s'occupe du client qui a réservé : la coordinatrice organise le dossier et la logistique, sans l'appeler",
      "Dossier complet : confie la livraison à la logistique et suit jusqu'à la remise des clés ; carte grise lancée uniquement après validation du paiement",
      "Service après-vente et litiges : seule personne qui parle au client, jusqu'à la solution",
      "Note les retours des clients livrés ; les appels aux clients qui ont réservé sont faits par la direction",
      "Coordination : suit les ventes et l'activité de l'équipe, propose les objectifs, gère les imprévus, point chaque semaine avec Mansour",
    ],
    plus: ["Annonces Leboncoin", "Réponses TikTok, Facebook, Instagram", "Analyse marketing", "Relance des anciens contacts et ambassadeurs", "Recrutement et RH après le premier mois"],
  },
  {
    key: "chakib", who: "Vente", title: "Ventes particuliers & professionnels", color: "#2563eb", icon: "📞",
    resume: "Son rôle : vendre. D'abord aux particuliers, ensuite aux professionnels.",
    missions: ["Appels entrants et demandes du site, de Leboncoin et des réseaux", "Rappels des prospects à la date prévue", "Devis et réservation : conclut la vente puis passe la main à la direction", "Note tout dans le CRM (résultat d'appel, prochain rappel)"],
    plus: ["Ensuite : démarchage de revendeurs (garages, magasins de mobilité), offre par lots", "Nouveaux réseaux : agences, collectivités, partenaires"],
  },
  {
    key: "djina", who: "Logistique", title: "Logistique & support des professionnels", color: "#7c3aed", icon: "🚚",
    resume: "Trouve le meilleur plan logistique pour chaque voiture et appuie les ventes aux professionnels.",
    missions: [
      "Planning de chaque livraison et des arrivages",
      "Meilleurs transporteurs : contact, prix, devis, comparaison",
      "Stockage : chez quel partenaire dépôt",
      "SAV en coulisses : pièces avec la marque, solution technique écrite dans le système pour le service client",
      "Support des professionnels : enlèvement et livraison des lots, préparation des rendez-vous pros",
    ],
    plus: ["Prospection de professionnels", "Annonces Leboncoin si le service client est chargé", "Tâches que le service client lui confie quand il est surchargé ou absent", "À venir : ordres d'envoi de pièces depuis les dépôts partenaires"],
  },
  {
    key: "ia", who: "Agent IA", title: "Agent commercial IA — WhatsApp 7j/7", color: "#0891b2", icon: "🤖",
    resume: "Répond tout de suite sur WhatsApp, de jour comme de nuit, puis passe la main à l'équipe.",
    missions: ["Premières réponses aux questions courantes", "Transmet les demandes de rappel au commercial", "Passe tout problème technique au service client (il n'invente jamais une réponse)"],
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
      <path d="M380 198 V236 M230 236 H530 M230 236 V262 M530 236 V262" {...line} />
      <path d="M510 161 H570" {...line} strokeDasharray="5 5" />
      <Box x={280} y={10} w={200} r={R.dir} />
      <Box x={250} y={124} w={260} r={R.coord} />
      <Box x={570} y={124} w={180} r={R.ia} />
      <Box x={130} y={262} w={200} r={R.chakib} />
      <Box x={430} y={262} w={200} r={R.djina} />
      <text x={380} y={368} textAnchor="middle" fontSize={12} fill={C.mute}>Ventes · Logistique — coordonnés par le service client</text>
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
          <p style={{ margin: "0 0 6px" }}>Un seul interlocuteur du début à la fin : <b>le service client</b>.</p>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Vous appelez ou écrivez : le service client ouvre un ticket.</li>
            <li>En coulisses, la logistique trouve la solution (pièce, transport) et l&apos;écrit dans le système.</li>
            <li>Le service client vous rappelle avec la solution et suit le ticket jusqu&apos;au bout.</li>
          </ol>
          <p style={{ margin: "10px 0 0", fontWeight: 700 }}>📞 06 89 78 17 10</p>
        </section>

        <h2 style={{ fontSize: 20, margin: "22px 0 4px" }}>Les missions de chacun</h2>
        {ROLES.map((r) => (
          <section key={r.key} style={{ ...card, borderLeft: `6px solid ${r.color}` }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>{r.icon} {r.who} <span style={{ color: C.mute, fontWeight: 600, fontSize: 15 }}>· {r.title}</span></h3>
            <p style={{ margin: "6px 0 8px", color: C.mute }}>{r.resume}</p>
            <div style={{ fontWeight: 800, fontSize: 13, color: r.color, margin: "2px 0 4px", textTransform: "uppercase", letterSpacing: 0.4 }}>Mission principale</div>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.65 }}>{r.missions.map((m) => <li key={m}>{m}</li>)}</ul>
            {r.plus && <><div style={{ fontWeight: 800, fontSize: 13, color: C.mute, margin: "10px 0 4px", textTransform: "uppercase", letterSpacing: 0.4 }}>Missions secondaires · selon la charge</div><ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6, color: "#3d3a36", fontSize: 15 }}>{r.plus.map((m) => <li key={m}>{m}</li>)}</ul></>}
          </section>
        ))}
        <section style={{ ...card, background: "#f3f1ee" }}>
          <p style={{ margin: 0 }}><b>À savoir :</b> les missions secondaires sont ajustées selon les semaines et la charge. Ces listes ne sont pas limitatives. Chaque membre prend aussi en charge toute tâche utile au bon fonctionnement de NeoDrive dans son domaine, à la demande de la coordination ou de la direction. Personne ne laisse un client ou un problème sans réponse : on traite, ou on transmet tout de suite à la bonne personne.</p>
        </section>
        <p style={{ color: C.mute, fontSize: 12, marginTop: 20 }}>NeoDrive — vente directe de la marque au particulier, sans intermédiaire.</p>
      </div>
    </main>
  );
}
