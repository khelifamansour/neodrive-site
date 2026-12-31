"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { EMPTY_PROFILE, PAY_MODES, fillContract as fill, PROFILE_FIELDS, RH_DOCS, RH_MAX_BYTES, type RhProfile } from "../../lib/rh";
import { CONTRACT_TEMPLATE } from "../../lib/rh-contract";

/* Espace RH : informations, pièces et contrat d'un membre (cookie d'équipe + section « rh »). Fondateur : code principal (dossiers et contrats de l'équipe). */

const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28", soft: "#fff1ea", green: "#15803d", greenBg: "#dcfce7", red: "#b91c1c", redBg: "#fee2e2", amberBg: "#fffbeb" };
const btn = (bg = C.ink, small = false): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: small ? "8px 12px" : "13px 18px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: small ? 14 : 16, textDecoration: "none", lineHeight: 1.2 });
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: 14, marginTop: 12 };
const input: React.CSSProperties = { width: "100%", padding: 12, borderRadius: 12, border: "1px solid #d8d2c8", font: "inherit", fontSize: 16, boxSizing: "border-box", background: "#fff" };
const lab: React.CSSProperties = { display: "block", fontWeight: 600, fontSize: 14, margin: "12px 0 4px" };
const hint: React.CSSProperties = { color: C.mute, fontSize: 13, margin: "3px 0 0", lineHeight: 1.45 };
const linkBtn: React.CSSProperties = { border: 0, background: "none", color: C.brand, font: "inherit", fontWeight: 700, padding: 0, cursor: "pointer" };
const contractBox: React.CSSProperties = { whiteSpace: "pre-wrap", fontSize: 15, lineHeight: 1.55, maxHeight: "60vh", overflowY: "auto", border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, background: "#fcfbf9", wordBreak: "break-word" };

type Me = { who: "owner" | "member"; name: string };
type Api = <T = Record<string, unknown>>(body: Record<string, unknown>) => Promise<T>;
type DocRow = { id: number; kind: string; filename: string | null; uploaded_at: string };
type MemberContract = { id?: number; title?: string; status: string; text?: string; sha?: string; incomplete?: boolean; published_at?: string | null; accepted_at?: string | null; accepted_name?: string | null };
type MeData = { me: Me; profile: RhProfile; missing: string[]; docs: DocRow[]; missingDocs: string[]; contract: MemberContract; academy: { passed: number; total: number } | null };

