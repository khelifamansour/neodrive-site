"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CORSICA_OUTLINE, FRANCE_OUTLINE } from "../../lib/geo-france";
import SimulateurCout from "./SimulateurCout";
import Cotations from "./Cotations";

/* Espace équipe – onglet « 🚚 Logistique » : carte, prestataires et tarifs, conteneurs et stock, pièces, e-mails de demande de devis. */
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Hub = { id: string; name: string; kind: string; lat: number; lng: number; detail: string; dispatch: boolean };
type Delivery = { id: number; prenom: string; ville: string; dep: string; statut: string; date: string | null; modele: string; lat: number | null; lng: number | null; approx: boolean; hub: string | null; km: number | null; partner: string; cost_ht: number | null };
type PartnerPt = { id: number; name: string; status: string; active: boolean; category: string; services: string; place: string; lat: number; lng: number; approx: boolean; tariffs: number };
type MapData = { hubs: Hub[]; deliveries: Delivery[]; partners: PartnerPt[] };
type PData = { partners: Row[]; contacts: Row[]; tariffs: Row[]; journal: Row[]; emails_today: number; email_limit: number; validation: string };

const C = { card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c", blue: "#2563eb", amber: "#d97706", soft: "#f6f4f0" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit" });
const chip = (on: boolean): React.CSSProperties => ({ ...btn(on ? C.ink : "#fff"), color: on ? "#fff" : C.ink, border: `1px solid ${on ? C.ink : C.line}`, padding: "6px 10px", fontSize: 13, whiteSpace: "nowrap" });
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", background: "#fff" };
const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: `1px solid ${C.line}`, fontSize: 12, color: C.mute, whiteSpace: "nowrap" };
const td: React.CSSProperties = { padding: "6px 8px", borderBottom: `1px solid ${C.line}`, fontSize: 13, verticalAlign: "top" };
const eur = (n: number | null | undefined, d = 0) => n === null || n === undefined || !Number.isFinite(n) ? "—" : `${n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d })} €`;
const dday = (s: string | null | undefined) => s ? new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("fr-FR") : "—";
const STATUS_COLOR: Record<string, string> = { partenaire: C.ok, retenu: C.ok, "contacté": C.blue, "a répondu": C.blue, "à valider par Mansour": C.amber, "à contacter": "#888", doublon: "#bbb" };
const badge = (s: string) => <span style={{ background: STATUS_COLOR[s] || "#888", color: "#fff", borderRadius: 999, padding: "1px 8px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{s || "—"}</span>;

async function call<T = Row>(body: object): Promise<T> {
  const r = await fetch("/api/equipe/logistique", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau : vérifiez votre connexion et réessayez." }));
  if (j.logout) throw Object.assign(new Error(j.error || "Session expirée"), { logout: true });
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}

/* ───────────── Carte SVG (projection lat/lon simple) ───────────── */

const VIEWS: Record<string, { label: string; lng: [number, number]; lat: [number, number] }> = {
  france: { label: "France", lng: [-5.3, 9.9], lat: [41.2, 51.3] },
  idf: { label: "Île-de-France / Nord", lng: [0.0, 4.2], lat: [47.9, 50.4] },
  sud: { label: "Sud", lng: [-1.0, 7.8], lat: [42.3, 45.6] },
};
const COS = Math.cos((46.5 * Math.PI) / 180);

function FranceMap({ data, show, sel, onSel, view }: { data: MapData; show: Record<string, boolean>; sel: string; onSel: (k: string) => void; view: string }) {
  const v = VIEWS[view] || VIEWS.france;
  const W = 600; const k = W / ((v.lng[1] - v.lng[0]) * COS); const H = Math.round((v.lat[1] - v.lat[0]) * k);
  const P = (lat: number, lng: number) => [(lng - v.lng[0]) * COS * k, (v.lat[1] - lat) * k] as const;
  const path = (pts: [number, number][]) => pts.map(([lng, lat], i) => { const [x, y] = P(lat, lng); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join("") + "Z";
  const zoom = view === "france" ? 1 : 2.2; const r = (n: number) => n / Math.sqrt(zoom) * (view === "france" ? 1 : 1.3);
  const selD = sel.startsWith("d") ? data.deliveries.find(d => `d${d.id}` === sel) : null;
  const selHub = selD?.hub ? data.hubs.find(h => h.name === selD.hub) : null;
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", background: "#eaf2f8", borderRadius: 12, display: "block", touchAction: "manipulation" }} role="img" aria-label="Carte logistique">
    <path d={path(FRANCE_OUTLINE)} fill="#fbfaf7" stroke="#b9b2a6" strokeWidth={1.2} />
    <path d={path(CORSICA_OUTLINE)} fill="#fbfaf7" stroke="#b9b2a6" strokeWidth={1.2} />
    {selD && selHub && selD.lat !== null && selD.lng !== null ? (() => { const [x1, y1] = P(selHub.lat, selHub.lng); const [x2, y2] = P(selD.lat!, selD.lng!); return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.brand} strokeWidth={2} strokeDasharray="6 4" />; })() : null}
    {show.partners ? data.partners.filter(p => show.prospects || p.active).map((p, i) => { const [x, y] = P(p.lat, p.lng); const key = `p${p.id}-${i}`; const on = sel === `p${p.id}`; return <circle key={key} cx={x} cy={y} r={r(on ? 7 : p.active ? 5 : 3.5)} fill={p.active ? C.blue : "#9ca3af"} fillOpacity={p.active ? 0.85 : 0.5} stroke="#fff" strokeWidth={1} style={{ cursor: "pointer" }} onClick={() => onSel(`p${p.id}`)}><title>{p.name} · {p.place}</title></circle>; }) : null}
    {show.deliveries ? data.deliveries.filter(d => d.lat !== null && d.lng !== null && (show.planned || d.statut === "Livrée") && (show.done || d.statut !== "Livrée")).map(d => { const [x, y] = P(d.lat!, d.lng!); const on = sel === `d${d.id}`; const col = d.statut === "Livrée" ? C.ok : C.amber; return <circle key={`d${d.id}`} cx={x} cy={y} r={r(on ? 8 : 5.5)} fill={d.approx ? "#fff" : col} stroke={col} strokeWidth={d.approx ? 2 : 1.2} style={{ cursor: "pointer" }} onClick={() => onSel(`d${d.id}`)}><title>{d.prenom} · {d.ville} ({d.dep}) · {d.statut}</title></circle>; }) : null}
    {data.hubs.map(h => { const [x, y] = P(h.lat, h.lng); const s = r(h.kind === "port" ? 13 : 12); const on = sel === `h${h.id}`; return <g key={h.id} style={{ cursor: "pointer" }} onClick={() => onSel(`h${h.id}`)}>
      <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={h.kind === "port" ? s / 2 : 2} fill={C.brand} stroke={on ? C.ink : "#fff"} strokeWidth={on ? 2.5 : 1.5} />
      <text x={x + s / 2 + 3} y={y + 4} fontSize={r(12)} fontWeight={800} fill={C.ink} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>{h.name}</text>
      <title>{h.name} : {h.detail}</title>
    </g>; })}
  </svg>;
}

function MapTab({ onErr }: { onErr: (e: unknown) => void }) {
  const [data, setData] = useState<MapData | null>(null); const [sel, setSel] = useState(""); const [view, setView] = useState("france");
  const [show, setShow] = useState<Record<string, boolean>>({ deliveries: true, done: true, planned: true, partners: true, prospects: false });
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => { setLoading(true); try { setData(await call<MapData>({ action: "map" })); } catch (e) { onErr(e); } finally { setLoading(false); } }, [onErr]);
  useEffect(() => { load(); }, [load]);
  if (!data) return <div style={box}>{loading ? "Chargement de la carte… (la première fois, les villes sont localisées : quelques secondes)" : "Carte indisponible."}</div>;
  const d = sel.startsWith("d") ? data.deliveries.find(x => `d${x.id}` === sel) : null;
  const h = sel.startsWith("h") ? data.hubs.find(x => `h${x.id}` === sel) : null;
  const ps = sel.startsWith("p") ? data.partners.filter(x => `p${x.id}` === sel) : [];
  const delivered = data.deliveries.filter(x => x.statut === "Livrée"); const planned = data.deliveries.filter(x => x.statut !== "Livrée");
  const tog = (k: string, l: string) => <button key={k} onClick={() => setShow(s => ({ ...s, [k]: !s[k] }))} style={chip(!!show[k])}>{show[k] ? "☑" : "☐"} {l}</button>;
  return <>
    <div style={box}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        {Object.entries(VIEWS).map(([k, x]) => <button key={k} onClick={() => setView(k)} style={chip(view === k)}>🔎 {x.label}</button>)}
        <button onClick={load} disabled={loading} style={chip(false)}>↻ Actualiser</button>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>{tog("done", `Livrées (${delivered.length})`)}{tog("planned", `À livrer (${planned.length})`)}{tog("partners", "Prestataires actifs")}{tog("prospects", "Pistes à contacter")}</div>
      <FranceMap data={data} show={show} sel={sel} onSel={setSel} view={view} />
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12, color: C.mute, marginTop: 6 }}>
        <span><b style={{ color: C.brand }}>■</b> Hub / centre logistique</span><span><b style={{ color: C.ok }}>●</b> Livrée</span><span><b style={{ color: C.amber }}>●</b> À livrer</span><span>○ Position approximative (centre du département)</span><span><b style={{ color: C.blue }}>●</b> Prestataire</span>
      </div>
      {h ? <div style={{ ...box, background: C.soft }}><b>{h.name}</b><div style={{ fontSize: 14 }}>{h.detail}</div></div> : null}
      {d ? <div style={{ ...box, background: C.soft }}>
        <b>{d.prenom} · {d.ville} ({d.dep || "?"})</b> · {d.statut}{d.date ? ` · ${d.statut === "Livrée" ? "livrée le" : "prévue le"} ${dday(d.date)}` : ""}
        <div style={{ fontSize: 14, marginTop: 4 }}>🚗 {d.modele || "Modèle non précisé"} · Hub le plus proche : <b>{d.hub || "—"}</b>{d.km !== null ? <> · ≈ <b>{d.km} km</b> <span style={{ color: C.mute }}>(estimation : vol d&apos;oiseau × 1,25)</span></> : null}</div>
        <div style={{ fontSize: 14 }}>Livré par : {d.partner}{d.cost_ht !== null ? ` · coût ${eur(d.cost_ht, 2)} HT` : " · coût non renseigné"}</div>
        {d.approx ? <div style={{ fontSize: 12, color: C.mute }}>Ville non localisée : point placé au centre du département.</div> : null}
      </div> : null}
      {ps.length ? <div style={{ ...box, background: C.soft }}><b>{ps[0].name}</b> {badge(ps[0].status)}<div style={{ fontSize: 14 }}>{ps.map(p => p.place).join(" · ")}</div><div style={{ fontSize: 13, color: C.mute }}>{ps[0].services || ps[0].category || ""}{ps[0].tariffs ? ` · ${ps[0].tariffs} tarif(s) enregistré(s)` : ""}</div></div> : null}
    </div>
    <div style={box}>
      <b>📍 Livraisons récentes et à venir</b> <span style={{ color: C.mute, fontSize: 12 }}>· prénom, ville et département seulement · distance = estimation depuis le hub de départ le plus proche (Gennevilliers, Fos-sur-Mer ou Toulouse / Muret)</span>
      <div style={{ overflowX: "auto", marginTop: 8 }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 640 }}>
        <thead><tr>{["Client", "Ville", "Statut", "Date", "Hub le plus proche", "Distance (est.)", "Livré par", "Coût HT"].map(x => <th key={x} style={th}>{x}</th>)}</tr></thead>
        <tbody>{data.deliveries.map(x => <tr key={x.id} onClick={() => { setSel(`d${x.id}`); window.scrollTo({ top: 0, behavior: "smooth" }); }} style={{ cursor: "pointer", background: sel === `d${x.id}` ? "#fff4e5" : undefined }}>
          <td style={td}>{x.prenom}</td><td style={td}>{x.ville || "—"} ({x.dep || "?"})</td><td style={{ ...td, color: x.statut === "Livrée" ? C.ok : C.amber, fontWeight: 600 }}>{x.statut}</td><td style={td}>{dday(x.date)}</td><td style={td}>{x.hub || "—"}</td><td style={td}>{x.km !== null ? `≈ ${x.km} km` : "—"}</td><td style={td}>{x.partner}</td><td style={td}>{eur(x.cost_ht, 2)}</td>
        </tr>)}</tbody>
      </table></div>
    </div>
  </>;
}

