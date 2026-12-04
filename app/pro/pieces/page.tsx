"use client";
import { useEffect, useMemo, useState } from "react";

type Part = { sku: string; name: string; category: string | null; image_url: string | null; sale_price: number };
type Pack = { key: string; name: string; forCars: number; tagline: string; color: string; when: string; note: string | null; discount: number; items: { sku: string; qty: number; name: string; image_url: string | null; public_ttc: number }[]; publicTtc: number; dealerTtc: number; dealerHt: number };
const CODE_KEY = "nd_pro_code"; const FORM_KEY = "nd_pro_form";
const eur = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
const ORANGE = "#e8592a";
const btn: React.CSSProperties = { border: "1px solid #cbd5e1", background: "#fff", borderRadius: 10, padding: "8px 12px", cursor: "pointer", fontWeight: 600, fontSize: 15 };
const primary: React.CSSProperties = { ...btn, background: ORANGE, borderColor: ORANGE, color: "#fff" };
const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 14, padding: 14 };
const input: React.CSSProperties = { width: "100%", padding: 10, fontSize: 16, border: "1px solid #cbd5e1", borderRadius: 8, boxSizing: "border-box" };

export default function ProPieces() {
  const [code, setCode] = useState(""); const [ok, setOk] = useState(false); const [err, setErr] = useState("");
  const [parts, setParts] = useState<Part[]>([]); const [packs, setPacks] = useState<Pack[]>([]); const [disc, setDisc] = useState(0.1); const [lead, setLead] = useState("environ 4 mois");
  const [qty, setQty] = useState<Record<string, number>>({}); const [pq, setPq] = useState<Record<string, number>>({});
  const [f, setF] = useState({ name: "", garage: "", phone: "", email: "", adresse: "", cp: "", city: "", siret: "", note: "" });
  const [filter, setFilter] = useState(""); const [mode, setMode] = useState<"stock" | "rapide">("stock"); const [stockDisc, setStockDisc] = useState(0.4); const [stockMin, setStockMin] = useState(1500); const [busy, setBusy] = useState(false); const [done, setDone] = useState<null | { id: number; number: string; total_ttc: number; pdf: string | null }>(null);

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
  const total = partLines.reduce((a, p) => a + unit(p) * qty[p.sku], 0) + packLines.reduce((a, p) => a + p.dealerTtc * pq[p.key], 0);
  const count = partLines.reduce((a, p) => a + qty[p.sku], 0) + packLines.reduce((a, p) => a + pq[p.key], 0);
  const setQ = (sku: string, n: number) => setQty(q => { const x = { ...q }; if (n > 0) x[sku] = Math.min(999, n); else delete x[sku]; return x; });
  const setP = (k: string, n: number) => setPq(q => { const x = { ...q }; if (n > 0) x[k] = Math.min(99, n); else delete x[k]; return x; });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!count) return setErr("Ajoutez un pack ou des pièces."); if (mode === "stock" && total < stockMin) return setErr(`Commande stock : minimum ${eur(stockMin)} TTC de pièces. Ajoutez des pièces ou un pack, ou choisissez l’envoi rapide.`); setBusy(true); setErr("");
    try { localStorage.setItem(FORM_KEY, JSON.stringify({ ...f, note: "" })); } catch { /* ignore */ }
    const r = await fetch("/api/pro/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "order", mode, code, qty, packs: mode === "stock" ? pq : {}, ...f }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" })); setBusy(false);
    if (!j.ok) return setErr(j.error || "Erreur"); setDone({ id: j.id, number: j.number, total_ttc: j.total_ttc, pdf: j.pdf }); setQty({}); setPq({}); window.scrollTo(0, 0);
  };

  const shell = (children: React.ReactNode) => <main style={{ background: "#f8fafc", minHeight: "100vh", fontFamily: "system-ui, -apple-system, sans-serif", color: "#1e293b" }}>
    <header style={{ background: "#0f172a", color: "#fff", padding: "18px 16px" }}><div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ fontSize: 13, letterSpacing: 1, color: ORANGE, fontWeight: 700 }}>NEODRIVE · ESPACE REVENDEURS</div>
      <h1 style={{ margin: "4px 0 0", fontSize: 26 }}>Catalogue pièces détachées</h1>
    </div></header>
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 16px 150px" }}>{children}</div></main>;

  if (!ok) return shell(<form onSubmit={e => { e.preventDefault(); load(code.trim()); }} style={{ ...card, maxWidth: 420, margin: "30px auto", display: "grid", gap: 12 }}>
    <p style={{ margin: 0 }}>Cet espace est réservé aux garages et revendeurs NeoDrive. Entrez le code qui vous a été communiqué.</p>
    <input aria-label="Code d'accès" placeholder="Code d’accès" value={code} onChange={e => setCode(e.target.value)} autoFocus style={input} autoCapitalize="none" />
    <button style={primary}>Accéder au catalogue</button>
    {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
    <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>Pas de code ? Appelez le 06 89 78 17 10.</p>
  </form>);

  if (done) return shell(<section style={{ ...card, maxWidth: 560, margin: "20px auto" }}>
    <h2 style={{ marginTop: 0 }}>✅ Votre devis {done.number} est prêt</h2>
    <p>Total : <b>{eur(done.total_ttc)} TTC</b> ({eur(Math.round(done.total_ttc / 1.2 * 100) / 100)} HT). Il est établi par MK HOLDING (NeoDrive) au nom de votre entreprise. Pour valider, renvoyez-le signé avec votre cachet ; nous vous appelons pour le confirmer.</p>
    {done.pdf ? <p><a download={`Devis-${done.number}.pdf`} href={`data:application/pdf;base64,${done.pdf}`} style={{ ...primary, display: "inline-block", textDecoration: "none" }}>Télécharger le devis (PDF)</a></p> : null}
    <p>Les packs sont expédiés avec vos voitures. Le devis vous a aussi été envoyé par e-mail.</p>
    <button style={btn} onClick={() => setDone(null)}>Retour au catalogue</button>
  </section>);

  const tab = (m: "stock" | "rapide", icon: string, title: string, sub: string, color: string) => <button type="button" onClick={() => setMode(m)} style={{ textAlign: "left", cursor: "pointer", background: mode === m ? color : "#fff", color: mode === m ? "#fff" : "#0f172a", border: `2px solid ${color}`, borderRadius: 14, padding: "12px 14px", flex: "1 1 240px" }}>
    <div style={{ fontSize: 18, fontWeight: 800 }}>{icon} {title}</div><div style={{ fontSize: 14, marginTop: 4, opacity: 0.95, lineHeight: 1.4 }}>{sub}</div></button>;

  const maxDisc = Math.round(Math.max(0, ...packs.map(p => p.discount)) * 100);
  return shell(<>
    <section style={{ background: "linear-gradient(135deg,#0f172a 0%,#1e293b 60%,#7c2d12 140%)", color: "#fff", borderRadius: 18, padding: "22px 18px", marginBottom: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: "#fdba74", letterSpacing: 0.5 }}>NOTRE STRATÉGIE : LE MODÈLE GROSSISTE</div>
      <h2 style={{ margin: "6px 0 8px", fontSize: 24, lineHeight: 1.2 }}>Des voitures au prix grossiste. Un stock de pièces chez vous. Vous êtes indépendant.</h2>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "#e2e8f0" }}>Nous vous vendons les voitures à un prix très bas, et nous vous encourageons à garder des pièces en stock. Ainsi, chaque revendeur répare et dépanne ses clients lui-même, le jour même, et gagne aussi sur l’après-vente, sans attendre personne.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginTop: 14 }}>
        {[["💶", `Pièces jusqu’à −${maxDisc} %`], ["📦", "Livrées avec vos voitures, sans frais de port"], ["🔧", "Vos clients dépannés le jour même"]].map(([i, t]) => <div key={t} style={{ background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)", borderRadius: 12, padding: "10px 12px", fontSize: 14.5, fontWeight: 600 }}>{i} {t}</div>)}
      </div>
    </section>

    <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Deux façons de commander</h2>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
      {tab("stock", "📦", "Stock longue durée", `Livré avec vos voitures (${lead}), sans frais de port. Packs jusqu’à −${maxDisc} % ou pièces au choix à −${Math.round(stockDisc * 100)} %. Minimum ${eur(stockMin)}.`, "#0f172a")}
      {tab("rapide", "⚡", "Envoi rapide", `Depuis notre stock en France, pour un dépannage urgent. −${Math.round(disc * 100)} % seulement, frais d’envoi en plus.`, "#b45309")}
    </div>
    <p style={{ margin: "0 0 18px", fontSize: 14, color: "#475569" }}>{mode === "stock" ? "👍 Le bon réflexe : commandez vos pièces en même temps que vos voitures. C’est le moins cher, et vous ne manquez jamais de rien." : "L’envoi rapide dépanne, mais coûte plus cher. Pour le stock, revenez au mode « Stock longue durée »."}</p>

    {mode === "stock" ? <>
    <h2 style={{ fontSize: 20, margin: "0 0 4px" }}>Les packs</h2>
    <p style={{ margin: "0 0 10px", color: "#64748b", fontSize: 14 }}>Choisissez selon votre nombre de voitures. Le coût par voiture vous montre ce que le pack représente sur vos ventes.</p>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14, marginBottom: 18 }}>
      {packs.map(pk => { const n = pq[pk.key] || 0; const pieces = pk.items.reduce((a, i) => a + i.qty, 0); return <section key={pk.key} style={{ ...card, padding: 0, overflow: "hidden", borderColor: n ? pk.color : "#e5e7eb", boxShadow: n ? `0 0 0 2px ${pk.color}` : "0 1px 3px rgba(0,0,0,.06)" }}>
        <div style={{ background: pk.color, color: "#fff", padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div><div style={{ fontSize: 12, fontWeight: 700, opacity: 0.9, textTransform: "uppercase", letterSpacing: 0.5 }}>{pk.tagline}</div><h3 style={{ margin: 0, fontSize: 21 }}>{pk.name}</h3></div>
          <span style={{ background: "#fff", color: pk.color, borderRadius: 20, padding: "3px 10px", fontWeight: 800 }}>−{Math.round(pk.discount * 100)} %</span>
        </div>
        <div style={{ padding: 14 }}>
          <p style={{ margin: "0 0 10px", color: "#475569", fontSize: 14.5, lineHeight: 1.45 }}>{pk.when}{pk.note ? ` ${pk.note}` : ""}</p>
          <div style={{ display: "flex", gap: 6, overflow: "hidden", marginBottom: 8 }}>{pk.items.filter(i => i.image_url).slice(0, 5).map(i => <img key={i.sku} src={i.image_url!} alt="" loading="lazy" style={{ width: 54, height: 54, objectFit: "contain", background: "#f1f5f9", borderRadius: 8 }} />)}</div>
          <details style={{ margin: "0 0 10px" }}><summary style={{ cursor: "pointer", fontWeight: 600 }}>{pieces} pièces · {pk.items.length} références : voir le contenu</summary>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8, marginTop: 8 }}>{pk.items.map(i => <div key={i.sku} style={{ textAlign: "center", fontSize: 12, lineHeight: 1.25 }}>
            {i.image_url ? <img src={i.image_url} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", background: "#f1f5f9", borderRadius: 8 }} /> : <div style={{ width: "100%", aspectRatio: "1", background: "#f1f5f9", borderRadius: 8 }} />}
            <div>{i.qty > 1 ? <b>{i.qty} × </b> : null}{i.name}</div></div>)}</div></details>
          <div style={{ color: "#64748b", fontSize: 14 }}>Valeur au prix public : <s>{eur(pk.publicTtc)}</s></div>
          <div style={{ fontSize: 26, fontWeight: 800, color: "#0f172a" }}>{eur(pk.dealerTtc)} <span style={{ fontSize: 15, fontWeight: 600 }}>TTC</span></div>
          <div style={{ color: "#64748b", fontSize: 14 }}>{eur(pk.dealerHt)} HT · 📦 livré avec vos voitures</div>
          <div style={{ margin: "10px 0 12px", background: "#f1f5f9", borderRadius: 10, padding: "8px 10px", fontSize: 14.5 }}>🚗 Pour {pk.forCars} voitures : <b>{eur(Math.round(pk.dealerTtc / pk.forCars))} par voiture</b></div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button style={btn} onClick={() => setP(pk.key, n - 1)} disabled={!n}>−</button><b style={{ minWidth: 24, textAlign: "center" }}>{n}</b><button style={n ? btn : { ...primary, background: pk.color, borderColor: pk.color }} onClick={() => setP(pk.key, n + 1)}>{n ? "+" : "Ajouter au devis"}</button>
          </div>
        </div>
      </section>; })}
    </div>
    <h2 style={{ fontSize: 20, marginBottom: 4 }}>Ou composez votre stock pièce par pièce</h2>
    <p style={{ margin: "0 0 10px", color: "#64748b", fontSize: 14 }}>−{Math.round(stockDisc * 100)} % sur toutes les pièces, livrées avec vos voitures. Minimum {eur(stockMin)} TTC par commande (packs compris).</p>
    </> : <>
    <h2 style={{ fontSize: 20, marginBottom: 4 }}>Envoi rapide : pièces à l’unité</h2>
    <p style={{ margin: "0 0 10px", color: "#64748b", fontSize: 14 }}>−{Math.round(disc * 100)} % sur le prix public, envoyées depuis notre stock en France selon disponibilité. Frais d’envoi en plus, confirmés sur le devis.</p>
    </>}
    <input placeholder="Rechercher une pièce (rétroviseur, phare…)" value={filter} onChange={e => setFilter(e.target.value)} style={{ ...input, marginBottom: 10 }} />
    {byCat.map(([cat, ps]) => <section key={cat} style={{ marginBottom: 14 }}>
      <h3 style={{ fontSize: 17, margin: "10px 0 6px" }}>{cat}</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10 }}>
        {ps.map(p => { const n = qty[p.sku] || 0; return <div key={p.sku} style={{ ...card, padding: 10, borderColor: n ? ORANGE : "#e5e7eb", display: "flex", gap: 10 }}>
          {p.image_url ? <img src={p.image_url} alt="" loading="lazy" style={{ width: 70, height: 70, objectFit: "contain", borderRadius: 8, background: "#f1f5f9", flexShrink: 0 }} /> : <div style={{ width: 70, height: 70, background: "#f1f5f9", borderRadius: 8, flexShrink: 0 }} />}
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong style={{ fontSize: 14 }}>{p.name}</strong>
            <div style={{ fontSize: 13, color: "#64748b" }}>Public <s>{eur(p.sale_price)}</s> · <b style={{ color: "#0f172a" }}>{eur(unit(p))} TTC</b></div>
            <div style={{ display: "flex", gap: 4, alignItems: "center", marginTop: 6 }}>
              <button style={{ ...btn, padding: "4px 10px" }} onClick={() => setQ(p.sku, n - 1)} disabled={!n}>−</button><b style={{ minWidth: 22, textAlign: "center" }}>{n}</b><button style={{ ...btn, padding: "4px 10px" }} onClick={() => setQ(p.sku, n + 1)}>+</button>
            </div>
          </div>
        </div>; })}
      </div>
    </section>)}

    <form id="commande" onSubmit={submit} style={{ ...card, display: "grid", gap: 10, marginTop: 18 }}>
      <h2 style={{ margin: 0, fontSize: 20 }}>Votre devis</h2>
      {packLines.map(p => <div key={p.key}>{pq[p.key]} × {p.name} : {eur(p.dealerTtc * pq[p.key])}</div>)}
      {partLines.map(p => <div key={p.sku}>{qty[p.sku]} × {p.name} : {eur(unit(p) * qty[p.sku])}</div>)}
      <div style={{ fontSize: 14, color: "#475569" }}>Mode : <b>{mode === "stock" ? "📦 Stock longue durée (livré avec vos voitures)" : "⚡ Envoi rapide (frais d’envoi en plus)"}</b></div>
      {count ? <b>Total : {eur(total)} TTC ({eur(total / 1.2)} HT)</b> : <span style={{ color: "#64748b" }}>Ajoutez un pack ou des pièces ci-dessus.</span>}
      {mode === "stock" && count && total < stockMin ? <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 10, padding: "8px 10px", fontSize: 14 }}>Encore <b>{eur(stockMin - total)}</b> pour atteindre le minimum de {eur(stockMin)}.<div style={{ height: 6, background: "#fde68a", borderRadius: 3, marginTop: 6 }}><div style={{ width: `${Math.min(100, total / stockMin * 100)}%`, height: 6, background: ORANGE, borderRadius: 3 }} /></div></div> : null}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
        <input required placeholder="Nom de l’entreprise / du garage *" value={f.garage} onChange={e => setF({ ...f, garage: e.target.value })} style={input} />
        <input required inputMode="numeric" placeholder="N° SIRET (14 chiffres) *" value={f.siret} onChange={e => setF({ ...f, siret: e.target.value })} style={input} />
        <input required placeholder="Adresse de l’entreprise *" value={f.adresse} onChange={e => setF({ ...f, adresse: e.target.value })} style={input} />
        <input required inputMode="numeric" placeholder="Code postal *" value={f.cp} onChange={e => setF({ ...f, cp: e.target.value })} style={input} />
        <input required placeholder="Ville *" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} style={input} />
        <input required placeholder="Votre nom et prénom *" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} style={input} />
        <input required type="tel" placeholder="Téléphone *" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} style={input} />
        <input required type="email" placeholder="E-mail (pour recevoir le devis) *" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} style={input} />
      </div>
      <textarea placeholder="Message (facultatif)" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} style={{ ...input, minHeight: 70 }} />
      <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>Rien n’est débité maintenant. Vous recevez un devis MK HOLDING (NeoDrive) au nom de votre entreprise.</p>
      {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
      <button style={primary} disabled={busy}>{busy ? "Préparation du devis…" : "Recevoir mon devis"}</button>
    </form>

    {count ? <a href="#commande" style={{ position: "fixed", left: 16, right: 16, bottom: 16, maxWidth: 520, margin: "0 auto", background: "#0f172a", color: "#fff", borderRadius: 14, padding: "12px 16px", textDecoration: "none", display: "flex", justifyContent: "space-between", boxShadow: "0 6px 20px rgba(0,0,0,.25)" }}>
      <span>{count} article{count > 1 ? "s" : ""} · <b>{eur(total)} TTC</b></span><span style={{ color: ORANGE, fontWeight: 700 }}>Mon devis ↓</span></a> : null}
  </>);
}
