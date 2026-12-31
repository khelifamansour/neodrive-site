"use client";
import { useMemo, useState } from "react";
import { groupage, RABOUIN, rabouinVoiture, REMORQUE_DEFAUT } from "../../lib/transport-sim";
import { CORSICA_OUTLINE, FRANCE_OUTLINE } from "../../lib/geo-france";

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

/** Forfaits payés par le client (TTC) : 350 € « Livraison et préparation » partout pour la Confort et la Confort Plus (depuis le 24/12/2026) ; grille par zone pour l'Essentielle et les commandes plus anciennes. */
const FORFAITS = [350, 450, 690, 790, 890];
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

/* ───────────── Carte : cliquer n'importe où pour voir le coût depuis le dépôt le plus proche ───────────── */
const DEPOTS = [
  { id: "muret", nom: "Muret (Toulouse)", lat: 43.46, lng: 1.33 },
  { id: "genn", nom: "Gennevilliers (région parisienne)", lat: 48.93, lng: 2.3 },
  { id: "fos", nom: "Fos-sur-Mer (Marseille)", lat: 43.44, lng: 4.94 },
];
/** Devis réels du transporteur (une voiture, départ Gennevilliers, HT) : points orange de la carte. */
const DEVIS = [
  { nom: "Compiègne (60)", lat: 49.42, lng: 2.83, km: 85, prix: 250, note: "livraison locale" },
  { nom: "Carentan (50)", lat: 49.3, lng: -1.25, km: 310, prix: 667, note: "demande urgente avant Noël" },
  { nom: "La Monnerie-le-Montel (63)", lat: 45.87, lng: 3.6, km: 430, prix: 420, note: "délai 10 à 15 jours" },
  { nom: "La Coquille (24)", lat: 45.54, lng: 0.98, km: 440, prix: 545, note: "zone isolée" },
  { nom: "Guingamp (22)", lat: 48.56, lng: -3.15, km: 490, prix: 467, note: "groupée avec Le Conquet" },
  { nom: "Le Conquet (29)", lat: 48.36, lng: -4.77, km: 610, prix: 467, note: "groupée avec Guingamp" },
];
const VIEW = { lng: [-5.3, 9.9] as const, lat: [41.2, 51.3] as const };
const COS = Math.cos((46.5 * Math.PI) / 180); const W = 600; const K = W / ((VIEW.lng[1] - VIEW.lng[0]) * COS); const H = Math.round((VIEW.lat[1] - VIEW.lat[0]) * K);
const proj = (lat: number, lng: number) => [(lng - VIEW.lng[0]) * COS * K, (VIEW.lat[1] - lat) * K] as const;
const outline = (pts: [number, number][]) => pts.map(([lng, lat], i) => { const [x, y] = proj(lat, lng); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join("") + "Z";
/** Distance par la route estimée : distance à vol d'oiseau × 1,25 (comme la carte logistique). */
const ROUTE = 1.25;
function kmRoute(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * ROUTE);
}
/** Rayon en pixels d'un cercle de `km` par la route autour d'un dépôt. */
const rayon = (km: number) => (km / ROUTE / 111) * K;
type Pick = { lat: number; lng: number; depot: typeof DEPOTS[number]; km: number };

function Carte({ pick, onPick, onDevis, p }: { pick: Pick | null; onPick: (x: Pick) => void; onDevis: (i: number) => void; p: Chauffeur }) {
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H;
    const lat = VIEW.lat[1] - y / K, lng = VIEW.lng[0] + x / (COS * K);
    const d = DEPOTS.map(dep => ({ dep, km: kmRoute(dep, { lat, lng }) })).sort((a, b2) => a.km - b2.km)[0];
    onPick({ lat, lng, depot: d.dep, km: d.km });
  };
  const c1 = pick ? coutChauffeur(pick.km, 1, p).parVoiture : 0, c2 = pick ? coutChauffeur(pick.km, 2, p).parVoiture : 0, r1 = pick ? rabouinVoiture({ label: "", km: pick.km }) : 0;
  return <div style={box}>
    <b>🗺️ Cliquez sur la carte</b>
    <p style={{ margin: "6px 0", fontSize: 13, color: C.mute }}>Touchez n’importe quel endroit en France : le simulateur prend le dépôt le plus proche et calcule le coût. Carrés noirs : nos trois dépôts. Points orange : devis réels reçus du transporteur. Zone verte : moins de 150 km d’un dépôt. Zone jaune : 150 à 300 km.</p>
    <svg viewBox={`0 0 ${W} ${H}`} onClick={click} style={{ width: "100%", height: "auto", background: "#eaf2f8", borderRadius: 12, display: "block", cursor: "crosshair", touchAction: "manipulation" }} role="img" aria-label="Carte des coûts de livraison">
      <defs><clipPath id="fr"><path d={outline(FRANCE_OUTLINE)} /></clipPath></defs>
      <path d={outline(FRANCE_OUTLINE)} fill="#fbfaf7" stroke="#b9b2a6" strokeWidth={1.2} />
      <path d={outline(CORSICA_OUTLINE)} fill="#fbfaf7" stroke="#b9b2a6" strokeWidth={1.2} />
      <g clipPath="url(#fr)" style={{ pointerEvents: "none" }}>
        {DEPOTS.map(d => { const [x, y] = proj(d.lat, d.lng); return <circle key={`y${d.id}`} cx={x} cy={y} r={rayon(300)} fill="#facc15" fillOpacity={0.22} />; })}
        {DEPOTS.map(d => { const [x, y] = proj(d.lat, d.lng); return <circle key={`g${d.id}`} cx={x} cy={y} r={rayon(150)} fill="#22c55e" fillOpacity={0.3} />; })}
      </g>
      {pick ? (() => { const [x1, y1] = proj(pick.depot.lat, pick.depot.lng); const [x2, y2] = proj(pick.lat, pick.lng); return <g style={{ pointerEvents: "none" }}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f05a28" strokeWidth={2} strokeDasharray="6 4" /><circle cx={x2} cy={y2} r={7} fill="#f05a28" stroke="#fff" strokeWidth={2} /></g>; })() : null}
      {DEVIS.map((d, i) => { const [x, y] = proj(d.lat, d.lng); return <g key={d.nom} style={{ cursor: "pointer" }} onClick={e => { e.stopPropagation(); onDevis(i); }}><circle cx={x} cy={y} r={7} fill="#f59e0b" stroke="#fff" strokeWidth={1.5} /><text x={x + 9} y={y + 4} fontSize={11} fontWeight={700} fill={C.ink} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>{d.prix} €</text><title>{d.nom} : {d.prix} € HT</title></g>; })}
      {DEPOTS.map(d => { const [x, y] = proj(d.lat, d.lng); return <g key={d.id} style={{ pointerEvents: "none" }}><rect x={x - 6} y={y - 6} width={12} height={12} rx={2} fill={C.ink} stroke="#fff" strokeWidth={1.5} /><text x={x + 9} y={y - 8} fontSize={12} fontWeight={800} fill={C.ink} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>{d.nom.split(" (")[0]}</text></g>; })}
    </svg>
    {pick ? <div style={{ marginTop: 8, fontSize: 14 }}>
      <b>Point choisi : environ {pick.km} km par la route depuis {pick.depot.nom}</b>
      <div style={{ ...grid, marginTop: 6 }}>
        {[["Transporteur, 1 voiture", r1], ["Chauffeur + remorque, 1 voiture", c1], ["Chauffeur + remorque, 2 voitures", c2]].map(([l, v]) => { const m = Math.min(r1, c1, c2); return <div key={l as string} style={{ border: `1px solid ${v === m ? C.ok : C.line}`, background: v === m ? "#f0fdf4" : "#fff", borderRadius: 10, padding: 8 }}><div style={{ fontSize: 12, color: C.mute }}>{l}</div><b style={{ fontSize: 18 }}>{eur(v as number)}</b><div style={{ fontSize: 12, color: C.mute }}>par voiture, HT</div></div>; })}
      </div>
      <p style={{ margin: "6px 0 0", fontSize: 12, color: C.mute }}>Distance estimée (ligne droite × 1,25) : vérifiez-la sur un itinéraire routier avant de demander un devis. Les réglages détaillés sont plus bas.</p>
    </div> : null}
  </div>;
}

/** Tableau de repères : le coût par voiture et par kilomètre selon la distance. */
function Reperes({ p }: { p: Chauffeur }) {
  const D = [50, 100, 150, 200, 300, 400, 500, 600];
  return <div style={box}>
    <b>📏 Repères : combien coûte un kilomètre ?</b>
    <p style={{ margin: "6px 0", fontSize: 13, color: C.mute }}>Par voiture, hors taxes, distance du dépôt au client (aller simple). En vert, la solution la moins chère à cette distance.</p>
    <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 520 }}>
      <thead><tr>{["Distance", "Transporteur, 1 voiture", "Chauffeur, 1 voiture", "Chauffeur, 2 voitures"].map(x => <th key={x} style={th}>{x}</th>)}</tr></thead>
      <tbody>{D.map(km => { const v = [rabouinVoiture({ label: "", km }), coutChauffeur(km, 1, p).parVoiture, coutChauffeur(km, 2, p).parVoiture]; const m = Math.min(...v); return <tr key={km}><td style={td}><b>{km} km</b></td>{v.map((x, i) => <td key={i} style={{ ...td, background: x === m ? "#f0fdf4" : undefined, fontWeight: x === m ? 700 : 400 }}>{eur(x)}<span style={{ color: C.mute, fontSize: 12 }}> · {(x / km).toFixed(2).replace(".", ",")} €/km</span></td>)}</tr>; })}</tbody>
    </table></div>
    <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13 }}>
      <li>Plus la distance est longue, plus le prix au kilomètre du transporteur baisse : sa prise en charge fixe ({RABOUIN.base} €) s’étale.</li>
      <li>Le chauffeur paie l’aller et le retour : son coût monte par paliers (demi-journée, journée, puis nuit dehors).</li>
      <li>Deux voitures sur le même trajet : presque moitié prix par voiture, tant que tout tient dans la journée.</li>
      <li>Camion complet entre deux dépôts : environ 180 € par voiture pour 690 km, soit 0,26 €/km. C’est le prix à battre pour tout transfert.</li>
    </ul>
  </div>;
}