/* ───────────── Prestataires, tarifs, historique, ajouts ───────────── */

/** Classe un tarif pour la grille comparable et estime le prix par voiture et par km quand c'est possible. */
function tariffBasis(t: Row) {
  const unit = String(t.unit || ""); const txt = `${t.service || ""} ${t.unit || ""}`; const cond = String(t.conditions || ""); const price = Number(t.price);
  let type = "Autre";
  if (/\bkm\b/i.test(unit)) type = "Par km";
  else if (/jour|mois|semaine/i.test(unit)) type = "Stockage (durée)";
  else if (/conteneur|dossier|facture/i.test(unit)) type = "Par conteneur / dossier";
  else if (/lot|camion/i.test(unit)) type = "Par lot / camion";
  else if (/voiture|livraison|véhicule/i.test(unit)) type = "Par voiture / trajet";
  let n = 0;
  const lot = /lot de (\d+)/i.exec(txt) || /(\d+)\s*(?:-|à)\s*(\d+)\s*voitures/i.exec(txt) || /(\d+)\s*voitures/i.exec(txt);
  if (lot) n = lot[2] ? (Number(lot[1]) + Number(lot[2])) / 2 : Number(lot[1]);
  let perCar: number | null = null;
  if (type === "Par voiture / trajet") perCar = price;
  else if ((type === "Par lot / camion" || type === "Par conteneur / dossier") && n > 0) perCar = price / n;
  const km = /~?\s?(\d[\d\s]{1,5})\s?km/i.exec(cond) || /~?\s?(\d[\d\s]{1,5})\s?km/i.exec(String(t.service || ""));
  const dist = km ? Number(km[1].replace(/\s/g, "")) : 0;
  const perKm = type === "Par km" ? price : dist > 0 && (type === "Par voiture / trajet" || type === "Par lot / camion") ? price / dist : null;
  return { type, perCar, perKm, dist: dist || null };
}

