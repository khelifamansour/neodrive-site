"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

/* Espace équipe – onglet « 🚚 Tableau des réservations » : une carte par réservation en cours, tout se modifie sur place
   (état, transporteur, prix, dates, appel, confirmation, papiers, fiabilité). Rien n'est envoyé au client d'ici. */
type Alert = { level: "red" | "amber"; text: string };
type Row = {
  id: number; statut: string; client: string; ville: string; dep: string; modele: string; couleur: string; total: number | null; created_at: string;
  tel: string; wa: string; adresse: string; paid: boolean; pack: boolean; cg: string | null; vin: string; mode: string | null; partner_id: number | null; cout_ht: number | null;
  enlevement: string | null; depart: string | null; livraison: string | null; creneau: string; livre_at: string | null;
  docs: Record<string, boolean>; fiabilite: string | null; appel: { at: string; by: string; result: string } | null; confirme: { at: string; by: string } | null; alerts: Alert[]; notes: string[];
};
type Carrier = { id: number; name: string; city: string; pending: boolean };
type Data = { rows: Row[]; carriers: Carrier[]; read_only: boolean; statuts: string[]; docs: { key: string; label: string }[]; fiabilites: { key: string; label: string }[] };
type Filter = "todo" | "all" | "Nouvelle" | "Confirmée" | "Planifiée" | "Livrée";

const C = { ink: "#1f1a17", mute: "#7a6a60", line: "#eadfd5", brand: "#f05a28", amber: "#d97706", ok: "#15803d", bad: "#b91c1c", soft: "#fff7f0", bg: "#fffdfb" };
const STATUT: Record<string, { bg: string; fg: string }> = { Nouvelle: { bg: "#e8f0fe", fg: "#1d4ed8" }, "Confirmée": { bg: "#f1e9fe", fg: "#6d28d9" }, "Planifiée": { bg: "#fff1d6", fg: "#b45309" }, "Livrée": { bg: "#e3f6ea", fg: "#15803d" }, "Annulée": { bg: "#fde8e8", fg: "#b91c1c" } };
const FIAB: Record<string, string> = { fiable: "🟢", moyen: "🟠", douteux: "🔴" };
const dfr = (s: string | null) => s ? new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) : "";
const euro = (n: number | null) => n === null ? "" : `${n.toLocaleString("fr-FR")} €`;

const CSS = `
.tb-wrap{color:${C.ink};font-size:15px}
.tb-head{background:linear-gradient(180deg,#fff7f0 0%,#fff 80%);border:1px solid ${C.line};border-radius:18px;padding:16px;box-shadow:0 10px 28px rgba(240,90,40,.08)}
.tb-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}
.tb-kpi{background:#fff;border:1px solid ${C.line};border-radius:14px;padding:10px 12px}
.tb-kpi b{display:block;font-size:24px;line-height:1.1}
.tb-kpi span{font-size:12px;color:${C.mute}}
.tb-filters{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;align-items:center}
.tb-chip{padding:8px 13px;border-radius:999px;border:1px solid ${C.line};background:#fff;color:${C.ink};font:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap}
.tb-chip.on{background:${C.ink};border-color:${C.ink};color:#fff}
.tb-search{flex:1 1 180px;min-width:0;padding:9px 12px;border-radius:999px;border:1px solid ${C.line};font:inherit;font-size:15px;background:#fff;outline:none}
.tb-card{background:#fff;border:1px solid ${C.line};border-left:6px solid ${C.ok};border-radius:16px;padding:14px;margin-top:10px;box-shadow:0 4px 14px rgba(31,26,23,.04)}
.tb-card.red{border-left-color:${C.bad}} .tb-card.amber{border-left-color:${C.amber}} .tb-card.done{border-left-color:#c9c2ba;opacity:.92}
.tb-top{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.tb-name{font-size:17px;font-weight:800;line-height:1.25}
.tb-sub{font-size:13px;color:${C.mute};margin-top:2px}
.tb-sel{appearance:none;-webkit-appearance:none;font:inherit;font-size:14px;font-weight:800;border-radius:999px;border:0;padding:8px 30px 8px 13px;cursor:pointer;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23555' stroke-width='2'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center}
.tb-alerts{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.tb-al{font-size:12.5px;font-weight:700;border-radius:999px;padding:3px 10px}
.tb-al.red{background:#fde8e8;color:${C.bad}} .tb-al.amber{background:#fff1d6;color:#92400e}
.tb-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
.tb-f{min-width:0}
.tb-f.wide{grid-column:1/-1}
.tb-l{display:block;font-size:11.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:${C.mute};margin-bottom:4px}
.tb-in{width:100%;box-sizing:border-box;min-height:42px;padding:9px 10px;border-radius:10px;border:1px solid ${C.line};background:${C.bg};font:inherit;font-size:15px;color:${C.ink};outline:none}
.tb-in:focus,.tb-search:focus{border-color:${C.brand};box-shadow:0 0 0 3px rgba(240,90,40,.14)}
.tb-row{display:flex;gap:6px;align-items:center}
.tb-btn{min-height:42px;padding:8px 12px;border-radius:10px;border:1px solid ${C.line};background:#fff;color:${C.ink};font:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.tb-btn.primary{background:${C.brand};border-color:${C.brand};color:#fff}
.tb-btn.sq{width:42px;justify-content:center;padding:0;font-size:20px}
.tb-tog{min-height:38px;padding:6px 11px;border-radius:10px;border:1px solid ${C.line};background:#fff;color:${C.mute};font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
.tb-tog.on{background:#e3f6ea;border-color:#b7e3c6;color:${C.ok}}
.tb-info{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.tb-pill{font-size:12.5px;font-weight:700;border-radius:999px;padding:3px 10px;background:#f4efe9;color:${C.mute}}
.tb-pill.ok{background:#e3f6ea;color:${C.ok}} .tb-pill.no{background:#fde8e8;color:${C.bad}}
.tb-saved{font-size:13px;font-weight:700;color:${C.ok}}
.tb-notes{font-size:13px;color:${C.mute};background:#f8f4ef;border-radius:10px;padding:8px 10px;white-space:pre-wrap;word-break:break-word;margin-top:8px}
@media (min-width:860px){.tb-grid{grid-template-columns:1.9fr .7fr repeat(3,minmax(0,1fr))}.tb-f.wide{grid-column:auto}.tb-f.full{grid-column:1/-1}}
@media (max-width:520px){.tb-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.tb-sel{font-size:13.5px}}
`;

