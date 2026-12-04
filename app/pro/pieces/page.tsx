"use client";
import { useEffect, useMemo, useState } from "react";

type Part = { sku: string; name: string; category: string | null; image_url: string | null; sale_price: number };
type Pack = { key: string; name: string; tagline: string; color: string; when: string; note: string | null; discount: number; items: { sku: string; qty: number; name: string; image_url: string | null; public_ttc: number }[]; publicTtc: number; dealerTtc: number; dealerHt: number };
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
  const [filter, setFilter] = useState(""); const [lot, setLot] = useState(10); const [parc, setParc] = useState(0); const [busy, setBusy] = useState(false); const [done, setDone] = useState<null | { id: number; number: string; total_ttc: number; pdf: string | null }>(null);

  const load = async (c: string) => {
    setErr("");
    const r = await fetch("/api/pro/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "catalogue", code: c }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (!j.ok) { if (c) setErr(j.error || "Code incorrect"); return; }
    setParts(j.parts); setPacks(j.packs); setDisc(j.unit_discount); setLead(j.lead_time); setOk(true); setCode(c);
    try { sessionStorage.setItem(CODE_KEY, c); } catch { /* ignore */ }
  };
  useEffect(() => {
    let c = ""; try { c = sessionStorage.getItem(CODE_KEY) || new URLSearchParams(location.search).get("code") || ""; const s = localStorage.getItem(FORM_KEY); if (s) setF(x => ({ ...x, ...JSON.parse(s), note: "" })); } catch { /* ignore */ }
    if (c) load(c);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unit = (p: Part) => Math.round(p.sale_price * (1 - disc) * 100) / 100;
  const byCat = useMemo(() => { const m = new Map<string, Part[]>(); for (const p of parts) { if (filter && !`${p.name} ${p.sku}`.toLowerCase().includes(filter.toLowerCase())) continue; const c = p.category || "Autres"; m.set(c, [...(m.get(c) || []), p]); } return [...m.entries()]; }, [parts, filter]);
  const partLines = parts.filter(p => (qty[p.sku] || 0) > 0); const packLines = packs.filter(p => (pq[p.key] || 0) > 0);
  const total = partLines.reduce((a, p) => a + unit(p) * qty[p.sku], 0) + packLines.reduce((a, p) => a + p.dealerTtc * pq[p.key], 0);
  const count = partLines.reduce((a, p) => a + qty[p.sku], 0) + packLines.reduce((a, p) => a + pq[p.key], 0);
  const setQ = (sku: string, n: number) => setQty(q => { const x = { ...q }; if (n > 0) x[sku] = Math.min(999, n); else delete x[sku]; return x; });
  const setP = (k: string, n: number) => setPq(q => { const x = { ...q }; if (n > 0) x[k] = Math.min(99, n); else delete x[k]; return x; });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!count) return setErr("Ajoutez un pack ou des pièces."); setBusy(true); setErr("");
    try { localStorage.setItem(FORM_KEY, JSON.stringify({ ...f, note: "" })); } catch { /* ignore */ }
    const r = await fetch("/api/pro/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "order", code, qty, packs: pq, ...f }) });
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

  return shell(<>
    <section style={{ background: "linear-gradient(135deg,#0f172a 0%,#1e293b 60%,#7c2d12 140%)", color: "#fff", borderRadius: 18, padding: "22px 18px", marginBottom: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: "#fdba74", letterSpacing: 0.5 }}>LE PROGRAMME PIÈCES NEODRIVE</div>
      <h2 style={{ margin: "6px 0 8px", fontSize: 24, lineHeight: 1.2 }}>Votre stock de pièces grandit avec vos ventes.</h2>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#e2e8f0" }}>Vous avez toujours la bonne pièce sous la main : vous dépannez vos clients le jour même, sans attendre et sans frais de port.</p>
      <div style={{ marginTop: 14, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)", borderRadius: 12, padding: "10px 12px", fontSize: 15 }}>
        📦 <b>Les packs voyagent avec vos voitures</b>, dans le même transport : zéro frais de port, rien à gérer. Commandez votre pack en même temps que votre lot.
      </div>
    </section>

    <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Votre parcours en 3 étapes</h2>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 18 }}>
      {[
        { n: 1, c: "#0ea5e9", t: "Vous démarrez", s: "1 à 3 voitures, les 3 premiers mois", d: "Le Pack Nouveau vous donne les pièces qui cassent le plus. Une pièce en plus ? Commandez-la à l’unité depuis notre stock en France." },
        { n: 2, c: ORANGE, t: "Vous passez aux lots", s: "Lots de 9 à 13 voitures", d: "1 Pack Médium par tranche de 10 voitures, livré avec le lot. Plus votre parc grandit, plus votre stock grandit." },
        { n: 3, c: "#7c3aed", t: "Vous êtes autonome", s: "Au-delà de 30 voitures", d: "Le Pack Complet : toutes les pièces du catalogue, moteur et batteries compris. Vous réparez tout sur place." },
      ].map(x => <div key={x.n} style={{ ...card, borderTop: `5px solid ${x.c}` }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}><span style={{ width: 34, height: 34, borderRadius: 17, background: x.c, color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, flexShrink: 0 }}>{x.n}</span><div><b style={{ fontSize: 16 }}>{x.t}</b><div style={{ fontSize: 13, color: "#64748b" }}>{x.s}</div></div></div>
        <p style={{ margin: "10px 0 0", fontSize: 14.5, lineHeight: 1.5 }}>{x.d}</p>
      </div>)}
    </div>

    {(() => { const med = packs.find(p => p.key === "distributeur"), nouv = packs.find(p => p.key === "decouverte"), comp = packs.find(p => p.key === "volume"); if (!med || !nouv || !comp) return null;
      const nMed = lot >= 4 ? Math.ceil(lot / 10) : 0; const total = parc + lot; const withComp = total > 30 && parc <= 30; const withNouv = lot > 0 && lot < 4 && parc === 0;
      const rec: { pk: Pack; n: number }[] = [...(withNouv ? [{ pk: nouv, n: 1 }] : []), ...(nMed ? [{ pk: med, n: nMed }] : []), ...(withComp ? [{ pk: comp, n: 1 }] : [])];
      const sum = rec.reduce((a, r) => a + r.pk.dealerTtc * r.n, 0);
      return <section style={{ ...card, marginBottom: 18, background: "#fff7ed", borderColor: "#fed7aa" }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>🧮 Quel pack pour votre commande ?</h2>
        <p style={{ margin: "0 0 10px", color: "#64748b", fontSize: 14 }}>Indiquez le nombre de voitures que vous commandez et celles que vous avez déjà vendues.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
          <label style={{ fontSize: 14 }}>Voitures commandées<br /><input type="number" min={1} max={200} value={lot} onChange={e => setLot(Math.max(0, Number(e.target.value) || 0))} style={{ ...input, width: 130 }} /></label>
          <label style={{ fontSize: 14 }}>Déjà vendues avant<br /><input type="number" min={0} max={2000} value={parc} onChange={e => setParc(Math.max(0, Number(e.target.value) || 0))} style={{ ...input, width: 130 }} /></label>
        </div>
        {rec.length ? <>
          {rec.map(r => <div key={r.pk.key} style={{ fontSize: 16, margin: "4px 0" }}>✅ <b>{r.n} × {r.pk.name}</b> : {eur(r.pk.dealerTtc * r.n)} TTC</div>)}
          <div style={{ fontSize: 15, margin: "6px 0 10px" }}>Soit environ <b>{eur(Math.round(sum / Math.max(1, lot)))} TTC de pièces par voiture</b>, livrées avec vos voitures.</div>
          <button style={primary} onClick={() => { setPq(q => { const x = { ...q }; rec.forEach(r => { x[r.pk.key] = r.n; }); return x; }); document.getElementById("commande")?.scrollIntoView({ behavior: "smooth" }); }}>Mettre ces packs dans mon devis</button>
        </> : <div>Indiquez un nombre de voitures.</div>}
      </section>; })()}

    <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Les packs</h2>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginBottom: 18 }}>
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
          <div style={{ color: "#64748b", fontSize: 14, marginBottom: 12 }}>{eur(pk.dealerHt)} HT · 📦 livré avec vos voitures</div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button style={btn} onClick={() => setP(pk.key, n - 1)} disabled={!n}>−</button><b style={{ minWidth: 24, textAlign: "center" }}>{n}</b><button style={n ? btn : { ...primary, background: pk.color, borderColor: pk.color }} onClick={() => setP(pk.key, n + 1)}>{n ? "+" : "Ajouter au devis"}</button>
          </div>
        </div>
      </section>; })}
    </div>

    <h2 style={{ fontSize: 20, marginBottom: 4 }}>Pièces à l’unité</h2>
    <p style={{ margin: "0 0 10px", color: "#64748b", fontSize: 14 }}>Pour un dépannage ponctuel : {Math.round(disc * 100)} % de remise, envoi séparé depuis notre stock en France selon disponibilité (frais d’envoi en plus). Pour être tranquille, préférez les packs, livrés avec vos voitures.</p>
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
      {count ? <b>Total : {eur(total)} TTC ({eur(total / 1.2)} HT)</b> : <span style={{ color: "#64748b" }}>Ajoutez un pack ou des pièces ci-dessus.</span>}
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
      <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>Rien n’est débité maintenant. Vous recevez un devis MK HOLDING (NeoDrive) au nom de votre entreprise. Les packs sont expédiés avec vos voitures.</p>
      {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
      <button style={primary} disabled={busy}>{busy ? "Préparation du devis…" : "Recevoir mon devis"}</button>
    </form>

    {count ? <a href="#commande" style={{ position: "fixed", left: 16, right: 16, bottom: 16, maxWidth: 520, margin: "0 auto", background: "#0f172a", color: "#fff", borderRadius: 14, padding: "12px 16px", textDecoration: "none", display: "flex", justifyContent: "space-between", boxShadow: "0 6px 20px rgba(0,0,0,.25)" }}>
      <span>{count} article{count > 1 ? "s" : ""} · <b>{eur(total)} TTC</b></span><span style={{ color: ORANGE, fontWeight: 700 }}>Mon devis ↓</span></a> : null}
  </>);
}