const EMPTY: Record<string, Row> = {
  partner: { name: "", city: "", zone: "", services: "", category: "transport", contact_name: "", phone: "", email: "", website: "", note: "" },
  contact: { partner_id: "", name: "", role: "", email: "", phone: "", perimetre: "", note: "" },
  tariff: { partner_id: "", service: "", unit: "voiture", price: "", ht: true, conditions: "", valid_from: "", source: "" },
  journal: { partner_id: "", kind: "info", title: "", summary: "", next_action: "" },
};
const FIELDS: Record<string, [string, string, string?][]> = {
  partner: [["name", "Nom de l'entreprise *"], ["city", "Ville (code postal + ville, ex. 44850 Le Cellier)"], ["zone", "Zone couverte (ex. National, Sud-Ouest)"], ["services", "Services (transport porte-voitures, stockage…)"], ["category", "Catégorie (transport, stockage…)"], ["contact_name", "Interlocuteur"], ["phone", "Téléphone"], ["email", "E-mail"], ["website", "Site web"], ["note", "Note (comment trouvé, impression…)", "area"]],
  contact: [["name", "Nom *"], ["role", "Rôle"], ["email", "E-mail"], ["phone", "Téléphone"], ["perimetre", "Périmètre / zone / absences"], ["note", "Note", "area"]],
  tariff: [["service", "Service * (ex. Gennevilliers → Lyon, 1 voiture)"], ["unit", "Unité * (voiture, km, lot de 5, camion, voiture / jour…)"], ["price", "Prix * (nombre)"], ["conditions", "Conditions (carburant, délai, ~km…)", "area"], ["valid_from", "Date de l'offre (AAAA-MM-JJ)"], ["source", "Source (mail du…, appel du…)"]],
  journal: [["title", "Titre *"], ["summary", "Résumé", "area"], ["next_action", "Prochaine action"]],
};

