"use client";
import { useCallback, useEffect, useState } from "react";
import s from "./espace.module.css";
import { supabase } from "../../lib/supabase";
import { SAV_CATEGORIES } from "../../lib/sav-center";
import { CONTACT_PHONE, CONTACT_TEL } from "../../lib/espace-guide";

/** Éléments communs des espaces sécurisés « Mon espace » (client) et « NeoDrive Pro » (revendeur). */
export type Kind = "client" | "pro";
export type Account = { id: number; kind: Kind; name: string; company: string; phone: string };
export type DocRow = { id: string; type: string; label: string; file_name: string | null; size: number | null; status: string; status_label: string; note: string | null; at: string };
export type DocType = { key: string; label: string; hint: string };
export type SavRow = { reference: string; category: string; description: string; status: string; created_at: string; for_customer?: string };

const APP_NAME: Record<Kind, string> = { client: "NeoDrive — Mon espace", pro: "NeoDrive Pro" };
const HOME: Record<Kind, string> = { client: "/mon-espace", pro: "/espace-revendeur" };
const SW: Record<Kind, string> = { client: "/mon-espace-sw.js", pro: "/espace-revendeur-sw.js" };

export const frDate = (d: string | null | undefined) => d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) : "—";
export const eur = (n: unknown) => n == null || n === "" ? "—" : `${Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €`;

/** Mode support du fondateur : ?support=<numéro de compte> + code fondateur gardé dans l'onglet (nd_pc). */
function supportParams(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  const id = new URLSearchParams(location.search).get("support");
  if (!id) return {};
  let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* navigation privée */ }
  return pc ? { support_account: Number(id), passcode: pc } : {};
}

export function makeApi(kind: Kind) {
  return async function api<T = any>(action: string, body: Record<string, unknown> = {}): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
    const r = await fetch("/api/espace", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", cache: "no-store", body: JSON.stringify({ ...supportParams(), action, kind, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Connexion impossible : vérifiez le réseau." }));
    if (!j.ok) throw Object.assign(new Error(j.error || "Erreur"), { status: r.status, logout: !!j.logout });
    return j as T;
  };
}
export type Api = ReturnType<typeof makeApi>;

/** Compte connecté : undefined = chargement, null = pas connecté. */
export function useAccount(api: Api) {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [support, setSupport] = useState(false);
  const load = useCallback(async () => {
    try { const j = await api<{ account: Account | null; support: boolean }>("me"); setAccount(j.account); setSupport(j.support); }
    catch { setAccount(null); }
  }, [api]);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect -- chargement initial depuis l'API
  return { account, setAccount, support, reload: load };
}

export function Header({ kind, account, api, support, children }: { kind: Kind; account?: Account | null; api?: Api; support?: boolean; children?: React.ReactNode }) {
  const logout = async () => { try { if (api && !support) await api("logout"); } catch { /* déjà déconnecté */ } location.href = HOME[kind]; };
  const who = account ? (kind === "pro" ? [account.company, account.name].filter(Boolean).join(" · ") : account.name) || account.phone : "";
  return <header className={s.top}>
    <a className={`${s.logo} ${kind === "pro" ? s.logoPro : ""}`} href={HOME[kind]} aria-label="Accueil">N</a>
    <div className={s.brand}><strong>{kind === "pro" ? "NeoDrive Pro" : "Mon espace NeoDrive"}</strong><small>{who || (kind === "pro" ? "Espace revendeurs" : "Votre voiture, vos documents")}</small></div>
    {children}
    {account && !support && <button className={s.ghost} onClick={logout}>Déconnexion</button>}
  </header>;
}

export function Loading({ kind }: { kind: Kind }) { return <main className={s.page}><Header kind={kind} /><p className={s.muted}>Chargement…</p></main>; }