const isMemberCode = (c: string) => /^[A-Z0-9]{5}-?[A-Z0-9]{5}$/i.test(c.trim());
const fmt = (iso: string | null | undefined, time = false) => iso ? new Date(iso).toLocaleString("fr-FR", time ? { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" } : { timeZone: "Europe/Paris", dateStyle: "short" }) : "";

export default function RhPage() {
  const [pc, setPc] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const call = useCallback(async (body: Record<string, unknown>, p: string) => {
    const r = await fetch("/api/rh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: p, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (r.status === 401) { setMe(null); throw new Error("Non connecté"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  }, []);
  const api: Api = useCallback(body => call(body, pc), [call, pc]) as Api;

  const loadMe = useCallback(async (p: string) => {
    try { const j = await call({ action: "me" }, p); setMe(j.me); return true; } catch { return false; }
  }, [call]);

  useEffect(() => {
    (async () => { let p = ""; try { p = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ } setPc(p); await loadMe(p); setReady(true); })();
  }, [loadMe]);

  if (!ready) return <Shell><p style={{ color: C.mute }}>Chargement…</p></Shell>;
  if (!me) return <Shell><Login onOwner={async c => { if (await loadMe(c)) { try { sessionStorage.setItem("nd_pc", c); } catch { /* privé */ } setPc(c); return true; } return false; }} onMember={() => loadMe("")} /></Shell>;
  return <Shell me={me}>{me.who === "owner" ? <AdminView api={api} /> : <MemberView api={api} />}</Shell>;
}

function Shell({ children, me }: { children: React.ReactNode; me?: Me | null }) {
  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "16px 16px 80px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
        <a href="/rh" style={{ display: "flex", alignItems: "center", gap: 10, color: C.ink, textDecoration: "none", minWidth: 0 }}>
          <span style={{ width: 36, height: 36, flex: "none", borderRadius: 10, background: C.brand, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 18 }}>N</span>
          <b style={{ fontSize: 18, whiteSpace: "nowrap" }}>Espace RH</b>
          {me ? <span style={{ color: C.mute, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>· {me.name}</span> : null}
        </a>
        <a href="/organisation" style={{ color: C.mute, fontSize: 14, whiteSpace: "nowrap" }}>← Organisation</a>
      </div>
      {children}
    </div>
  </main>;
}

function Login({ onOwner, onMember }: { onOwner: (c: string) => Promise<boolean>; onMember: () => Promise<boolean> }) {
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    const c = code.trim();
    try {
      if (isMemberCode(c)) {
        const r = await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", code: c.toUpperCase() }) });
        const j = await r.json().catch(() => ({ ok: false }));
        if (j.ok) { try { sessionStorage.removeItem("nd_pc"); } catch { /* privé */ } if (!(await onMember())) setMsg("L’Espace RH n’est pas encore ouvert pour vous. Demandez à Mansour de cocher « Espace RH »."); return; }
        if (r.status === 403) { setMsg(j.error || "Accès désactivé."); return; }
      }
      if (await onOwner(c)) return;
      setMsg("Code incorrect. Vérifiez-le ou demandez un nouveau code à Mansour.");
    } finally { setBusy(false); }
  };
  return <>
    <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>🗂️ Espace RH</h1>
    <p style={{ fontSize: 16, lineHeight: 1.55 }}>Vos informations, vos documents et votre contrat NeoDrive. Connectez-vous avec votre code personnel (le même que pour la NeoDrive Academy).</p>
    <form onSubmit={submit} style={{ ...card, maxWidth: 420 }}>
      <label style={{ display: "block", fontWeight: 700, marginBottom: 8 }}>Votre code d’accès</label>
      <input value={code} onChange={e => setCode(e.target.value)} type="password" autoComplete="off" autoFocus placeholder="Ex. : ABCDE-FGH23" style={input} />
      <button disabled={busy || code.trim().length < 4} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{busy ? "Vérification…" : "Entrer"}</button>
      {msg ? <p style={{ color: C.red, fontWeight: 600 }}>{msg}</p> : null}
      <p style={{ color: C.mute, fontSize: 13, marginBottom: 0 }}>Le code est personnel : ne le partagez pas.</p>
    </form>
  </>;
}

/* ───────────── Membre ───────────── */

function MemberView({ api }: { api: Api }) {
  const [d, setD] = useState<MeData | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => { try { setD(await api<MeData>({ action: "me" })); } catch (e) { setErr((e as Error).message); } }, [api]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis l’API
  useEffect(() => { load(); }, [load]);
  if (!d) return <p style={{ color: err ? C.red : C.mute }}>{err || "Chargement…"}</p>;
  const first = (d.profile.prenom || d.me.name).split(/\s+/)[0];
  const infoOk = !d.missing.length; const docsOk = !d.missingDocs.length;
  const steps: [boolean, string][] = [[infoOk, "Mes informations"], [docsOk, "Mes documents"], [d.contract.status === "accepte", "Mon contrat"]];
  return <>
    <h1 style={{ fontSize: 28, margin: "14px 0 6px" }}>🗂️ Bienvenue {first} !</h1>
    <p style={{ fontSize: 17, lineHeight: 1.55, margin: "0 0 4px" }}>Ici, vous retrouvez votre formation, vous remplissez vos informations et vous déposez vos documents pour que nous préparions votre contrat. Vous lirez et accepterez ensuite votre contrat sur cette même page.</p>
    <div style={{ ...card, display: "grid", gap: 6 }}>
      {steps.map(([ok, t], i) => <div key={t} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 16 }}>
        <span style={{ width: 28, height: 28, flex: "none", borderRadius: 99, background: ok ? C.green : C.brand, color: "#fff", display: "grid", placeItems: "center", fontWeight: 800 }}>{ok ? "✓" : i + 1}</span>
        <a href={`#etape-${i + 1}`} style={{ color: C.ink, fontWeight: 600 }}>{t}</a><span style={{ color: ok ? C.green : C.mute, fontSize: 14 }}>{ok ? "fait" : "à faire"}</span>
      </div>)}
    </div>

    {d.academy ? <a href="/academy" style={{ ...card, display: "block", textDecoration: "none", color: C.ink, background: C.soft, borderColor: "#f8c8b0" }}>
      <b style={{ fontSize: 17 }}>🎓 Ma formation : NeoDrive Academy</b>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14, color: C.mute, marginTop: 6 }}><span>Progression</span><span>{d.academy.passed} / {d.academy.total} modules validés</span></div>
      <div style={{ height: 10, background: "#eee8df", borderRadius: 99, marginTop: 6, overflow: "hidden" }}><div style={{ width: `${(d.academy.passed / Math.max(1, d.academy.total)) * 100}%`, height: "100%", background: d.academy.passed === d.academy.total ? C.green : C.brand, borderRadius: 99 }} /></div>
      <span style={{ ...btn(C.brand, true), marginTop: 10 }}>Ouvrir la formation →</span>
    </a> : null}

    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    <ProfileForm api={api} initial={d.profile} missing={d.missing} onSaved={load} />
    <Documents api={api} docs={d.docs} missing={d.missingDocs} onChange={load} />
    <ContractBlock api={api} c={d.contract} infoOk={infoOk} onDone={load} />
    <p style={{ ...hint, marginTop: 16 }}>🔒 Vos informations et vos documents sont privés : seul Mansour (NeoDrive) peut les consulter. Ils servent uniquement à établir votre contrat et à vous payer.</p>
  </>;
}

function ProfileForm({ api, initial, missing, onSaved }: { api: Api; initial: RhProfile; missing: string[]; onSaved: () => void }) {
  const [p, setP] = useState<RhProfile>({ ...EMPTY_PROFILE, ...initial }); const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const dirty = JSON.stringify(p) !== JSON.stringify({ ...EMPTY_PROFILE, ...saved });
  const set = (k: keyof RhProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setMsg(""); setErr("");
    try { await api({ action: "save", ...p }); setSaved(p); setMsg("✅ Informations enregistrées."); onSaved(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const idLabel = p.paiement_mode === "virement" ? "IBAN ou RIB (avec code SWIFT/BIC si besoin)" : p.paiement_mode === "wise" ? "E-mail ou coordonnées du compte Wise" : p.paiement_mode === "payoneer" ? "E-mail du compte Payoneer" : "Identifiant / coordonnées de paiement";
  return <section id="etape-1" style={card}>
    <h2 style={{ fontSize: 20, margin: 0 }}>👤 Mes informations</h2>
    <p style={hint}>{missing.length ? <>Il reste à remplir : {missing.join(", ")}.</> : "✅ Tout est rempli. Vous pouvez corriger à tout moment."}</p>
    <div style={{ display: "grid", gap: "0 12px", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))" }}>
      <div><label style={lab}>Nom</label><input style={input} value={p.nom} onChange={set("nom")} autoComplete="family-name" placeholder="Comme sur votre pièce d’identité" /></div>
      <div><label style={lab}>Prénom</label><input style={input} value={p.prenom} onChange={set("prenom")} autoComplete="given-name" /></div>
      <div><label style={lab}>Date de naissance</label><input style={input} type="date" value={p.date_naissance} onChange={set("date_naissance")} autoComplete="bday" /></div>
      <div><label style={lab}>Lieu de naissance</label><input style={input} value={p.lieu_naissance} onChange={set("lieu_naissance")} placeholder="Ville, pays" /></div>
    </div>
    <label style={lab}>Adresse complète</label><textarea style={input} rows={3} value={p.adresse} onChange={set("adresse")} autoComplete="street-address" placeholder="Rue, quartier, code postal, commune, wilaya, pays" />
    <div style={{ display: "grid", gap: "0 12px", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))" }}>
      <div><label style={lab}>Téléphone</label><input style={input} type="tel" value={p.telephone} onChange={set("telephone")} autoComplete="tel" inputMode="tel" placeholder="+213 …" /></div>
      <div><label style={lab}>E-mail</label><input style={input} type="email" value={p.email} onChange={set("email")} autoComplete="email" inputMode="email" /></div>
    </div>
    <label style={lab}>NIF / numéro d’auto-entrepreneur <span style={{ color: C.mute, fontWeight: 400 }}>(facultatif, plus tard)</span></label><input style={input} value={p.nif} onChange={set("nif")} placeholder="Numéro inscrit sur votre carte d’auto-entrepreneur" />
    <label style={lab}>Moyen de paiement souhaité</label>
    <select style={input} value={p.paiement_mode} onChange={set("paiement_mode")}><option value="">Choisir…</option>{Object.entries(PAY_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    <label style={lab}>{idLabel}</label><input style={{ ...input, fontFamily: "monospace" }} value={p.paiement_identifiant} onChange={set("paiement_identifiant")} spellCheck={false} />
    <p style={hint}>Vous êtes payée en euros chaque mois. Indiquez un compte qui peut recevoir des euros.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {msg && !dirty ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
    <button onClick={save} disabled={busy || !dirty} style={{ ...btn(dirty ? C.brand : "#9c9890"), width: "100%", marginTop: 12 }}>{busy ? "Enregistrement…" : dirty ? "Enregistrer mes informations" : "✅ Informations enregistrées"}</button>
  </section>;
}

function Documents({ api, docs, missing, onChange }: { api: Api; docs: DocRow[]; missing: string[]; onChange: () => void }) {
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const upload = async (kind: string, f?: File) => {
    if (!f) return; setErr(""); setMsg("");
    if (f.size > RH_MAX_BYTES) { setErr("Fichier trop lourd (10 Mo maximum). Prenez une photo un peu moins grande."); return; }
    const ext = (f.name.includes(".") ? f.name.split(".").pop()! : f.type.includes("pdf") ? "pdf" : "jpg").toLowerCase();
    setBusy(kind);
    try {
      const u = await api<{ bucket: string; path: string; token: string }>({ action: "upload_url", kind, ext, size: f.size });
      const { error } = await supabase.storage.from(u.bucket).uploadToSignedUrl(u.path, u.token, f, { contentType: f.type || undefined });
      if (error) throw new Error("L’envoi du fichier n’a pas abouti. Vérifiez votre connexion et réessayez.");
      await api({ action: "upload_done", kind, path: u.path, filename: f.name });
      setMsg("✅ Document bien reçu. Merci !"); onChange();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const view = async (id: number) => { try { const j = await api<{ url: string }>({ action: "doc_url", id }); if (j.url) window.open(j.url, "_blank", "noopener"); } catch (e) { setErr((e as Error).message); } };
  return <section id="etape-2" style={card}>
    <h2 style={{ fontSize: 20, margin: 0 }}>📎 Mes documents</h2>
    <p style={hint}>{missing.length ? `${missing.length} document${missing.length > 1 ? "s" : ""} à fournir. ` : "✅ Tous les documents obligatoires sont reçus. "}Une photo bien nette avec le téléphone ou un PDF (10 Mo maximum). Vous pouvez remplacer un document à tout moment.</p>
    <p style={{ ...hint, color: C.ink }}>Obligatoires : {RH_DOCS.filter(x => x.required).map(x => x.label).join(" · ")}.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {msg ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
    {RH_DOCS.map(def => {
      const mine = docs.filter(x => x.kind === def.id); const ok = mine.length > 0;
      return <div key={def.id} style={{ borderTop: `1px solid ${C.line}`, padding: "12px 0 4px", marginTop: 10 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <b style={{ fontSize: 16 }}>{def.label}</b>
          <span style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 99, padding: "2px 8px", background: ok ? C.greenBg : def.required ? C.redBg : "#f1f1f1", color: ok ? C.green : def.required ? C.red : "#555" }}>{ok ? "Reçu" : def.required ? "À fournir" : "Facultatif"}</span>
        </div>
        <div style={hint}>{def.hint}</div>
        {mine.map(x => <div key={x.id} style={{ ...hint, marginTop: 4 }}>Reçu le {fmt(x.uploaded_at)}{x.filename ? ` · ${x.filename}` : ""} · <button onClick={() => view(x.id)} style={linkBtn}>voir</button></div>)}
        <label style={{ ...btn(ok && def.id !== "autre" ? "#555" : C.ink, true), marginTop: 8, opacity: busy === def.id ? 0.6 : 1 }}>
          {busy === def.id ? "Envoi en cours…" : ok ? (def.id === "autre" ? "＋ Ajouter un autre document" : "Remplacer") : "📷 Ajouter (photo ou PDF)"}
          <input type="file" accept="image/*,application/pdf" hidden disabled={!!busy} onChange={e => { upload(def.id, e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>;
    })}
  </section>;
}

/** Remarques sur le contrat : envoyées à Mansour (fil « Messages et rapports » de l'espace équipe), le contrat n'est pas modifié. */
function Remarks() {
  const [rem, setRem] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const send = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "send_message", kind: "contrat", body: rem }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "Envoi impossible.");
      setRem(""); setMsg("✅ Remarque envoyée à Mansour. Vous relirez le contrat ensemble ; sa réponse arrivera dans « Messages et rapports » de votre espace équipe.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return <div style={{ marginTop: 12, padding: 12, border: `1px solid ${C.line}`, borderRadius: 12, background: "#fff" }}>
    <b style={{ fontSize: 15 }}>💬 Mes remarques sur le contrat</b>
    <p style={{ ...hint, margin: "4px 0 8px" }}>Une question, un point à discuter ou à corriger : écrivez-le ici (citez l’article si possible). Mansour le reçoit ; le contrat n’est pas modifié tant que vous n’en avez pas parlé ensemble.</p>
    <textarea value={rem} onChange={e => setRem(e.target.value)} rows={4} placeholder="Ex. : article 4, je voudrais préciser…" style={{ ...input, minHeight: 90 }} />
    {msg ? <p style={{ fontWeight: 600, color: msg.startsWith("✅") ? C.green : C.red }}>{msg}</p> : null}
    <button onClick={send} disabled={busy || rem.trim().length < 2} style={{ ...btn(rem.trim().length >= 2 ? C.ink : "#9c9890"), marginTop: 8 }}>{busy ? "Envoi…" : "Envoyer ma remarque à Mansour"}</button>
  </div>;
}

function ContractBlock({ api, c, infoOk, onDone }: { api: Api; c: MemberContract; infoOk: boolean; onDone: () => void }) {
  const [name, setName] = useState(""); const [read, setRead] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  // La case de signature ne s'ouvre qu'après avoir fait défiler le contrat jusqu'en bas.
  const [end, setEnd] = useState(false);
  const atEnd = (el: HTMLDivElement | null) => { if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 40) setEnd(true); };
  const accept = async () => {
    setBusy(true); setErr("");
    try { await api({ action: "accept", contract_id: c.id, sha: c.sha, name, read }); onDone(); } catch (e) { setErr((e as Error).message); if (/mis à jour|changé/.test((e as Error).message)) onDone(); } finally { setBusy(false); }
  };
  if (c.status !== "publie" && c.status !== "accepte") return <section id="etape-3" style={card}>
    <h2 style={{ fontSize: 20, margin: 0 }}>📝 Mon contrat</h2>
    <p style={{ ...hint, fontSize: 15 }}>⏳ <b>En préparation.</b> Mansour prépare votre contrat à partir de vos informations et de vos documents. Il apparaîtra ici : vous pourrez le lire tranquillement puis l’accepter.</p>
  </section>;
  return <section id="etape-3" style={{ ...card, borderColor: c.status === "accepte" ? "#bbf7d0" : "#f8c8b0" }}>
    <h2 style={{ fontSize: 20, margin: 0 }}>📝 Mon contrat</h2>
    <p style={hint}>{c.title}{c.status === "publie" && c.published_at ? ` · publié le ${fmt(c.published_at)}` : ""}</p>
    <div ref={atEnd} onScroll={e => atEnd(e.currentTarget)} style={{ ...contractBox, marginTop: 10 }}>{c.text}</div>
    {c.status === "publie" ? <Remarks /> : null}
    {c.status === "accepte" ? <p style={{ background: C.greenBg, color: C.green, borderRadius: 12, padding: 12, fontWeight: 600, marginBottom: 0 }}>✅ Vous avez accepté ce contrat le {fmt(c.accepted_at, true)} (nom saisi : {c.accepted_name}).</p> : <div style={{ marginTop: 12 }}>
      {c.incomplete || !infoOk ? <p style={{ background: C.amberBg, borderRadius: 12, padding: 12, margin: 0 }}>Avant d’accepter, complétez « Mes informations » : certaines mentions du contrat sont encore marquées « [à compléter] ».</p> : <>
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15, lineHeight: 1.45 }}><input type="checkbox" checked={read} disabled={!end} onChange={e => setRead(e.target.checked)} style={{ width: 22, height: 22, flex: "none", marginTop: 1 }} />J’ai lu le contrat en entier et j’en accepte toutes les conditions.</label>
        {!end ? <p style={{ ...hint, color: C.red }}>Faites défiler le contrat jusqu’à la fin pour pouvoir cocher la case.</p> : null}
        <label style={lab}>Tapez votre prénom et votre nom</label>
        <input style={input} value={name} onChange={e => setName(e.target.value)} autoComplete="name" placeholder="Prénom Nom" />
        <p style={hint}>La date, l’heure et l’adresse IP de votre acceptation sont enregistrées. Personne ne peut accepter ce contrat à votre place.</p>
        {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
        <button onClick={accept} disabled={busy || !read || name.trim().length < 3} style={{ ...btn(read && name.trim().length >= 3 ? C.brand : "#9c9890"), width: "100%", marginTop: 12 }}>{busy ? "Enregistrement…" : "J’ai lu et j’accepte"}</button>
      </>}
    </div>}
  </section>;
}

/* ───────────── Fondateur ───────────── */

type AdminContract = { id: number; version: number; title: string; body: string; note: string | null; status: string; created_at: string; updated_at: string; published_at: string | null; accepted_at: string | null; accepted_name: string | null; accepted_ip: string | null; accepted_ua: string | null; accepted_text: string | null; accepted_sha256: string | null; preview: string | null };
type AdminMember = { id: number; name: string; role: string; active: boolean; has_rh: boolean; profile: RhProfile; updated_at: string | null; missing: string[]; missingDocs: string[]; docs: (DocRow & { url: string | null; size: number | null; current: boolean })[]; contracts: AdminContract[] };
const STATUS: Record<string, [string, string, string]> = { brouillon: ["Brouillon (non visible)", "#555", "#f1f1f1"], publie: ["Publié : en attente d’acceptation", "#075985", "#e0f2fe"], accepte: ["Accepté", C.green, C.greenBg], archive: ["Archivé", "#555", "#f1f1f1"] };

function AdminView({ api }: { api: Api }) {
  const [list, setList] = useState<AdminMember[] | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => { try { setList((await api<{ members: AdminMember[] }>({ action: "admin_list" })).members); } catch (e) { setErr((e as Error).message); } }, [api]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis l’API
  useEffect(() => { load(); }, [load]);
  return <>
    <h1 style={{ fontSize: 28, margin: "14px 0 6px" }}>🗂️ Espace RH · fondateur</h1>
    <p style={{ fontSize: 16, lineHeight: 1.55, margin: 0 }}>Les dossiers des membres qui ont la section « Espace RH » : informations, pièces (liens privés valables 15 minutes), contrat et acceptation. Le membre se connecte sur <b>/rh</b> avec son code personnel.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {!list ? <p style={{ color: C.mute }}>Chargement…</p> : !list.length ? <p style={card}>Aucun membre n’a encore la section « Espace RH ». Cochez-la dans « Équipe et accès ».</p> : list.map(m => <AdminMemberCard key={m.id} m={m} api={api} reload={load} />)}
  </>;
}

function AdminMemberCard({ m, api, reload }: { m: AdminMember; api: Api; reload: () => void }) {
  const [open, setOpen] = useState(m.has_rh);
  const cur = m.contracts.find(c => c.status === "brouillon" || c.status === "publie") || null;
  const accepted = m.contracts.filter(c => c.status === "accepte");
  const docsOk = !m.missingDocs.length; const infoOk = !m.missing.length;
  const st = accepted.length && !cur ? STATUS.accepte : cur ? STATUS[cur.status] : ["Pas de contrat", "#555", "#f1f1f1"];
  return <section style={card}>
    <button onClick={() => setOpen(!open)} style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 8, alignItems: "center", border: 0, background: "none", font: "inherit", color: C.ink, cursor: "pointer", padding: 0, textAlign: "left" }}>
      <span><b style={{ fontSize: 18 }}>{m.name}</b> <span style={{ color: C.mute, fontSize: 14 }}>#{m.id} · {m.role}{m.active ? "" : " · accès coupé"}{m.has_rh ? "" : " · section RH non cochée"}</span></span>
      <span style={{ fontSize: 20 }}>{open ? "▾" : "▸"}</span>
    </button>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
      <Badge ok={infoOk} t={infoOk ? "Informations complètes" : `Infos : ${m.missing.length} manquante${m.missing.length > 1 ? "s" : ""}`} />
      <Badge ok={docsOk} t={docsOk ? "Pièces complètes" : `Pièces : ${m.missingDocs.length} manquante${m.missingDocs.length > 1 ? "s" : ""}`} />
      <span style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 99, padding: "3px 9px", color: st[1], background: st[2] }}>Contrat : {st[0]}</span>
    </div>
    {open ? <>
      <h3 style={{ fontSize: 16, margin: "16px 0 6px" }}>👤 Informations{m.updated_at ? <span style={{ color: C.mute, fontWeight: 400, fontSize: 13 }}> · mises à jour le {fmt(m.updated_at, true)}</span> : null}</h3>
      <dl style={{ display: "grid", gridTemplateColumns: "minmax(110px, 38%) 1fr", gap: "4px 10px", margin: 0, fontSize: 14.5 }}>
        {PROFILE_FIELDS.map(([k, l]) => { const v = k === "paiement_mode" ? PAY_MODES[m.profile[k]] || m.profile[k] : k === "date_naissance" && m.profile[k] ? m.profile[k].split("-").reverse().join("/") : m.profile[k]; return [<dt key={k + "t"} style={{ color: C.mute }}>{l}</dt>, <dd key={k + "d"} style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", color: v ? C.ink : C.red }}>{v || "—"}</dd>]; })}
      </dl>
      <h3 style={{ fontSize: 16, margin: "16px 0 6px" }}>📎 Pièces</h3>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4, fontSize: 14.5 }}>
        {RH_DOCS.map(def => { const ds = m.docs.filter(x => x.kind === def.id); return <li key={def.id}>
          {ds.length ? "✅" : def.required ? "❌" : "▫️"} <b>{def.label}</b>{!ds.length ? <span style={{ color: C.mute }}> · {def.required ? "à fournir" : "aucun"}</span> : null}
          {ds.map(x => <div key={x.id} style={{ paddingLeft: 24, color: x.current ? C.ink : C.mute }}>{x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer" style={{ color: C.brand, fontWeight: 600 }}>{x.filename || "document"}</a> : x.filename} · {fmt(x.uploaded_at, true)}{x.size ? ` · ${Math.round(x.size / 1024)} Ko` : ""}{x.current ? "" : " (remplacé)"}</div>)}
        </li>; })}
      </ul>
      <p style={hint}>Liens privés valables 15 minutes : rechargez la page pour en obtenir de nouveaux.</p>
      {accepted.map(c => <AcceptedRecord key={c.id} c={c} />)}
      <ContractEditor m={m} cur={cur} hasAccepted={accepted.length > 0} api={api} reload={reload} />
    </> : null}
  </section>;
}

function Badge({ ok, t }: { ok: boolean; t: string }) {
  return <span style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 99, padding: "3px 9px", color: ok ? C.green : C.red, background: ok ? C.greenBg : C.redBg }}>{ok ? "✓ " : ""}{t}</span>;
}

function AcceptedRecord({ c }: { c: AdminContract }) {
  const [show, setShow] = useState(false);
  return <div style={{ marginTop: 14, background: C.greenBg, borderRadius: 12, padding: 12, fontSize: 14.5, lineHeight: 1.5 }}>
    <b style={{ color: C.green }}>✅ {c.title} · version {c.version} acceptée</b><br />
    Le {fmt(c.accepted_at, true)} (heure de Paris) · nom saisi : <b>{c.accepted_name}</b><br />
    Adresse IP : {c.accepted_ip || "—"}<br />
    <span style={{ color: C.mute, fontSize: 12.5, wordBreak: "break-all" }}>Navigateur : {c.accepted_ua || "—"}<br />Empreinte SHA-256 du texte accepté : {c.accepted_sha256}</span><br />
    <button onClick={() => setShow(!show)} style={linkBtn}>{show ? "Masquer le texte accepté" : "Voir le texte accepté"}</button>
    {show ? <div style={{ ...contractBox, marginTop: 8, background: "#fff" }}>{c.accepted_text}</div> : null}
  </div>;
}

function ContractEditor({ m, cur, hasAccepted, api, reload }: { m: AdminMember; cur: AdminContract | null; hasAccepted: boolean; api: Api; reload: () => void }) {
  const [title, setTitle] = useState(cur?.title || "Contrat de prestation de services");
  const [body, setBody] = useState(cur?.body || ""); const [note, setNote] = useState(cur?.note || "");
  const [preview, setPreview] = useState(false); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const dirty = !cur || body !== cur.body || title !== cur.title || note !== (cur.note || "");
  const run = async (what: string, body2: Record<string, unknown>, ok: string) => {
    setBusy(what); setErr(""); setMsg("");
    try { await api({ member_id: m.id, ...body2 }); setMsg(ok); reload(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const save = (publish: boolean) => {
    if (publish && !confirm(`Publier ce contrat ? ${m.name} pourra le lire et l’accepter dans son Espace RH.`)) return;
    run(publish ? "pub" : "save", { action: "admin_contract_save", title, body, note, publish }, publish ? "✅ Contrat publié : il est visible dans l’Espace RH du membre." : "✅ Enregistré.");
  };
  return <div style={{ marginTop: 16 }}>
    <h3 style={{ fontSize: 16, margin: "0 0 6px" }}>📝 {cur ? `Contrat · version ${cur.version}` : hasAccepted ? "Nouvelle version du contrat" : "Contrat"} {cur ? <span style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 99, padding: "2px 8px", color: STATUS[cur.status][1], background: STATUS[cur.status][2] }}>{STATUS[cur.status][0]}</span> : null}</h3>
    {cur?.status === "publie" ? <p style={{ ...hint, background: C.amberBg, padding: 10, borderRadius: 10 }}>Ce contrat est visible par {m.name}. Une modification enregistrée est visible tout de suite ; si elle avait déjà la page ouverte, elle devra relire la nouvelle version avant d’accepter.</p> : null}
    {cur?.note ? <div style={{ background: C.amberBg, border: "1px solid #fcd34d", borderRadius: 12, padding: 10, fontSize: 14, whiteSpace: "pre-wrap", marginBottom: 8 }}><b>Note interne (jamais montrée au membre)</b><br />{cur.note}</div> : null}
    <label style={lab}>Titre</label><input style={input} value={title} onChange={e => setTitle(e.target.value)} />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", margin: "12px 0 4px" }}>
      <b style={{ fontSize: 14 }}>Texte du contrat</b>
      <button onClick={() => setPreview(!preview)} style={{ ...btn("#fff", true), color: C.ink, border: "1px solid #d8d2c8" }}>{preview ? "✏️ Modifier" : "👁️ Aperçu avec ses informations"}</button>
      {!body.trim() ? <button onClick={() => { setBody(CONTRACT_TEMPLATE); setTitle("Contrat de prestation de services"); }} style={{ ...btn("#fff", true), color: C.ink, border: "1px solid #d8d2c8" }}>Partir du modèle closer</button> : null}
    </div>
    {preview ? <div style={contractBox}>{fill(body, m.profile)}</div> : <textarea value={body} onChange={e => setBody(e.target.value)} rows={18} style={{ ...input, fontSize: 14, lineHeight: 1.5, fontFamily: "ui-monospace, Menlo, monospace" }} placeholder="Collez ou écrivez le contrat ici." />}
    <p style={hint}>Champs remplis automatiquement avec son profil : {"{{NOM_COMPLET}} {{DATE_NAISSANCE}} {{LIEU_NAISSANCE}} {{ADRESSE}} {{NIF}} {{TELEPHONE}} {{EMAIL}} {{MOYEN_PAIEMENT}}"}. Un contrat accepté n’est jamais modifié : vos changements créent une nouvelle version à faire accepter.</p>
    <label style={lab}>Note interne (facultatif, jamais montrée au membre)</label><textarea value={note} onChange={e => setNote(e.target.value)} rows={3} style={{ ...input, fontSize: 14 }} />
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {msg ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
      {cur?.status !== "publie" ? <button disabled={!!busy || !dirty || !body.trim()} onClick={() => save(false)} style={{ ...btn(C.ink, true), opacity: dirty && body.trim() ? 1 : .5 }}>{busy === "save" ? "…" : "💾 Enregistrer le brouillon"}</button> : null}
      <button disabled={!!busy || !body.trim() || (cur?.status === "publie" && !dirty)} onClick={() => save(true)} style={{ ...btn(C.brand, true), opacity: body.trim() && !(cur?.status === "publie" && !dirty) ? 1 : .5 }}>{busy === "pub" ? "…" : cur?.status === "publie" ? "📣 Publier la modification" : "📣 Publier pour acceptation"}</button>
      {cur?.status === "publie" ? <button disabled={!!busy} onClick={() => run("unpub", { action: "admin_contract_unpublish", contract_id: cur.id }, "Contrat repassé en brouillon (plus visible par le membre).")} style={{ ...btn("#fff", true), color: C.ink, border: "1px solid #d8d2c8" }}>Repasser en brouillon</button> : null}
    </div>
  </div>;
}