function PartnersTab({ onErr, data, reload, onEmail }: { onErr: (e: unknown) => void; data: PData | null; reload: () => void; onEmail: (pid: number) => void }) {
  const [filter, setFilter] = useState("actifs"); const [q, setQ] = useState(""); const [open, setOpen] = useState<number | null>(null);
  const [gridType, setGridType] = useState("Tous"); const [addKind, setAddKind] = useState(""); const [form, setForm] = useState<Row>({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const names = useMemo(() => new Map((data?.partners || []).map(p => [Number(p.id), String(p.name)])), [data]);
  if (!data) return <div style={box}>Chargement…</div>;
  const list = data.partners.filter(p => filter === "tous" ? p.status !== "doublon" : filter === "valider" ? p.status === data.validation : p.active).filter(p => !q || `${p.name} ${p.city} ${p.services} ${p.zone} ${p.category}`.toLowerCase().includes(q.toLowerCase()));
  const grid = data.tariffs.filter(t => t.active !== false).map(t => ({ ...t, ...tariffBasis(t) }) as Row & ReturnType<typeof tariffBasis>).filter(t => gridType === "Tous" || t.type === gridType).sort((a, b) => (a.type > b.type ? 1 : a.type < b.type ? -1 : (a.perCar ?? 1e9) - (b.perCar ?? 1e9)));
  const types = ["Tous", ...new Set(data.tariffs.map(t => tariffBasis(t).type))];
  const sorted = [...data.partners].filter(p => p.status !== "doublon").sort((a, b) => Number(b.active) - Number(a.active) || String(a.name).localeCompare(String(b.name)));
  const startAdd = (k: string, pid?: number) => { setAddKind(k); setForm({ ...EMPTY[k], ...(pid ? { partner_id: String(pid) } : {}) }); setMsg(""); window.setTimeout(() => document.getElementById("logi-add")?.scrollIntoView({ behavior: "smooth" }), 50); };
  const save = async () => { setBusy(true); setMsg(""); try { const j = await call({ action: "add", kind: addKind, data: { ...form, partner_id: Number(form.partner_id) || undefined, ht: form.ht !== false } }); setMsg(String(j.message || "✅ Enregistré.")); setAddKind(""); reload(); } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(false); } };

  return <>
    <div style={box}>
      <b>💶 Grille des tarifs</b> <span style={{ color: C.mute, fontSize: 12 }}>· prix HT enregistrés · €/voiture et €/km sont des estimations calculées à partir de l&apos;unité et des km indiqués</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" }}>{types.map(t => <button key={t} onClick={() => setGridType(t)} style={chip(gridType === t)}>{t}</button>)}</div>
      <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 720 }}>
        <thead><tr>{["Prestataire", "Service", "Unité", "Prix", "€/voiture (est.)", "€/km (est.)", "Type", "Date", "Conditions"].map(x => <th key={x} style={th}>{x}</th>)}</tr></thead>
        <tbody>{grid.map(t => <tr key={t.id}>
          <td style={td}>{t.partner_id ? names.get(Number(t.partner_id)) || `n° ${t.partner_id}` : "Frais divers"}</td><td style={td}>{t.service}{t.validation ? <div>{badge(t.validation)}</div> : null}</td><td style={td}>{t.unit}</td>
          <td style={{ ...td, fontWeight: 700, whiteSpace: "nowrap" }}>{t.currency && t.currency !== "EUR" ? `${Number(t.price).toLocaleString("fr-FR")} ${t.currency}` : eur(Number(t.price), 2)}{t.ht ? " HT" : ""}</td>
          <td style={td}>{t.perCar !== null ? eur(t.perCar) : "—"}</td><td style={td}>{t.perKm !== null ? `${t.perKm.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €${t.dist ? ` (${t.dist} km)` : ""}` : "—"}</td>
          <td style={{ ...td, fontSize: 12 }}>{t.type}</td><td style={td}>{dday(t.valid_from)}</td><td style={{ ...td, fontSize: 12, color: C.mute, minWidth: 180 }}>{t.conditions || ""}</td>
        </tr>)}</tbody>
      </table></div>
    </div>

    <div style={box}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <b style={{ marginRight: 6 }}>🤝 Prestataires</b>
        {[["actifs", "Actifs"], ["valider", "À valider par Mansour"], ["tous", "Tous (avec les pistes)"]].map(([k, l]) => <button key={k} onClick={() => setFilter(k)} style={chip(filter === k)}>{l}</button>)}
      </div>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher (nom, ville, service…)" style={{ ...input, margin: "8px 0" }} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button onClick={() => startAdd("partner")} style={btn(C.brand)}>➕ Nouveau prestataire (piste)</button>
        <button onClick={() => startAdd("contact")} style={btn("#555")}>➕ Contact</button>
        <button onClick={() => startAdd("tariff")} style={btn("#555")}>➕ Tarif / devis reçu</button>
        <button onClick={() => startAdd("journal")} style={btn("#555")}>➕ Note au journal</button>
      </div>
      {msg ? <p style={{ fontWeight: 600, color: msg.startsWith("❌") ? C.bad : C.ok }}>{msg}</p> : null}
      <p style={{ color: C.mute, fontSize: 12 }}>{list.length} prestataire(s). Ce que vous ajoutez est marqué « {data.validation} ».</p>
      {list.slice(0, 120).map(p => {
        const cs = data.contacts.filter(c => Number(c.partner_id) === Number(p.id)); const ts = data.tariffs.filter(t => Number(t.partner_id) === Number(p.id)); const js = data.journal.filter(j => Number(j.partner_id) === Number(p.id));
        const isOpen = open === p.id;
        return <div key={p.id} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 10, margin: "8px 0", background: isOpen ? "#fffdf9" : "#fff" }}>
          <div onClick={() => setOpen(isOpen ? null : p.id)} style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div><b>{p.name}</b> {badge(p.status)}<div style={{ color: C.mute, fontSize: 13 }}>{[p.city, p.zone, p.services].filter(Boolean).join(" · ")}</div></div>
            <div style={{ fontSize: 12, color: C.mute, whiteSpace: "nowrap" }}>{cs.length} contact(s) · {ts.length} tarif(s) · {js.length} note(s) {isOpen ? "▲" : "▼"}</div>
          </div>
          {isOpen ? <div style={{ marginTop: 8, fontSize: 14 }}>
            {p.note ? <p style={{ whiteSpace: "pre-wrap", background: C.soft, borderRadius: 8, padding: 8, margin: "6px 0" }}>{p.note}</p> : null}
            {p.avoir_note ? <p style={{ background: "#ecfdf5", borderRadius: 8, padding: 8, margin: "6px 0" }}>💳 Avoir : {p.avoir_note}</p> : null}
            {p.price_note ? <p style={{ margin: "6px 0" }}>💶 {p.price_note}</p> : null}
            <div style={{ fontSize: 13, color: C.mute }}>{p.email_sent_at ? `Dernier e-mail : ${dday(p.email_sent_at)} · ` : ""}{p.next_action_at ? `Prochaine action : ${dday(p.next_action_at)} · ` : ""}{p.website ? <a href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">site web</a> : null}</div>
            <div style={{ marginTop: 8 }}><b>👤 Contacts</b>
              {[...(p.contact_name || p.email || p.phone ? [{ id: "fiche", name: p.contact_name || "Contact principal", role: p.role, email: p.email, phone: p.phone }] : []), ...cs].map(c => <div key={c.id} style={{ fontSize: 13, margin: "4px 0" }}>• <b>{c.name}</b>{c.role ? ` – ${c.role}` : ""}{c.email ? ` · ✉️ ${c.email}` : ""}{c.phone ? ` · 📞 ${c.phone}` : ""}{c.perimetre ? <span style={{ color: C.mute }}> · {c.perimetre}</span> : null} {c.validation ? badge(c.validation) : null}</div>)}
            </div>
            {ts.length ? <div style={{ marginTop: 8 }}><b>💶 Tarifs</b>{ts.map(t => <div key={t.id} style={{ fontSize: 13, margin: "4px 0" }}>• {t.service} : <b>{eur(Number(t.price), 2)}{t.ht ? " HT" : ""}</b> / {t.unit}{t.conditions ? <span style={{ color: C.mute }}> · {t.conditions}</span> : null} <span style={{ color: C.mute }}>({dday(t.valid_from)})</span> {t.validation ? badge(t.validation) : null}</div>)}</div> : null}
            {js.length ? <div style={{ marginTop: 8 }}><b>🕘 Historique</b>{js.slice(0, 15).map(j => <div key={j.id} style={{ fontSize: 13, margin: "6px 0", borderLeft: `3px solid ${C.line}`, paddingLeft: 8 }}><div><b>{dday(j.event_at)}</b> · {j.kind} · {j.title} {j.validation ? badge(j.validation) : null}</div>{j.summary ? <div style={{ color: "#444", whiteSpace: "pre-wrap" }}>{j.summary}</div> : null}</div>)}</div> : null}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              {p.can_email ? <button onClick={() => onEmail(Number(p.id))} style={{ ...btn(C.brand), padding: "6px 10px", fontSize: 13 }}>✉️ Préparer un e-mail</button> : null}
              <button onClick={() => startAdd("contact", Number(p.id))} style={{ ...btn("#555"), padding: "6px 10px", fontSize: 13 }}>➕ Contact</button>
              <button onClick={() => startAdd("tariff", Number(p.id))} style={{ ...btn("#555"), padding: "6px 10px", fontSize: 13 }}>➕ Tarif</button>
              <button onClick={() => startAdd("journal", Number(p.id))} style={{ ...btn("#555"), padding: "6px 10px", fontSize: 13 }}>➕ Note</button>
            </div>
          </div> : null}
        </div>;
      })}
      {list.length > 120 ? <p style={{ color: C.mute, fontSize: 12 }}>… {list.length - 120} autres : affinez la recherche.</p> : null}
    </div>

    {addKind ? <div id="logi-add" style={{ ...box, borderColor: "#f8c8b0", background: "#fff7f3" }}>
      <b>{{ partner: "➕ Nouveau prestataire (piste)", contact: "➕ Nouveau contact", tariff: "➕ Tarif / devis reçu", journal: "➕ Note au journal" }[addKind]}</b>
      <span style={{ color: C.mute, fontSize: 12 }}> · sera marqué « {data.validation} »</span>
      {addKind !== "partner" ? <select value={String(form.partner_id || "")} onChange={e => setForm({ ...form, partner_id: e.target.value })} style={{ ...input, marginTop: 8 }}>
        <option value="">{addKind === "journal" ? "Prestataire (facultatif)" : "Choisir le prestataire *"}</option>
        {sorted.map(p => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (piste)"}</option>)}
      </select> : null}
      {addKind === "journal" ? <select value={String(form.kind || "info")} onChange={e => setForm({ ...form, kind: e.target.value })} style={{ ...input, marginTop: 8 }}>{["info", "appel", "mail", "devis", "relance", "tâche", "problème"].map(k => <option key={k}>{k}</option>)}</select> : null}
      {FIELDS[addKind].map(([k, l, t]) => t === "area" ? <textarea key={k} value={String(form[k] ?? "")} onChange={e => setForm({ ...form, [k]: e.target.value })} placeholder={l} rows={3} style={{ ...input, marginTop: 8 }} /> : <input key={k} value={String(form[k] ?? "")} onChange={e => setForm({ ...form, [k]: e.target.value })} placeholder={l} inputMode={k === "price" ? "decimal" : undefined} style={{ ...input, marginTop: 8 }} />)}
      {addKind === "tariff" ? <label style={{ display: "block", marginTop: 8, fontSize: 14 }}><input type="checkbox" checked={form.ht !== false} onChange={e => setForm({ ...form, ht: e.target.checked })} /> Prix hors taxes (HT)</label> : null}
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}><button onClick={save} disabled={busy} style={btn(C.brand)}>{busy ? "Enregistrement…" : "Enregistrer"}</button><button onClick={() => setAddKind("")} style={btn("#777")}>Annuler</button></div>
    </div> : null}
  </>;
}

