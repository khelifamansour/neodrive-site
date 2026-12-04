"use client";
import { useEffect, useMemo, useState } from "react";

type Part = { sku: string; name: string; category: string | null; image_url: string | null; sale_price: number };
type Pack = { key: string; name: string; when: string; note: string | null; discount: number; items: { sku: string; qty: number; name: string; image_url: string | null; public_ttc: number }[]; publicTtc: number; dealerTtc: number; dealerHt: number };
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
  const [filter, setFilter] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState<null | { id: number; number: string; total_ttc: number; pdf: string | null }>(null);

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
    <p>Nous vous confirmons le délai par téléphone : rapide pour les pièces en stock en France, {lead} pour un réassort usine. Le devis vous a aussi été envoyé par e-mail.</p>
    <button style={btn} onClick={() => setDone(null)}>Retour au catalogue</button>
  </section>);

  return shell(<>
    <section style={{ ...card, display: "grid", gap: 8, marginBottom: 14, borderLeft: `5px solid ${ORANGE}` }}>
      <strong style={{ fontSize: 18 }}>Comment ça marche : 3 étapes simples</strong>
      <div style={{ fontSize: 15, lineHeight: 1.55 }}>
        <b>1. Vous démarrez (les 3 premiers mois, 1 à 3 voitures).</b> Besoin d’une pièce ? Vous la commandez à l’unité, <b>expédiée rapidement depuis notre stock en France</b>, avec {Math.round(disc * 100)} % de remise. Pour être tranquille dès le départ, le <b>Pack Nouveau</b> vous donne les pièces qui cassent le plus, à presque moitié prix.<br />
        <b>2. Vous passez aux lots (9 à 13 voitures, vers 3 mois).</b> Vous prenez <b>une seule fois</b> le <b>Pack Médium</b> : c’est votre stock de départ (pare-brise, rétroviseurs, freinage, électronique, chargeurs…), à moitié prix. Vous dépannez vos clients le jour même.<br />
        <b>Gros volume (au-delà de 30 voitures) :</b> le <b>Pack Complet</b> contient toutes les pièces du catalogue, moteur de traction et batteries compris, à −55 %.<br />
        <b>3. Ensuite, vous réassortez à l’avance.</b> Les pièces de réassort viennent directement de l’usine, au meilleur prix, avec un délai de {lead.replace("environ ", "")}. Comme vous avez votre stock, ce délai ne bloque jamais vos clients : il suffit de recommander ce que vous avez utilisé.
      </div>
      <div><button style={btn} onClick={() => window.print()}>Imprimer / enregistrer en PDF</button></div>
    </section>

    <h2 style={{ fontSize: 20 }}>Les packs</h2>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12, marginBottom: 18 }}>
      {packs.map(pk => { const n = pq[pk.key] || 0; return <section key={pk.key} style={{ ...card, borderColor: n ? ORANGE : "#e5e7eb" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}><h3 style={{ margin: 0 }}>{pk.name}</h3><span style={{ background: ORANGE, color: "#fff", borderRadius: 20, padding: "2px 10px", fontWeight: 700 }}>−{Math.round(pk.discount * 100)} %</span></div>
        <p style={{ margin: "4px 0 8px", color: "#64748b" }}>{pk.when}{pk.note ? ` ${pk.note}` : ""}</p>
        <details open={pk.key === "decouverte"} style={{ margin: "0 0 8px" }}><summary style={{ cursor: "pointer", fontWeight: 600 }}>{pk.items.reduce((a, i) => a + i.qty, 0)} pièces · {pk.items.length} références : voir le contenu</summary>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8, marginTop: 8 }}>{pk.items.map(i => <div key={i.sku} style={{ textAlign: "center", fontSize: 12, lineHeight: 1.25 }}>
          {i.image_url ? <img src={i.image_url} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", background: "#f1f5f9", borderRadius: 8 }} /> : <div style={{ width: "100%", aspectRatio: "1", background: "#f1f5f9", borderRadius: 8 }} />}
          <div>{i.qty > 1 ? <b>{i.qty} × </b> : null}{i.name}</div></div>)}</div></details>
        <p style={{ margin: "0 0 8px" }}>Valeur au prix public : <s>{eur(pk.publicTtc)}</s><br /><b style={{ fontSize: 20 }}>{eur(pk.dealerTtc)} TTC</b> <span style={{ color: "#64748b" }}>({eur(pk.dealerHt)} HT)</span></p>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button style={btn} onClick={() => setP(pk.key, n - 1)} disabled={!n}>−</button><b style={{ minWidth: 24, textAlign: "center" }}>{n}</b><button style={n ? btn : primary} onClick={() => setP(pk.key, n + 1)}>{n ? "+" : "Ajouter ce pack"}</button>
        </div>
      </section>; })}
    </div>

    <h2 style={{ fontSize: 20 }}>Pièces à l’unité</h2>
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
      <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>Rien n’est débité maintenant : nous vous appelons pour confirmer la commande, le règlement et le délai (rapide pour les pièces en stock en France).</p>
      {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
      <button style={primary} disabled={busy}>{busy ? "Préparation du devis…" : "Recevoir mon devis"}</button>
    </form>

    {count ? <a href="#commande" style={{ position: "fixed", left: 16, right: 16, bottom: 16, maxWidth: 520, margin: "0 auto", background: "#0f172a", color: "#fff", borderRadius: 14, padding: "12px 16px", textDecoration: "none", display: "flex", justifyContent: "space-between", boxShadow: "0 6px 20px rgba(0,0,0,.25)" }}>
      <span>{count} article{count > 1 ? "s" : ""} · <b>{eur(total)} TTC</b></span><span style={{ color: ORANGE, fontWeight: 700 }}>Mon devis ↓</span></a> : null}
  </>);
}
