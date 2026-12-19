"use client";
import { useMemo, useState } from "react";
import { groupage, RABOUIN, rabouinVoiture, REMORQUE_DEFAUT } from "../../lib/transport-sim";

/* Espace équipe – Logistique – « 🧮 Simulateur de coût » (demande du fondateur, 19/12/2026) :
   pour une livraison donnée, comparer le coût par voiture de trois solutions (transporteur porte-à-porte estimé sur les devis
   Rabouin, chauffeur indépendant avec notre remorque, autres transporteurs dont on saisit le devis) avec le forfait payé par le client.
   Tous les prix sont HT et INTERNES. Calcul fait dans le navigateur : rien n'est enregistré. */

const C = { card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", ok: "#15803d", bad: "#b91c1c", soft: "#f6f4f0" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", background: "#fff" };
const lab: React.CSSProperties = { fontSize: 13, color: C.mute, display: "grid", gap: 4 };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 };
const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: `1px solid ${C.line}`, fontSize: 12, color: C.mute };
const td: React.CSSProperties = { padding: "8px", borderBottom: `1px solid ${C.line}`, fontSize: 14, verticalAlign: "top" };
const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
const num = (v: string) => { const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : 0; };

/** Forfaits de livraison payés par le client (TTC), selon sa zone. */
const FORFAITS = [450, 690, 790, 890];
/** Exemples réels (devis Rabouin, une voiture, départ Gennevilliers) pour s'entraîner. */
const EXEMPLES: { nom: string; km: number; forfait: number; isole?: boolean; urgent?: boolean; reel: number }[] = [
  { nom: "Compiègne (60)", km: 85, forfait: 450, reel: 250 },
  { nom: "Carentan (50), urgent avant Noël", km: 310, forfait: 690, urgent: true, reel: 667 },
  { nom: "La Monnerie-le-Montel (63)", km: 430, forfait: 790, reel: 420 },
  { nom: "La Coquille (24), zone isolée", km: 440, forfait: 790, isole: true, reel: 545 },
  { nom: "Guingamp (22)", km: 490, forfait: 790, reel: 467 },
];
type Autre = { nom: string; prix: string; delai: string };
type Chauffeur = { jour: number; demi: number; nuit: number; hotel: number; repas: number; conso: number; gasoil: number; peageKm: number; vitesse: number; remise: number };
const CHAUFFEUR_DEFAUT: Chauffeur = { jour: 190, demi: 100, nuit: 45, hotel: REMORQUE_DEFAUT.hotel, repas: 20, conso: REMORQUE_DEFAUT.conso, gasoil: REMORQUE_DEFAUT.gasoil, peageKm: REMORQUE_DEFAUT.peageKm, vitesse: 75, remise: 1.5 };

/** Coût d'un aller-retour dépôt → client avec notre remorque et un chauffeur indépendant payé à la journée. */
function coutChauffeur(km: number, voitures: number, p: Chauffeur) {
  const kmAR = km * 2;
  const route = kmAR * (p.conso / 100) * p.gasoil + kmAR * p.peageKm;
  const heures = kmAR / Math.max(30, p.vitesse) + p.remise * voitures;
  const demi = heures <= 5.5;
  const jours = demi ? 1 : Math.ceil(heures / 11);
  const nuits = Math.max(0, jours - 1);
  const temps = demi ? p.demi : jours * p.jour;
  const frais = nuits * (p.nuit + p.hotel) + jours * p.repas;
  const total = route + temps + frais;
  return { kmAR, route, heures, demi, jours, nuits, temps, frais, total, parVoiture: total / voitures, parKm: kmAR ? total / kmAR : 0 };
}