/* ───────────── E-mail de demande de devis ───────────── */

function EmailTab({ onErr, data, partnerId, reload }: { onErr: (e: unknown) => void; data: PData | null; partnerId: number | null; reload: () => void }) {
  const [pid, setPid] = useState<number | "">(partnerId || ""); const [to, setTo] = useState("");
  const [req, setReq] = useState({ type: "livraison", from_hub: "gennevilliers", destination: "", vehicles: "1", period: "", details: "" });
  const [subject, setSubject] = useState(""); const [body, setBody] = useState(""); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");
  useEffect(() => { if (partnerId) { setPid(partnerId); setTo(""); setSubject(""); setBody(""); } }, [partnerId]);
  if (!data) return <div style={box}>Chargement…</div>;
  const can = data.partners.filter(p => p.can_email).sort((a, b) => Number(b.active) - Number(a.active) || String(a.name).localeCompare(String(b.name)));
  const p = can.find(x => Number(x.id) === Number(pid));
  const emails = p ? [...new Set([...String(p.email || "").split(/[\s,;]+/), ...data.contacts.filter(c => Number(c.partner_id) === Number(p.id) && c.active !== false).map(c => String(c.email || ""))].map(e => e.trim().toLowerCase()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))] : [];
  const left = data.email_limit - data.emails_today;
  const draft = async (ai: boolean) => { if (!p || !to) { setMsg("❌ Choisissez le prestataire et l'adresse."); return; } setBusy(ai ? "ai" : "tpl"); setMsg(""); try { const j = await call<{ subject: string; body: string; ai: boolean }>({ action: "email_draft", partner_id: p.id, to, request: req, ai }); setSubject(j.subject); setBody(j.body); if (ai && !j.ai) setMsg("ℹ️ Proposition IA indisponible : modèle standard affiché."); } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); } };
  const send = async () => {
    if (!p || !to) return;
    if (!window.confirm(`Envoyer cet e-mail à ${to} (copie à Mansour) ?`)) return;
    setBusy("send"); setMsg("");
    try { const j = await call({ action: "email_send", partner_id: p.id, to, subject, body }); setMsg(String(j.message)); setSubject(""); setBody(""); reload(); } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); }
  };
  const set = (k: string, v: string) => setReq(r => ({ ...r, [k]: v }));
  return <div style={box}>
    <b>✉️ Préparer un e-mail de demande de devis</b>
    <p style={{ color: C.mute, fontSize: 13, margin: "4px 0 8px" }}>Rien ne part sans votre clic sur « Envoyer ». Mansour est toujours en copie et le message commence par « MERCI DE RÉPONDRE À TOUS ». {left > 0 ? `Encore ${left} e-mail(s) possible(s) aujourd'hui (limite ${data.email_limit}).` : "Limite du jour atteinte."} Ne jamais mettre le nom ni l&apos;adresse d&apos;un client : ville et département suffisent.</p>
    <select value={String(pid)} onChange={e => { setPid(e.target.value ? Number(e.target.value) : ""); setTo(""); }} style={input}>
      <option value="">Choisir le prestataire *</option>
      {can.map(x => <option key={x.id} value={x.id}>{x.name}{x.active ? "" : ` (${x.status})`}</option>)}
    </select>
    {p ? emails.length ? <select value={to} onChange={e => setTo(e.target.value)} style={{ ...input, marginTop: 8 }}><option value="">Adresse du destinataire *</option>{emails.map(e => <option key={e}>{e}</option>)}</select> : <p style={{ color: C.bad, fontSize: 13 }}>Aucune adresse e-mail connue : ajoutez d&apos;abord un contact (onglet Prestataires).</p> : null}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8, marginTop: 8 }}>
      <select value={req.type} onChange={e => set("type", e.target.value)} style={input}><option value="livraison">Livraison chez des particuliers</option><option value="camion">Camion porte-voitures (lot)</option><option value="stockage">Stockage</option><option value="depotage">Dépotage / préparation</option><option value="autre">Autre prestation</option></select>
      <select value={req.from_hub} onChange={e => set("from_hub", e.target.value)} style={input}><option value="gennevilliers">Départ : Gennevilliers</option><option value="fos">Départ : Fos-sur-Mer</option><option value="muret">Départ : Toulouse / Muret</option><option value="le_havre">Départ : Le Havre (port)</option><option value="">Départ : non précisé</option></select>
      <input value={req.destination} onChange={e => set("destination", e.target.value)} placeholder="Destination(s) : villes / départements" style={input} />
      <input value={req.vehicles} onChange={e => set("vehicles", e.target.value)} placeholder="Nombre de voitures" style={input} />
      <input value={req.period} onChange={e => set("period", e.target.value)} placeholder="Période (ex. semaine du 5 janvier)" style={input} />
    </div>
    <textarea value={req.details} onChange={e => set("details", e.target.value)} rows={2} placeholder="Précisions (facultatif)" style={{ ...input, marginTop: 8 }} />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
      <button onClick={() => draft(false)} disabled={!!busy} style={btn("#555")}>{busy === "tpl" ? "…" : "📝 Modèle standard"}</button>
      <button onClick={() => draft(true)} disabled={!!busy} style={btn("#555")}>{busy === "ai" ? "Rédaction…" : "✨ Proposition IA"}</button>
    </div>
    {body ? <>
      <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Objet" style={{ ...input, marginTop: 10, fontWeight: 700 }} />
      <textarea value={body} onChange={e => setBody(e.target.value)} rows={16} style={{ ...input, marginTop: 8, fontSize: 14 }} />
      <p style={{ color: C.mute, fontSize: 12, margin: "4px 0" }}>À : {to} · Copie : Mansour (khelifamansour@hotmail.fr) · Réponses à Mansour</p>
      <button onClick={send} disabled={!!busy || left <= 0 || subject.trim().length < 5 || body.trim().length < 40} style={btn(C.ok)}>{busy === "send" ? "Envoi…" : "📨 Envoyer"}</button>
    </> : null}
    {msg ? <p style={{ fontWeight: 600, color: msg.startsWith("❌") ? C.bad : C.ok }}>{msg}</p> : null}
  </div>;
}

