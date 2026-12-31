"use client";
import { useEffect, useState } from "react";
import LiveCard from "../planificateur/LiveCard";

/** Une tuile = un outil. `section` : section requise pour un membre (« a|b » : l’une ou l’autre) ; "owner" : fondateur seulement ; "any" : tout membre avec au moins une section. */
type Tile = { href: string; icon: string; title: string; text: string; section: string };
const TILES: Tile[] = [
  { href: "/tableau-de-bord", icon: "☀️", title: "Ma journée", text: "Rappels, livraisons, paiements reçus et à vérifier, carte grise, factures, conteneurs et candidats.", section: "owner" },
  { href: "/sav/admin", icon: "🛠️", title: "Service après-vente", text: "Les demandes des clients, les diagnostics et les réparations.", section: "sav" },
  { href: "/pieces/admin", icon: "📦", title: "Commandes de pièces", text: "Les pièces commandées par les clients et leur expédition.", section: "pieces" },
  { href: "/reservations-admin", icon: "📋", title: "Réservations clients", text: "Toutes les réservations, les dates promises et l’envoi au planificateur.", section: "tournees" },
  { href: "/carte-grise-admin", icon: "📑", title: "Dossiers carte grise", text: "Les dossiers reçus du site et leur envoi à NK Services.", section: "owner" },
  { href: "/stock-facturation", icon: "🔁", title: "Stock et facturation", text: "Chaque voiture par VIN, de l’usine au client, et les factures de vente.", section: "owner" },
  { href: "/litiges", icon: "⚖️", title: "Litiges", text: "Les dossiers de litige, leurs pièces et la prochaine action.", section: "owner" },
  { href: "/performance", icon: "🎯", title: "Performance", text: "Suivi quotidien et objectifs personnels.", section: "owner" },
  { href: "/algerie", icon: "🇩🇿", title: "NeoDrive Algérie", text: "Stratégie et test de marché", section: "owner" },
  { href: "/livreur", icon: "🧑‍✈️", title: "Espace prestataire", text: "Livraison, préparation : vos tournées, vos heures, vos documents et votre contrat.", section: "livreur" },
  { href: "/planificateur", icon: "🚚", title: "Tournées et livraisons", text: "Préparer les tournées, les clients à livrer et les dépôts.", section: "tournees" },
  { href: "/vehicules", icon: "🚗", title: "Suivi des voitures", text: "Chaque voiture, du conteneur jusqu’au client.", section: "vehicules" },
  { href: "/conteneurs", icon: "🚢", title: "Conteneurs", text: "Les arrivages, les documents d’import et les numéros de série.", section: "conteneurs" },
  { href: "/logistique", icon: "🏗️", title: "Logistique", text: "Les prestataires de dépotage, de stockage et de transport.", section: "logistique" },
  { href: "/logistique/dechargement", icon: "⚠️", title: "Déchargement conteneurs", text: "La procédure complète à envoyer aux prestataires avant chaque conteneur : matériel, étapes, photos.", section: "logistique|conteneurs" },
  { href: "/espaces-admin", icon: "🔐", title: "Espaces clients et revendeurs", text: "Comptes, documents reçus (pièces d’identité, Kbis…) et demandes SAV des applications Mon espace et NeoDrive Pro.", section: "owner" },
  { href: "/mon-espace", icon: "📱", title: "Mon espace (application client)", text: "L’application des clients : commande, documents, guide, SAV. Connexion par SMS.", section: "owner" },
  { href: "/espace-revendeur", icon: "🤝", title: "NeoDrive Pro (application revendeur)", text: "L’application des revendeurs : devis, factures, documents, catalogue pro, SAV.", section: "owner" },
  { href: "/annonces-leboncoin", icon: "🏷️", title: "Annonces Leboncoin", text: "Le modèle officiel, les villes publiées et les contacts reçus par annonce.", section: "crm" },
  { href: "https://claude.ai/artifact/WvzEbdvfGZgBY1GktAUmEU", icon: "📣", title: "Stratégie marketing", text: "TikTok, Meta, prospection des revendeurs, scripts vidéo et plan d’action (décembre 2026).", section: "owner" },
  { href: "/marketing", icon: "🚀", title: "Plan marketing 100 voitures", text: "Nos données, pourquoi les clients achètent, visibilité en ligne et sur le terrain, calendrier vers 100 voitures par mois.", section: "owner" },
  { href: "/contenu", icon: "🎬", title: "Contenu", text: "Photos, vidéos, catalogue et documents à télécharger.", section: "contenu" },
  { href: "/studio/bibliotheque", icon: "📚", title: "Bibliothèque vidéo", text: "Envoyer tous les rushes d’un coup depuis la galerie du téléphone, même écran éteint.", section: "contenu" },
  { href: "/studio/fabrique", icon: "🏭", title: "Fabrique TikTok", text: "Chaque jour, 10 vidéos TikTok proposées à partir de la bibliothèque.", section: "contenu" },
  { href: "/studio/tiktok", icon: "📲", title: "À publier sur TikTok", text: "Les 3 à 4 vidéos montées du jour, à télécharger avec leur légende.", section: "contenu" },
  { href: "/studio/video", icon: "🎞️", title: "Studio vidéo", text: "Vidéo de livraison prête pour TikTok : infos personnelles masquées, sous-titres, voix off, format 9:16.", section: "contenu" },
  { href: "/recrutement-admin", icon: "🤝", title: "Recrutement", text: "Les candidatures, les tests et les offres d’emploi.", section: "recrutement" },
  { href: "/equipe", icon: "📞", title: "Prospects", text: "Vos clients à rappeler, les appels et les messages WhatsApp.", section: "crm" },
  { href: "/prospection", icon: "🤝", title: "Prospection revendeurs", text: "Ma liste de la semaine : garages et magasins à appeler, résultats et e-mails de présentation.", section: "prospection" },
  { href: "/clients", icon: "⭐", title: "Clients et avis", text: "Prendre des nouvelles des clients livrés et leur demander un avis Google.", section: "clients" },
  { href: "/credit", icon: "💳", title: "Dossiers de crédit", text: "Les clients qui demandent un crédit : pièces reçues, ce qui manque, relances.", section: "financement" },
  { href: "/stock", icon: "🔧", title: "Ancien stock", text: "Les voitures d’occasion à remettre en état et à vendre.", section: "stock" },
  { href: "/assistant", icon: "✨", title: "Assistant d’écriture", text: "Rédiger un e-mail, un SMS ou un vocal : dictez, l’IA écrit, vous relisez et vous envoyez.", section: "any" },
  { href: "/idees", icon: "💡", title: "Idées et développement", text: "Proposez une idée pour améliorer NeoDrive, suivez son avancement.", section: "any" },
  { href: "/academy", icon: "🎓", title: "NeoDrive Academy", text: "La formation closer : 10 modules, QCM et argumentaire.", section: "academy" },
  { href: "/rh", icon: "🗂️", title: "Espace RH", text: "Mes informations, mes documents et mon contrat. Fondateur : dossiers et contrats de l’équipe.", section: "rh" },
  { href: "/equipe-admin", icon: "👥", title: "Équipe et accès", text: "Créer les accès, choisir les sections, couper un accès.", section: "owner" },
  { href: "/livreur-admin", icon: "🪪", title: "Prestataires", text: "Inviter un prestataire (livraison, préparation), vérifier ses documents et son contrat.", section: "owner" },
  { href: "/pilotage", icon: "📊", title: "Pilotage financier", text: "Chiffre d’affaires, marges et trésorerie.", section: "owner" },
  { href: "/rentabilite", icon: "💰", title: "Rentabilité (estimation)", text: "Coût de revient, marge par voiture et résultat du mois.", section: "rentabilite" },
  { href: "/giga", icon: "🧠", title: "Giga Analyse", text: "Toutes les 2 semaines : opportunités, menaces et pistes de croissance.", section: "giga" },
  { href: "/conformite", icon: "🛡️", title: "Conformité", text: "Les demandes des banques et organismes, les documents justificatifs et la présentation de l’activité.", section: "conformite" },
  { href: "/revolut", icon: "🏦", title: "Revolut", text: "La réponse à copier et les pièces à joindre, sur une seule page.", section: "owner" },
];
type Me = { who: "owner" | "member"; name: string; role: string; roleLabel?: string; sections: string[]; expires_at?: string | null };