export default function SimulateurCout() {
  const [nom, setNom] = useState("Nouveau client");
  const [km, setKm] = useState(300);
  const [forfait, setForfait] = useState(690);
  const [isole, setIsole] = useState(false); const [urgent, setUrgent] = useState(false);
  const [lot, setLot] = useState(1);
  const [voitures, setVoitures] = useState(1);
  const [transfert, setTransfert] = useState(0);
  const [p, setP] = useState<Chauffeur>(CHAUFFEUR_DEFAUT);
  const [autres, setAutres] = useState<Autre[]>([{ nom: "", prix: "", delai: "" }]);
  const [reel, setReel] = useState<number | null>(null);

  const forfaitHT = forfait / 1.2;
  const rab = useMemo(() => rabouinVoiture({ label: nom, km, isole, urgent }, lot), [nom, km, isole, urgent, lot]);
  const ch = useMemo(() => coutChauffeur(km, Math.max(1, Math.min(2, voitures)), p), [km, voitures, p]);
  const lignes = useMemo(() => {
    const l: { nom: string; cout: number; delai: string; detail: string }[] = [
      { nom: "Transporteur porte-à-porte (estimation sur les devis Rabouin)", cout: rab, delai: "10 à 15 jours", detail: `${RABOUIN.base} € + ${RABOUIN.perKm.toLocaleString("fr-FR")} € par km${isole ? ", zone isolée × " + RABOUIN.isole : ""}${urgent ? ", urgent × " + RABOUIN.urgent : ""}${lot > 1 ? `, lot de ${lot} × ${groupage(lot)}` : ""}` },
      { nom: `Chauffeur indépendant + notre remorque (${Math.max(1, Math.min(2, voitures))} voiture${voitures > 1 ? "s" : ""} par trajet)`, cout: ch.parVoiture, delai: "1 à 5 jours", detail: `${ch.kmAR} km aller-retour · route ${eur(ch.route)} · chauffeur ${eur(ch.temps)} (${ch.demi ? "demi-journée" : ch.jours + " jour" + (ch.jours > 1 ? "s" : "")}, environ ${ch.heures.toFixed(1).replace(".", ",")} h) · repas et nuits ${eur(ch.frais)}` },
    ];
    for (const a of autres) if (a.nom.trim() && num(a.prix) > 0) l.push({ nom: a.nom.trim(), cout: num(a.prix), delai: a.delai.trim() || "à demander", detail: km ? `soit ${(num(a.prix) / km).toFixed(2).replace(".", ",")} € par km (aller simple)` : "" });
    return l.map(x => ({ ...x, total: x.cout + transfert, marge: forfaitHT - x.cout - transfert }));
  }, [rab, ch, autres, km, isole, urgent, lot, voitures, transfert, forfaitHT]);
  const best = Math.min(...lignes.map(x => x.total));
  const setA = (i: number, patch: Partial<Autre>) => setAutres(l => l.map((x, k) => k === i ? { ...x, ...patch } : x));
  const ex = (i: number) => { const e = EXEMPLES[i]; if (!e) return; setNom(e.nom); setKm(e.km); setForfait(e.forfait); setIsole(!!e.isole); setUrgent(!!e.urgent); setLot(1); setVoitures(1); setTransfert(0); setReel(e.reel); };
  const N = (k: keyof Chauffeur, label: string) => <label style={lab}>{label}<input style={input} inputMode="decimal" value={p[k]} onChange={e => setP({ ...p, [k]: num(e.target.value) })} /></label>;

  return <>
    <div style={{ ...box, background: C.soft }}>
      <b>🧮 Simulateur de coût de livraison</b>
      <p style={{ margin: "6px 0 0", fontSize: 14 }}>Le problème à résoudre : livrer chaque voiture au meilleur coût, dans un délai court, sans que le fondateur conduise. Le client paie un forfait de livraison selon sa zone. Si le transport réel coûte plus que ce forfait, l’entreprise perd de l’argent sur la livraison.</p>
      <p style={{ margin: "6px 0 0", fontSize: 13, color: C.mute }}>Prix hors taxes, internes : jamais montrés à un client ni à un transporteur. Les montants Rabouin sont une estimation calée sur ses devis de novembre et décembre 2026 ; un devis réel remplace toujours l’estimation.</p>
    </div>

    <div style={box}>
      <b>1 · La livraison</b>
      <div style={{ margin: "8px 0" }}><label style={lab}>Partir d’un exemple réel<select style={input} defaultValue="" onChange={e => ex(Number(e.target.value))}><option value="" disabled>Choisir un exemple…</option>{EXEMPLES.map((e, i) => <option key={e.nom} value={i}>{e.nom} · {e.km} km</option>)}</select></label></div>
      <div style={grid}>
        <label style={lab}>Client ou ville<input style={input} value={nom} onChange={e => { setNom(e.target.value); setReel(null); }} /></label>
        <label style={lab}>Km du dépôt au client (aller simple)<input style={input} inputMode="numeric" value={km} onChange={e => { setKm(num(e.target.value)); setReel(null); }} /></label>
        <label style={lab}>Forfait payé par le client (TTC)<select style={input} value={forfait} onChange={e => setForfait(Number(e.target.value))}>{FORFAITS.map(f => <option key={f} value={f}>{f} € TTC · {eur(f / 1.2)} HT</option>)}</select></label>
        <label style={lab}>Transfert vers ce dépôt, par voiture (0 si elle y est déjà)<input style={input} inputMode="numeric" value={transfert} onChange={e => setTransfert(num(e.target.value))} /></label>
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 13, color: C.mute }}>Repères de transfert en camion : Gennevilliers → Muret environ 180 € par voiture (camion complet de 13 à 14) ; Fos → Muret environ 260 € par voiture (lot de 5).</p>
    </div>

    <div style={box}>
      <b>2 · Transporteur porte-à-porte</b>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 14, margin: "8px 0" }}>
        <label><input type="checkbox" checked={isole} onChange={e => setIsole(e.target.checked)} /> Zone isolée</label>
        <label><input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} /> Urgent ou période de fêtes</label>
      </div>
      <label style={lab}>Voitures groupées sur le même trajet (1 = seule, 5 = lot, 13 = camion complet)<input style={{ ...input, maxWidth: 160 }} inputMode="numeric" value={lot} onChange={e => setLot(Math.max(1, Math.round(num(e.target.value))))} /></label>
      {reel ? <p style={{ margin: "8px 0 0", fontSize: 14 }}>Devis réel reçu pour cet exemple : <b>{eur(reel)} HT</b>. Estimation du simulateur : {eur(rab)}.</p> : null}
    </div>

    <div style={box}>
      <b>3 · Chauffeur indépendant avec notre remorque</b>
      <div style={{ margin: "8px 0" }}><label style={lab}>Voitures livrées sur ce trajet (la remorque en porte 2)<select style={{ ...input, maxWidth: 160 }} value={voitures} onChange={e => setVoitures(Number(e.target.value))}><option value={1}>1 voiture</option><option value={2}>2 voitures</option></select></label></div>
      <details><summary style={{ cursor: "pointer", fontSize: 14 }}>Modifier les hypothèses (paie du chauffeur, gasoil, péages)</summary>
        <div style={{ ...grid, marginTop: 8 }}>
          {N("jour", "Journée complète €")}{N("demi", "Demi-journée €")}{N("nuit", "Prime par nuit dehors €")}{N("hotel", "Hôtel par nuit €")}{N("repas", "Repas par jour €")}
          {N("conso", "Consommation L / 100 km")}{N("gasoil", "Gasoil € / L")}{N("peageKm", "Péage € / km")}{N("vitesse", "Vitesse moyenne km/h")}{N("remise", "Heures sur place par voiture")}
        </div>
      </details>
      <p style={{ margin: "8px 0 0", fontSize: 13, color: C.mute }}>Le chauffeur revient à vide : on compte toujours l’aller-retour. Avec ces hypothèses, la route seule (gasoil et péages) coûte environ {((p.conso / 100) * p.gasoil + p.peageKm).toFixed(2).replace(".", ",")} € par km parcouru.</p>
    </div>

    <div style={box}>
      <b>4 · Autres transporteurs à comparer</b>
      <p style={{ margin: "6px 0", fontSize: 13, color: C.mute }}>Saisissez le devis reçu pour le même trajet et la même voiture. Enregistrez-le ensuite dans « Prestataires &amp; tarifs » pour le garder.</p>
      {autres.map((a, i) => <div key={i} style={{ ...grid, marginBottom: 8 }}>
        <input style={input} placeholder="Nom du transporteur" value={a.nom} onChange={e => setA(i, { nom: e.target.value })} />
        <input style={input} inputMode="decimal" placeholder="Prix HT par voiture" value={a.prix} onChange={e => setA(i, { prix: e.target.value })} />
        <input style={input} placeholder="Délai annoncé" value={a.delai} onChange={e => setA(i, { delai: e.target.value })} />
      </div>)}
      {autres.length < 4 ? <button type="button" onClick={() => setAutres(l => [...l, { nom: "", prix: "", delai: "" }])} style={{ padding: "8px 12px", borderRadius: 10, border: `1px solid ${C.line}`, background: "#fff", font: "inherit", cursor: "pointer" }}>+ Ajouter un transporteur</button> : null}
    </div>

    <div style={box}>
      <b>Résultat pour {nom || "cette livraison"}</b> <span style={{ color: C.mute, fontSize: 13 }}>· forfait client {eur(forfaitHT)} HT</span>
      <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560, marginTop: 8 }}>
        <thead><tr>{["Solution", "Coût par voiture HT", "Reste sur le forfait", "Délai"].map(x => <th key={x} style={th}>{x}</th>)}</tr></thead>
        <tbody>{lignes.map(l => <tr key={l.nom} style={{ background: l.total === best ? "#f0fdf4" : undefined }}>
          <td style={td}><b>{l.nom}</b>{l.total === best ? " ✅" : ""}<div style={{ fontSize: 12, color: C.mute }}>{l.detail}</div></td>
          <td style={td}><b>{eur(l.total)}</b>{transfert ? <div style={{ fontSize: 12, color: C.mute }}>dont transfert {eur(transfert)}</div> : null}</td>
          <td style={{ ...td, fontWeight: 700, color: l.marge >= 0 ? C.ok : C.bad }}>{l.marge >= 0 ? "+" : "−"}{eur(Math.abs(l.marge))}</td>
          <td style={td}>{l.delai}</td>
        </tr>)}</tbody>
      </table></div>
      <p style={{ margin: "8px 0 0", fontSize: 13, color: C.mute }}>Le moins cher n’est pas toujours le meilleur : regardez aussi le délai, et qui remet la voiture au client (essai, explications sur la batterie, attente du virement avant de laisser la voiture). Ces points sont à demander à chaque transporteur.</p>
    </div>
  </>;
}
