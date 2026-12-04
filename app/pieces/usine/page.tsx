"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EUR_PER_USD, PACKS, expandPack, PARTS_LEAD_TIME, landedEur, packTotals, publicHt, round2, suggestQty, factoryCsv, type FactoryOrder, type FactoryPart } from "../../../lib/parts-factory";

const PC_KEY = "nd_pc";
type DealerReq = { id: number; created_at: string; contact_name: string; garage: string; phone: string; email: string | null; city: string | null; total_ttc: number; status: string; note: string | null; lines: { sku: string; name: string; qty: number }[]; packs: { key: string; name: string; qty: number }[] };
const DRAFT_KEY = "nd_factory_draft";
const usd = (n: number | null | undefined) => (n == null ? "—" : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const eur = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} €`);
const card: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 14, padding: 14 };
const btn: React.CSSProperties = { border: "1px solid #cbd5e1", background: "#fff", borderRadius: 10, padding: "8px 12px", cursor: "pointer", fontWeight: 600 };
const primary: React.CSSProperties = { ...btn, background: "#e8592a", borderColor: "#e8592a", color: "#fff" };

export default function UsinePage() {
  const [pc, setPc] = useState(""); const [authed, setAuthed] = useState(false); const [msg, setMsg] = useState("");
  const [parts, setParts] = useState<FactoryPart[]>([]); const [orders, setOrders] = useState<FactoryOrder[]>([]); const [dealer, setDealer] = useState<DealerReq[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({}); const [vehicles, setVehicles] = useState(100); const [rate, setRate] = useState(10);
  const [note, setNote] = useState(""); const [editId, setEditId] = useState(0); const [to, setTo] = useState(""); const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"commande" | "packs" | "historique" | "revendeurs">("commande"); const [filter, setFilter] = useState("");

  const call = useCallback(async (body: Record<string, unknown>, code?: string) => {
    const r = await fetch("/api/pieces/usine", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ passcode: code ?? pc, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (!j.ok) throw new Error(j.error || "Erreur"); return j;
  }, [pc]);
  const load = useCallback(async (code: string) => {
    try {
      const j = await call({ action: "list" }, code);
      setParts(j.parts.map((p: FactoryPart) => ({ ...p, sale_price: p.sale_price == null ? null : Number(p.sale_price), purchase_usd: p.purchase_usd == null ? null : Number(p.purchase_usd) })));
      setOrders(j.orders); setDealer(j.dealer || []); setTo(t => t || j.factory_email); setAuthed(true); setPc(code);
      try { if (code) sessionStorage.setItem(PC_KEY, code); } catch { /* ignore */ }
    } catch (e) { const m = (e as Error).message; setMsg(m === "Accès refusé" ? (code ? "Code incorrect" : "") : m); }
  }, [call]);
  useEffect(() => {
    let code = ""; try { code = sessionStorage.getItem(PC_KEY) || ""; const d = localStorage.getItem(DRAFT_KEY); if (d) setQty(JSON.parse(d)); } catch { /* ignore */ }
    load(code);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(qty)); } catch { /* ignore */ } }, [qty]);

  const byCat = useMemo(() => {
    const m = new Map<string, FactoryPart[]>();
    for (const p of parts) { if (filter && !`${p.name} ${p.name_en} ${p.factory_ref} ${p.sku}`.toLowerCase().includes(filter.toLowerCase())) continue; const c = p.category || "Autres"; m.set(c, [...(m.get(c) || []), p]); }
    return [...m.entries()];
  }, [parts, filter]);
  const partMap = useMemo(() => new Map(parts.map(p => [p.sku, p])), [parts]);
  const lines = parts.filter(p => (qty[p.sku] || 0) > 0);
  const totalUsd = round2(lines.reduce((a, p) => a + (p.purchase_usd ?? 0) * qty[p.sku], 0));
  const missingPrice = lines.filter(p => p.purchase_usd == null).length;
  const setQ = (sku: string, n: number) => setQty(q => { const x = { ...q }; if (n > 0) x[sku] = n; else delete x[sku]; return x; });

  const suggest = () => { const q: Record<string, number> = {}; for (const p of parts) { const n = suggestQty(p, vehicles, rate); if (n > 0) q[p.sku] = n; } setQty(q); setMsg(`Suggestion : ${rate} % de pièces de rechange pour ${vehicles} voitures. Ajustez ensuite pièce par pièce.`); };
  const addPack = (key: string, times: number) => { const pk = PACKS.find(p => p.key === key); if (!pk) return; setQty(q => { const x = { ...q }; for (const i of expandPack(pk, parts.filter(p => p.sale_price != null).map(p => p.sku))) x[i.sku] = (x[i.sku] || 0) + i.qty * times; return x; }); setTab("commande"); setMsg(`${times} × ${pk.name} ajouté(s) à la commande.`); };
  const download = (o: Pick<FactoryOrder, "id" | "lines" | "total_usd" | "created_at">) => {
    const blob = new Blob([factoryCsv(o)], { type: "text/csv;charset=utf-8" }); const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `NeoDrive-PO-${o.id || "brouillon"}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  const draftOrder = () => ({ id: 0, created_at: new Date().toISOString(), total_usd: totalUsd, lines: lines.map(p => ({ sku: p.sku, qty: qty[p.sku], ref: p.factory_ref, name: p.name, name_en: p.name_en, name_zh: p.name_zh, unit_usd: p.purchase_usd, image_url: p.image_url })) });
  const submit = async (send: boolean) => {
    if (!lines.length) return setMsg("Ajoutez au moins une pièce.");
    if (send && !confirm(`Envoyer la commande (${lines.length} références, ${usd(totalUsd)}) à ${to} ? Vous serez en copie.`)) return;
    setBusy(true); setMsg("");
    try {
      const j = await call({ action: send ? "send" : "save", qty, vehicles, note, to, id: editId || undefined });
      setMsg(send ? `✅ Commande PO-${j.id} envoyée à ${j.sent_to} (vous êtes en copie).` : `Commande PO-${j.id} enregistrée (non envoyée).`);
      setEditId(j.id); if (send) { setQty({}); setNote(""); setEditId(0); }
      await load(pc);
    } catch (e) { setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(false); }
  };
  const setPrice = async (sku: string, v: string) => {
    try { await call({ action: "set_price", sku, usd: v }); setParts(ps => ps.map(p => p.sku === sku ? { ...p, purchase_usd: v === "" ? null : Number(v) } : p)); } catch (e) { setMsg(`❌ ${(e as Error).message}`); }
  };

  if (!authed) return <main style={{ maxWidth: 420, margin: "60px auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
    <h1>Pièces : commande usine</h1>
    <form onSubmit={e => { e.preventDefault(); load(pc); }} style={{ display: "grid", gap: 10 }}>
      <label>Code d’accès<input type="password" value={pc} onChange={e => setPc(e.target.value)} autoFocus style={{ width: "100%", padding: 10, fontSize: 16 }} /></label>
      <button style={primary}>Entrer</button>{msg ? <p style={{ color: "#b91c1c" }}>{msg}</p> : null}
    </form></main>;

  return <main style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 16px 140px", fontFamily: "system-ui, sans-serif", color: "#1e293b", background: "#f8fafc", minHeight: "100vh" }}>
    <h1 style={{ margin: "4px 0 2px" }}>Pièces détachées : commande usine</h1>
    <p style={{ color: "#64748b", margin: "0 0 12px" }}>Prix d’achat usine en dollars (confidentiel). Coût rendu France estimé = prix usine × {EUR_PER_USD} € × 1,6 (fret, douane). Délai à annoncer pour les pièces : {PARTS_LEAD_TIME}.</p>
    <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
      {(["commande", "packs", "historique", "revendeurs"] as const).map(t => <button key={t} onClick={() => setTab(t)} style={tab === t ? primary : btn}>{t === "commande" ? "Commande usine" : t === "packs" ? "Packs revendeurs" : t === "historique" ? `Historique (${orders.length})` : `Commandes revendeurs (${dealer.filter(d => d.status === "nouvelle").length} nouvelles)`}</button>)}<a href="/pro/pieces" target="_blank" style={{ ...btn, textDecoration: "none", color: "inherit" }}>Voir l’espace revendeurs ↗</a>
    </div>
    {msg ? <p style={{ ...card, background: "#fff7ed" }}>{msg}</p> : null}

    {tab === "commande" ? <>
      <section style={{ ...card, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginBottom: 12 }}>
        <label>Voitures commandées<br /><input type="number" min={1} value={vehicles} onChange={e => setVehicles(Number(e.target.value) || 0)} style={{ width: 90, padding: 8 }} /></label>
        <label>% de pièces de rechange<br /><input type="number" min={1} max={100} value={rate} onChange={e => setRate(Number(e.target.value) || 0)} style={{ width: 90, padding: 8 }} /></label>
        <button style={btn} onClick={suggest}>Préremplir la suggestion</button>
        <button style={btn} onClick={() => { setQty({}); setEditId(0); setNote(""); setMsg("Commande vidée."); }}>Tout vider</button>
        <input placeholder="Rechercher une pièce…" value={filter} onChange={e => setFilter(e.target.value)} style={{ padding: 8, flex: "1 1 180px" }} />
      </section>
      {byCat.map(([cat, ps]) => <section key={cat} style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 17, margin: "10px 0 6px" }}>{cat}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 10 }}>
          {ps.map(p => { const n = qty[p.sku] || 0; const cost = landedEur(p.purchase_usd); const ht = publicHt(p.sale_price);
            return <div key={p.sku} style={{ ...card, padding: 10, borderColor: n ? "#e8592a" : "#e5e7eb" }}>
              <div style={{ display: "flex", gap: 10 }}>
                {p.image_url ? <img src={p.image_url} alt="" style={{ width: 72, height: 72, objectFit: "contain", borderRadius: 8, background: "#f1f5f9" }} /> : <div style={{ width: 72, height: 72, background: "#f1f5f9", borderRadius: 8 }} />}
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: 14 }}>{p.name}</strong>
                  <div style={{ fontSize: 12, color: "#64748b" }}>{p.name_en || ""} {p.name_zh ? `· ${p.name_zh}` : ""}</div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>{p.factory_ref || p.sku}{p.qty_per_vehicle ? ` · ${p.qty_per_vehicle}/voiture` : ""}</div>
                </div>
              </div>
              <div style={{ fontSize: 12, marginTop: 6, display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                <span>Usine : {p.purchase_usd != null ? usd(p.purchase_usd) : <input placeholder="prix $" defaultValue="" onBlur={e => e.target.value && setPrice(p.sku, e.target.value)} style={{ width: 70 }} />}</span>
                <span>Public : {eur(p.sale_price)}</span>
                <span title="Marge HT sur prix public">Marge : {cost != null && ht != null ? eur(ht - cost) : "—"}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
                <button style={btn} onClick={() => setQ(p.sku, n - 1)} disabled={!n}>−</button>
                <input type="number" min={0} value={n} onChange={e => setQ(p.sku, Number(e.target.value) || 0)} style={{ width: 64, padding: 6, textAlign: "center" }} />
                <button style={btn} onClick={() => setQ(p.sku, n + 1)}>+</button>
                {n && p.purchase_usd != null ? <span style={{ marginLeft: "auto", fontSize: 13 }}>{usd(p.purchase_usd * n)}</span> : null}
              </div>
            </div>; })}
        </div>
      </section>)}
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, background: "#0f172a", color: "#fff", padding: "10px 16px", boxShadow: "0 -4px 16px rgba(0,0,0,.2)" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <strong>{editId ? `PO-${editId} · ` : ""}{lines.length} références · {lines.reduce((a, p) => a + qty[p.sku], 0)} pièces · {usd(totalUsd)}</strong>
          {missingPrice ? <span style={{ color: "#fdba74", fontSize: 13 }}>{missingPrice} sans prix usine</span> : null}
          <input placeholder="Note pour l’usine (facultatif)" value={note} onChange={e => setNote(e.target.value)} style={{ flex: "1 1 200px", padding: 8 }} />
          <input value={to} onChange={e => setTo(e.target.value)} style={{ width: 200, padding: 8 }} title="E-mail de l’usine" />
          <button style={btn} onClick={() => download(draftOrder())} disabled={!lines.length}>Télécharger</button>
          <button style={btn} onClick={() => submit(false)} disabled={busy || !lines.length}>Enregistrer</button>
          <button style={primary} onClick={() => submit(true)} disabled={busy || !lines.length}>{busy ? "Envoi…" : "Envoyer à l’usine"}</button>
        </div>
      </div>
    </> : null}

    {tab === "packs" ? <div style={{ display: "grid", gap: 12 }}>
      <p style={{ ...card, margin: 0 }}><b>Parcours revendeur.</b> 1) 1 à 3 voitures les 3 premiers mois : pièces à l’unité depuis le stock France (−10 %), Pack Découverte conseillé (−45 %). 2) Dès les lots de 9 à 13 voitures : Pack Distributeur obligatoire une seule fois, c’est son stock de départ (−50 %). 3) Ensuite réassort anticipé direct usine (3 à 4 mois). Marges calculées avec des prix usine estimés pour rétroviseurs et chargeurs tant que Kevin ne les a pas donnés.</p>
      {PACKS.map(pk => { const t = packTotals(pk, partMap); return <section key={pk.key} style={card}>
        <h2 style={{ margin: "0 0 4px" }}>{pk.name} <small style={{ color: "#e8592a" }}>– {Math.round(pk.discount * 100)} %</small></h2>
        <p style={{ margin: "0 0 8px", color: "#64748b" }}>{pk.when}{pk.note ? ` · ${pk.note}` : ""}</p>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}><thead><tr style={{ textAlign: "left", color: "#64748b" }}><th>Pièce</th><th>Qté</th><th>Prix public</th><th>Prix revendeur</th><th>Coût rendu</th></tr></thead>
          <tbody>{t.lines.map(l => <tr key={l.sku} style={{ borderTop: "1px solid #eef2f7" }}><td>{l.part?.name || l.sku}</td><td>{l.qty}</td><td>{eur(l.public_ttc * l.qty)}</td><td>{eur(l.dealer_ttc * l.qty)}</td><td>{l.landed == null ? "—" : eur(l.landed * l.qty)}</td></tr>)}</tbody></table>
        <p style={{ margin: "8px 0" }}>Prix public : <s>{eur(t.publicTtc)}</s> · <b>Prix du pack : {eur(t.dealerTtc)} TTC ({eur(t.dealerHt)} HT)</b> · économie {eur(t.saving)} · votre marge HT ≈ <b>{eur(t.marginHt)}</b>{t.costKnown ? "" : " (certaines pièces sans prix usine)"}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{[1, 2, 3, 5, 10].map(n => <button key={n} style={btn} onClick={() => addPack(pk.key, n)}>Ajouter {n} × à la commande usine</button>)}</div>
      </section>; })}
    </div> : null}

    {tab === "revendeurs" ? <div style={{ display: "grid", gap: 10 }}>
      {dealer.length ? dealer.map(d => <section key={d.id} style={card}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <strong>N°{d.id} · {d.garage}</strong><span>{d.contact_name} · <a href={`tel:${d.phone}`}>{d.phone}</a>{d.email ? ` · ${d.email}` : ""}{d.city ? ` · ${d.city}` : ""}</span>
          <span>{new Date(d.created_at).toLocaleDateString("fr-FR")}</span><b>{eur(Number(d.total_ttc))} TTC</b>
          <select style={{ marginLeft: "auto" }} value={d.status} onChange={async e => { try { await call({ action: "dealer_status", id: d.id, status: e.target.value }); await load(pc); } catch (er) { setMsg(`❌ ${(er as Error).message}`); } }}>
            {["nouvelle", "confirmée", "payée", "commandée usine", "livrée", "annulée"].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <ul style={{ margin: "6px 0 0", fontSize: 14 }}>{d.packs.map(l => <li key={l.key}><b>{l.qty} × {l.name}</b></li>)}{d.lines.map(l => <li key={l.sku}>{l.qty} × {l.name}</li>)}</ul>
        {d.note ? <p style={{ margin: "6px 0 0", color: "#64748b" }}>{d.note}</p> : null}
      </section>) : <p style={card}>Aucune commande revendeur. Lien à envoyer : www.easydrive-auto.fr/pro/pieces (code : piece).</p>}
    </div> : null}

    {tab === "historique" ? <div style={{ display: "grid", gap: 10 }}>
      {orders.length ? orders.map(o => <section key={o.id} style={card}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <strong>PO-{o.id}</strong><span>{new Date(o.created_at).toLocaleDateString("fr-FR")}</span><span>{o.lines.length} réf. · {o.lines.reduce((a, l) => a + l.qty, 0)} pièces · {usd(o.total_usd == null ? null : Number(o.total_usd))}</span>
          {o.vehicles ? <span>pour {o.vehicles} voitures</span> : null}
          <span style={{ fontWeight: 700, color: o.sent_at ? "#15803d" : "#b45309" }}>{o.status}{o.sent_at ? ` le ${new Date(o.sent_at).toLocaleDateString("fr-FR")} à ${o.sent_to}` : ""}</span>
          <button style={{ ...btn, marginLeft: "auto" }} onClick={() => download(o)}>Télécharger</button>
          <button style={btn} onClick={() => { const q: Record<string, number> = {}; o.lines.forEach(l => { q[l.sku] = l.qty; }); setQty(q); setNote(o.note || ""); if (o.vehicles) setVehicles(o.vehicles); setEditId(o.sent_at ? 0 : o.id); setTab("commande"); setMsg(o.sent_at ? `PO-${o.id} rechargée : elle sera enregistrée comme nouvelle commande.` : `Brouillon PO-${o.id} ouvert : vérifiez puis « Envoyer à l’usine ».`); }}>{o.sent_at ? "Reprendre" : "Ouvrir le brouillon"}</button>
          <select value={o.status} onChange={async e => { try { await call({ action: "status", id: o.id, status: e.target.value }); await load(pc); } catch (er) { setMsg(`❌ ${(er as Error).message}`); } }}>
            {["brouillon", "envoyée", "confirmée", "expédiée", "reçue", "annulée"].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        {o.note ? <p style={{ margin: "6px 0 0", color: "#64748b" }}>{o.note}</p> : null}
      </section>) : <p style={card}>Aucune commande pour l’instant.</p>}
    </div> : null}
  </main>;
}