async function call<T = { ok: boolean }>(body: object): Promise<T> {
  const r = await fetch("/api/equipe/tableau", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau : vérifiez votre connexion et réessayez." }));
  if (j.logout) throw Object.assign(new Error(j.error || "Session expirée"), { logout: true });
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}

function Card({ row, data, onChanged, onErr }: { row: Row; data: Data; onChanged: () => Promise<void>; onErr: (e: unknown) => void }) {
  const ro = data.read_only;
  const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(""); const [more, setMore] = useState(false);
  const [cout, setCout] = useState(row.cout_ht === null ? "" : String(row.cout_ht)); const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false); const [newName, setNewName] = useState(""); const [calling, setCalling] = useState(false);
  useEffect(() => { setCout(row.cout_ht === null ? "" : String(row.cout_ht)); }, [row.cout_ht]);
  const run = async (body: object, done = "Enregistré ✓") => { setBusy(true); setSaved(""); try { await call(body); await onChanged(); setSaved(done); setTimeout(() => setSaved(""), 2500); } catch (e) { onErr(e); } finally { setBusy(false); } };
  const save = (patch: object, done?: string) => run({ action: "save", id: row.id, patch }, done);
  const setStatut = (s: string) => {
    if (s === row.statut) return;
    if (s === "Annulée") { const reason = window.prompt(`Annuler la réservation de ${row.client} ? Écrivez la raison :`, ""); if (!reason || reason.trim().length < 3) return; return save({ statut: s, reason }, "Réservation annulée"); }
    if (s === "Livrée" && !window.confirm(`Confirmer que la voiture de ${row.client} a bien été livrée ?`)) return;
    save({ statut: s });
  };
  const setCarrier = (v: string) => { if (v === "__new") { setAdding(true); return; } if (v === "__neo") return save({ mode: "neodrive" }); save({ partner_id: v === "" ? null : Number(v) }); };
  const addCarrier = async () => {
    if (newName.trim().length < 2) return; setBusy(true);
    try { const j = await call<{ ok: boolean; id: number }>({ action: "add_carrier", name: newName }); await call({ action: "save", id: row.id, patch: { partner_id: j.id } }); setAdding(false); setNewName(""); await onChanged(); setSaved("Transporteur ajouté ✓"); setTimeout(() => setSaved(""), 2500); } catch (e) { onErr(e); } finally { setBusy(false); }
  };
  const level = row.statut === "Livrée" ? "done" : row.alerts.some(a => a.level === "red") ? "red" : row.alerts.length ? "amber" : "";
  const st = STATUT[row.statut] || { bg: "#eee", fg: "#333" };
  const carrierValue = row.mode === "neodrive" && !row.partner_id ? "__neo" : row.partner_id ? String(row.partner_id) : "";
  const callTxt = row.appel ? `${dfr(row.appel.at)} · ${row.appel.by}${row.appel.result ? ` · ${row.appel.result}` : ""}` : "Jamais appelé";

  return <div className={`tb-card ${level}`} id={`tb-${row.id}`}>
    <div className="tb-top">
      <div style={{ minWidth: 0, flex: "1 1 220px" }}>
        <div className="tb-name">{row.client} <span style={{ fontWeight: 600, color: C.mute }}>· {row.ville || "Ville ?"}{row.dep ? ` (${row.dep})` : ""}</span></div>
        <div className="tb-sub">🚗 {row.modele || "Modèle ?"}{row.couleur ? ` · ${row.couleur}` : ""}{row.total !== null ? ` · ${euro(row.total)}` : ""} · n° {row.id} · réservée le {dfr(row.created_at)}</div>
      </div>
      <div className="tb-row" style={{ flexWrap: "wrap" }}>
        <select aria-label="Fiabilité du client" className="tb-sel" disabled={ro || busy} value={row.fiabilite || ""} onChange={e => save({ fiabilite: e.target.value || null })} style={{ background: "#f4efe9", color: C.ink }}>
          <option value="">Fiabilité ?</option>{data.fiabilites.map(f => <option key={f.key} value={f.key}>{FIAB[f.key]} {f.label}</option>)}
        </select>
        <select aria-label="État de la réservation" className="tb-sel" disabled={ro || busy} value={row.statut} onChange={e => setStatut(e.target.value)} style={{ backgroundColor: st.bg, color: st.fg }}>
          {data.statuts.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
    </div>

    {row.alerts.length ? <div className="tb-alerts">{row.alerts.map((a, i) => <span key={i} className={`tb-al ${a.level}`}>{a.level === "red" ? "⚠️ " : ""}{a.text}</span>)}</div> : row.statut !== "Livrée" ? <div className="tb-alerts"><span className="tb-al" style={{ background: "#e3f6ea", color: C.ok }}>✅ Dossier complet</span></div> : null}

    <div className="tb-grid">
      <div className="tb-f wide">
        <label className="tb-l" htmlFor={`car-${row.id}`}>Transporteur</label>
        {adding ? <div className="tb-row">
          <input autoFocus className="tb-in" value={newName} maxLength={160} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") addCarrier(); }} placeholder="Nom du nouveau transporteur" />
          <button className="tb-btn primary" disabled={busy || newName.trim().length < 2} onClick={addCarrier}>Ajouter</button>
          <button className="tb-btn sq" aria-label="Annuler" onClick={() => { setAdding(false); setNewName(""); }}>×</button>
        </div> : <div className="tb-row">
          <select id={`car-${row.id}`} className="tb-in" disabled={ro || busy} value={carrierValue} onChange={e => setCarrier(e.target.value)}>
            <option value="">— À choisir —</option>
            <option value="__neo">NeoDrive (Mansour livre lui-même)</option>
            {data.carriers.map(c => <option key={c.id} value={c.id}>{c.name}{c.city ? ` · ${c.city}` : ""}{c.pending ? " (à valider)" : ""}</option>)}
            <option value="__new">＋ Nouveau transporteur…</option>
          </select>
          {!ro ? <button className="tb-btn sq" title="Ajouter un nouveau transporteur" aria-label="Ajouter un nouveau transporteur" onClick={() => setAdding(true)}>＋</button> : null}
        </div>}
      </div>
      <div className="tb-f">
        <label className="tb-l" htmlFor={`prix-${row.id}`}>Prix HT</label>
        <input id={`prix-${row.id}`} className="tb-in" inputMode="decimal" disabled={ro || busy} value={cout} placeholder="€" onChange={e => setCout(e.target.value)} onBlur={() => { if (cout.trim() !== (row.cout_ht === null ? "" : String(row.cout_ht))) save({ cout_ht: cout }); }} onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      </div>
      {([["enlevement", "Enlèvement", row.enlevement], ["depart", "Départ", row.depart], ["livraison", "Livraison", row.livraison]] as const).map(([k, l, v]) => <div className="tb-f" key={k}>
        <label className="tb-l" htmlFor={`${k}-${row.id}`}>{l}</label>
        <input id={`${k}-${row.id}`} type="date" className="tb-in" disabled={ro || busy} value={v || ""} onChange={e => save({ [k]: e.target.value })} />
      </div>)}

      <div className="tb-f wide full">
        <span className="tb-l">Dernier appel au client</span>
        <div className="tb-row" style={{ flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700, color: row.appel ? C.ink : C.bad }}>📞 {callTxt}</span>
          {ro ? null : calling ? <>
            <button className="tb-btn primary" disabled={busy} onClick={() => { setCalling(false); run({ action: "call", id: row.id, result: "joint" }, "Appel noté ✓"); }}>Joint</button>
            <button className="tb-btn" disabled={busy} onClick={() => { setCalling(false); run({ action: "call", id: row.id, result: "messagerie" }, "Appel noté ✓"); }}>Messagerie</button>
            <button className="tb-btn" disabled={busy} onClick={() => { setCalling(false); run({ action: "call", id: row.id, result: "injoignable" }, "Appel noté ✓"); }}>Injoignable</button>
            <button className="tb-btn sq" aria-label="Annuler" onClick={() => setCalling(false)}>×</button>
          </> : <button className="tb-btn" disabled={busy} onClick={() => setCalling(true)}>Je viens de l&apos;appeler</button>}
          {row.wa ? <><a className="tb-btn" href={`tel:+${row.wa}`}>📞 {row.tel}</a><a className="tb-btn" href={`https://wa.me/${row.wa}`} target="_blank" rel="noreferrer">💬 WhatsApp</a></> : row.tel ? <span className="tb-sub">{row.tel}</span> : null}
        </div>
      </div>

      <div className="tb-f wide full">
        <span className="tb-l">Confirmation et papiers du client</span>
        <div className="tb-row" style={{ flexWrap: "wrap" }}>
          <button className={`tb-tog ${row.confirme ? "on" : ""}`} disabled={ro || busy} aria-pressed={!!row.confirme} onClick={() => save({ confirme: !row.confirme })}>{row.confirme ? `✅ Livraison confirmée (${dfr(row.confirme.at)}, ${row.confirme.by})` : "⬜ Livraison à confirmer"}</button>
          {data.docs.map(d => <button key={d.key} className={`tb-tog ${row.docs[d.key] ? "on" : ""}`} disabled={ro || busy} aria-pressed={!!row.docs[d.key]} onClick={() => save({ docs: { [d.key]: !row.docs[d.key] } })}>{row.docs[d.key] ? "✅" : "⬜"} {d.label}</button>)}
        </div>
      </div>
    </div>

    <div className="tb-info">
      <span className={`tb-pill ${row.paid ? "ok" : "no"}`}>{row.paid ? "💶 Paiement validé" : "💶 Paiement non validé"}</span>
      <span className={`tb-pill ${row.cg ? "ok" : ""}`}>🪪 Carte grise : {row.cg || "dossier pas encore reçu"}</span>
      <span className={`tb-pill ${row.pack ? "ok" : ""}`}>{row.pack ? "📦 Pack livraison confirmé" : "📦 Pack livraison non confirmé"}</span>
      {row.creneau ? <span className="tb-pill">🕑 {row.creneau}</span> : null}
      {row.vin ? <span className="tb-pill">N° de série {row.vin}</span> : null}
      {saved ? <span className="tb-saved">{saved}</span> : null}
    </div>

    <button className="tb-btn" style={{ marginTop: 10, border: 0, padding: "4px 0", minHeight: 32, color: C.mute }} aria-expanded={more} onClick={() => setMore(m => !m)}>{more ? "▾" : "▸"} Adresse, notes{row.notes.length ? ` (${row.notes.length})` : ""}</button>
    {more ? <div>
      {row.adresse ? <div style={{ fontSize: 14, marginTop: 4 }}>📍 {row.adresse}</div> : null}
      {row.notes.length ? <div className="tb-notes">{row.notes.join("\n")}</div> : null}
      {ro ? null : <div className="tb-row" style={{ marginTop: 8 }}>
        <input className="tb-in" value={note} maxLength={600} onChange={e => setNote(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && note.trim().length >= 2) { save({ note }, "Note enregistrée ✓"); setNote(""); } }} placeholder="Ajouter une note (ex. : préfère être livré le samedi matin)" />
        <button className="tb-btn primary" disabled={busy || note.trim().length < 2} onClick={() => { save({ note }, "Note enregistrée ✓"); setNote(""); }}>Enregistrer</button>
      </div>}
    </div> : null}
  </div>;
}