export default function SimulateurCout() {
  const [pick, setPick] = useState<Pick | null>(null);
  const [vue, setVue] = useState<"carte" | "reperes" | "calcul">("carte");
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
  const onPick = (x: Pick) => { setPick(x); setNom(`Point choisi, depuis ${x.depot.nom.split(" (")[0]}`); setKm(x.km); setIsole(false); setUrgent(false); setReel(null); };
  const onDevis = (i: number) => { const d = DEVIS[i]; const e = EXEMPLES.findIndex(x => x.nom.startsWith(d.nom)); if (e >= 0) ex(e); else { setNom(d.nom); setKm(d.km); setIsole(false); setUrgent(false); setLot(2); setReel(d.prix); } setPick({ lat: d.lat, lng: d.lng, depot: DEPOTS[1], km: d.km }); };
  const ex = (i: number) => { const e = EXEMPLES[i]; if (!e) return; setNom(e.nom); setKm(e.km); setForfait(e.forfait); setIsole(!!e.isole); setUrgent(!!e.urgent); setLot(1); setVoitures(1); setTransfert(0); setReel(e.reel); };
  const N = (k: keyof Chauffeur, label: string) => <label style={lab}>{label}<input style={input} inputMode="decimal" value={p[k]} onChange={e => setP({ ...p, [k]: num(e.target.value) })} /></label>;

  return <>
    <div style={{ ...box, background: C.soft }}>
      <b>🧮 Simulateur de coût de livraison</b>
      <p style={{ margin: "6px 0 0", fontSize: 14 }}>Objectif : livrer chaque voiture au meilleur coût, vite, sans dépasser le forfait payé par le client.</p>
      <details style={{ marginTop: 6 }}><summary style={{ cursor: "pointer", fontSize: 13, color: C.mute }}>À savoir avant de commencer</summary>
        <p style={{ margin: "6px 0 0", fontSize: 13, color: C.mute }}>Prix hors taxes, internes : jamais montrés à un client ni à un transporteur. Les montants du transporteur sont une estimation calée sur les devis Rabouin de novembre et décembre 2026 ; un devis réel remplace toujours l’estimation. Si le transport réel coûte plus que le forfait du client, l’entreprise perd de l’argent sur la livraison.</p>
      </details>
    </div>
    <div style={{ display: "flex", gap: 6, margin: "8px 0", overflowX: "auto" }}>{([["carte", "🗺️ 1 · Carte"], ["reperes", "📏 2 · Repères"], ["calcul", "🧮 3 · Calcul et comparaison"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setVue(k)} style={{ padding: "9px 12px", borderRadius: 10, border: `1px solid ${vue === k ? C.ink : C.line}`, background: vue === k ? C.ink : "#fff", color: vue === k ? "#fff" : C.ink, fontWeight: 700, font: "inherit", whiteSpace: "nowrap", cursor: "pointer" }}>{l}</button>)}</div>

    {vue === "carte" ? <><Carte pick={pick} onPick={onPick} onDevis={onDevis} p={p} />{pick ? <button type="button" onClick={() => setVue("calcul")} style={{ width: "100%", padding: 12, borderRadius: 12, border: 0, background: C.ink, color: "#fff", fontWeight: 700, font: "inherit", cursor: "pointer" }}>Comparer en détail pour ce point →</button> : null}</> : null}
    {vue === "reperes" ? <Reperes p={p} /> : null}
    {vue === "calcul" ? <>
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
    </> : null}
  </>;
}
