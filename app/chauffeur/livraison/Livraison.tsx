"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import SignaturePad from "../../livreur/SignaturePad";

/**
 * NeoDrive Livraison (/chauffeur/livraison?k=<lien chauffeur>) : livrer un client même sans réseau.
 * Écran 1 : les clients de la tournée. Un client : itinéraire, appel, bon de livraison, puis 4 étapes
 * (numéro de châssis, photos, règlement, signature du client au doigt). Tout est gardé sur le téléphone
 * (IndexedDB, /livraison-outbox.js) et envoyé tout seul dès que le réseau revient : le serveur traite la livraison
 * comme en ligne (bon PDF, statut, stock, e-mail au client). Rien n’est effacé du téléphone avant l’accord du serveur.
 */

type Bon = { done: boolean; pdf_url: string | null; signed_at: string | null; has_email: boolean; clauses: string[]; client: string; modele: string; couleur: string; vin: string; designation: string | null; vin_todo: string; lieu: string; checks: { id: string; label: string }[]; valeur: number };
type PC = { id: string; name: string; adresse: string; ville: string; telephone: string; modele: string; couleur: string; lat: number | null; lng: number | null; label: string; slot: string; vin: string; has_reservation: boolean; delivered: boolean; signed: boolean; pay: { paid: boolean; montant_du: number | null } | null; bon: Bon | null };
type Pack = { tour: { id: string; name: string; date: string; transporteur: boolean; carrier: string; driver: string }; clients: PC[]; at: string };
type VinStep = { blob?: string; read?: string; state?: "ok" | "diff" | "unread" | "later"; typed?: string; skipped?: boolean };
type Draft = { vin?: VinStep; photos: { vehicule: string[]; identite: string[]; paiement: string[] }; payment?: { mode: string; amount: string } };
type Op = { id: string; k: string; client_id: string; label: string; created_at: string; device_at: string; body: Record<string, unknown>; status: "pending" | "sending" | "error"; error: string | null; attempts: number; last_try: number };
type Sent = { id: string; client_id: string; label: string; signed_at: string; sent_at: string; warnings: string[]; pdf_url: string | null };
type BlobRec = { id: string; blob: Blob; path: string | null };
type Engine = {
  uid(): string; kvGet<T>(key: string): Promise<T | null>; kvSet(key: string, v: unknown): Promise<void>; kvDel(key: string): Promise<void>;
  putBlob(b: Blob): Promise<string>; getBlob(id: string): Promise<BlobRec | undefined>; delBlob(id: string): Promise<void>;
  addOp(op: Omit<Op, "status" | "error" | "attempts" | "last_try">): Promise<Op>; listOps(k?: string): Promise<Op[]>;
  upload(k: string, id: string): Promise<string>; sync(o?: { force?: boolean }): Promise<{ sent: number; failed: number; left: number; offline: boolean }>;
};
type PhotoKind = keyof Draft["photos"];
declare global { interface Window { NDLivraison?: Engine } }