/* ───────────── Conteneurs & stock, pièces ───────────── */

function StockTab({ onErr }: { onErr: (e: unknown) => void }) {
  const [d, setD] = useState<Row | null>(null);
  useEffect(() => { call({ action: "stock" }).then(setD).catch(onErr); }, [onErr]);
  if (!d) return <div style={box}>Chargement…</div>;
  return <>
    <div style={box}>
      <b>📦 Stock par lieu</b> <span style={{ color: C.mute, fontSize: 12 }}>· voitures suivies par VIN, hors livrées et hors voitures en mer · lecture seule</span>
      {d.locations.length ? d.locations.map((l: Row) => <div key={l.name} style={{ margin: "8px 0" }}><b>{l.name}</b> : {l.total} voiture(s)<div style={{ fontSize: 13, color: C.mute }}>{Object.entries(l.models as Record<string, number>).map(([m, n]) => `${m} × ${n}`).join(" · ")}</div></div>) : <p style={{ color: C.mute }}>Aucune voiture enregistrée par lieu.</p>}
      <div style={{ fontSize: 14 }}>🚢 En mer : <b>{d.en_mer}</b> voiture(s)</div>
      {Object.keys(d.old_stock || {}).length ? <div style={{ fontSize: 14, marginTop: 4 }}>Ancien stock : {Object.entries(d.old_stock as Record<string, number>).map(([k, n]) => `${k} × ${n}`).join(" · ")}</div> : null}
      <p style={{ color: C.mute, fontSize: 12 }}>Les chiffres donnés par Mansour ou les prestataires peuvent être plus récents que ce tableau : en cas d&apos;écart, notez-le au journal.</p>
    </div>
    <div style={box}>
      <b>🚢 Conteneurs et commandes</b>
      <div style={{ overflowX: "auto", marginTop: 8 }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 640 }}>
        <thead><tr>{["Dossier", "Port", "Statut", "Étape", "Navire", "ETA / arrivé", "Voitures", "Suivi VIN"].map(x => <th key={x} style={th}>{x}</th>)}</tr></thead>
        <tbody>{d.shipments.map((s: Row) => <tr key={s.id}><td style={td}>{s.name}</td><td style={td}>{s.port || "—"}</td><td style={td}>{s.status || "—"}</td><td style={td}>{s.pipeline || "—"}</td><td style={td}>{s.vessel || "—"}</td><td style={td}>{s.arrived_at ? `arrivé ${dday(s.arrived_at)}` : s.eta ? `ETA ${dday(s.eta)}` : "—"}</td><td style={td}>{s.vehicles ?? "—"}</td><td style={{ ...td, fontSize: 12 }}>{Object.entries(s.counts as Record<string, number>).map(([k, n]) => `${k} ${n}`).join(" · ") || "—"}</td></tr>)}</tbody>
      </table></div>
    </div>
  </>;
}