export default function Tableau({ onLogout }: { onLogout: (e: unknown) => void }) {
  const [data, setData] = useState<Data | null>(null); const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter | null>(null); const [q, setQ] = useState("");
  const onErr = useCallback((e: unknown) => { if ((e as { logout?: boolean }).logout) onLogout(e); else setErr(e instanceof Error ? e.message : "Erreur"); }, [onLogout]);
  const load = useCallback(async () => { setLoading(true); setErr(""); try { setData(await call<Data & { ok: boolean }>({ action: "list" })); } catch (e) { onErr(e); } finally { setLoading(false); } }, [onErr]);
  useEffect(() => { load(); }, [load]);
  const rows = useMemo(() => data?.rows || [], [data]);
  const open = rows.filter(r => r.statut !== "Livrée"); const todo = open.filter(r => r.alerts.length);
  const f: Filter = filter || (todo.length ? "todo" : "all");
  const shown = useMemo(() => {
    const base = f === "todo" ? todo : f === "all" ? rows : rows.filter(r => r.statut === f);
    const s = q.trim().toLowerCase(); if (!s) return base;
    return base.filter(r => `${r.client} ${r.ville} ${r.dep} ${r.modele} ${r.id} ${r.vin}`.toLowerCase().includes(s));
  }, [f, q, rows, todo]);
  if (!data) return <div style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: 16, marginTop: 10 }}>{loading ? "Chargement du tableau des réservations…" : err || "Tableau indisponible."}</div>;
  const count = (s: string) => rows.filter(r => r.statut === s).length;
  const noCarrier = open.filter(r => !r.partner_id && r.mode !== "neodrive").length;
  const chips: [Filter, string][] = [["todo", `À traiter (${todo.length})`], ["all", `Toutes (${rows.length})`], ["Nouvelle", `Nouvelles (${count("Nouvelle")})`], ["Confirmée", `Confirmées (${count("Confirmée")})`], ["Planifiée", `Planifiées (${count("Planifiée")})`], ["Livrée", `Livrées (${count("Livrée")})`]];
  return <div className="tb-wrap">
    <style>{CSS}</style>
    <div className="tb-head">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ fontSize: 20, fontWeight: 900 }}>🚚 Tableau des réservations</div>
        <button className="tb-chip" onClick={load} disabled={loading}>{loading ? "…" : "↻ Actualiser"}</button>
      </div>
      <div className="tb-kpis">
        <div className="tb-kpi"><b>{open.length}</b><span>en cours</span></div>
        <div className="tb-kpi"><b style={{ color: todo.length ? C.bad : C.ok }}>{todo.length}</b><span>à traiter</span></div>
        <div className="tb-kpi"><b style={{ color: noCarrier ? C.amber : C.ok }}>{noCarrier}</b><span>sans transporteur</span></div>
        <div className="tb-kpi"><b>{count("Livrée")}</b><span>livrées (3 semaines)</span></div>
      </div>
      <div className="tb-filters">
        {chips.map(([k, l]) => <button key={k} className={`tb-chip ${f === k ? "on" : ""}`} onClick={() => setFilter(k)}>{l}</button>)}
        <input className="tb-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher un client, une ville…" aria-label="Rechercher" />
      </div>
      {data.read_only ? <div style={{ fontSize: 13, color: C.amber, fontWeight: 700, marginTop: 8 }}>Compte de test : lecture seule, rien n&apos;est modifié.</div> : <div style={{ fontSize: 13, color: C.mute, marginTop: 8 }}>Chaque changement est enregistré tout de suite et noté dans la réservation avec votre prénom. Rien n&apos;est envoyé au client.</div>}
      {err ? <div style={{ color: C.bad, fontWeight: 700, marginTop: 8 }} role="alert">{err}</div> : null}
    </div>
    {shown.length ? shown.map(r => <Card key={r.id} row={r} data={data} onChanged={load} onErr={onErr} />) : <div className="tb-card" style={{ borderLeftColor: C.ok }}>{f === "todo" ? "Rien à traiter : tous les dossiers en cours sont complets. 👍" : "Aucune réservation ici."}</div>}
  </div>;
}