const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "12px 16px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 16 });
const isMemberCode = (c: string) => /^[A-Z0-9]{5}-?[A-Z0-9]{5}$/i.test(c.trim());

export default function Organisation() {
  const [me, setMe] = useState<Me | null>(null); const [ready, setReady] = useState(false);
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);

  const whoami = async (pc: string) => {
    const r = await fetch("/api/organisation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "me", passcode: pc }) });
    const j = await r.json().catch(() => ({ ok: false }));
    return j.ok ? (j as Me) : null;
  };
  useEffect(() => {
    (async () => {
      // Lien « ?changer=1 » (ex. SMS d'accès) : on ferme la session fondateur de ce navigateur et on affiche le champ du code.
      const changer = new URLSearchParams(window.location.search).has("changer");
      if (changer) {
        try { sessionStorage.removeItem("nd_pc"); } catch { /* privé */ }
        await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) }).catch(() => null);
        window.history.replaceState(null, "", "/organisation");
        setMsg("Entrez votre code personnel."); setReady(true); return;
      }
      let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ } setMe(await whoami(pc)); setReady(true);
    })();
  }, []);
  // Temps actif des membres (même compteur que l’espace prospects).
  useEffect(() => {
    if (me?.who !== "member") return;
    const ping = () => fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ping", visible: document.visibilityState === "visible" }) }).then(r => { if (r.status === 401) setMe(null); }).catch(() => null);
    ping(); const it = setInterval(ping, 60000); return () => clearInterval(it);
  }, [me?.who]);

  const memberLogin = async (c: string) => {
    // Un code membre (livreur, équipe) remplace toute session fondateur restée dans le navigateur.
    const dropOwner = () => { try { sessionStorage.removeItem("nd_pc"); } catch { /* privé */ } };
    const r = await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", code: c }) });
    const j = await r.json().catch(() => ({ ok: false }));
    if (j.ok) dropOwner();
    return { ok: !!j.ok, error: j.error as string | undefined, status: r.status };
  };
  const login = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    const c = code.trim();
    try {
      if (isMemberCode(c)) {
        const m = await memberLogin(c);
        if (m.ok) { setMe(await whoami("")); setCode(""); return; }
        if (m.status === 403) { setMsg(m.error || "Accès désactivé."); return; }
      }
      const o = await whoami(c);
      if (o?.who === "owner") { try { sessionStorage.setItem("nd_pc", c); } catch { /* privé */ } setMe(o); setCode(""); return; }
      if (!isMemberCode(c)) { const m = await memberLogin(c); if (m.ok) { setMe(await whoami("")); setCode(""); return; } if (m.status === 403) { setMsg(m.error || "Accès désactivé."); return; } }
      setMsg("Code incorrect. Vérifiez-le ou demandez un nouveau code à Mansour.");
    } finally { setBusy(false); }
  };
  const logout = async () => {
    if (me?.who === "member") await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) }).catch(() => null);
    else { try { sessionStorage.removeItem("nd_pc"); } catch { /* privé */ } }
    setMe(null); setMsg("Vous êtes déconnecté.");
  };

  const visible = (t: Tile) => {
    if (!me) return false; if (me.who === "owner") return true;
    if (t.section === "owner") return false;
    if (t.section === "any") return me.sections.some(x => x !== "livreur");
    if (t.section === "crm") return me.sections.includes("crm") || me.role === "closer";
    return t.section.split("|").some(x => me.sections.includes(x));
  };
  const tiles = TILES.filter(visible);

  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "24px 16px 80px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 40, height: 40, borderRadius: 12, background: C.brand, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 20 }}>N</span>
        <b style={{ fontSize: 18 }}>NeoDrive · Organisation</b>
      </div>

      {!ready ? <p style={{ color: C.mute, marginTop: 30 }}>Chargement…</p> : !me ? <>
        <h1 style={{ fontSize: 28, margin: "28px 0 8px" }}>Bonjour 👋</h1>
        <p style={{ fontSize: 17, lineHeight: 1.55, maxWidth: 640 }}>Voici le système d’organisation de NeoDrive. Tout le travail de l’équipe se trouve ici : le service après-vente, les livraisons, les voitures, les conteneurs, le contenu, le recrutement… Entrez votre code personnel pour voir les outils qui vous sont ouverts.</p>
        <form onSubmit={login} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 18, maxWidth: 420, marginTop: 18 }}>
          <label style={{ display: "block", fontWeight: 700, marginBottom: 8 }}>Votre code d’accès</label>
          <input value={code} onChange={e => setCode(e.target.value)} type="password" autoComplete="off" autoFocus placeholder="Ex. : ABCDE-FGH23" style={{ width: "100%", padding: 12, borderRadius: 12, border: "1px solid #d8d2c8", font: "inherit", fontSize: 17, boxSizing: "border-box", letterSpacing: 1 }} />
          <button disabled={busy || code.trim().length < 4} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{busy ? "Vérification…" : "Entrer"}</button>
          {msg ? <p style={{ color: msg.startsWith("Vous") ? "#15803d" : "#b91c1c", fontWeight: 600, marginBottom: 0 }}>{msg}</p> : null}
          <p style={{ color: C.mute, fontSize: 13, marginBottom: 0 }}>Le code est personnel : ne le partagez pas. Vous n’avez pas de code ? Demandez-le à Mansour.</p>
        </form>
      </> : <>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", margin: "24px 0 6px" }}>
          <div>
            <h1 style={{ fontSize: 28, margin: 0 }}>Bonjour {me.who === "owner" ? "Mansour" : me.name.split(" ")[0]} 👋</h1>
            <p style={{ fontSize: 16, lineHeight: 1.55, margin: "8px 0 0", maxWidth: 640 }}>Voici le système d’organisation de NeoDrive. Choisissez un outil ci-dessous{me.who === "member" ? " : vous voyez seulement les sections ouvertes pour vous." : " : vous voyez tout."}</p>
            {me.who === "member" ? <p style={{ color: C.mute, fontSize: 13, margin: "6px 0 0" }}>{me.roleLabel}{me.expires_at ? ` · accès valable jusqu’au ${new Date(me.expires_at).toLocaleDateString("fr-FR")}` : ""}</p> : null}
          </div>
          <button onClick={logout} style={{ ...btn("#555"), fontSize: 14, padding: "9px 14px" }}>Se déconnecter</button>
        </div>
        {tiles.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12, marginTop: 18 }}>
          {tiles.map(t => <a key={t.href} href={t.href} style={{ display: "flex", gap: 14, alignItems: "flex-start", background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 18, textDecoration: "none", color: C.ink, minHeight: 92, boxShadow: "0 1px 2px rgba(0,0,0,.03)" }}>
            <span style={{ fontSize: 34, lineHeight: 1 }} aria-hidden>{t.icon}</span>
            <span><b style={{ fontSize: 17, display: "block", marginBottom: 4 }}>{t.title}{t.section === "owner" ? <span style={{ fontSize: 11, fontWeight: 600, color: C.brand, marginLeft: 6 }}>FONDATEUR</span> : null}</b><span style={{ color: C.mute, fontSize: 14, lineHeight: 1.4 }}>{t.text}</span></span>
          </a>)}
        </div> : <div style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 18, marginTop: 18 }}>Aucune section n’est encore ouverte pour vous. Demandez à Mansour de cocher vos sections.</div>}
        {me.who === "owner" || me.sections.includes("tournees") ? <LiveCard /> : null}
        <p style={{ color: C.mute, fontSize: 13, marginTop: 24 }}>Une question, un blocage ? Écrivez à Mansour sur WhatsApp. Pensez à vous déconnecter sur un ordinateur partagé.</p>
      </>}
    </div>
  </main>;
}