/** Connexion : numéro de portable → code à 6 chiffres par SMS. Message neutre : on ne dit jamais si le numéro existe. */
export function Login({ kind, api, onDone, footer }: { kind: Kind; api: Api; onDone: (a: Account) => void; footer?: React.ReactNode }) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState(""); const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [info, setInfo] = useState("");
  const key = `nd_espace_${kind}_tel`;
  // eslint-disable-next-line react-hooks/set-state-in-effect -- dernier numéro saisi (navigateur uniquement)
  useEffect(() => { try { setPhone(localStorage.getItem(key) || ""); } catch { /* privé */ } }, [key]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const ask = () => run(async () => {
    const j = await api<{ message: string }>("request_code", { phone });
    try { localStorage.setItem(key, phone); } catch { /* privé */ }
    setInfo(j.message); setCode(""); setStep("code");
  });
  const verify = () => run(async () => { const j = await api<{ account: Account }>("verify", { phone, code }); onDone(j.account); });
  return <main className={s.page}>
    <UpdateBanner kind={kind} />
    <Header kind={kind} />
    <InstallCard kind={kind} />
    <h1 className={s.h1}>Connexion</h1>
    <p className={s.sub}>{kind === "pro"
      ? "Réservé aux revendeurs et partenaires NeoDrive. Entrez le numéro de portable que vous nous avez donné : vous recevez un code par SMS."
      : "Entrez le numéro de portable donné lors de votre réservation : vous recevez un code par SMS. Aucun mot de passe à retenir."}</p>
    {step === "phone" && <form className={s.card} onSubmit={e => { e.preventDefault(); ask(); }}>
      <label className={s.label} htmlFor="tel">Numéro de portable</label>
      <input id="tel" className={s.input} value={phone} onChange={e => setPhone(e.target.value)} placeholder="06 12 34 56 78" autoComplete="tel" inputMode="tel" required />
      {err && <div className={s.err}>{err}</div>}
      <button className={`${s.btn} ${kind === "pro" ? s.btnPro : ""}`} disabled={busy || phone.replace(/\D/g, "").length < 9}>{busy ? "Envoi…" : "Recevoir mon code"}</button>
    </form>}
    {step === "code" && <form className={s.card} onSubmit={e => { e.preventDefault(); verify(); }}>
      {info && <div className={s.info}>{info}</div>}
      <label className={s.label} htmlFor="code">Code reçu par SMS</label>
      <input id="code" className={`${s.input} ${s.code}`} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" required autoFocus />
      {err && <div className={s.err}>{err}</div>}
      <button className={`${s.btn} ${kind === "pro" ? s.btnPro : ""}`} disabled={busy || code.length !== 6}>{busy ? "Vérification…" : "Se connecter"}</button>
      <div className={s.between} style={{ marginTop: 8 }}>
        <button type="button" className={s.ghost} onClick={() => { setStep("phone"); setErr(""); }}>‹ Changer de numéro</button>
        <button type="button" className={s.ghost} onClick={ask} disabled={busy}>Renvoyer le code</button>
      </div>
    </form>}
    {footer}
    <p className={s.sep}>Besoin d&apos;aide ? <a className={s.ghost} href={`tel:${CONTACT_TEL}`}>{CONTACT_PHONE}</a></p>
    <p className={s.muted} style={{ textAlign: "center" }}>Vos documents sont stockés dans un espace privé et chiffré, visible seulement par vous et l&apos;équipe NeoDrive. <a href="/politique-de-confidentialite" className={s.ghost} style={{ padding: 0, fontSize: 13 }}>Confidentialité</a></p>
  </main>;
}

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** « Installer l'application » : bouton Android, mode d'emploi iPhone. Enregistre le service worker de l'espace. */
export function InstallCard({ kind }: { kind: Kind }) {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [ios, setIos] = useState(false); const [hidden, setHidden] = useState(true); const [done, setDone] = useState(false);
  const xKey = `nd_espace_${kind}_install_x`;
  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    let dismissed = false; try { dismissed = Date.now() - Number(localStorage.getItem(xKey) || 0) < 7 * 86400e3; } catch { /* privé */ }
    if (standalone || dismissed) return;
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- détection du navigateur, impossible côté serveur
    if (isIos) { setIos(true); setHidden(false); }
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); setHidden(false); };
    const onInstalled = () => { setDone(true); setEvt(null); };
    window.addEventListener("beforeinstallprompt", onBip); window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("appinstalled", onInstalled); };
  }, [kind, xKey]);
  const close = () => { setHidden(true); try { localStorage.setItem(xKey, String(Date.now())); } catch { /* privé */ } };
  if (done) return <div className={s.ok}>✅ Application installée : retrouvez « {APP_NAME[kind]} » sur l&apos;écran d&apos;accueil.</div>;
  if (hidden || (!evt && !ios)) return null;
  return <div className={s.install} role="region" aria-label="Installer l'application">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/app-icon-192.png" alt="" />
    <div style={{ flex: 1 }}>
      <b>Installer l&apos;application</b>
      {evt ? <>
        <p>{APP_NAME[kind]} sur l&apos;écran d&apos;accueil, comme une vraie application.</p>
        <button className={`${s.btn} ${s.small}`} onClick={async () => { await evt.prompt(); const c = await evt.userChoice.catch(() => ({ outcome: "" })); if (c.outcome === "accepted") setDone(true); setEvt(null); }}>Installer</button>
      </> : <p>Sur iPhone, dans <b>Safari</b> : touchez <b>Partager</b> (carré avec une flèche) puis <b>« Sur l&apos;écran d&apos;accueil »</b>.</p>}
    </div>
    <button style={{ background: "none", border: 0, color: "#a59c92", fontSize: 20, cursor: "pointer" }} onClick={close} aria-label="Fermer">✕</button>
  </div>;
}

