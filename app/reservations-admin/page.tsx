"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import c from "../giga/giga.module.css";
import Contact from "./Contact";
import Registre from "./Registre";
import Securisee from "./Securisee";
import { RabouinList, TempBadges, TempPanel } from "./Temperature";
import { hotSilent, type TempSignals, type Temperature } from "../../lib/reservation-temperature";

type R = {
  id: number; created_at: string; source: string; nom: string; prenom: string; telephone: string; email: string;
  adresse: string; code_postal: string; ville: string; departement: string; modele: string; couleur: string; quantite: number;
  delivery_price: number | null; total: number | null; message: string; statut: string; date_promise: string | null;
  acompte: number | null; priorite: string; notes: string; plan_client_id: string | null; options: string;
  vin?: string | null; avis_google?: string | null; avis_at?: string | null;
  paiement_confirme_at?: string | null; livre_at?: string | null; accuse_token?: string | null;
  paiement_en_attente?: boolean | null; montant_du?: number | null; remote_confirm?: { name?: string; at?: string } | null; reserve_token?: string | null; reserve_due?: string | null;
  temperature?: Temperature | null; temperature_signals?: TempSignals | null; temperature_at?: string | null; last_client_reply_at?: string | null;
  signature_at?: string | null; pack_confirmed_at?: string | null; livraison_mode?: string | null;
  secure_delivery?: { token?: string; engagement?: unknown; reception?: unknown; paiement_verifie?: unknown } | null;
};
const STATUTS = ["Nouvelle", "Confirmée", "Planifiée", "Livrée", "Annulée"];
const PRIOS = ["Urgente", "Haute", "Normale", "Basse"];
const ST_BG: Record<string, string> = { Nouvelle: "#fff4d6", Confirmée: "#e8f0fe", Planifiée: "#ede7fb", Livrée: "#e7f6ec", Annulée: "#f1f1f1" };
const SRC: Record<string, string> = { site_devis: "Site (devis)", site_formulaire: "Site (formulaire)", manuel: "Saisie manuelle", planificateur: "Planificateur" };
/** Modèle hors stock : tout sauf la Confort simple (Essentielle, Confort Plus…). */
const horsStock = (m: string) => /essentiel|plus/i.test(m || "");
const ACTIVE = ["Nouvelle", "Confirmée", "Planifiée"];
/** Livrée (bon de livraison signé) mais paiement pas encore confirmé : réserve de propriété en cours, reste visible « En cours ». */
const waitPay = (r: { livre_at?: string | null; paiement_en_attente?: boolean | null; paiement_confirme_at?: string | null }) => !!r.livre_at && !!r.paiement_en_attente && !r.paiement_confirme_at;
const eur = (n: number | null) => n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} €`;
const fmt = (d?: string | null) => d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—";
const code = () => { try { return sessionStorage.getItem("nd_pc") || ""; } catch { return ""; } };
class Unauthorized extends Error {}
async function api<T = Record<string, unknown>>(body: object, pc = code()): Promise<T> {
  const r = await fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
  if (r.status === 401) throw new Unauthorized(j.error || "Code incorrect");
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}
const blank = { nom: "", prenom: "", telephone: "", email: "", adresse: "", code_postal: "", ville: "", modele: "VSP Version Confort", couleur: "", total: "", acompte: "", statut: "Confirmée", priorite: "Normale", date_promise: "", created_on: "", notes: "" };

export default function ReservationsAdmin() {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [pc, setPc] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<R[]>([]); const [filter, setFilter] = useState("actives");
  const [sel, setSel] = useState<Set<number>>(new Set()); const [open, setOpen] = useState<number | null>(null);
  const [edit, setEdit] = useState<Partial<R>>({}); const [add, setAdd] = useState<typeof blank | null>(null);
  const [view, setView] = useState<"liste" | "registre" | "rabouin">("liste"); const [tempOpen, setTempOpen] = useState<number | null>(null);
  const regApi = useCallback(<T,>(body: object) => api<T>(body), []);
  const [secure, setSecure] = useState<number | null>(null);
  const [contact, setContact] = useState<number | null>(null); const [video, setVideo] = useState(""); const [videoDraft, setVideoDraft] = useState(""); const [showSet, setShowSet] = useState(false);

  const load = useCallback(async (p = code()) => {
    try { const j = await api<{ reservations: R[] }>({ action: "list" }, p); setRows(j.reservations); setState("ready"); api<{ video_url: string }>({ action: "settings" }, p).then(x => { setVideo(x.video_url || ""); setVideoDraft(x.video_url || ""); }).catch(() => null); }
    catch (e) { if (e instanceof Unauthorized) { setState("login"); throw e; } setMsg((e as Error).message); setState("ready"); }
  }, []);
  useEffect(() => { load().catch(() => null); }, [load]);
  // Lien de l'alerte « livraison sécurisée » (?securise=<id>) : ouvre directement le dossier.
  useEffect(() => { try { const id = Number(new URLSearchParams(window.location.search).get("securise")); if (id > 0) { setSecure(id); setFilter("toutes"); } } catch { /* */ } }, []);

  const counts = useMemo(() => Object.fromEntries(STATUTS.map(s => [s, rows.filter(r => r.statut === s).length])), [rows]);
  const shown = rows.filter(r => filter === "toutes" ? true : filter === "actives" ? !["Livrée", "Annulée"].includes(r.statut) || waitPay(r) : filter === "horsstock" ? ACTIVE.includes(r.statut) && horsStock(r.modele) : r.statut === filter);
  const enCours = rows.filter(r => ACTIVE.includes(r.statut));
  const chosen = rows.filter(r => sel.has(r.id));

  const run = async (fn: () => Promise<string | void>) => { setBusy(true); setMsg(""); try { const m = await fn(); await load(); if (m) setMsg(m); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(false); } };
  const save = (id: number, patch: Partial<R>) => run(async () => { await api({ action: "update", id, ...patch }); setOpen(null); return "✅ Enregistré."; });
  const toPlanner = () => run(async () => { const j = await api<{ done: number; errors: string[] }>({ action: "to_planner", ids: [...sel] }); setSel(new Set()); return `🚚 ${j.done} réservation(s) dans le planificateur.${j.errors.length ? " ⚠️ " + j.errors.join(" ; ") : ""}`; });
  const importPlanner = () => run(async () => { const j = await api<{ added: number }>({ action: "import_planner" }); return `📥 ${j.added} réservation(s) reprise(s) du planificateur.`; });
  const setPaid = (r: R) => { const on = !r.paiement_confirme_at; if (!confirm(on ? `Confirmer que le paiement de ${r.prenom} ${r.nom} est bien reçu sur le compte ? S'il est déjà livré, la réserve de propriété est levée (aucune nouvelle signature du client).` : `Annuler la confirmation de paiement de ${r.prenom} ${r.nom} ?`)) return; run(async () => { await api({ action: "update", id: r.id, paiement_confirme: on }); return on ? (r.livre_at && r.paiement_en_attente ? `💶 Paiement de ${r.prenom} ${r.nom} confirmé : réservation passée en « Livrée ». Réserve de propriété levée, aucune nouvelle signature. SMS envoyés : à vous (clés et papiers à envoyer s'ils ont été gardés) et au client.` : `💶 Paiement de ${r.prenom} ${r.nom} confirmé.`) : "Confirmation de paiement annulée."; }); };
  const logContact = (id: number, channel: string, template: string) => { api({ action: "contact_log", id, channel, template }).then(() => load()).catch(e => setMsg("❌ " + (e as Error).message)); };
  const saveTemp = (id: number, temperature: Temperature | null, signals: string[]) => run(async () => { await api({ action: "temperature", id, temperature, signals }); setTempOpen(null); return "🌡️ Température enregistrée."; });
  const clientReplied = (id: number) => run(async () => { await api({ action: "client_reply", id }); return "✅ Réponse du client notée."; });
  const rabouinN = rows.filter(r => ["Nouvelle", "Confirmée"].includes(r.statut) && r.temperature === "chaud" && !r.livre_at).length;
  const silentN = rows.filter(r => hotSilent(r)).length;
  const copyList = () => { const t = (chosen.length ? chosen : shown).map(r => `${r.prenom} ${r.nom}, ${r.adresse}, ${r.code_postal} ${r.ville}, ${r.telephone}`).join("\n"); navigator.clipboard?.writeText(t).then(() => setMsg("📋 Liste copiée.")); };

  if (state === "loading") return <main className={c.page}><p className={c.muted} style={{ padding: 30 }}>Chargement…</p></main>;
  if (state === "login") return <main className={c.page}><form className={c.login} onSubmit={async e => { e.preventDefault(); try { await load(pc.trim()); try { sessionStorage.setItem("nd_pc", pc.trim()); } catch { /* */ } } catch (er) { setMsg((er as Error).message); } }}>
    <h1>📋 Réservations</h1><p className={c.muted}>Code d’accès NeoDrive.</p>
    <input className={c.input} type="password" value={pc} onChange={e => setPc(e.target.value)} placeholder="Code" autoFocus />
    <button className={`${c.btn} ${c.btnBrand}`}>Entrer</button>{msg ? <p className={c.err}>{msg}</p> : null}
    <a href="/organisation" className={c.back}>← Organisation</a></form></main>;

  const field = { display: "grid", gap: 4, fontSize: 14, fontWeight: 600 } as const;
  const grid = { display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" } as const;

  return <main className={c.page}><div className={c.wrap}>
    <div className={c.top}>
      <a href="/organisation" className={c.back}>← Organisation</a>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className={`${c.btn} ${c.btnBrand}`} onClick={() => setAdd({ ...blank })}>＋ Ajouter manuellement</button>
        <a className={`${c.btn} ${c.btnGhost}`} href="/planificateur">🚚 Planificateur</a>
      </div>
    </div>
    <h1 style={{ margin: "14px 0 4px" }}>📋 Réservations clients</h1>
    <p className={c.muted}>Toutes les réservations du site arrivent ici automatiquement. Ajoutez à la main les anciennes (reçues seulement par e-mail), fixez une date promise, puis envoyez-les au planificateur.</p>
    {msg ? <p className={c.msg} style={{ fontWeight: 700 }}>{msg}</p> : null}
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "12px 0 0" }}>
      {([["📋 En cours", enCours.length, "#111", "#fff", "actives"], ["🔴 Hors stock", enCours.filter(r => horsStock(r.modele)).length, "#b42318", "#fef3f2", "horsstock"], ["⚡ Urgentes", enCours.filter(r => r.priorite === "Urgente").length, "#b54708", "#fffaeb", "actives"], [silentN ? `🚛 Prêts Rabouin · ⚠️ ${silentN}` : "🚛 Prêts Rabouin", rabouinN, "#067647", "#e7f6ec", "rabouin"]] as const).map(([l, n, col, bg, f]) =>
        <button key={l} onClick={() => f === "rabouin" ? setView("rabouin") : (setView("liste"), setFilter(f))} style={{ flex: "1 1 120px", textAlign: "left", padding: "10px 14px", borderRadius: 14, border: `1.5px solid ${col === "#111" ? "#e5e0d8" : col}`, background: bg, cursor: "pointer", font: "inherit" }}>
          <small style={{ display: "block", color: col, fontWeight: 700 }}>{l}</small><b style={{ fontSize: 26, color: col }}>{n}</b></button>)}
    </div>

    <div style={{ display: "flex", gap: 6, margin: "14px 0 0" }}>
      <button className={`${c.btn} ${view === "liste" ? c.btnBrand : c.btnGhost}`} onClick={() => setView("liste")}>📋 Réservations</button>
      <button className={`${c.btn} ${view === "registre" ? c.btnBrand : c.btnGhost}`} onClick={() => setView("registre")}>📒 Registre clients</button>
      <button className={`${c.btn} ${view === "rabouin" ? c.btnBrand : c.btnGhost}`} onClick={() => setView("rabouin")}>🚛 Prêts pour Rabouin ({rabouinN})</button>
    </div>
    {view === "registre" ? <Registre rows={rows} api={regApi} onSaved={m => { setMsg(m); load().catch(() => null); }} /> : view === "rabouin" ? <RabouinList rows={rows} busy={busy} onReply={clientReplied} onCopy={t => navigator.clipboard?.writeText(t).then(() => setMsg("📋 Liste copiée pour Rabouin."))} /> : <>
    {add ? <section className={c.card} style={{ marginTop: 14, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Nouvelle réservation</h2>
      <div style={grid}>
        {([["prenom", "Prénom"], ["nom", "Nom *"], ["telephone", "Téléphone"], ["email", "E-mail"], ["adresse", "Adresse"], ["code_postal", "Code postal"], ["ville", "Ville"], ["modele", "Modèle"], ["couleur", "Couleur"], ["total", "Total TTC (€)"], ["acompte", "Acompte versé (€)"]] as const).map(([k, l]) =>
          <label key={k} style={field}>{l}<input className={c.input} value={add[k]} inputMode={k === "total" || k === "acompte" || k === "code_postal" ? "numeric" : undefined} onChange={e => setAdd({ ...add, [k]: e.target.value })} /></label>)}
        <label style={field}>Statut<select className={c.input} value={add.statut} onChange={e => setAdd({ ...add, statut: e.target.value })}>{STATUTS.map(s => <option key={s}>{s}</option>)}</select></label>
        <label style={field}>Priorité<select className={c.input} value={add.priorite} onChange={e => setAdd({ ...add, priorite: e.target.value })}>{PRIOS.map(s => <option key={s}>{s}</option>)}</select></label>
        <label style={field}>Date promise<input className={c.input} type="date" value={add.date_promise} onChange={e => setAdd({ ...add, date_promise: e.target.value })} /></label>
        <label style={field}>Réservé le<input className={c.input} type="date" value={add.created_on} onChange={e => setAdd({ ...add, created_on: e.target.value })} /></label>
      </div>
      <label style={field}>Notes<textarea className={c.input} rows={3} value={add.notes} onChange={e => setAdd({ ...add, notes: e.target.value })} placeholder="Ex. : pressé (suspension de permis), couleur grise…" /></label>
      <div style={{ display: "flex", gap: 8 }}>
        <button className={`${c.btn} ${c.btnBrand}`} disabled={busy || !add.nom.trim()} onClick={() => run(async () => { await api({ action: "add", ...add }); setAdd(null); return "✅ Réservation ajoutée."; })}>{busy ? "…" : "Enregistrer"}</button>
        <button className={`${c.btn} ${c.btnGhost}`} onClick={() => setAdd(null)}>Annuler</button>
      </div>
    </section> : null}

    <div style={{ marginTop: 10 }}>
      <button className={`${c.btn} ${c.btnGhost}`} style={{ padding: "6px 12px" }} onClick={() => setShowSet(!showSet)}>⚙️ Réglages{video ? "" : " (vidéo de prise en main à ajouter)"}</button>
      {showSet ? <section className={c.card} style={{ marginTop: 8, display: "grid", gap: 8 }}>
        <label style={{ display: "grid", gap: 4, fontSize: 14, fontWeight: 600 }}>URL de la vidéo de prise en main
          <input className={c.input} value={videoDraft} onChange={e => setVideoDraft(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" /></label>
        <small className={c.muted}>Affichée sur la page « Préparer ma livraison » et proposée dans les messages clients. Laissez vide pour la masquer.</small>
        <div><button className={`${c.btn} ${c.btnBrand}`} disabled={busy} onClick={() => run(async () => { const j = await api<{ video_url: string }>({ action: "set_video", url: videoDraft.trim() }); setVideo(j.video_url); return j.video_url ? "✅ Vidéo enregistrée." : "✅ Vidéo retirée."; })}>Enregistrer</button></div>
      </section> : null}
    </div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "16px 0 8px" }}>
      {[["actives", `En cours (${rows.filter(r => !["Livrée", "Annulée"].includes(r.statut) || waitPay(r)).length})`], ["horsstock", `🔴 Hors stock (${enCours.filter(r => horsStock(r.modele)).length})`], ...STATUTS.map(s => [s, `${s} (${counts[s] || 0})`]), ["toutes", `Toutes (${rows.length})`]].map(([k, l]) =>
        <button key={k} className={`${c.btn} ${filter === k ? c.btnBrand : c.btnGhost}`} style={{ padding: "6px 12px" }} onClick={() => setFilter(k)}>{l}</button>)}
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
      <button className={`${c.btn} ${c.btnGhost}`} onClick={() => setSel(sel.size === shown.length ? new Set() : new Set(shown.map(r => r.id)))}>{sel.size && sel.size === shown.length ? "Tout désélectionner" : "Tout sélectionner"}</button>
      <button className={`${c.btn} ${c.btnBrand}`} disabled={busy || !sel.size} onClick={toPlanner}>🚚 Envoyer au planificateur ({sel.size})</button>
      <button className={`${c.btn} ${c.btnGhost}`} onClick={copyList}>📋 Copier la liste{sel.size ? ` (${sel.size})` : ""}</button>
      <button className={`${c.btn} ${c.btnGhost}`} disabled={busy} onClick={importPlanner}>📥 Reprendre celles du planificateur</button>
    </div>

    {shown.length ? <div style={{ display: "grid", gap: 10 }}>{shown.map(r => { const isOpen = open === r.id; const late = r.date_promise && r.date_promise < new Date().toISOString().slice(0, 10) && !["Livrée", "Annulée"].includes(r.statut);
      const hs = horsStock(r.modele) && !["Livrée", "Annulée"].includes(r.statut);
      return <section key={r.id} className={c.card} style={{ display: "grid", gap: 8, borderColor: hs ? "#d92d20" : r.priorite === "Urgente" ? "#f97066" : undefined, borderWidth: hs ? 2 : undefined, background: hs ? "#fef3f2" : undefined }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <input type="checkbox" checked={sel.has(r.id)} style={{ width: 20, height: 20, marginTop: 3 }} onChange={e => { const n = new Set(sel); if (e.target.checked) n.add(r.id); else n.delete(r.id); setSel(n); }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span className={c.badge} style={{ background: ST_BG[r.statut] || "#eee", color: "#111" }}>{r.statut}</span>
              {r.reserve_token && !r.paiement_confirme_at ? <span className={c.badge} style={{ background: "#fde8e7", color: "#b42318" }}>🔒 Remis avec réserve de propriété – {r.montant_du ? `${Math.round(Number(r.montant_du)).toLocaleString("fr-FR")} €` : "montant"} en attente{r.reserve_due ? ` (échéance ${new Date(r.reserve_due + "T12:00:00").toLocaleDateString("fr-FR")})` : ""} – clés et papiers conservés par NeoDrive</span>
                : r.reserve_token && r.paiement_confirme_at && !r.accuse_token ? <span className={c.badge} style={{ background: "#e7f6ec", color: "#067647" }}>✅ Payé – clés et papiers à remettre</span>
                : waitPay(r) ? <span className={c.badge} style={{ background: "#fde8e7", color: "#b42318" }}>🔒 Livrée – réserve de propriété jusqu’au paiement{r.montant_du ? ` (${Math.round(Number(r.montant_du)).toLocaleString("fr-FR")} € en attente)` : ""}</span> : null}
              {r.priorite !== "Normale" ? <span className={c.badge} style={{ background: r.priorite === "Urgente" ? "#fde8e7" : r.priorite === "Haute" ? "#fff4d6" : "#f1f1f1", color: "#111" }}>{r.priorite}</span> : null}
              {r.plan_client_id ? <span className={c.badge} style={{ background: "#ede7fb", color: "#111" }}>🚚 au planificateur</span> : null}
              {hs ? <span className={c.badge} style={{ background: "#d92d20", color: "#fff" }}>Hors stock — rappeler</span> : null}
              <TempBadges r={r} />
              <b style={{ fontSize: 17 }}>{r.prenom} {r.nom}</b>
            </div>
            <div className={c.muted} style={{ marginTop: 4 }}>
              📍 {r.ville || "—"} {r.departement ? `(${r.departement})` : ""} · 🚗 <b style={{ color: hs ? "#b42318" : undefined }}>{r.modele || "—"}</b>{r.quantite > 1 ? ` ×${r.quantite}` : ""} · 💶 {eur(r.total)}{r.acompte ? ` (acompte ${eur(r.acompte)})` : ""}
            </div>
            {(() => { const last = (r.notes || "").split("\n").filter(l => l.startsWith("💬")).pop(); return last ? <div className={c.muted} style={{ fontSize: 13 }}>Dernier contact : {last.slice(2).trim()}</div> : null; })()}
            <div className={c.muted}>Réservé le {fmt(r.created_at)} · Date promise : <b style={{ color: late ? "#b42318" : undefined }}>{fmt(r.date_promise)}{late ? " (dépassée)" : ""}</b></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
              {r.telephone ? <a className={`${c.btn} ${c.btnGhost}`} href={`tel:${r.telephone}`}>📞 {r.telephone}</a> : null}
              {r.telephone ? <a className={`${c.btn} ${c.btnGhost}`} target="_blank" rel="noreferrer" href={`https://wa.me/${r.telephone.replace(/[^\d]/g, "").replace(/^0/, "33")}`}>💬 WhatsApp</a> : null}
              {r.telephone ? <button className={`${c.btn} ${c.btnBrand}`} onClick={() => setContact(contact === r.id ? null : r.id)}>💬 Contacter</button> : null}
              {r.accuse_token ? <a className={`${c.btn} ${c.btnGhost}`} href={`/api/accuse/${r.accuse_token}`} target="_blank" rel="noreferrer">📄 Bon de livraison signé</a> : null}
              {r.reserve_token ? <a className={`${c.btn} ${c.btnGhost}`} href={`/api/accuse/${r.reserve_token}`} target="_blank" rel="noreferrer">🔒 Remise avec réserve (PDF)</a> : null}
              {!["Livrée", "Annulée"].includes(r.statut) || waitPay(r) ? <button className={`${c.btn} ${r.paiement_confirme_at ? c.btnGhost : c.btnBrand}`} title={r.livre_at && r.paiement_en_attente ? "Paiement reçu après livraison : lève la réserve de propriété et prévient le client" : undefined} style={r.paiement_confirme_at ? { background: "#e7f6ec" } : undefined} onClick={() => setPaid(r)}>{r.paiement_confirme_at ? "💶 Paiement confirmé ✅" : "💶 Confirmer le paiement"}</button> : null}
              {!["Livrée", "Annulée"].includes(r.statut) ? <button className={`${c.btn} ${c.btnGhost}`} onClick={() => setTempOpen(tempOpen === r.id ? null : r.id)}>{tempOpen === r.id ? "Fermer 🌡️" : "🌡️ Température"}</button> : null}
              {r.statut !== "Annulée" || r.secure_delivery?.token ? <button className={`${c.btn} ${r.secure_delivery?.token ? c.btnBrand : c.btnGhost}`} onClick={() => setSecure(secure === r.id ? null : r.id)}>{secure === r.id ? "Fermer 🛡️" : r.secure_delivery?.paiement_verifie ? "🛡️ Sécurisée ✅" : r.secure_delivery?.reception ? "🛡️ Sécurisée : virement à vérifier" : r.secure_delivery?.engagement ? "🛡️ Sécurisée : signée" : r.secure_delivery?.token ? "🛡️ Sécurisée" : "🛡️ Livraison sécurisée"}</button> : null}
              <button className={`${c.btn} ${c.btnGhost}`} onClick={() => { setOpen(isOpen ? null : r.id); setEdit({ statut: r.statut, priorite: r.priorite, date_promise: r.date_promise, acompte: r.acompte, notes: r.notes }); }}>{isOpen ? "Fermer" : "✏️ Modifier"}</button>
            </div>
          </div>
        </div>
        {contact === r.id ? <Contact r={r} hs={hs} video={video} onSent={(ch, t) => logContact(r.id, ch, t)} onClose={() => setContact(null)} /> : null}
        {secure === r.id ? <Securisee r={r} onDone={() => load().catch(() => null)} /> : null}
        {tempOpen === r.id ? <TempPanel r={r} busy={busy} onSave={(t, sg) => saveTemp(r.id, t, sg)} onReply={() => clientReplied(r.id)} /> : null}
        {isOpen ? <div style={{ display: "grid", gap: 10, borderTop: "1px solid #eee", paddingTop: 10 }}>
          <div className={c.muted}>{r.adresse} {r.code_postal} {r.ville}{r.email ? ` · ${r.email}` : ""} · Source : {SRC[r.source] || r.source}{r.delivery_price != null ? ` · Livraison ${eur(r.delivery_price)}` : ""}{r.options ? ` · ${r.options}` : ""}</div>
          <div style={grid}>
            <label style={field}>Statut<select className={c.input} value={edit.statut || ""} onChange={e => setEdit({ ...edit, statut: e.target.value })}>{STATUTS.map(s => <option key={s}>{s}</option>)}</select></label>
            <label style={field}>Priorité<select className={c.input} value={edit.priorite || ""} onChange={e => setEdit({ ...edit, priorite: e.target.value })}>{PRIOS.map(s => <option key={s}>{s}</option>)}</select></label>
            <label style={field}>Date promise<input className={c.input} type="date" value={edit.date_promise || ""} onChange={e => setEdit({ ...edit, date_promise: e.target.value })} /></label>
            <label style={field}>Acompte (€)<input className={c.input} inputMode="numeric" value={edit.acompte ?? ""} onChange={e => setEdit({ ...edit, acompte: e.target.value as unknown as number })} /></label>
          </div>
          <label style={field}>Notes<textarea className={c.input} rows={3} value={edit.notes || ""} onChange={e => setEdit({ ...edit, notes: e.target.value })} /></label>
          {r.message ? <div className={c.muted}>Message du client : {r.message}</div> : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className={`${c.btn} ${c.btnBrand}`} disabled={busy} onClick={() => save(r.id, edit)}>{busy ? "…" : "Enregistrer"}</button>
            <button className={`${c.btn} ${c.btnGhost}`} onClick={() => setOpen(null)}>Annuler</button>
            <button className={`${c.btn} ${c.btnGhost}`} onClick={() => { if (confirm("Supprimer définitivement cette réservation ?")) run(async () => { await api({ action: "delete", id: r.id }); return "🗑️ Supprimée."; }); }}>🗑️</button>
          </div>
        </div> : null}
      </section>; })}</div> : <p className={c.muted}>Aucune réservation dans cette liste.</p>}
    </>}
  </div></main>;
}