function PartsTab({ onErr }: { onErr: (e: unknown) => void }) {
  const [parts, setParts] = useState<Row[] | null>(null); const [q, setQ] = useState(""); const [low, setLow] = useState(false);
  useEffect(() => { call<{ parts: Row[] }>({ action: "parts" }).then(j => setParts(j.parts)).catch(onErr); }, [onErr]);
  if (!parts) return <div style={box}>Chargement…</div>;
  const isLow = (p: Row) => Number(p.stock_qty ?? 0) <= Number(p.reorder_point ?? 0);
  const list = parts.filter(p => !low || isLow(p)).filter(p => !q || `${p.sku} ${p.name} ${p.name_en} ${p.category} ${p.factory_ref}`.toLowerCase().includes(q.toLowerCase()));
  return <div style={box}>
    <b>🔧 Pièces détachées</b> <span style={{ color: C.mute, fontSize: 12 }}>· stock en lecture seule · {parts.length} références · {parts.filter(isLow).length} sous le seuil</span>
    <div style={{ display: "flex", gap: 6, margin: "8px 0", flexWrap: "wrap" }}><input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher une pièce" style={{ ...input, flex: 1, minWidth: 180 }} /><button onClick={() => setLow(!low)} style={chip(low)}>⚠️ Sous le seuil</button></div>
    <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560 }}>
      <thead><tr>{["Réf.", "Pièce", "Catégorie", "Modèles", "Stock", "Seuil", "Poids"].map(x => <th key={x} style={th}>{x}</th>)}</tr></thead>
      <tbody>{list.map(p => <tr key={p.id} style={{ background: isLow(p) ? "#fff1f0" : undefined }}><td style={{ ...td, fontSize: 12 }}>{p.sku || p.factory_ref || "—"}</td><td style={td}>{p.name}{p.name_en && p.name_en !== p.name ? <div style={{ fontSize: 11, color: C.mute }}>{p.name_en}</div> : null}</td><td style={td}>{p.category || "—"}</td><td style={{ ...td, fontSize: 12 }}>{(p.compatible_models || []).join(", ") || "—"}</td><td style={{ ...td, fontWeight: 700, color: isLow(p) ? C.bad : C.ink }}>{p.stock_qty ?? 0}</td><td style={td}>{p.reorder_point ?? "—"}</td><td style={td}>{p.weight_kg ? `${p.weight_kg} kg` : "—"}</td></tr>)}</tbody>
    </table></div>
  </div>;
}