export type NavItem = { key: string; icon: string; label: string };
export function BottomNav({ items, cur, onGo, kind }: { items: NavItem[]; cur: string; onGo: (k: string) => void; kind: Kind }) {
  return <nav className={s.nav} aria-label="Sections"><div className={s.navIn}>
    {items.map(i => <button key={i.key} className={`${s.navBtn} ${cur === i.key ? (kind === "pro" ? s.navOnPro : s.navOn) : ""}`} onClick={() => onGo(i.key)} aria-current={cur === i.key ? "page" : undefined}>
      <span aria-hidden>{i.icon}</span><span>{i.label}</span>
    </button>)}
  </div></nav>;
}

/** Section active, gardée dans l'adresse (#documents…) pour le bouton retour du téléphone. */
export function useSection(keys: string[], first: string) {
  const [cur, setCur] = useState(first);
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); setCur(keys.includes(h) ? h : first); };
    read(); window.addEventListener("hashchange", read); return () => window.removeEventListener("hashchange", read);
  }, [keys, first]);
  const go = (k: string) => { if (location.hash.slice(1) !== k) location.hash = k; setCur(k); window.scrollTo({ top: 0 }); };
  return [cur, go] as const;
}

/** Ouvre un fichier privé : le serveur vérifie l'appartenance puis renvoie un lien signé de quelques minutes. */
export function OpenFile({ api, action, id, label = "Ouvrir" }: { api: Api; action: string; id: string | number; label?: string }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const open = async () => {
    setBusy(true); setErr("");
    const w = window.open("", "_blank");
    try { const j = await api<{ url: string }>(action, { id }); if (w) w.location.href = j.url; else location.href = j.url; }
    catch (e) { w?.close(); setErr((e as Error).message); }
    setBusy(false);
  };
  return <span style={{ textAlign: "right" }}><button className={s.linkBtn} onClick={open} disabled={busy}>{busy ? "…" : label}</button>{err && <div className={s.muted} style={{ color: "#9b1c1c" }}>{err}</div>}</span>;
}

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.heic,.heif,application/pdf,image/jpeg,image/png,image/heic,image/heif";
const contentTypeFor = (f: File) => f.type || ({ pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", heic: "image/heic", heif: "image/heif" } as Record<string, string>)[(f.name.split(".").pop() || "").toLowerCase()] || "application/octet-stream";

/** Mes documents : envoi sécurisé (stockage privé) + liste de ce qui a été reçu. */
export function DocsUpload({ api, docs, types, support, onChange, kind }: { api: Api; docs: DocRow[]; types: DocType[]; support: boolean; onChange: () => void; kind: Kind }) {
  const [type, setType] = useState(types[0]?.key || "");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [okMsg, setOk] = useState(""); const [inputKey, setInputKey] = useState(0);
  const send = async () => {
    setBusy(true); setErr(""); setOk("");
    let sent = 0;
    try {
      for (const f of files) {
        if (f.size > 15 * 1024 * 1024) throw new Error(`${f.name} : 15 Mo maximum.`);
        const u = await api<{ id: string; bucket: string; path: string; token: string; content_type: string }>("doc_upload_url", { doc_type: type, name: f.name, mime: f.type, size: f.size });
        const { error } = await supabase.storage.from(u.bucket).uploadToSignedUrl(u.path, u.token, f, { contentType: u.content_type || contentTypeFor(f) });
        if (error) throw new Error(`${f.name} : envoi impossible, réessayez.`);
        await api("doc_confirm", { id: u.id });
        sent++;
      }
      setOk(sent > 1 ? `${sent} fichiers envoyés. Merci !` : "Document envoyé. Merci !"); setFiles([]); setInputKey(k => k + 1);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false); if (sent) onChange();
  };
  const del = async (id: string) => { if (!confirm("Supprimer ce document ?")) return; try { await api("doc_delete", { id }); onChange(); } catch (e) { setErr((e as Error).message); } };
  const hint = types.find(t => t.key === type)?.hint;
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>📤 Envoyer un document</h2>
      {support ? <p className={s.muted}>Mode support : l&apos;envoi est désactivé.</p> : <>
        <label className={s.label} htmlFor="dt">Type de document</label>
        <select id="dt" className={s.select} value={type} onChange={e => setType(e.target.value)}>{types.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
        {hint && <p className={s.muted} style={{ marginTop: -6 }}>{hint}</p>}
        <input key={inputKey} className={s.file} type="file" accept={ACCEPT} multiple onChange={e => setFiles(Array.from(e.target.files || []).slice(0, 6))} />
        <p className={s.muted}>PDF, JPG, PNG ou HEIC · 15 Mo maximum par fichier · photo bien nette, document en entier.</p>
        {err && <div className={s.err}>{err}</div>}
        {okMsg && <div className={s.ok}>{okMsg}</div>}
        <button className={`${s.btn} ${kind === "pro" ? s.btnPro : ""}`} disabled={busy || !files.length} onClick={send}>{busy ? "Envoi sécurisé…" : files.length > 1 ? `Envoyer ${files.length} fichiers` : "Envoyer"}</button>
      </>}
      <p className={s.muted} style={{ marginTop: 10 }}>🔒 Stockage privé : vos fichiers ne sont jamais publics. Seule l&apos;équipe NeoDrive peut les consulter.</p>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>Documents envoyés</h2>
      {!docs.length ? <p className={s.muted}>Aucun document envoyé pour le moment.</p> : <ul className={s.list}>{docs.map(d => <li key={d.id}>
        <div style={{ minWidth: 0 }}><b>{d.label}</b><div className={s.muted}>{frDate(d.at)} · <span className={`${s.badge} ${d.status === "valide" ? s.bOk : d.status === "refuse" ? s.bBad : s.bLive}`}>{d.status_label}</span></div>{d.note && <div className={s.muted} style={{ color: "#9b1c1c" }}>{d.note}</div>}</div>
        <div className={s.row} style={{ flexWrap: "nowrap" }}><OpenFile api={api} action="doc_url" id={d.id} />{!support && d.status !== "valide" && <button className={s.ghost} onClick={() => del(d.id)} aria-label="Supprimer">✕</button>}</div>
      </li>)}</ul>}
    </section>
  </>;
}

/** Demande SAV : description + photos (stockage SAV privé), ticket suivi par l'équipe. */
export function SavForm({ api, list, support, onDone, kind }: { api: Api; list: SavRow[]; support: boolean; onDone: () => void; kind: Kind }) {
  const [category, setCategory] = useState(SAV_CATEGORIES[0]); const [description, setDescription] = useState(""); const [vin, setVin] = useState(""); const [customer, setCustomer] = useState("");
  const [files, setFiles] = useState<File[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [okMsg, setOk] = useState(""); const [inputKey, setInputKey] = useState(0);
  const send = async () => {
    setBusy(true); setErr(""); setOk("");
    try {
      const init = await api<{ ref: string; folder: string; sig: string; bucket: string; uploads: { index: number; path: string; token: string; content_type: string }[] }>("sav_upload_url", { files: files.map(f => ({ name: f.name, type: f.type, size: f.size })) });
      for (const u of init.uploads) {
        const f = files[u.index];
        const { error } = await supabase.storage.from(init.bucket).uploadToSignedUrl(u.path, u.token, f, { contentType: u.content_type || contentTypeFor(f) });
        if (error) throw new Error(`${f.name} : envoi impossible, réessayez.`);
      }
      const j = await api<{ reference: string }>("sav_create", { ref: init.ref, folder: init.folder, sig: init.sig, category, description, vin, customer });
      setOk(`Demande ${j.reference} envoyée. Un technicien NeoDrive vous rappelle rapidement.`); setDescription(""); setVin(""); setCustomer(""); setFiles([]); setInputKey(k => k + 1); onDone();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🛠️ Nouvelle demande SAV</h2>
      {support ? <p className={s.muted}>Mode support : l&apos;envoi est désactivé.</p> : <form onSubmit={e => { e.preventDefault(); send(); }}>
        {kind === "pro" && <><label className={s.label} htmlFor="cu">Client concerné (nom, ville)</label><input id="cu" className={s.input} value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Ex. M. Martin, Lyon" /></>}
        <label className={s.label} htmlFor="ca">Sujet</label>
        <select id="ca" className={s.select} value={category} onChange={e => setCategory(e.target.value)}>{SAV_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        <label className={s.label} htmlFor="de">Que se passe-t-il ?</label>
        <textarea id="de" className={s.area} value={description} onChange={e => setDescription(e.target.value)} placeholder="Décrivez le problème : quand, comment, voyant ou code affiché à l'écran…" required />
        <label className={s.label} htmlFor="vi">Numéro de série (VIN) <span className={s.muted}>· facultatif</span></label>
        <input id="vi" className={s.input} value={vin} onChange={e => setVin(e.target.value.toUpperCase())} placeholder="Sur la carte grise, case E" autoCapitalize="characters" />
        <label className={s.label}>Photos <span className={s.muted}>· 6 maximum, 15 Mo chacune</span></label>
        <input key={inputKey} className={s.file} type="file" accept="image/*,.heic,.heif" multiple onChange={e => setFiles(Array.from(e.target.files || []).slice(0, 6))} />
        {err && <div className={s.err}>{err}</div>}
        {okMsg && <div className={s.ok}>{okMsg}</div>}
        <button className={`${s.btn} ${kind === "pro" ? s.btnPro : ""}`} disabled={busy || description.trim().length < 10}>{busy ? "Envoi…" : "Envoyer la demande"}</button>
        <p className={s.muted} style={{ marginTop: 10 }}>En cas de fumée, d&apos;odeur de brûlé ou de problème de freinage : n&apos;utilisez plus la voiture et appelez-nous au {CONTACT_PHONE}.</p>
      </form>}
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>Mes demandes</h2>
      {!list.length ? <p className={s.muted}>Aucune demande pour le moment.</p> : <ul className={s.list}>{list.map(t => <li key={t.reference}>
        <div style={{ minWidth: 0 }}><b>{t.reference}</b> · {t.category}{t.for_customer ? <div className={s.muted}>{t.for_customer}</div> : null}<div className={s.muted}>{frDate(t.created_at)} — {t.description.slice(0, 90)}{t.description.length > 90 ? "…" : ""}</div></div>
        <span className={`${s.badge} ${/Résolu|Clôturé/.test(t.status) ? s.bOk : s.bLive}`}>{t.status}</span>
      </li>)}</ul>}
    </section>
  </>;
}

export function ContactCard({ kind }: { kind: Kind }) {
  return <section className={s.card}>
    <h2 className={s.h2} style={{ marginTop: 0 }}>📞 Nous contacter</h2>
    <p className={s.sub}>{kind === "pro" ? "Votre interlocuteur revendeurs, du lundi au samedi." : "Une question sur votre commande, votre livraison ou votre voiture ? Nous sommes là."}</p>
    <div className={s.row}>
      <a className={`${s.btn} ${kind === "pro" ? s.btnPro : ""}`} style={{ flex: 1 }} href={`tel:${CONTACT_TEL}`}>Appeler le {CONTACT_PHONE}</a>
    </div>
    <p className={s.muted} style={{ marginTop: 10 }}>L&apos;équipe NeoDrive</p>
  </section>;
}

/**
 * Mises à jour de l'application : le service worker est versionné à chaque déploiement.
 * Quand une nouvelle version est prête : bandeau « Mettre à jour » → skipWaiting → rechargement.
 */
export function UpdateBanner({ kind }: { kind: Kind }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let reg: ServiceWorkerRegistration | null = null; let reloading = false;
    const watch = (r: ServiceWorkerRegistration) => {
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener("updatefound", () => {
        const w = r.installing; if (!w) return;
        w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) setWaiting(w); });
      });
    };
    navigator.serviceWorker.register(SW[kind], { scope: HOME[kind] }).then(r => { reg = r; watch(r); }).catch(() => null);
    const onCtrl = () => { if (!reloading) { reloading = true; location.reload(); } };
    const onVis = () => { if (document.visibilityState === "visible") reg?.update().catch(() => null); };
    navigator.serviceWorker.addEventListener("controllerchange", onCtrl); document.addEventListener("visibilitychange", onVis);
    return () => { navigator.serviceWorker.removeEventListener("controllerchange", onCtrl); document.removeEventListener("visibilitychange", onVis); };
  }, [kind]);
  if (!waiting) return null;
  return <div className={s.update} role="status">
    <span>✨ Une nouvelle version est disponible</span>
    <button className={`${s.btn} ${s.small}`} onClick={() => waiting.postMessage("SKIP_WAITING")}>Mettre à jour</button>
  </div>;
}

export type NewsItem = { id: number; type: string; type_label: string; icon: string; title: string; body: string; url: string | null; created_at: string; requires_ack: boolean; read: boolean; ack_status: "rdv" | "fait" | null };

/** Bouton « Actualités » avec pastille du nombre de messages non lus. */
export function NewsBell({ count, onClick }: { count: number; onClick: () => void }) {
  return <button className={s.bell} onClick={onClick} aria-label={`Actualités${count ? ` : ${count} non lue(s)` : ""}`}>🔔{count > 0 && <span className={s.dot}>{count > 9 ? "9+" : count}</span>}</button>;
}

/** Actualités, mises à jour et rappels (dans l'application seulement). Rappel : « J'ai pris rendez-vous » / « C'est fait ». */
export function NewsList({ api, support, onRead }: { api: Api; support: boolean; onRead: () => void }) {
  const [items, setItems] = useState<NewsItem[] | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => { try { const j = await api<{ items: NewsItem[] }>("news"); setItems(j.items); onRead(); } catch (e) { setErr((e as Error).message); } }, [api, onRead]);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect -- chargement depuis l'API
  const ack = async (id: number, status: "rdv" | "fait") => { try { await api("news_ack", { id, status }); await load(); } catch (e) { setErr((e as Error).message); } };
  return <>
    <h1 className={s.h1}>Actualités</h1>
    <p className={s.sub}>Nouveautés, pièces, offres et rappels concernant votre NeoDrive.</p>
    {err && <div className={s.err}>{err}</div>}
    {!items ? <p className={s.muted}>Chargement…</p> : !items.length ? <section className={s.card}><p className={s.muted}>Aucune actualité pour le moment.</p></section> : items.map(n => <section key={n.id} className={s.card} style={n.type === "rappel" ? { borderColor: "#f5b38a" } : undefined}>
      <div className={s.between}><span className={`${s.badge} ${n.type === "rappel" ? s.bLive : ""}`}>{n.icon} {n.type_label}</span><span className={s.muted}>{frDate(n.created_at)}{!n.read ? " · nouveau" : ""}</span></div>
      <h2 className={s.h2} style={{ marginTop: 10 }}>{n.title}</h2>
      {n.body && <p style={{ whiteSpace: "pre-wrap", margin: "0 0 10px", lineHeight: 1.5 }}>{n.body}</p>}
      {n.url && <a className={s.linkBtn} href={n.url} target={n.url.startsWith("http") ? "_blank" : undefined} rel="noreferrer">En savoir plus</a>}
      {n.requires_ack && <div style={{ marginTop: 12 }}>
        {n.ack_status === "fait" ? <div className={s.ok}>✅ Vous avez indiqué que c&apos;est fait. Merci !</div> : <>
          {n.ack_status === "rdv" && <div className={s.info}>📅 Rendez-vous pris : indiquez-le quand c&apos;est fait.</div>}
          {!support && <div className={s.row}>
            {n.ack_status !== "rdv" && <button className={`${s.btn} ${s.btnLight} ${s.small}`} onClick={() => ack(n.id, "rdv")}>J&apos;ai pris rendez-vous</button>}
            <button className={`${s.btn} ${s.small}`} onClick={() => ack(n.id, "fait")}>C&apos;est fait</button>
          </div>}
        </>}
      </div>}
    </section>)}
  </>;
}

export type ContentItem = { id: number; kind: string; icon: string; title: string; body: string; url: string | null; has_video: boolean };

/** Corps d'une fiche du guide : 1re ligne = introduction, « - … » = étapes, « 💡 … » = conseil. */
export function GuideBody({ body }: { body: string }) {
  const lines = body.split("\n").map(l => l.trim()).filter(Boolean);
  const steps = lines.filter(l => l.startsWith("- ")).map(l => l.slice(2));
  const tips = lines.filter(l => l.startsWith("💡"));
  const text = lines.filter(l => !l.startsWith("- ") && !l.startsWith("💡"));
  return <>{text.map((t, i) => <p key={i} style={{ margin: "0 0 6px" }}>{t}</p>)}{steps.length > 0 && <ol>{steps.map((x, i) => <li key={i}>{x}</li>)}</ol>}{tips.map((t, i) => <p key={i} className={s.muted}>{t}</p>)}</>;
}

/** Vidéo de la bibliothèque : lien signé demandé au moment de la lecture (jamais public). */
export function VideoButton({ api, id }: { api: Api; id: number }) {
  const [url, setUrl] = useState(""); const [err, setErr] = useState("");
  if (url) return <video src={url} controls playsInline style={{ width: "100%", borderRadius: 12, marginTop: 8 }} />;
  return <span><button className={s.linkBtn} onClick={async () => { try { setUrl((await api<{ url: string }>("video_url", { id })).url); } catch (e) { setErr((e as Error).message); } }}>▶ Voir la vidéo</button>{err && <span className={s.muted}> {err}</span>}</span>;
}

export type CarEvent = { id: number; type: string; type_label: string; title: string; note: string | null; date: string };
/** Carnet d'entretien d'une voiture (livraison, SAV, pièces, rappels, entretien). */
export function Carnet({ events }: { events: CarEvent[] }) {
  if (!events.length) return <p className={s.muted}>Aucun événement pour le moment.</p>;
  return <ul className={s.list}>{events.map(e => <li key={e.id}><div style={{ minWidth: 0 }}><b>{e.title}</b>{e.note && <div className={s.muted}>{e.note}</div>}</div><div style={{ textAlign: "right" }}><span className={s.badge}>{e.type_label}</span><div className={s.muted}>{frDate(e.date)}</div></div></li>)}</ul>;
}