const NEODRIVE_TEL = "0689781710";
const ORANGE = "#e8592a", GREEN = "#067647", RED = "#b42318", AMBER = "#7a4b00";
const PAY: [string, string][] = [["deja", "✅ Déjà payé"], ["especes", "💶 Espèces"], ["virement", "🏦 Virement"], ["carte", "💳 Carte"], ["cheque", "🧾 Chèque"], ["autre", "Autre"]];
const PHOTOS: [PhotoKind, string][] = [["vehicule", "🚗 Véhicule livré"], ["identite", "🪪 Pièce d’identité"], ["paiement", "💶 Preuve de paiement"]];
const emptyDraft = (): Draft => ({ photos: { vehicule: [], identite: [], paiement: [] } });
const tidy = (v: string, n: number) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, n);
const eur = (n: number | null | undefined) => n == null ? "" : `${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;
const hm = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i;

const card: React.CSSProperties = { background: "#fff", border: "1px solid #ece6dd", borderRadius: 18, padding: 14, display: "grid", gap: 10 };
const big = (bg = ORANGE, color = "#fff"): React.CSSProperties => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", minHeight: 58, padding: "12px 14px", fontSize: 18, fontWeight: 800, borderRadius: 14, border: bg === "#fff" ? "2px solid #d8d2c8" : 0, background: bg, color, cursor: "pointer", textAlign: "center", textDecoration: "none", boxSizing: "border-box", fontFamily: "inherit", lineHeight: 1.2 });
const two: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 };
const link: React.CSSProperties = { background: "none", border: 0, color: "#1e3a8a", fontWeight: 700, fontSize: 16, padding: "8px 2px", textDecoration: "underline", cursor: "pointer", textAlign: "left" };

/** Charge la file d’envoi (/livraison-outbox.js, gardée par le service worker pour le hors-ligne). */
let engineP: Promise<Engine> | null = null;
function engine(): Promise<Engine> {
  if (engineP) return engineP;
  engineP = new Promise((ok, ko) => {
    if (window.NDLivraison) return ok(window.NDLivraison);
    const s = document.createElement("script"); s.src = "/livraison-outbox.js";
    s.onload = () => window.NDLivraison ? ok(window.NDLivraison) : ko(new Error("file d’envoi"));
    s.onerror = () => { engineP = null; ko(new Error("Application incomplète : ouvrez-la une fois avec du réseau.")); };
    document.head.appendChild(s);
  });
  return engineP;
}

/** Photo réduite (≤ 1600 px, JPEG) : légère à garder et à envoyer, numéro toujours lisible. */
async function shrink(file: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error("photo")), "image/jpeg", 0.8));
  } catch { return file; }
}

/** Position GPS seulement si le chauffeur l’a acceptée sur la page tournée (5 s max, jamais bloquant). */
function getPos(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  return new Promise(ok => {
    try { if (localStorage.getItem("nd_geo") !== "oui" || !navigator.geolocation) return ok(null); } catch { return ok(null); }
    const t = setTimeout(() => ok(null), 5000);
    navigator.geolocation.getCurrentPosition(p => { clearTimeout(t); ok({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); }, () => { clearTimeout(t); ok(null); }, { enableHighAccuracy: true, maximumAge: 120000, timeout: 4500 });
  });
}

/** Deux boutons égaux : appareil photo (capture directe) ou galerie. */
function Photo({ onFile, busy, cam = "📷 Prendre une photo", gal = "🖼️ Depuis la galerie" }: { onFile: (f: File) => void; busy?: boolean; cam?: string; gal?: string }) {
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); };
  return <div style={{ ...two, opacity: busy ? .6 : 1 }}>
    <label style={{ ...big(), fontSize: 16, minHeight: 64 }}>{busy ? "…" : cam}<input type="file" accept="image/*" capture="environment" hidden disabled={busy} onChange={pick} /></label>
    <label style={{ ...big("#fff", "#141414"), fontSize: 16, minHeight: 64 }}>{busy ? "…" : gal}<input type="file" accept="image/*" hidden disabled={busy} onChange={pick} /></label>
  </div>;
}

function Thumb({ id, onRemove }: { id: string; onRemove?: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let u = ""; engine().then(E => E.getBlob(id)).then(r => { if (r) { u = URL.createObjectURL(r.blob); setUrl(u); } }).catch(() => null); return () => { if (u) URL.revokeObjectURL(u); }; }, [id]);
  return <span style={{ position: "relative", display: "inline-block" }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- miniature locale (blob:) */}
    {url ? <img src={url} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10, border: "1px solid #ddd" }} /> : <span style={{ display: "inline-block", width: 64, height: 64, borderRadius: 10, background: "#eee" }} />}
    {onRemove ? <button onClick={onRemove} aria-label="Retirer" style={{ position: "absolute", top: -6, right: -6, width: 24, height: 24, borderRadius: 12, border: 0, background: RED, color: "#fff", fontWeight: 900, cursor: "pointer" }}>×</button> : null}
  </span>;
}

function Step({ n, title, done, warn, children }: { n: number; title: string; done: boolean; warn?: boolean; children: React.ReactNode }) {
  return <section style={{ ...card, borderColor: done ? "#a6e3b8" : warn ? "#fecdca" : "#ece6dd" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ width: 34, height: 34, flex: "0 0 34px", borderRadius: 17, display: "grid", placeItems: "center", fontWeight: 900, background: done ? GREEN : warn ? RED : "#f1ede7", color: done || warn ? "#fff" : "#141414" }}>{done ? "✓" : warn ? "!" : n}</span>
      <b style={{ fontSize: 18 }}>{title}</b>
    </div>
    {children}
  </section>;
}

export default function Livraison() {
  const [E, setE] = useState<Engine | null>(null);
  const [k, setK] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [pack, setPack] = useState<Pack | null>(null); const [ops, setOps] = useState<Op[]>([]); const [sent, setSent] = useState<Sent[]>([]);
  const [online, setOnline] = useState(true); const [syncing, setSyncing] = useState(false); const [showQueue, setShowQueue] = useState(false);
  const [view, setView] = useState<{ cid: string; mode: "card" | "sign" | "done" } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState(""); const [showBon, setShowBon] = useState(false); const [typing, setTyping] = useState(false);
  const kRef = useRef("");

  const refreshLocal = useCallback(async (e: Engine, key: string) => {
    const [o, s] = await Promise.all([e.listOps(key), e.kvGet<Sent[]>("sent:" + key)]);
    setOps(o); setSent(s || []);
  }, []);
  const api = useCallback(async (body: object) => {
    const r = await fetch("/api/chauffeur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k: kRef.current, ...body }) });
    const j = await r.json().catch(() => null);
    if (!j?.ok) throw new Error(j?.error || "Erreur serveur");
    return j;
  }, []);
  const loadPack = useCallback(async (e: Engine, key: string) => {
    if (!navigator.onLine) return;
    try { const j = await api({ action: "offline_pack" }); const p: Pack = { tour: j.tour, clients: j.clients, at: j.at }; setPack(p); await e.kvSet("pack:" + key, p); setErr(""); }
    catch (x) { if (!(x instanceof TypeError)) setMsg("⚠️ " + (x as Error).message); }
  }, [api]);
  const sync = useCallback(async (force = false) => {
    const e = E; if (!e || !kRef.current) return;
    setSyncing(true);
    try {
      const r = await e.sync({ force });
      await refreshLocal(e, kRef.current);
      if (r && r.sent) await loadPack(e, kRef.current);
    } catch { /* gardé pour plus tard */ } finally { setSyncing(false); }
  }, [E, refreshLocal, loadPack]);

  // Démarrage : lien (?k=) ou dernier lien utilisé, données gardées, service worker, envoi de ce qui attend.
  useEffect(() => {
    let alive = true;
    setOnline(navigator.onLine);
    (async () => {
      let e: Engine;
      try { e = await engine(); } catch (x) { setErr((x as Error).message); return; }
      if (!alive) return;
      const url = new URL(window.location.href);
      let key = url.searchParams.get("k") || "";
      if (key) await e.kvSet("last_k", key);
      else { key = (await e.kvGet<string>("last_k")) || ""; if (key) { url.searchParams.set("k", key); window.history.replaceState(null, "", url.pathname + url.search); } }
      if (!key) { setErr("Ouvrez une première fois le lien de mission envoyé par NeoDrive (avec du réseau)."); return; }
      kRef.current = key; setK(key); setE(e);
      const cached = await e.kvGet<Pack>("pack:" + key);
      if (cached) setPack(cached);
      const ds: Record<string, Draft> = {};
      for (const c of cached?.clients || []) { const d = await e.kvGet<Draft>(`draft:${key}:${c.id}`); if (d) ds[c.id] = d; }
      setDrafts(ds);
      await refreshLocal(e, key);
      await loadPack(e, key);
      if (!cached && !navigator.onLine) setErr("Pas de réseau et aucune donnée gardée : ouvrez l’application une première fois avec du réseau.");
      try { await navigator.storage?.persist?.(); } catch { /* facultatif */ }
    })();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/livraison-sw.js", { scope: "/chauffeur/livraison" }).then(async () => {
        const reg = await navigator.serviceWorker.ready;
        const urls = [window.location.pathname, ...performance.getEntriesByType("resource").map(x => x.name).filter(u => u.startsWith(window.location.origin) && !u.includes("/api/"))];
        reg.active?.postMessage({ type: "cache", urls });
      }).catch(() => null);
    }
    return () => { alive = false; };
  }, [refreshLocal, loadPack]);

  // Drafts gardés pour les clients chargés après le démarrage
  useEffect(() => {
    if (!E || !pack) return;
    (async () => { const ds: Record<string, Draft> = {}; for (const c of pack.clients) { const d = await E.kvGet<Draft>(`draft:${kRef.current}:${c.id}`); if (d) ds[c.id] = d; } setDrafts(x => ({ ...ds, ...x })); })();
  }, [E, pack]);

  // Réseau : envoi dès qu’il revient, puis toutes les 30 s tant qu’il reste quelque chose ; mise à jour des autres onglets.
  useEffect(() => {
    if (!E) return;
    const on = () => { setOnline(true); sync(); loadPack(E, kRef.current); };
    const off = () => setOnline(false);
    const vis = () => { if (document.visibilityState === "visible") { setOnline(navigator.onLine); sync(); } };
    window.addEventListener("online", on); window.addEventListener("offline", off); document.addEventListener("visibilitychange", vis);
    let bc: BroadcastChannel | null = null;
    try { bc = new BroadcastChannel("nd-livraison"); bc.onmessage = () => refreshLocal(E, kRef.current); } catch { /* ancien navigateur */ }
    sync();
    const it = setInterval(() => { if (navigator.onLine) sync(); }, 30000);
    const it2 = setInterval(() => { if (document.visibilityState === "visible") loadPack(E, kRef.current); }, 120000);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); document.removeEventListener("visibilitychange", vis); bc?.close(); clearInterval(it); clearInterval(it2); };
  }, [E, sync, loadPack, refreshLocal]);

  const saveDraft = async (cid: string, fn: (d: Draft) => Draft) => {
    const next = fn(drafts[cid] || emptyDraft());
    setDrafts(x => ({ ...x, [cid]: next }));
    if (E) await E.kvSet(`draft:${kRef.current}:${cid}`, next);
  };
  const run = async (key: string, fn: () => Promise<string | void>) => { setBusy(key); setMsg(""); try { const m = await fn(); if (m) setMsg(m); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(""); } };

  if (err && !pack) return <Shell><section style={card}><b style={{ fontSize: 20 }}>🚚 NeoDrive Livraison</b><p style={{ margin: 0 }}>{err}</p><a href={`tel:${NEODRIVE_TEL}`} style={big("#fff", "#141414")}>📞 Appeler NeoDrive</a></section></Shell>;
  if (!pack || !E) return <Shell><p>Chargement…</p></Shell>;

  const carrier = pack.tour.transporteur;
  const opOf = (cid: string) => ops.find(o => o.client_id === cid);
  const sentOf = (cid: string) => sent.find(x => x.client_id === cid);
  const statusOf = (c: PC): { txt: string; color: string; bg: string } => {
    const o = opOf(c.id);
    if (o) return o.status === "error" ? { txt: "⚠️ À vérifier", color: RED, bg: "#fef3f2" } : { txt: "✍️ Signé · en attente d’envoi", color: AMBER, bg: "#fff4d6" };
    if (c.signed || sentOf(c.id)) return { txt: "✅ Envoyé", color: GREEN, bg: "#e7f6ec" };
    if (c.delivered) return { txt: "✅ Livré", color: GREEN, bg: "#e7f6ec" };
    const d = drafts[c.id];
    if (d && (d.vin || d.payment || Object.values(d.photos).some(l => l.length))) return { txt: "⏳ En cours", color: "#1e3a8a", bg: "#eef4ff" };
    return { txt: "À livrer", color: "#141414", bg: "#f1ede7" };
  };
  const waiting = ops.length, errors = ops.filter(o => o.status === "error").length;
  const waitingClients = new Set(ops.map(o => o.client_id)).size;

  // ── Bandeau : réseau et envois en attente
  const bar = <div style={{ position: "sticky", top: 0, zIndex: 20, margin: "-4px -4px 10px", padding: 4 }}>
    <button onClick={() => setShowQueue(v => !v)} style={{ ...big(!online ? "#141414" : errors ? RED : waiting ? "#fff4d6" : "#e7f6ec", !online || errors ? "#fff" : waiting ? AMBER : GREEN), minHeight: 48, fontSize: 16 }}>
      {!online ? `📴 Hors connexion — ${waitingClients} livraison${waitingClients > 1 ? "s" : ""} en attente d’envoi`
        : errors ? `⚠️ ${errors} livraison${errors > 1 ? "s" : ""} à vérifier`
          : waiting ? (syncing ? `⏳ Envoi en cours… (${waitingClients})` : `⏳ ${waitingClients} livraison${waitingClients > 1 ? "s" : ""} en attente d’envoi`)
            : "Tout est envoyé ✅"}
    </button>
    {showQueue ? <div style={{ ...card, marginTop: 6 }}>
      {ops.length ? ops.map(o => <div key={o.id} style={{ display: "grid", gap: 2, borderBottom: "1px solid #f1ede7", paddingBottom: 6 }}>
        <b>{o.label}</b>
        <small>Signé le {hm(o.device_at)} · {o.status === "sending" ? "envoi en cours…" : o.status === "error" ? "⚠️ refusé par le serveur" : online ? "en attente" : "attend le réseau"}{o.attempts ? ` · ${o.attempts} essai${o.attempts > 1 ? "s" : ""}` : ""}</small>
        {o.error ? <small style={{ color: RED }}>{o.error} — appelez NeoDrive si cela continue. La livraison reste gardée sur ce téléphone.</small> : null}
      </div>) : <small>Rien en attente sur ce téléphone.</small>}
      {sent.slice(0, 8).map(x => <small key={x.id} style={{ color: GREEN }}>✅ {x.label} : envoyé le {hm(x.sent_at)}{x.warnings.length ? <span style={{ color: RED }}> · ⚠️ {x.warnings.join(" · ")}</span> : null}</small>)}
      <button style={big()} disabled={syncing || !online || !ops.length} onClick={() => sync(true)}>{syncing ? "Envoi…" : !online ? "📴 Envoi au retour du réseau" : "📤 Envoyer maintenant"}</button>
      <small style={{ color: "#666" }}>Données de la tournée du {hm(pack.at)}. {online ? <button style={link} onClick={() => run("pack", async () => { await loadPack(E, k); return "✅ Tournée mise à jour."; })}>🔄 Mettre à jour</button> : null}</small>
    </div> : null}
  </div>;

  const sel = view ? pack.clients.find(c => c.id === view.cid) || null : null;

  // ── Écran 1 : la liste des clients
  if (!sel || !view) return <Shell>
    {bar}
    <div style={{ display: "grid", gap: 2, marginBottom: 8 }}>
      <b style={{ fontSize: 22 }}>🚚 {carrier ? `Mission ${pack.tour.carrier}` : pack.tour.name || "Ma tournée"}</b>
      <small style={{ color: "#666" }}>{pack.tour.date ? new Date(pack.tour.date + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : ""}{pack.tour.driver ? ` · ${pack.tour.driver}` : ""} · {pack.clients.filter(c => statusOf(c).color === GREEN || opOf(c.id)).length}/{pack.clients.length} livré(s)</small>
    </div>
    {msg ? <Msg m={msg} /> : null}
    <div style={{ display: "grid", gap: 10 }}>
      {pack.clients.map(c => { const st = statusOf(c); return <button key={c.id} onClick={() => { setView({ cid: c.id, mode: "card" }); setShowBon(false); setTyping(false); setMsg(""); window.scrollTo(0, 0); }} style={{ ...card, textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
          <b style={{ fontSize: 19 }}>{c.label ? `${c.label}. ` : ""}{c.name}</b>
          <span style={{ whiteSpace: "nowrap", fontSize: 13, fontWeight: 800, color: st.color, background: st.bg, borderRadius: 99, padding: "4px 10px" }}>{st.txt}</span>
        </div>
        <span style={{ fontSize: 16 }}>📍 {c.ville || c.adresse}{c.slot ? ` · 🕒 ${c.slot}` : ""}</span>
        <span style={{ fontSize: 15, color: "#555" }}>🚗 {c.modele || "Modèle ?"}{c.couleur ? ` ${c.couleur}` : ""}</span>
      </button>; })}
      {!pack.clients.length ? <section style={card}>Aucun client sur cette tournée.</section> : null}
    </div>
    <a href={`tel:${NEODRIVE_TEL}`} style={{ ...big("#fff", "#141414"), marginTop: 14 }}>📞 Appeler NeoDrive</a>
    <small style={{ display: "block", color: "#666", marginTop: 10, lineHeight: 1.4 }}>📲 Installez l’application : menu du navigateur → « Ajouter à l’écran d’accueil » (iPhone : bouton Partager → « Sur l’écran d’accueil »). Elle s’ouvre ensuite sans réseau.</small>
  </Shell>;

  const c = sel; const d = drafts[c.id] || emptyDraft(); const op = opOf(c.id); const st = statusOf(c);
  const back = () => { setView(null); setMsg(""); window.scrollTo(0, 0); };
  const mapsUrl = c.lat != null && c.lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(c.adresse)}&travelmode=driving`;
  const wazeUrl = c.lat != null && c.lng != null ? `https://waze.com/ul?ll=${c.lat},${c.lng}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(c.adresse)}&navigate=yes`;
  const vinOk = !!d.vin && (!!d.vin.blob || (d.vin.typed || "").length >= 4);

  // Étape 1 : numéro de châssis (photo lue tout de suite avec réseau, sinon à l’envoi).
  const scanVin = (f: File) => run("vin", async () => {
    const id = await E.putBlob(await shrink(f));
    if (d.vin?.blob) await E.delBlob(d.vin.blob).catch(() => null);
    await saveDraft(c.id, x => ({ ...x, vin: { blob: id, state: "later" } }));
    if (!navigator.onLine) return "📴 Photo gardée : le numéro sera lu à l’envoi.";
    try {
      const path = await E.upload(k, id);
      const j = await api({ action: "read_vin", path });
      const read: string | undefined = j.match?.vehicle?.vin || j.read?.vin || undefined;
      const state: VinStep["state"] = !read ? "unread" : !c.vin || read === c.vin ? "ok" : "diff";
      await saveDraft(c.id, x => ({ ...x, vin: { blob: id, read, state } }));
      return state === "ok" ? `✅ Numéro lu : ${read}` : state === "diff" ? `⚠️ Numéro lu ${read} : ce n’est pas celui prévu (${c.vin}). Vérifiez la voiture.` : "⚠️ Numéro illisible : reprenez la photo de plus près, ou tapez-le.";
    } catch { return "📴 Photo gardée : le numéro sera lu à l’envoi."; }
  });
  const addPhoto = (kind: PhotoKind, f: File) => run("p" + kind, async () => { const id = await E.putBlob(await shrink(f)); await saveDraft(c.id, x => ({ ...x, photos: { ...x.photos, [kind]: [...x.photos[kind], id].slice(-4) } })); return "✅ Photo gardée."; });
  const delPhoto = (kind: PhotoKind, id: string) => saveDraft(c.id, x => ({ ...x, photos: { ...x.photos, [kind]: x.photos[kind].filter(y => y !== id) } })).then(() => E.delBlob(id).catch(() => null));

  if (view.mode === "sign" && c.bon) return <Shell><SignScreen c={c} d={d} carrier={carrier} onCancel={() => setView({ cid: c.id, mode: "card" })} onSigned={async form => {
    const device_at = new Date().toISOString();
    const geo = await getPos();
    let driver = ""; try { driver = localStorage.getItem("nd_driver") || ""; } catch { /* privé */ }
    const loc = (id: string) => "local:" + id;
    const body = {
      action: "offline_deliver", client_id: c.id, driver,
      vin: { photo: d.vin?.blob ? loc(d.vin.blob) : null, typed: d.vin?.typed || null, skipped: !vinOk },
      photos: { vehicule: d.photos.vehicule.map(loc), identite: d.photos.identite.map(loc), paiement: carrier ? [] : d.photos.paiement.map(loc) },
      payment: carrier ? null : d.payment || null, sign: form, ...(geo || {}),
    };
    await E.addOp({ id: E.uid(), k, client_id: c.id, label: c.name, created_at: device_at, device_at, body });
    await E.kvDel(`draft:${k}:${c.id}`); setDrafts(x => { const y = { ...x }; delete y[c.id]; return y; });
    try { const reg = await navigator.serviceWorker?.getRegistration("/chauffeur/livraison"); await (reg as unknown as { sync?: { register(t: string): Promise<void> } } | undefined)?.sync?.register("nd-livraison"); } catch { /* Background Sync absent (iPhone) */ }
    await refreshLocal(E, k);
    setView({ cid: c.id, mode: "done" }); window.scrollTo(0, 0);
    sync();
  }} /></Shell>;

  if (view.mode === "done") return <Shell>
    {bar}
    <section style={{ ...card, background: "#e7f6ec", borderColor: "#a6e3b8", textAlign: "center" }}>
      <span style={{ fontSize: 56 }}>🎉</span>
      <b style={{ fontSize: 22 }}>Bon de livraison signé !</b>
      <span style={{ fontSize: 17 }}>Merci {c.name.split(" ")[0]}. Rendez le téléphone au chauffeur.</span>
      <b style={{ color: op ? AMBER : GREEN }}>{op ? (online ? "⏳ Envoi à NeoDrive en cours…" : "📴 Gardé sur le téléphone : envoi automatique au retour du réseau.") : "✅ Envoyé à NeoDrive."}</b>
    </section>
    <button style={{ ...big(), marginTop: 12 }} onClick={back}>➡️ Client suivant</button>
  </Shell>;

  return <Shell>
    {bar}
    <button style={{ ...link, fontSize: 17, marginBottom: 6 }} onClick={back}>← Tous les clients</button>
    <section style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
        <b style={{ fontSize: 22 }}>{c.name}</b>
        <span style={{ whiteSpace: "nowrap", fontSize: 13, fontWeight: 800, color: st.color, background: st.bg, borderRadius: 99, padding: "4px 10px" }}>{st.txt}</span>
      </div>
      <span style={{ fontSize: 17 }}>📍 {c.adresse}</span>
      {c.slot ? <span>🕒 Créneau : <b>{c.slot}</b></span> : null}
      <span style={{ color: "#555" }}>🚗 {c.modele}{c.couleur ? ` ${c.couleur}` : ""}{c.vin ? <> · <span style={{ fontFamily: "monospace" }}>{c.vin}</span></> : null}</span>
      <div style={two}>
        <a href={mapsUrl} target="_blank" rel="noreferrer" style={big("#fff", "#141414")}>🧭 Maps</a>
        <a href={wazeUrl} target="_blank" rel="noreferrer" style={big("#fff", "#141414")}>🚙 Waze</a>
      </div>
      {c.telephone ? <a href={`tel:${c.telephone.replace(/\s/g, "")}`} style={big("#fff", "#141414")}>📞 Appeler {c.name.split(" ")[0]}</a> : <small style={{ color: "#666" }}>Pas de téléphone pour ce client.</small>}
      {c.bon ? <button style={big("#fff", "#141414")} onClick={() => setShowBon(v => !v)}>📄 {showBon ? "Masquer" : "Voir"} le bon de livraison</button> : null}
      {showBon && c.bon ? <BonText c={c} vinShown={c.bon.vin} /> : null}
    </section>
    {msg ? <Msg m={msg} /> : null}

    {!c.has_reservation || !c.bon ? <section style={{ ...card, marginTop: 10, borderColor: "#fecdca", background: "#fef3f2" }}>
      <b style={{ color: RED }}>Pas de réservation liée à ce client : le bon de livraison ne peut pas être préparé.</b>
      <a href={`tel:${NEODRIVE_TEL}`} style={big()}>📞 Appeler NeoDrive</a>
    </section>
      : c.signed || op ? <section style={{ ...card, marginTop: 10, background: "#e7f6ec", borderColor: "#a6e3b8" }}>
        <b style={{ fontSize: 18, color: GREEN }}>✅ Bon de livraison signé{op ? ` le ${hm(op.device_at)}` : c.bon.signed_at ? ` le ${hm(c.bon.signed_at)}` : ""}</b>
        {op ? <span style={{ color: op.status === "error" ? RED : AMBER, fontWeight: 700 }}>{op.status === "error" ? `⚠️ ${op.error}` : online ? "⏳ Envoi à NeoDrive en cours…" : "📴 Gardé sur le téléphone : envoi automatique au retour du réseau."}</span> : <span>Rien d’autre à faire pour ce client.</span>}
        {sentOf(c.id)?.warnings.length ? <small style={{ color: RED }}>⚠️ {sentOf(c.id)!.warnings.join(" · ")}</small> : null}
      </section>
        : <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          <Step n={1} title="Scanner le numéro de châssis" done={vinOk} warn={!!d.vin?.skipped}>
            <small style={{ color: "#555" }}>Photo de la plaque du numéro de série (VIN). Fortement conseillé.</small>
            <Photo busy={busy === "vin"} onFile={scanVin} cam={d.vin?.blob ? "📷 Reprendre" : "📷 Prendre une photo"} />
            {d.vin?.blob ? <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Thumb id={d.vin.blob} /><b style={{ color: d.vin.state === "ok" ? GREEN : d.vin.state === "later" ? AMBER : RED }}>{d.vin.state === "ok" ? `✅ ${d.vin.read}` : d.vin.state === "diff" ? `⚠️ Lu ${d.vin.read}, prévu ${c.vin}` : d.vin.state === "unread" ? "⚠️ Illisible : reprenez ou tapez-le" : "📴 Lu à l’envoi"}</b></div> : null}
            {typing || d.vin?.typed ? <label style={{ display: "grid", gap: 4, fontWeight: 700 }}>Numéro de châssis (en entier, ou les 4 derniers caractères)
              <input value={d.vin?.typed || ""} inputMode="text" autoCapitalize="characters" onChange={e => { const v = tidy(e.target.value, 17); saveDraft(c.id, x => ({ ...x, vin: { ...(x.vin || {}), typed: v, skipped: false } })); }} placeholder={c.vin ? `ex. …${c.vin.slice(-4).replace(/./g, "•")}` : "17 caractères"} style={{ fontFamily: "monospace", fontSize: 20, padding: 12, borderRadius: 12, border: "1px solid #d8d2c8" }} />
              {(d.vin?.typed || "").length >= 4 && c.vin ? (c.vin.endsWith(d.vin!.typed!) ? <small style={{ color: GREEN }}>✅ C’est la bonne voiture</small> : <small style={{ color: RED }}>⚠️ Ce n’est pas le numéro prévu</small>) : null}
            </label> : <button style={link} onClick={() => setTyping(true)}>⌨️ Taper le numéro</button>}
            {!vinOk ? (d.vin?.skipped ? <b style={{ color: RED }}>⚠️ Numéro de châssis non photographié</b> : <button style={link} onClick={() => saveDraft(c.id, x => ({ ...x, vin: { ...(x.vin || {}), skipped: true } }))}>Passer (appareil photo en panne)</button>) : null}
          </Step>

          <Step n={2} title="Photos (facultatif)" done={Object.values(d.photos).some(l => l.length)}>
            {PHOTOS.filter(([kind]) => !(carrier && kind === "paiement")).map(([kind, label]) => <div key={kind} style={{ display: "grid", gap: 6 }}>
              <b>{label}{d.photos[kind].length ? ` · ✅ ${d.photos[kind].length}` : ""}</b>
              {d.photos[kind].length ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{d.photos[kind].map(id => <Thumb key={id} id={id} onRemove={() => delPhoto(kind, id)} />)}</div> : null}
              <Photo busy={busy === "p" + kind} onFile={f => addPhoto(kind, f)} />
            </div>)}
          </Step>

          {carrier ? <Step n={3} title="Paiement" done><span>Aucun paiement à encaisser : NeoDrive s’en occupe.</span></Step>
            : <Step n={3} title="Paiement" done={!!d.payment?.mode}>
              {c.pay ? <small style={{ color: "#555" }}>{c.pay.paid ? "💶 Paiement déjà reçu par NeoDrive." : `Reste à payer : ${eur(c.pay.montant_du) || "?"}`}</small> : null}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                {PAY.map(([m, label]) => <button key={m} onClick={() => saveDraft(c.id, x => ({ ...x, payment: { mode: m, amount: x.payment?.amount ?? (c.pay?.montant_du != null && !c.pay.paid ? String(c.pay.montant_du) : "") } }))} style={{ ...big(d.payment?.mode === m ? ORANGE : "#fff", d.payment?.mode === m ? "#fff" : "#141414"), fontSize: 15, minHeight: 52, padding: 6 }}>{label}</button>)}
              </div>
              {d.payment && d.payment.mode !== "deja" ? <label style={{ display: "grid", gap: 4, fontWeight: 700 }}>Montant reçu (€)
                <input inputMode="decimal" value={d.payment.amount} onChange={e => { const v = e.target.value.replace(/[^\d.,]/g, "").slice(0, 10); saveDraft(c.id, x => ({ ...x, payment: { mode: x.payment?.mode || "autre", amount: v } })); }} style={{ fontSize: 22, padding: 12, borderRadius: 12, border: "1px solid #d8d2c8" }} />
              </label> : null}
              <small style={{ color: "#666" }}>Noté pour NeoDrive (à vérifier). Rien ne change sur le bon du client.</small>
            </Step>}

          <Step n={4} title="Signature du client" done={false}>
            {!vinOk ? <small style={{ color: RED, fontWeight: 700 }}>⚠️ Numéro de châssis non photographié : vous pouvez quand même faire signer.</small> : null}
            <small style={{ color: "#555" }}>Donnez votre téléphone au client : il lit le bon de livraison et signe avec le doigt.</small>
            <button style={big()} onClick={() => { setView({ cid: c.id, mode: "sign" }); window.scrollTo(0, 0); }}>✍️ Faire signer le client</button>
          </Step>
        </div>}
    <a href={`tel:${NEODRIVE_TEL}`} style={{ ...big("#fff", "#141414"), marginTop: 14 }}>📞 Appeler NeoDrive</a>
  </Shell>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main style={{ minHeight: "100vh", background: "#f6f4f0", padding: "12px 16px calc(40px + env(safe-area-inset-bottom))", fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif", color: "#141414", boxSizing: "border-box" }}>
    <div style={{ maxWidth: 560, margin: "0 auto" }}>{children}</div>
  </main>;
}
function Msg({ m }: { m: string }) {
  const bad = m.startsWith("❌") || m.startsWith("⚠️");
  return <div style={{ margin: "10px 0", padding: 12, borderRadius: 12, fontWeight: 700, background: bad ? "#fef3f2" : "#e7f6ec", color: bad ? RED : GREEN }}>{m}</div>;
}

/** Bon de livraison tel que le client le lit (même texte que le PDF signé, avec la valeur du véhicule). */
function BonText({ c, vinShown, at }: { c: PC; vinShown: string; at?: Date }) {
  const b = c.bon!; const now = at || new Date();
  const day = now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const hour = now.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", " h ");
  const clauses = b.clauses.map((t, i) => i === 0 ? `${t} Valeur du véhicule : ${eur(b.valeur)} TTC.` : t);
  return <div style={{ display: "grid", gap: 8, background: "#fbfaf8", border: "1px solid #ece6dd", borderRadius: 14, padding: 12, fontSize: 15, lineHeight: 1.45 }}>
    <b style={{ fontSize: 17 }}>Bon de livraison</b>
    <span>👤 <b>{b.client}</b></span>
    <span>📅 Livré le {day} à {hour}{b.lieu ? `, à ${b.lieu}` : ""}</span>
    <span>🚗 {vinShown ? `${b.modele}${b.couleur ? ` · ${b.couleur}` : ""}` : b.designation || `Modèle ${b.modele}`}</span>
    <span>🔢 N° de série (VIN) : <b style={{ fontFamily: "monospace" }}>{vinShown || "non relevé"}</b></span>
    <div style={{ border: "1.5px solid #f5c2c0", borderRadius: 12, padding: 10, display: "grid", gap: 6 }}>
      <b style={{ color: RED }}>Réserve de propriété</b>
      {clauses.map((t, i) => <span key={i} style={{ fontSize: 14 }}><b>{i + 1}.</b> {t}</span>)}
    </div>
  </div>;
}

/** Écran tenu par le client : il lit le bon, coche, écrit son nom et signe au doigt. */
function SignScreen({ c, onCancel, onSigned }: { c: PC; d: Draft; carrier: boolean; onCancel: () => void; onSigned: (form: { accept: boolean; name: string; remarks: string; checks: Record<string, boolean>; email: string; signature: string }) => Promise<void> }) {
  const b = c.bon!;
  const [ck, setCk] = useState<Record<string, boolean>>(() => Object.fromEntries(b.checks.map(x => [x.id, true])));
  const [name, setName] = useState(b.client); const [remarks, setRemarks] = useState(""); const [email, setEmail] = useState("");
  const [accept, setAccept] = useState(false); const [sig, setSig] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [at] = useState(() => new Date());
  const emailOk = !email.trim() || EMAIL.test(email.trim());
  const can = accept && !!sig && name.trim().length >= 3 && emailOk && !busy;
  const box: React.CSSProperties = { ...card, gap: 8 };
  return <div style={{ display: "grid", gap: 12 }}>
    <button style={{ ...link, fontSize: 17 }} onClick={onCancel}>← Retour (chauffeur)</button>
    <div style={{ background: ORANGE, color: "#fff", borderRadius: 16, padding: 14, fontSize: 18, fontWeight: 800, textAlign: "center" }}>👋 Bonjour {b.client.split(" ")[0]} ! Lisez et signez votre bon de livraison.</div>
    <BonText c={c} vinShown={b.vin} at={at} />
    <div style={box}>
      <b>État du véhicule et éléments remis</b>
      {b.checks.map(x => <label key={x.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 16 }}><input type="checkbox" checked={!!ck[x.id]} onChange={e => setCk({ ...ck, [x.id]: e.target.checked })} style={{ width: 24, height: 24, flex: "0 0 24px" }} />{x.label}</label>)}
      <small style={{ color: "#666" }}>Décochez ce qui ne vous a pas été remis.</small>
      <label style={{ display: "grid", gap: 4, fontWeight: 600 }}>Remarques sur l’état du véhicule (facultatif)<textarea rows={2} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Ex. petite rayure porte gauche" style={{ padding: 12, borderRadius: 10, border: "1px solid #d8d2c8", fontSize: 16, font: "inherit" }} /></label>
    </div>
    <div style={box}>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 17, fontWeight: 700 }}><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} style={{ width: 26, height: 26, flex: "0 0 26px" }} />J’ai bien reçu mon véhicule et j’accepte la réserve de propriété ci-dessus</label>
      {!b.has_email ? <label style={{ display: "grid", gap: 4, fontWeight: 600 }}>Votre e-mail pour recevoir le PDF (facultatif)<input type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nom@exemple.fr" style={{ padding: 12, borderRadius: 10, border: "1px solid #d8d2c8", fontSize: 17 }} />{!emailOk ? <small style={{ color: RED }}>Cette adresse e-mail semble incomplète.</small> : null}</label> : null}
      <label style={{ display: "grid", gap: 4, fontWeight: 600 }}>Votre nom et prénom<input value={name} onChange={e => setName(e.target.value)} style={{ padding: 12, borderRadius: 10, border: "1px solid #d8d2c8", fontSize: 17 }} /></label>
      <b>Votre signature</b>
      <SignaturePad onChange={setSig} height={200} />
      {err ? <b style={{ color: RED }}>{err}</b> : null}
      <button style={{ ...big(), opacity: can ? 1 : .5 }} disabled={!can} onClick={async () => { setBusy(true); setErr(""); try { await onSigned({ accept, name: name.trim(), remarks: remarks.trim(), checks: ck, email: email.trim(), signature: sig! }); } catch (e) { setErr("Enregistrement impossible : " + (e as Error).message); setBusy(false); } }}>{busy ? "Enregistrement…" : "✍️ Je signe le bon de livraison"}</button>
      <small style={{ color: "#666" }}>En signant, vous confirmez avoir reçu ce véhicule, sous réserve de vos remarques. C’est le seul document à signer : vous le recevez ensuite par e-mail si nous avons votre adresse.</small>
    </div>
  </div>;
}
