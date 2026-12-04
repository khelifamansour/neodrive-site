"use client";
import { useEffect, useMemo, useState } from "react";
import { shippingHtFor } from "../../../lib/parts";

type Part = { sku: string; name: string; category: string | null; image_url: string | null; sale_price: number; ship_class?: string | null; weight_kg?: number | null };
type Pack = { key: string; name: string; forCars: number; tagline: string; color: string; when: string; note: string | null; discount: number; items: { sku: string; qty: number; name: string; image_url: string | null; public_ttc: number }[]; publicTtc: number; dealerTtc: number; dealerHt: number };
type Mode = "stock" | "rapide";
const CODE_KEY = "nd_pro_code"; const FORM_KEY = "nd_pro_form";
const eur = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
const ORANGE = "#e8592a";

/** Icônes simples (traits), sans dépendance. */
const PATHS: Record<string, string> = {
  box: "M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8",
  zap: "M13 2L4 14h7l-1 8 9-12h-7l1-8z",
  percent: "M19 5L5 19M7 9a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z",
  wrench: "M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5z",
  shield: "M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3zM9 12l2 2 4-4",
  rocket: "M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M9 15l-3-3c1-4 4-8 9-9 2 0 3 0 4 1 1 1 1 2 1 4-1 5-5 8-9 9l-2-2zM15 9.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
  factory: "M2 21V9l6 4V9l6 4V5h6v16H2zM6 17h2M11 17h2M16 17h2",
  handshake: "M8 12l3 3a2 2 0 003-3l-4-4-3 1-3-3 4-3 4 1 2-1 6 5-3 3M3 9l5 5M14 15l2 2M12 17l1 1",
  check: "M5 12l5 5L20 7",
  clock: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2",
  truck: "M1 4h14v12H1zM15 9h4l3 3v4h-7M5.5 20a2 2 0 100-4 2 2 0 000 4zM18.5 20a2 2 0 100-4 2 2 0 000 4z",
  car: "M5 11l2-5h10l2 5M3 17v-4l2-2h14l2 2v4h-2M5 17H3M7.5 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM16.5 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM9 17h6",
  file: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zM14 2v6h6M8 13h8M8 17h5",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  phone: "M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z",
};
function Icon({ name, size = 22, color = "currentColor", stroke = 2 }: { name: string; size?: number; color?: string; stroke?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d={PATHS[name] || ""} /></svg>;
}
const Bubble = ({ name, color, bg, size = 46 }: { name: string; color: string; bg: string; size?: number }) => <span style={{ width: size, height: size, borderRadius: size / 3, background: bg, color, display: "inline-grid", placeItems: "center", flexShrink: 0 }}><Icon name={name} size={size * 0.5} /></span>;
const PACK_ICON: Record<string, string> = { decouverte: "rocket", distributeur: "wrench", assurance: "shield", volume: "factory" };

const CSS = `
.pp{background:#f6f7fb;min-height:100vh;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a}
.pp *{box-sizing:border-box}
.pp-wrap{max-width:1120px;margin:0 auto;padding:18px 16px 150px}
.pp-card{background:#fff;border:1px solid #e8eaf0;border-radius:20px;box-shadow:0 1px 2px rgba(15,23,42,.04),0 8px 24px rgba(15,23,42,.05)}
.pp-btn{border:1px solid #d7dbe4;background:#fff;border-radius:12px;padding:9px 14px;cursor:pointer;font-weight:700;font-size:15px;color:#0f172a;transition:transform .15s,box-shadow .15s}
.pp-btn:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(15,23,42,.08)}
.pp-btn:disabled{opacity:.45;cursor:default;transform:none;box-shadow:none}
.pp-primary{background:${ORANGE};border-color:${ORANGE};color:#fff}
.pp-input{width:100%;padding:12px;font-size:16px;border:1px solid #d7dbe4;border-radius:12px;background:#fff}
.pp-input:focus{outline:2px solid ${ORANGE}33;border-color:${ORANGE}}
.pp-h2{font-size:22px;margin:0 0 4px;letter-spacing:-.2px}
.pp-sub{margin:0 0 14px;color:#64748b;font-size:15px;line-height:1.5}
.pp-grid{display:grid;gap:14px}
.pp-mode{text-align:left;cursor:pointer;border-radius:20px;padding:18px;border:2px solid #e8eaf0;background:#fff;transition:all .2s;position:relative}
.pp-mode:hover{transform:translateY(-2px)}
.pp-pack{overflow:hidden;position:relative;transition:transform .2s}
.pp-pack:hover{transform:translateY(-3px)}
.pp-chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:5px 11px;font-size:13px;font-weight:700}
.pp-part{display:flex;gap:12px;padding:12px;transition:border-color .2s}
.pp-qty{display:flex;align-items:center;gap:6px}
.pp-qty b{min-width:24px;text-align:center}
details>summary{list-style:none}details>summary::-webkit-details-marker{display:none}
@media print{.pp-noprint{display:none!important}}
`;

export default function ProPieces() {
  const [code, setCode] = useState(""); const [ok, setOk] = useState(false); const [err, setErr] = useState("");
  const [parts, setParts] = useState<Part[]>([]); const [packs, setPacks] = useState<Pack[]>([]); const [disc, setDisc] = useState(0.1); const [lead, setLead] = useState("environ 4 mois");
  const [qty, setQty] = useState<Record<string, number>>({}); const [pq, setPq] = useState<Record<string, number>>({});
  const [f, setF] = useState({ name: "", garage: "", phone: "", email: "", adresse: "", cp: "", city: "", siret: "", note: "" });
  const [filter, setFilter] = useState(""); const [mode, setMode] = useState<Mode>("stock"); const [stockDisc, setStockDisc] = useState(0.4); const [stockMin, setStockMin] = useState(1500);
  const [busy, setBusy] = useState(false); const [done, setDone] = useState<null | { id: number; number: string; total_ttc: number; pdf: string | null }>(null);

  const load = async (c: string) => {
    setErr("");
    const r = await fetch("/api/pro/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "catalogue", code: c }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (!j.ok) { if (c) setErr(j.error || "Code incorrect"); return; }
    setParts(j.parts); setPacks(j.packs); setDisc(j.unit_discount); setStockDisc(j.stock_discount ?? 0.4); setStockMin(j.stock_min ?? 1500); setLead(j.lead_time); setOk(true); setCode(c);
    try { sessionStorage.setItem(CODE_KEY, c); } catch { /* ignore */ }
  };
  useEffect(() => {
    let c = ""; try { c = sessionStorage.getItem(CODE_KEY) || new URLSearchParams(location.search).get("code") || ""; const s = localStorage.getItem(FORM_KEY); if (s) setF(x => ({ ...x, ...JSON.parse(s), note: "" })); } catch { /* ignore */ }
    if (c) load(c);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const d = mode === "stock" ? stockDisc : disc;
  const unit = (p: Part) => Math.round(p.sale_price * (1 - d) * 100) / 100;
  const byCat = useMemo(() => { const m = new Map<string, Part[]>(); for (const p of parts) { if (filter && !`${p.name} ${p.sku}`.toLowerCase().includes(filter.toLowerCase())) continue; const c = p.category || "Autres"; m.set(c, [...(m.get(c) || []), p]); } return [...m.entries()]; }, [parts, filter]);
  const partLines = parts.filter(p => (qty[p.sku] || 0) > 0); const packLines = mode === "stock" ? packs.filter(p => (pq[p.key] || 0) > 0) : [];
  const shipHt = mode === "rapide" && partLines.length ? shippingHtFor(partLines.map(p => ({ name: p.name, qty: qty[p.sku], ship_class: p.ship_class, weight_kg: p.weight_kg }))) : 0;
  const shipTtc = shipHt == null ? 0 : Math.round(shipHt * 1.2 * 100) / 100;
  const total = partLines.reduce((a, p) => a + unit(p) * qty[p.sku], 0) + packLines.reduce((a, p) => a + p.dealerTtc * pq[p.key], 0) + shipTtc;
  const count = partLines.reduce((a, p) => a + qty[p.sku], 0) + packLines.reduce((a, p) => a + pq[p.key], 0);
  const setQ = (sku: string, n: number) => setQty(q => { const x = { ...q }; if (n > 0) x[sku] = Math.min(999, n); else delete x[sku]; return x; });
  const setP = (k: string, n: number) => setPq(q => { const x = { ...q }; if (n > 0) x[k] = Math.min(99, n); else delete x[k]; return x; });
  const filled = Boolean(f.garage && /^\d{14}$/.test(f.siret.replace(/\s/g, "")) && f.adresse && /^\d{5}$/.test(f.cp) && f.city && f.name && f.phone && /\S+@\S+\.\S+/.test(f.email));
  const maxDisc = Math.round(Math.max(0, ...packs.map(p => p.discount)) * 100);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!count) return setErr("Ajoutez un pack ou des pièces."); if (mode === "stock" && total < stockMin) return setErr(`Commande stock : minimum ${eur(stockMin)} TTC de pièces. Ajoutez des pièces ou un pack, ou choisissez l’envoi express.`); setBusy(true); setErr("");
    try { localStorage.setItem(FORM_KEY, JSON.stringify({ ...f, note: "" })); } catch { /* ignore */ }
    const r = await fetch("/api/pro/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "order", mode, code, qty, packs: mode === "stock" ? pq : {}, ...f }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" })); setBusy(false);
    if (!j.ok) return setErr(j.error || "Erreur"); setDone({ id: j.id, number: j.number, total_ttc: j.total_ttc, pdf: j.pdf }); setQty({}); setPq({}); window.scrollTo(0, 0);
  };

  const shell = (children: React.ReactNode) => <main className="pp"><style>{CSS}</style>
    <header style={{ background: "#0b1220", color: "#fff", padding: "16px" }}><div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", alignItems: "center", gap: 12 }}>
      <Bubble name="handshake" color="#fff" bg={ORANGE} size={42} />
      <div><div style={{ fontSize: 12, letterSpacing: 1.2, color: "#fdba74", fontWeight: 800 }}>NEODRIVE · ESPACE REVENDEURS</div><h1 style={{ margin: "2px 0 0", fontSize: 22 }}>Programme pièces détachées</h1></div>
    </div></header>
    <div className="pp-wrap">{children}</div></main>;

  if (!ok) return shell(<form onSubmit={e => { e.preventDefault(); load(code.trim()); }} className="pp-card" style={{ maxWidth: 440, margin: "30px auto", padding: 22, display: "grid", gap: 14 }}>
    <Bubble name="box" color={ORANGE} bg="#fff1ea" size={54} />
    <h2 className="pp-h2">Bienvenue dans votre espace</h2>
    <p style={{ margin: 0, color: "#475569" }}>Cet espace est réservé aux garages et revendeurs NeoDrive. Entrez le code qui vous a été communiqué.</p>
    <input aria-label="Code d'accès" placeholder="Code d’accès" value={code} onChange={e => setCode(e.target.value)} autoFocus className="pp-input" autoCapitalize="none" />
    <button className="pp-btn pp-primary">Accéder au catalogue</button>
    {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
    <p style={{ margin: 0, fontSize: 14, color: "#64748b", display: "flex", gap: 6, alignItems: "center" }}><Icon name="phone" size={16} /> Pas de code ? 06 89 78 17 10</p>
  </form>);

  if (done) return shell(<section className="pp-card" style={{ maxWidth: 580, margin: "20px auto", padding: 22, display: "grid", gap: 12 }}>
    <Bubble name="check" color="#059669" bg="#d1fae5" size={56} />
    <h2 className="pp-h2">Votre pro forma {done.number} est prête</h2>
    <p style={{ margin: 0 }}>Total : <b>{eur(done.total_ttc)} TTC</b> ({eur(Math.round(done.total_ttc / 1.2 * 100) / 100)} HT). Elle est établie par MK HOLDING (NeoDrive) au nom de votre entreprise. Pour valider, renvoyez-la signée avec votre cachet et réglez par virement : nous vous appelons pour confirmer.</p>
    {done.pdf ? <a download={`Devis-${done.number}.pdf`} href={`data:application/pdf;base64,${done.pdf}`} className="pp-btn pp-primary" style={{ textDecoration: "none", display: "inline-flex", gap: 8, alignItems: "center", width: "fit-content" }}><Icon name="file" size={18} /> Télécharger la pro forma (PDF)</a> : null}
    <p style={{ margin: 0, color: "#64748b" }}>Elle vous a aussi été envoyée par e-mail.</p>
    <button className="pp-btn" style={{ width: "fit-content" }} onClick={() => setDone(null)}>Retour au catalogue</button>
  </section>);

  const modeCard = (m: Mode, icon: string, color: string, bg: string, title: string, big: string, bigLabel: string, points: string[]) => {
    const on = mode === m;
    return <button type="button" onClick={() => setMode(m)} className="pp-mode" style={{ borderColor: on ? color : "#e8eaf0", boxShadow: on ? `0 0 0 4px ${color}22, 0 12px 28px rgba(15,23,42,.08)` : "none" }}>
      {on ? <span className="pp-chip" style={{ position: "absolute", top: 14, right: 14, background: color, color: "#fff" }}><Icon name="check" size={14} /> Choisi</span> : null}
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}><Bubble name={icon} color={color} bg={bg} /><div style={{ fontSize: 19, fontWeight: 800 }}>{title}</div></div>
      <div style={{ margin: "14px 0 10px", display: "flex", alignItems: "baseline", gap: 8 }}><span style={{ fontSize: 34, fontWeight: 900, color }}>{big}</span><span style={{ color: "#475569", fontWeight: 600 }}>{bigLabel}</span></div>
      <div style={{ display: "grid", gap: 7 }}>{points.map(p => <div key={p} style={{ display: "flex", gap: 8, fontSize: 14.5, color: "#334155", lineHeight: 1.4 }}><span style={{ color }}><Icon name="check" size={18} /></span>{p}</div>)}</div>
    </button>;
  };

  return shell(<>
    {/* Accueil */}
    <section style={{ background: "radial-gradient(120% 140% at 100% 0%, #7c2d12 0%, #1e293b 45%, #0b1220 100%)", color: "#fff", borderRadius: 24, padding: "26px 20px", marginBottom: 22, overflow: "hidden" }}>
      <span className="pp-chip" style={{ background: "rgba(253,186,116,.15)", color: "#fdba74", border: "1px solid rgba(253,186,116,.3)" }}><Icon name="handshake" size={15} /> Nous sommes là pour vous accompagner</span>
      <h2 style={{ margin: "14px 0 10px", fontSize: 27, lineHeight: 1.18, letterSpacing: -0.3 }}>Des voitures au prix grossiste, des pièces en stock chez vous : vous êtes indépendant.</h2>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "#cbd5e1", maxWidth: 760 }}>Notre stratégie est celle d’un grossiste : nous vous vendons les voitures à un prix très bas, et nous vous invitons à garder un stock de pièces avec de grosses remises. Vous dépannez vos clients vous-même, le jour même, et vous gagnez aussi sur l’après-vente.</p>
      <div className="pp-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginTop: 20 }}>
        {[
          { i: "percent", t: `Jusqu’à −${maxDisc} %`, s: "sur les packs de pièces" },
          { i: "truck", t: "Zéro frais de port", s: "les pièces voyagent avec vos voitures" },
          { i: "zap", t: "Express possible", s: "depuis notre stock en France" },
        ].map(x => <div key={x.i} style={{ display: "flex", gap: 12, alignItems: "center", background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.12)", borderRadius: 16, padding: 14 }}>
          <Bubble name={x.i} color="#fff" bg={ORANGE} size={42} /><div><div style={{ fontWeight: 800, fontSize: 16 }}>{x.t}</div><div style={{ fontSize: 13.5, color: "#cbd5e1" }}>{x.s}</div></div></div>)}
      </div>
    </section>

    {/* Coordonnées en haut */}
    <section id="coordonnees" className="pp-card" style={{ padding: 20, marginBottom: 26, scrollMarginTop: 80, borderColor: filled ? "#a7f3d0" : "#fed7aa" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}><Bubble name={filled ? "check" : "file"} color={filled ? "#059669" : ORANGE} bg={filled ? "#d1fae5" : "#fff1ea"} />
        <div><h2 className="pp-h2" style={{ margin: 0 }}>1. Vos coordonnées professionnelles</h2><div style={{ fontSize: 14, color: "#64748b" }}>Remplies une seule fois : votre pro forma est éditée immédiatement à votre nom, dès que vous choisissez un pack.</div></div></div>
      <div className="pp-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
        <input form="commande" required placeholder="Nom de l’entreprise / du garage *" value={f.garage} onChange={e => setF({ ...f, garage: e.target.value })} className="pp-input" />
        <input form="commande" required inputMode="numeric" placeholder="N° SIRET (14 chiffres) *" value={f.siret} onChange={e => setF({ ...f, siret: e.target.value })} className="pp-input" />
        <input form="commande" required placeholder="Adresse de l’entreprise *" value={f.adresse} onChange={e => setF({ ...f, adresse: e.target.value })} className="pp-input" />
        <input form="commande" required inputMode="numeric" placeholder="Code postal *" value={f.cp} onChange={e => setF({ ...f, cp: e.target.value })} className="pp-input" />
        <input form="commande" required placeholder="Ville *" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} className="pp-input" />
        <input form="commande" required placeholder="Votre nom et prénom *" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className="pp-input" />
        <input form="commande" required type="tel" placeholder="Téléphone *" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} className="pp-input" />
        <input form="commande" required type="email" placeholder="E-mail (pour recevoir la pro forma) *" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} className="pp-input" />
      </div>
    </section>

    {/* Deux façons de commander */}
    <h2 className="pp-h2">2. Choisissez comment commander</h2>
    <p className="pp-sub">Choisissez selon votre besoin. Le stock est toujours le moins cher.</p>
    <div className="pp-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", marginBottom: 26 }}>
      {modeCard("stock", "box", "#0f172a", "#e2e8f0", "Stock longue durée", `−${Math.round(stockDisc * 100)} %`, `et jusqu’à −${maxDisc} % en pack`, [`Livré avec vos voitures, sans frais de port`, `Délai ${lead} : commandez en même temps que vos voitures`, `Minimum ${eur(stockMin)} de pièces par commande`])}
      {modeCard("rapide", "zap", "#b45309", "#fef3c7", "Envoi express", `−${Math.round(disc * 100)} %`, "sur le prix public", ["Depuis notre stock en France, pour un dépannage urgent", "Expédié selon disponibilité, frais d’envoi en plus (dès 15 €)", "Sans minimum de commande"])}
    </div>

    {mode === "stock" ? <>
      <h2 className="pp-h2">3. Les packs</h2>
      <p className="pp-sub">Le plus simple et le moins cher. Le prix par voiture vous montre ce que le pack représente sur vos ventes.</p>
      <div className="pp-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", marginBottom: 26 }}>
        {packs.map(pk => { const n = pq[pk.key] || 0; const pieces = pk.items.reduce((a, i) => a + i.qty, 0); const star = pk.key === "distributeur";
          return <section key={pk.key} className="pp-card pp-pack" style={{ borderColor: n ? pk.color : star ? `${pk.color}66` : "#e8eaf0", boxShadow: n ? `0 0 0 3px ${pk.color}` : undefined }}>
            {star ? <div style={{ position: "absolute", top: 14, right: -34, transform: "rotate(35deg)", background: "#facc15", color: "#422006", fontSize: 12, fontWeight: 900, padding: "4px 40px" }}>LE PLUS CHOISI</div> : null}
            <div style={{ background: `linear-gradient(135deg, ${pk.color}, ${pk.color}cc)`, color: "#fff", padding: "18px 18px 16px" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <span style={{ width: 48, height: 48, borderRadius: 16, background: "rgba(255,255,255,.2)", display: "grid", placeItems: "center" }}><Icon name={PACK_ICON[pk.key] || "box"} size={26} /></span>
                <div><div style={{ fontSize: 12, fontWeight: 800, opacity: 0.9, textTransform: "uppercase", letterSpacing: 0.6 }}>{pk.tagline}</div><h3 style={{ margin: 0, fontSize: 22 }}>{pk.name}</h3></div>
              </div>
            </div>
            <div style={{ padding: 18 }}>
              <p style={{ margin: "0 0 12px", color: "#475569", fontSize: 14.5, lineHeight: 1.5, minHeight: 44 }}>{pk.when}{pk.note ? ` ${pk.note}` : ""}</p>
              <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>{pk.items.filter(i => i.image_url).slice(0, 4).map(i => <img key={i.sku} src={i.image_url!} alt="" loading="lazy" style={{ width: 52, height: 52, objectFit: "contain", background: "#f1f5f9", borderRadius: 12 }} />)}
                <span style={{ width: 52, height: 52, borderRadius: 12, background: "#f1f5f9", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, color: "#475569" }}>+{Math.max(0, pk.items.length - 4)}</span></div>
              <details style={{ marginBottom: 14 }}><summary style={{ cursor: "pointer", fontWeight: 700, color: pk.color, fontSize: 14.5 }}>Voir les {pieces} pièces ({pk.items.length} références) ▾</summary>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 8, marginTop: 10 }}>{pk.items.map(i => <div key={i.sku} style={{ textAlign: "center", fontSize: 12, lineHeight: 1.25 }}>
                  {i.image_url ? <img src={i.image_url} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", background: "#f1f5f9", borderRadius: 10 }} /> : <div style={{ width: "100%", aspectRatio: "1", background: "#f1f5f9", borderRadius: 10 }} />}
                  <div style={{ marginTop: 3 }}>{i.qty > 1 ? <b>{i.qty} × </b> : null}{i.name}</div></div>)}</div></details>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><s style={{ color: "#94a3b8" }}>{eur(pk.publicTtc)}</s><span className="pp-chip" style={{ background: `${pk.color}18`, color: pk.color }}>−{Math.round(pk.discount * 100)} %</span></div>
              <div style={{ fontSize: 32, fontWeight: 900, letterSpacing: -0.5 }}>{eur(pk.dealerTtc)} <span style={{ fontSize: 15, fontWeight: 600, color: "#64748b" }}>TTC</span></div>
              <div style={{ color: "#64748b", fontSize: 14 }}>{eur(pk.dealerHt)} HT</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0 16px" }}>
                <span className="pp-chip" style={{ background: "#f1f5f9", color: "#0f172a" }}><Icon name="car" size={16} /> {eur(Math.round(pk.dealerTtc / pk.forCars))} / voiture <span style={{ fontWeight: 500, color: "#64748b" }}>(sur {pk.forCars})</span></span>
                <span className="pp-chip" style={{ background: "#ecfdf5", color: "#047857" }}><Icon name="truck" size={16} /> Livré avec vos voitures</span>
              </div>
              <div className="pp-qty">
                {n ? <><button className="pp-btn" onClick={() => setP(pk.key, n - 1)}>−</button><b>{n}</b><button className="pp-btn" onClick={() => setP(pk.key, n + 1)}>+</button><span style={{ color: "#047857", fontWeight: 700, display: "flex", gap: 4, alignItems: "center" }}><Icon name="check" size={18} /> Ajouté</span></>
                  : <button className="pp-btn" style={{ background: pk.color, borderColor: pk.color, color: "#fff", width: "100%" }} onClick={() => { setP(pk.key, 1); setTimeout(() => document.getElementById(filled ? "commande" : "coordonnees")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}>Commander ce pack</button>}
              </div>
            </div>
          </section>; })}
      </div>
      <h2 className="pp-h2">Ou composez votre stock pièce par pièce</h2>
      <p className="pp-sub">−{Math.round(stockDisc * 100)} % sur toutes les pièces, livrées avec vos voitures. Minimum {eur(stockMin)} TTC par commande, packs compris.</p>
    </> : <>
      <h2 className="pp-h2">Envoi express : pièces à l’unité</h2>
      <p className="pp-sub">−{Math.round(disc * 100)} % sur le prix public, envoyées depuis notre stock en France selon disponibilité. Frais d’envoi calculés automatiquement : colis dès 15 €, palette 180 € pour les grosses pièces. Les packs, eux, partent uniquement avec vos voitures.</p>
    </>}

    <div style={{ position: "relative", marginBottom: 14 }}><span style={{ position: "absolute", left: 12, top: 12, color: "#94a3b8" }}><Icon name="search" size={20} /></span>
      <input placeholder="Rechercher une pièce (rétroviseur, phare…)" value={filter} onChange={e => setFilter(e.target.value)} className="pp-input" style={{ paddingLeft: 42 }} /></div>
    {byCat.map(([cat, ps]) => <section key={cat} style={{ marginBottom: 18 }}>
      <h3 style={{ fontSize: 17, margin: "6px 0 10px", display: "flex", gap: 8, alignItems: "center" }}><span style={{ width: 8, height: 22, background: ORANGE, borderRadius: 4 }} />{cat} <span style={{ color: "#94a3b8", fontWeight: 500, fontSize: 14 }}>{ps.length}</span></h3>
      <div className="pp-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
        {ps.map(p => { const n = qty[p.sku] || 0; return <div key={p.sku} className="pp-card pp-part" style={{ borderColor: n ? ORANGE : "#e8eaf0", borderRadius: 16 }}>
          {p.image_url ? <img src={p.image_url} alt="" loading="lazy" style={{ width: 76, height: 76, objectFit: "contain", borderRadius: 12, background: "#f1f5f9", flexShrink: 0 }} /> : <div style={{ width: 76, height: 76, background: "#f1f5f9", borderRadius: 12, flexShrink: 0 }} />}
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong style={{ fontSize: 14.5, lineHeight: 1.3 }}>{p.name}</strong>
            <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 2 }}><s>{eur(p.sale_price)}</s></div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{eur(unit(p))} <span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>TTC</span></div>
            <div className="pp-qty" style={{ marginTop: 6 }}>
              <button className="pp-btn" style={{ padding: "4px 11px" }} onClick={() => setQ(p.sku, n - 1)} disabled={!n}>−</button><b>{n}</b><button className="pp-btn" style={{ padding: "4px 11px" }} onClick={() => setQ(p.sku, n + 1)}>+</button>
            </div>
          </div>
        </div>; })}
      </div>
    </section>)}

    {/* Devis */}
    <form id="commande" onSubmit={submit} className="pp-card" style={{ display: "grid", gap: 12, marginTop: 24, padding: 20 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}><Bubble name="file" color={ORANGE} bg="#fff1ea" /><div><h2 className="pp-h2" style={{ margin: 0 }}>4. Votre pro forma</h2><div style={{ fontSize: 14, color: "#64748b" }}>Établie immédiatement par MK HOLDING (NeoDrive) au nom de {f.garage || "votre entreprise"}</div></div></div>
      <span className="pp-chip" style={{ width: "fit-content", background: mode === "stock" ? "#e2e8f0" : "#fef3c7", color: mode === "stock" ? "#0f172a" : "#92400e" }}><Icon name={mode === "stock" ? "box" : "zap"} size={15} /> {mode === "stock" ? "Stock longue durée : livré avec vos voitures" : "Envoi express : frais d’envoi en plus"}</span>
      {count ? <div style={{ display: "grid", gap: 6, background: "#f8fafc", borderRadius: 14, padding: 12 }}>
        {packLines.map(p => <div key={p.key} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>{pq[p.key]} × <b>{p.name}</b></span><span>{eur(p.dealerTtc * pq[p.key])}</span></div>)}
        {partLines.map(p => <div key={p.sku} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>{qty[p.sku]} × {p.name}</span><span>{eur(unit(p) * qty[p.sku])}</span></div>)}
        {mode === "rapide" && partLines.length ? <div style={{ display: "flex", justifyContent: "space-between", gap: 8, color: "#92400e" }}><span style={{ display: "flex", gap: 6, alignItems: "center" }}><Icon name="truck" size={16} /> Frais d’envoi</span><span>{shipHt == null ? "sur devis" : eur(shipTtc)}</span></div> : null}
        <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 8, display: "flex", justifyContent: "space-between", fontSize: 18 }}><b>Total</b><b>{eur(total)} TTC</b></div>
        <div style={{ textAlign: "right", color: "#64748b", fontSize: 14 }}>{eur(Math.round(total / 1.2 * 100) / 100)} HT</div>
      </div> : <span style={{ color: "#64748b" }}>Ajoutez un pack ou des pièces ci-dessus.</span>}
      {mode === "stock" && count && total < stockMin ? <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 14, padding: "10px 12px", fontSize: 14 }}>Encore <b>{eur(Math.round((stockMin - total) * 100) / 100)}</b> pour atteindre le minimum de {eur(stockMin)}.<div style={{ height: 8, background: "#fde68a", borderRadius: 4, marginTop: 8 }}><div style={{ width: `${Math.min(100, total / stockMin * 100)}%`, height: 8, background: ORANGE, borderRadius: 4 }} /></div></div> : null}
      <textarea form="commande" placeholder="Message (facultatif)" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} className="pp-input" style={{ minHeight: 70 }} />
      {!filled ? <p style={{ margin: 0, fontSize: 14, color: "#b45309" }}>Complétez vos coordonnées tout en haut (étape 1) pour recevoir la pro forma.</p> : null}
      <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>Rien n’est débité maintenant : vous recevez la pro forma en PDF et par e-mail, avec nos coordonnées bancaires.</p>
      {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
      <button className="pp-btn pp-primary" style={{ padding: 14, fontSize: 17 }} disabled={busy}>{busy ? "Préparation de la pro forma…" : "Recevoir ma pro forma maintenant"}</button>
    </form>

    {count ? <a href="#commande" className="pp-noprint" style={{ position: "fixed", left: 16, right: 16, bottom: 16, maxWidth: 520, margin: "0 auto", background: "#0b1220", color: "#fff", borderRadius: 18, padding: "13px 16px", textDecoration: "none", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 10px 30px rgba(0,0,0,.3)" }}>
      <span style={{ display: "flex", gap: 8, alignItems: "center" }}><Icon name="file" size={18} /> {count} article{count > 1 ? "s" : ""} · <b>{eur(total)} TTC</b></span><span style={{ color: "#fdba74", fontWeight: 800 }}>Ma pro forma ↓</span></a> : null}
  </>);
}