/* ───────────── Concessionnaires et revendeurs en discussion ───────────── */

function DealersTab({ onErr }: { onErr: (e: unknown) => void }) {
  const [list, setList] = useState<Row[] | null>(null);
  useEffect(() => { call<{ dealers: Row[] }>({ action: "dealers" }).then(j => setList(j.dealers)).catch(onErr); }, [onErr]);
  if (!list) return <div style={box}>Chargement…</div>;
  const tel = (p: unknown) => String(p || "").split(/[·(/]/)[0].replace(/[^\d+]/g, "");
  return <div style={box}>
    <b>🏪 Concessionnaires et revendeurs en discussion</b> <span style={{ color: C.mute, fontSize: 12 }}>· {list.length} · pour préparer les livraisons de lots (3 voitures minimum)</span>
    <p style={{ color: C.mute, fontSize: 13, margin: "4px 0 8px" }}>Quand un revendeur confirme sa commande : faites une demande de prix dans « 📨 Cotations » vers sa ville, avec le nombre de voitures. Les prix et conditions se discutent avec Mansour, pas ici.</p>
    {list.length ? list.map(d => <div key={d.id} style={{ borderTop: `1px solid ${C.line}`, padding: "8px 0", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
        <b>{d.name}</b> {badge(String(d.status || ""))}
        <div style={{ fontSize: 13, color: C.mute }}>{[d.postal_code, d.city].filter(Boolean).join(" ") || "ville à préciser"}{d.kind ? ` · ${d.kind}` : ""}</div>
        {d.last_result || d.notes ? <div style={{ fontSize: 13, marginTop: 2 }}>{d.last_result || d.notes}</div> : null}
      </div>
      {tel(d.phone) ? <a href={`tel:${tel(d.phone)}`} style={{ ...chip(true), background: C.ok, borderColor: C.ok, textDecoration: "none" }}>📞 {String(d.phone).split("/")[0].trim()}</a> : null}
      {d.email ? <a href={`mailto:${d.email}`} style={{ ...chip(false), textDecoration: "none" }} onClick={e => { e.preventDefault(); navigator.clipboard?.writeText(String(d.email)); alert(`Adresse copiée : ${d.email}\nÉcrivez-lui depuis « 📬 Messagerie » → « ✉️ Écrire un mail » → « Une autre adresse » (Mansour sera en copie).`); }}>✉️ {d.email}</a> : null}
    </div>) : <p style={{ color: C.mute }}>Aucun revendeur en discussion pour l&apos;instant.</p>}
  </div>;
}

/* ───────────── Onglet ───────────── */

export default function Logistique({ onLogout }: { onLogout: (e: unknown) => void }) {
  const [sub, setSub] = useState<"cotations" | "carte" | "prestataires" | "revendeurs" | "simulateur" | "email" | "stock" | "pieces">("cotations");
  const [pdata, setPdata] = useState<PData | null>(null); const [err, setErr] = useState(""); const [emailFor, setEmailFor] = useState<number | null>(null);
  const onErr = useCallback((e: unknown) => { if ((e as { logout?: boolean }).logout) onLogout(e); else setErr((e as Error).message); }, [onLogout]);
  const loadP = useCallback(async () => { try { setPdata(await call<PData>({ action: "partners" })); } catch (e) { onErr(e); } }, [onErr]);
  const tabs: [typeof sub, string][] = [["cotations", "📨 Cotations"], ["carte", "🗺️ Carte"], ["prestataires", "🤝 Prestataires & tarifs"], ["revendeurs", "🏪 Concessionnaires"], ["simulateur", "🧮 Simulateur de coût"], ["email", "✉️ E-mail à un seul"], ["stock", "📦 Conteneurs & stock"], ["pieces", "🔧 Pièces"]];
  return <section>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" }}>{tabs.map(([k, l]) => <button key={k} onClick={() => { setSub(k); setErr(""); if ((k === "prestataires" || k === "email") && !pdata) loadP(); }} style={chip(sub === k)}>{l}</button>)}</div>
    {err ? <p style={{ color: C.bad, fontWeight: 600 }}>{err}</p> : null}
    {sub === "cotations" ? <Cotations onErr={onErr} /> : sub === "carte" ? <MapTab onErr={onErr} /> : sub === "simulateur" ? <SimulateurCout /> : sub === "revendeurs" ? <DealersTab onErr={onErr} /> : sub === "prestataires" ? <PartnersTab onErr={onErr} data={pdata} reload={loadP} onEmail={pid => { setEmailFor(pid); setSub("email"); window.scrollTo({ top: 0 }); }} /> : sub === "email" ? <EmailTab onErr={onErr} data={pdata} partnerId={emailFor} reload={loadP} /> : sub === "stock" ? <StockTab onErr={onErr} /> : <PartsTab onErr={onErr} />}
  </section>;
}
