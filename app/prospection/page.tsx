"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CALL_AFTER_MAIL_DAYS, CIRCLES, CIRCLE_LABEL, KINDS, QUALIF_FIELDS, RESULTS, RELANCE_AFTER_DAYS, WEEKLY_SIZE, circleOf, openingLine, type Circle, type ResultKey } from "../../lib/prospection";

/* Prospection revendeurs : liste de la semaine d'un membre (cookie d'équipe + section « prospection »). Fondateur : code principal (vue d'ensemble, ajout, import). */

const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28", soft: "#fff1ea", green: "#15803d", greenBg: "#dcfce7", red: "#b91c1c", redBg: "#fee2e2", amberBg: "#fffbeb", blue: "#1d4ed8", blueBg: "#dbeafe" };
const btn = (bg = C.ink, small = false): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: small ? "9px 12px" : "13px 18px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: small ? 14 : 16, textDecoration: "none", lineHeight: 1.2 });
const ghost = (small = true): React.CSSProperties => ({ ...btn("#fff", small), color: C.ink, border: "1px solid #d8d2c8" });
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: 14, marginTop: 12 };
const input: React.CSSProperties = { width: "100%", padding: 12, borderRadius: 12, border: "1px solid #d8d2c8", font: "inherit", fontSize: 16, boxSizing: "border-box", background: "#fff" };
const lab: React.CSSProperties = { display: "block", fontWeight: 600, fontSize: 14, margin: "12px 0 4px" };
const hint: React.CSSProperties = { color: C.mute, fontSize: 13, margin: "3px 0 0", lineHeight: 1.45 };
const chip = (bg: string, color: string): React.CSSProperties => ({ fontSize: 12.5, fontWeight: 700, borderRadius: 99, padding: "2px 8px", background: bg, color, whiteSpace: "nowrap" });

type Me = { who: "owner" | "member"; name: string };
type Api = <T = Record<string, unknown>>(body: Record<string, unknown>) => Promise<T>;
type Emails = { presentation: string | null; relance: string | null; relanceFrom: string | null };
type P = {
  id: number; name: string; kind: string | null; brand_network: string | null; city: string | null; postal_code: string | null; department: string | null; address: string | null;
  phone: string | null; email: string | null; website: string | null; rating: number | string | null; reviews_count: number | null; notes: string | null; status: string | null;
  contacted_at: string | null; next_action_at: string | null; last_result: string | null; competitor: boolean; competitor_reason: string | null; origin?: string; assigned_at?: string;
  qualified?: { by: string; note: string | null; at: string } | null;
  emails: Emails; assigned?: { member: string; member_id: number; week: string; current: boolean } | null;
};
type Target = { id: number; name: string; role: string };
type MeData = { me: Me; week: string; list: P[]; emailsToday: number; emailsMax: number; targets?: Target[]; handed?: number };
type TeamRow = { id: number; name: string; active: boolean; week: number; treated: number; byResult: Record<string, number>; emailsToday: number; emailsTotal: number; emailsByTemplate: { presentation: number; relance: number } };
type Overview = { week: string; pool: { total: number; competitors: number; open: number; unassigned: number; withEmail: number; alert: number }; team: TeamRow[]; prospects: P[]; emails: { id: number; prospect: string; actor: string; template: string; to_email: string; sent_at: string }[] };

const isMemberCode = (c: string) => /^[A-Z0-9]{5}-?[A-Z0-9]{5}$/i.test(c.trim());
const fmt = (iso: string | null | undefined, time = false) => iso ? new Date(iso).toLocaleString("fr-FR", time ? { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" } : { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }) : "";
const today = () => new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
const due = (p: P) => Boolean(p.next_action_at && new Date(p.next_action_at).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }) <= today());
const done = (p: P) => Boolean(p.contacted_at && p.assigned_at && new Date(p.contacted_at) >= new Date(p.assigned_at));
const statusChip = (s: string | null) => {
  const v = String(s || "à qualifier");
  if (v === "client" || v === "intéressé" || v === "qualifié") return chip(C.greenBg, C.green);
  if (v === "pas intéressé" || v === "concurrent") return chip(C.redBg, C.red);
  if (v === "devis envoyé" || v.startsWith("contacté")) return chip(C.blueBg, C.blue);
  if (v === "à rappeler" || v === "pas de réponse") return chip(C.amberBg, "#92400e");
  return chip("#f1f1f1", "#555");
};

export default function ProspectionPage() {
  const [pc, setPc] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const call = useCallback(async (body: Record<string, unknown>, p: string) => {
    const r = await fetch("/api/prospection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: p, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (r.status === 401) { setMe(null); throw new Error("Non connecté"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  }, []);
  const api: Api = useCallback(body => call(body, pc), [call, pc]) as Api;
  const loadMe = useCallback(async (p: string) => { try { const j = await call({ action: "me" }, p); setMe(j.me); return true; } catch { return false; } }, [call]);

  useEffect(() => {
    (async () => { let p = ""; try { p = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ } setPc(p); await loadMe(p); setReady(true); })();
  }, [loadMe]);

  if (!ready) return <Shell><p style={{ color: C.mute }}>Chargement…</p></Shell>;
  if (!me) return <Shell><Login onOwner={async c => { if (await loadMe(c)) { try { sessionStorage.setItem("nd_pc", c); } catch { /* privé */ } setPc(c); return true; } return false; }} onMember={() => loadMe("")} /></Shell>;
  return <Shell me={me}>{me.who === "owner" ? <OwnerView api={api} /> : <MemberView api={api} />}</Shell>;
}

function Shell({ children, me }: { children: React.ReactNode; me?: Me | null }) {
  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "16px 16px 80px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
        <a href="/prospection" style={{ display: "flex", alignItems: "center", gap: 10, color: C.ink, textDecoration: "none", minWidth: 0 }}>
          <span style={{ width: 36, height: 36, flex: "none", borderRadius: 10, background: C.brand, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 18 }}>N</span>
          <b style={{ fontSize: 18, whiteSpace: "nowrap" }}>Revendeurs</b>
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
        if (j.ok) { try { sessionStorage.removeItem("nd_pc"); } catch { /* privé */ } if (!(await onMember())) setMsg("La prospection revendeurs n’est pas encore ouverte pour vous. Demandez à Mansour de cocher « Prospection revendeurs »."); return; }
        if (r.status === 403) { setMsg(j.error || "Accès désactivé."); return; }
      }
      if (await onOwner(c)) return;
      setMsg("Code incorrect. Vérifiez-le ou demandez un nouveau code à Mansour.");
    } finally { setBusy(false); }
  };
  return <>
    <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>🤝 Prospection revendeurs</h1>
    <p style={{ fontSize: 16, lineHeight: 1.55 }}>Votre liste de garages et de magasins à appeler cette semaine. Connectez-vous avec votre code personnel (le même que pour la NeoDrive Academy).</p>
    <form onSubmit={submit} style={{ ...card, maxWidth: 420 }}>
      <label style={{ display: "block", fontWeight: 700, marginBottom: 8 }}>Votre code d’accès</label>
      <input value={code} onChange={e => setCode(e.target.value)} type="password" autoComplete="off" autoFocus placeholder="Ex. : ABCDE-FGH23" style={input} />
      <button disabled={busy || code.trim().length < 4} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{busy ? "Vérification…" : "Entrer"}</button>
      {msg ? <p style={{ color: C.red, fontWeight: 600 }}>{msg}</p> : null}
    </form>
  </>;
}

/* ───────────── Membre ───────────── */

function MemberView({ api }: { api: Api }) {
  const [d, setD] = useState<MeData | null>(null); const [err, setErr] = useState("");
  const [tab, setTab] = useState<"todo" | "due" | "done" | "all">("todo");
  const [circle, setCircle] = useState<Circle | "">("");
  const load = useCallback(async () => { try { setD(await api<MeData>({ action: "me" })); } catch (e) { setErr((e as Error).message); } }, [api]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis l’API
  useEffect(() => { load(); }, [load]);
  if (!d) return <p style={{ color: err ? C.red : C.mute }}>{err || "Préparation de votre liste…"}</p>;
  const first = d.me.name.split(/\s+/)[0];
  const lists = { todo: d.list.filter(p => !done(p) || due(p)), due: d.list.filter(due), done: d.list.filter(done), all: d.list };
  const shown = lists[tab].filter(p => !circle || circleOf(p.kind) === circle);
  const mailedCount = d.list.filter(p => p.emails.presentation).length;
  return <>
    <h1 style={{ fontSize: 26, margin: "14px 0 6px" }}>🤝 Ma liste de la semaine</h1>
    <p style={{ fontSize: 16, lineHeight: 1.55, margin: 0 }}>Bonjour {first} ! Voici les {d.list.length} revendeurs à contacter cette semaine ({d.week.replace("-W", ", semaine ")}). Une nouvelle liste est préparée chaque lundi : vos rappels en cours y restent.</p>
    <div style={{ ...card, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, textAlign: "center" }}>
      <Stat n={lists.done.length} t="contactés" /><Stat n={lists.due.length} t="rappels du jour" /><Stat n={`${d.emailsToday}/${d.emailsMax}`} t="e-mails aujourd’hui" />
    </div>
    <details style={{ ...card, background: C.soft, borderColor: "#f8c8b0" }}>
      <summary style={{ fontWeight: 700, cursor: "pointer" }}>💡 Comment faire (à lire une fois)</summary>
      <ol style={{ margin: "8px 0 0", paddingLeft: 20, lineHeight: 1.55, fontSize: 15 }}>
        <li><b>Le mail d’abord, l’appel ensuite.</b> Les professionnels marqués « ✉️ mail envoyé » ont déjà reçu notre présentation, au moins {CALL_AFTER_MAIL_DAYS} jours avant. Vous n’appelez donc pas « à froid » : vous prenez des nouvelles d’un mail.</li>
        <li>Ouvrez un prospect, appuyez sur <b>Appeler</b>. Demandez le responsable ou le gérant, puis lisez la <b>phrase d’ouverture</b> affichée sur la fiche.</li>
        <li>Votre but n’est pas de vendre : c’est de <b>proposer un partenariat et d’obtenir un rendez-vous téléphonique avec Mansour</b>. Notez « intéressé » avec le jour et l’heure qui arrangent la personne.</li>
        <li>« Je n’ai pas vu le mail » : « Je vous le renvoie tout de suite. En deux mots : une voiture sans permis électrique neuve, que vous revendez avec une belle marge. » Puis envoyez la relance.</li>
        <li>« Ça ne m’intéresse pas » : « Je comprends. Puis-je vous demander pourquoi ? » Notez la raison, remerciez, choisissez « pas intéressé ». On n’insiste jamais.</li>
        <li>« Envoyez-moi plus d’informations » : envoyez le mail avec une phrase personnelle (son prénom, ce qu’il vous a dit), et proposez un rappel dans la semaine.</li>
        <li>Juste après l’appel, appuyez sur le <b>résultat</b> (et la date si « à rappeler »), avec une courte note.</li>
        <li>Si la personne veut des informations : <b>Envoyer la présentation</b> (e-mail prêt, copie à Mansour). Une seule <b>relance</b> possible {RELANCE_AFTER_DAYS} jours après.</li>
        <li>Prix à annoncer au téléphone : lots <b>dès 3 990 € HT</b> par voiture. Pour un devis précis, notez « intéressé » : Mansour s’en occupe.</li>
      </ol>
    </details>
    <div style={{ display: "flex", gap: 6, marginTop: 14, overflowX: "auto", paddingBottom: 2 }}>
      {([["todo", "À traiter"], ["due", "Rappels du jour"], ["done", "Contactés"], ["all", "Tous"]] as const).map(([k, t]) => <button key={k} onClick={() => setTab(k)} style={{ ...(tab === k ? btn(C.ink, true) : ghost()), flex: "none" }}>{t} ({lists[k].length})</button>)}
    </div>
    <div style={{ display: "flex", gap: 6, marginTop: 8, overflowX: "auto", paddingBottom: 2 }}>
      <button onClick={() => setCircle("")} style={{ ...(circle === "" ? btn(C.brand, true) : ghost()), flex: "none" }}>Tous les domaines</button>
      {CIRCLES.map(c => <button key={c} onClick={() => setCircle(c)} style={{ ...(circle === c ? btn(C.brand, true) : ghost()), flex: "none" }}>{CIRCLE_LABEL[c]} ({lists[tab].filter(p => circleOf(p.kind) === c).length})</button>)}
    </div>
    <p style={hint}>✉️ {mailedCount} professionnel{mailedCount > 1 ? "s" : ""} de votre liste {mailedCount > 1 ? "ont" : "a"} déjà reçu le mail de présentation.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {!d.list.length ? <p style={{ ...card, color: C.mute }}>Aucun prospect disponible pour le moment. Mansour va en ajouter.</p> : null}
    {d.handed ? <p style={{ ...hint, marginTop: 10 }}>➡️ {d.handed} prospect{d.handed > 1 ? "s" : ""} qualifié{d.handed > 1 ? "s" : ""} et passé{d.handed > 1 ? "s" : ""} cette semaine.</p> : null}
    {shown.map(p => <ProspectCard key={p.id} p={p} api={api} onChange={load} targets={d.targets || []} />)}
  </>;
}

function Stat({ n, t }: { n: number | string; t: string }) {
  return <div><div style={{ fontSize: 24, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 12.5, color: C.mute }}>{t}</div></div>;
}

/* ───────────── Fiche prospect ───────────── */

function ProspectCard({ p, api, onChange, owner = false, targets = [] }: { p: P; api: Api; onChange: () => void; owner?: boolean; targets?: Target[] }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ResultKey | "">(""); const [note, setNote] = useState(""); const [next, setNext] = useState("");
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const [preview, setPreview] = useState<{ template: string; to: string; subject: string; text: string } | null>(null);
  const [intro, setIntro] = useState("");
  const [hist, setHist] = useState<{ actions: { actor: string; action: string; result: string | null; note: string | null; next_action_at: string | null; created_at: string }[] } | null>(null);
  const run = async (key: string, body: Record<string, unknown>, ok = "✅ Enregistré.") => {
    setBusy(key); setErr(""); setMsg("");
    try { const j = await api<{ message?: string; href?: string; mode?: string }>({ id: p.id, ...body }); setMsg(j.message || ok); return j; } catch (e) { setErr((e as Error).message); return null; } finally { setBusy(""); }
  };
  const callNow = async () => { const j = await run("call", { action: "call" }, ""); if (j?.href) window.location.href = j.href; };
  const saveResult = async () => {
    if (!result) { setErr("Choisissez un résultat."); return; }
    if (await run("result", { action: "result", result, note, next })) { setResult(""); setNote(""); setNext(""); onChange(); }
  };
  const saveNote = async () => { if (await run("note", { action: "note", note, next })) { setNote(""); setNext(""); onChange(); } };
  const showPreview = async (template: string) => { setPreview(null); const j = await run("preview", { action: "preview", template, intro }, ""); if (j) setPreview({ template, ...(j as unknown as { to: string; subject: string; text: string }) }); };
  const send = async () => { if (!preview) return; if (await run("email", { action: "email", template: preview.template, intro })) { setPreview(null); setIntro(""); onChange(); } };
  const loadHist = async () => { try { setHist(await api({ action: "history", id: p.id })); } catch (e) { setErr((e as Error).message); } };
  const relanceReady = Boolean(p.emails.presentation && !p.emails.relance && p.emails.relanceFrom && new Date(p.emails.relanceFrom) <= new Date());
  const rating = p.rating ? `★ ${Number(p.rating).toFixed(1)}${p.reviews_count ? ` (${p.reviews_count})` : ""}` : "";

  return <section style={{ ...card, padding: 0, overflow: "hidden", borderColor: due(p) ? "#f8c8b0" : C.line }}>
    <button onClick={() => setOpen(!open)} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: 0, padding: 14, font: "inherit", color: C.ink, cursor: "pointer" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start", justifyContent: "space-between" }}>
        <b style={{ fontSize: 16.5, lineHeight: 1.3 }}>{p.name}</b>
        <span style={statusChip(p.status)}>{p.status || "à qualifier"}</span>
      </div>
      <div style={{ color: C.mute, fontSize: 14, marginTop: 4, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <span>{p.kind || "—"}</span><span>📍 {p.city || "?"}{p.department ? ` (${p.department})` : ""}</span>{rating ? <span>{rating}</span> : null}
        {p.origin === "suivi" ? <span style={chip(C.amberBg, "#92400e")}>suivi</span> : null}
        {p.qualified && !owner ? <span style={chip(C.greenBg, C.green)}>✅ qualifié par {p.qualified.by}</span> : null}
        {p.next_action_at ? <span style={{ color: due(p) ? C.brand : C.mute, fontWeight: due(p) ? 700 : 400 }}>⏰ {fmt(p.next_action_at)}</span> : null}
        <span style={chip("#f1f1f1", "#555")}>{CIRCLE_LABEL[circleOf(p.kind)]}</span>
        {p.emails.presentation ? <span style={chip(C.blueBg, C.blue)}>✉️ {p.emails.relance ? `relancé le ${fmt(p.emails.relance)}` : `mail envoyé le ${fmt(p.emails.presentation)}`}</span> : null}
        {owner && p.assigned ? <span>👤 {p.assigned.member} ({p.assigned.week}{p.assigned.current ? ", cette semaine" : ""})</span> : null}
        {owner && p.competitor ? <span style={chip(C.redBg, C.red)}>concurrent</span> : null}
      </div>
    </button>
    {open ? <div style={{ borderTop: `1px solid ${C.line}`, padding: 14 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {p.phone ? <button onClick={callNow} disabled={busy === "call"} style={btn(C.green, true)}>📞 Appeler {p.phone}</button> : <span style={{ ...hint, alignSelf: "center" }}>Pas de téléphone : cherchez-le avec « Carte et avis ».</span>}
        {p.website ? <a href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noopener noreferrer" style={ghost()}>🌐 Site</a> : null}
        <a href={`https://www.google.com/maps/search/${encodeURIComponent(`${p.name} ${p.city || ""}`)}`} target="_blank" rel="noopener noreferrer" style={ghost()}>🗺️ Carte et avis</a>
      </div>
      <p style={{ ...hint, color: C.ink }}>{p.email ? <>✉️ {p.email}</> : "Pas d’e-mail : demandez-le pendant l’appel et notez-le pour Mansour."}{p.address ? <><br />🏠 {p.address}</> : null}{p.brand_network ? <><br />Réseau : {p.brand_network}</> : null}</p>
      {p.emails.presentation && !owner ? <p style={{ background: C.blueBg, borderRadius: 10, padding: "8px 10px", fontSize: 15, margin: "8px 0 0", lineHeight: 1.5 }}>🗣️ <b>Pour ouvrir l’appel :</b> « {openingLine(p.emails.presentation)} »</p> : null}
      <ContactFix p={p} run={run} onChange={onChange} />
      {owner && p.competitor_reason ? <p style={{ ...hint, color: C.red }}>{p.competitor_reason}</p> : null}
      {p.qualified ? <p style={{ background: C.greenBg, borderRadius: 10, padding: "8px 10px", fontSize: 14, margin: "8px 0 0", lineHeight: 1.45 }}>✅ <b>Qualifié par {p.qualified.by}</b> le {fmt(p.qualified.at)}{p.qualified.note ? <><br />{p.qualified.note}</> : null}</p> : null}
      {p.notes ? <details style={{ marginTop: 8 }}><summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 14 }}>Notes</summary><p style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.5, margin: "6px 0 0", maxHeight: 220, overflowY: "auto" }}>{p.notes}</p></details> : null}

      <label style={lab}>Résultat de l’appel</label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 6 }}>
        {(Object.keys(RESULTS) as ResultKey[]).map(k => <button key={k} onClick={() => setResult(k)} style={result === k ? btn(C.brand, true) : ghost()}>{RESULTS[k].label}</button>)}
      </div>
      <label style={lab}>{result === "à rappeler" ? "Date du rappel (obligatoire)" : "Prochaine action (facultatif)"}</label>
      <input type="date" value={next} min={today()} onChange={e => setNext(e.target.value)} style={input} />
      <label style={lab}>Note</label>
      <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} style={input} placeholder="Nom du responsable, ce qu’il a dit, la suite prévue, son e-mail…" />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
        <button onClick={saveResult} disabled={!!busy || !result} style={{ ...btn(result ? C.brand : "#9c9890"), flex: "1 1 200px" }}>{busy === "result" ? "Enregistrement…" : "Enregistrer le résultat"}</button>
        <button onClick={saveNote} disabled={!!busy || note.trim().length < 2} style={{ ...ghost(false), flex: "1 1 160px" }}>Note seule</button>
      </div>

      <label style={lab}>E-mails</label>
      <input value={intro} onChange={e => { setIntro(e.target.value); setPreview(null); }} maxLength={300} style={{ ...input, marginBottom: 8 }} placeholder="Phrase personnelle en début de mail (facultatif). Ex. : Suite à notre échange de ce matin, M. Martin, voici notre offre." />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => showPreview("presentation")} disabled={!p.email || !!p.emails.presentation || !!busy} style={p.email && !p.emails.presentation ? btn(C.blue, true) : ghost()}>{p.emails.presentation ? `✅ Présentation envoyée le ${fmt(p.emails.presentation)}` : "✉️ Envoyer la présentation"}</button>
        <button onClick={() => showPreview("relance")} disabled={!relanceReady || !!busy} style={relanceReady ? btn(C.blue, true) : ghost()}>{p.emails.relance ? `✅ Relancé le ${fmt(p.emails.relance)}` : p.emails.presentation && !relanceReady ? `🔁 Relance possible le ${fmt(p.emails.relanceFrom)}` : "🔁 Relance"}</button>
      </div>
      {preview ? <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, marginTop: 10, background: "#fcfbf9" }}>
        <p style={{ margin: 0, fontSize: 14 }}><b>À :</b> {preview.to} <span style={{ color: C.mute }}>(copie à Mansour)</span><br /><b>Objet :</b> {preview.subject}</p>
        <p style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.5, maxHeight: 280, overflowY: "auto" }}>{preview.text}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button onClick={send} disabled={busy === "email"} style={btn(C.blue, true)}>{busy === "email" ? "Envoi…" : "Confirmer l’envoi"}</button><button onClick={() => setPreview(null)} style={ghost()}>Annuler</button></div>
      </div> : null}

      {!owner && targets.length ? <PassTo p={p} targets={targets} run={run} onChange={onChange} /> : null}

      {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
      {msg ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button onClick={loadHist} style={{ border: 0, background: "none", color: C.brand, font: "inherit", fontWeight: 700, padding: 0, cursor: "pointer" }}>Voir l’historique</button>
        {owner ? <button onClick={async () => { if (await run("comp", { action: "competitor", value: !p.competitor })) onChange(); }} style={{ border: 0, background: "none", color: p.competitor ? C.green : C.red, font: "inherit", fontWeight: 700, padding: 0, cursor: "pointer", marginLeft: "auto" }}>{p.competitor ? "Ce n’est pas un concurrent" : "Marquer concurrent"}</button> : null}
      </div>
      {hist ? <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13.5, lineHeight: 1.5 }}>
        {hist.actions.length ? hist.actions.map((a, i) => <li key={i}>{fmt(a.created_at, true)} · {a.actor} · {a.action}{a.result ? ` : ${a.result}` : ""}{a.note ? ` — ${a.note}` : ""}{a.next_action_at ? ` (⏰ ${fmt(a.next_action_at)})` : ""}</li>) : <li>Aucune action pour le moment.</li>}
      </ul> : null}
    </div> : null}
  </section>;
}

/** « ➡️ Passer à Chakib » (ou à un autre membre de la prospection) : fiche de qualification obligatoire. */
function PassTo({ p, targets, run, onChange }: { p: P; targets: Target[]; run: (key: string, body: Record<string, unknown>, ok?: string) => Promise<unknown>; onChange: () => void }) {
  const def = targets.find(t => t.role === "pros") || targets[0];
  const [to, setTo] = useState<number>(def?.id || 0);
  const rating = p.rating ? `${Number(p.rating).toFixed(1).replace(".", ",")} ★${p.reviews_count ? ` sur ${p.reviews_count} avis` : ""}` : "";
  const [q, setQ] = useState<Record<string, string>>({ avis: rating, anciennete: "", decideur: "", interet: "" });
  const [note, setNote] = useState("");
  const name = targets.find(t => t.id === to)?.name || "…";
  const ready = QUALIF_FIELDS.every(f => (q[f.key] || "").trim().length >= 3) && to;
  return <details style={{ marginTop: 14, border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 12px", background: "#fcfbf9" }}>
    <summary style={{ cursor: "pointer", fontWeight: 700 }}>➡️ Passer à {name} (prospect qualifié)</summary>
    <p style={hint}>Remplissez la fiche de qualification : elle part avec le prospect, qui passe en tête de sa liste de la semaine avec le statut « qualifié ».</p>
    <label style={lab}>À qui ?</label>
    <select value={to} onChange={e => setTo(Number(e.target.value))} style={input}>{targets.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
    {QUALIF_FIELDS.map(f => <div key={f.key}><label style={lab}>{f.label}</label><input value={q[f.key] || ""} onChange={e => setQ({ ...q, [f.key]: e.target.value })} placeholder={f.ph} style={input} /></div>)}
    <label style={lab}>Note (facultatif)</label>
    <textarea rows={2} value={note} onChange={e => setNote(e.target.value)} style={input} placeholder="Ce qu’il faut savoir avant d’appeler…" />
    <button onClick={async () => { if (await run("transfer", { action: "transfer", to, qualif: q, note })) onChange(); }} disabled={!ready} style={{ ...btn(ready ? C.brand : "#9c9890"), width: "100%", marginTop: 10 }}>Passer le prospect à {name}</button>
  </details>;
}

function ContactFix({ p, run, onChange }: { p: P; run: (key: string, body: Record<string, unknown>, ok?: string) => Promise<unknown>; onChange: () => void }) {
  const [phone, setPhone] = useState(""); const [email, setEmail] = useState("");
  return <details style={{ marginTop: 8 }}>
    <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 14 }}>{!p.phone || !p.email ? "Compléter le téléphone ou l’e-mail" : "Corriger le téléphone ou l’e-mail"}</summary>
    <p style={hint}>Numéro introuvable ? Ouvrez « Carte et avis » ou le site, puis notez-le ici. Demandez l’e-mail du responsable pendant l’appel.</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
      <input value={phone} onChange={e => setPhone(e.target.value)} type="tel" placeholder={p.phone || "Téléphone"} style={{ ...input, flex: "1 1 160px" }} />
      <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder={p.email || "E-mail"} style={{ ...input, flex: "1 1 200px" }} />
      <button onClick={async () => { if (await run("contact", { action: "contact", phone, email })) { setPhone(""); setEmail(""); onChange(); } }} disabled={!phone.trim() && !email.trim()} style={ghost(false)}>Enregistrer</button>
    </div>
  </details>;
}

/* ───────────── Fondateur ───────────── */

function OwnerView({ api }: { api: Api }) {
  const [d, setD] = useState<Overview | null>(null); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [q, setQ] = useState(""); const [filter, setFilter] = useState("ouverts"); const [limit, setLimit] = useState(40);
  const load = useCallback(async () => { try { setD(await api<Overview>({ action: "overview" })); } catch (e) { setErr((e as Error).message); } }, [api]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis l’API
  useEffect(() => { load(); }, [load]);
  const list = useMemo(() => {
    if (!d) return [];
    const f = q.trim().toLowerCase();
    return d.prospects.filter(p => {
      if (f && !`${p.name} ${p.city} ${p.kind} ${p.department} ${p.status}`.toLowerCase().includes(f)) return false;
      if (filter === "ouverts") return !p.competitor && !["client", "pas intéressé", "concurrent"].includes(String(p.status));
      if (filter === "semaine") return Boolean(p.assigned?.current);
      if (filter === "libres") return !p.competitor && !p.assigned;
      if (filter === "concurrents") return p.competitor;
      if (filter === "chauds") return ["intéressé", "devis envoyé", "client"].includes(String(p.status));
      return true;
    });
  }, [d, q, filter]);
  if (!d) return <p style={{ color: err ? C.red : C.mute }}>{err || "Chargement…"}</p>;
  const prepare = async (id: number) => { setErr(""); setMsg(""); try { const j = await api<{ added: number }>({ action: "prepare_week", member_id: id }); setMsg(j.added ? `✅ ${j.added} prospects ajoutés à sa liste.` : "Sa liste de la semaine existe déjà."); load(); } catch (e) { setErr((e as Error).message); } };
  return <>
    <h1 style={{ fontSize: 26, margin: "14px 0 6px" }}>🤝 Prospection revendeurs</h1>
    <p style={{ ...hint, fontSize: 14 }}>Chaque membre reçoit {WEEKLY_SIZE} prospects par semaine ({d.week}), préparés à sa première ouverture de la semaine : ses suivis en cours, puis les petites structures (motos-scooters, multimarques, VO), bien notées et pas contactées récemment. Les concurrents ne sont jamais listés.</p>
    {d.pool.unassigned < d.pool.alert ? <p style={{ ...card, background: C.amberBg, borderColor: "#f5d58a", fontWeight: 600 }}>⚠️ Il reste seulement {d.pool.unassigned} prospects jamais attribués (hors concurrents). Ajoutez-en (formulaire ou import CSV ci-dessous) pour garder au moins {d.pool.alert} prospects d’avance.</p> : null}
    <div style={{ ...card, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8, textAlign: "center" }}>
      <Stat n={d.pool.total} t="prospects" /><Stat n={d.pool.open} t="ouverts" /><Stat n={d.pool.unassigned} t="jamais attribués" /><Stat n={d.pool.withEmail} t="avec e-mail" /><Stat n={d.pool.competitors} t="concurrents exclus" />
    </div>

    <section style={card}>
      <h2 style={{ fontSize: 19, margin: 0 }}>👥 Équipe</h2>
      {!d.team.length ? <p style={hint}>Aucun membre n’a la section « Prospection revendeurs » (page Équipe et accès).</p> : null}
      {d.team.map(m => <div key={m.id} style={{ borderTop: `1px solid ${C.line}`, padding: "10px 0", marginTop: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}><b>{m.name}</b><button onClick={() => prepare(m.id)} style={ghost()}>Préparer sa liste</button></div>
        <p style={{ ...hint, color: C.ink }}>Cette semaine : {m.treated}/{m.week} contactés · E-mails : {m.emailsToday} aujourd’hui, {m.emailsTotal} au total ({m.emailsByTemplate.presentation} présentations, {m.emailsByTemplate.relance} relances)</p>
        <p style={hint}>Résultats : {Object.entries(m.byResult).map(([k, v]) => `${k} ${v}`).join(" · ") || "—"}</p>
      </div>)}
      {msg ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
      {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    </section>

    <AddForm api={api} onDone={load} />
    <ImportBox api={api} onDone={load} />

    <h2 style={{ fontSize: 19, margin: "20px 0 0" }}>📋 Tous les prospects</h2>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher (nom, ville, statut…)" style={{ ...input, flex: "1 1 220px" }} />
      <select value={filter} onChange={e => { setFilter(e.target.value); setLimit(40); }} style={{ ...input, flex: "0 1 200px" }}>
        <option value="ouverts">Ouverts</option><option value="semaine">Dans une liste cette semaine</option><option value="libres">Jamais attribués</option><option value="chauds">Intéressés / devis / clients</option><option value="concurrents">Concurrents</option><option value="tous">Tous</option>
      </select>
    </div>
    <p style={hint}>{list.length} prospect{list.length > 1 ? "s" : ""}</p>
    {list.slice(0, limit).map(p => <ProspectCard key={p.id} p={p} api={api} onChange={load} owner />)}
    {list.length > limit ? <button onClick={() => setLimit(limit + 40)} style={{ ...ghost(false), width: "100%", marginTop: 12 }}>Voir plus</button> : null}

    <section style={card}>
      <h2 style={{ fontSize: 19, margin: 0 }}>✉️ Derniers e-mails envoyés</h2>
      {!d.emails.length ? <p style={hint}>Aucun e-mail pour le moment.</p> : <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
        {d.emails.map(e => <li key={e.id}>{fmt(e.sent_at, true)} · {e.actor} · {e.template === "relance" ? "Relance" : "Présentation"} → {e.prospect} ({e.to_email})</li>)}
      </ul>}
    </section>
  </>;
}

const EMPTY = { name: "", kind: "moto-scooter", city: "", postal_code: "", phone: "", email: "", website: "", brand_network: "", notes: "" };
function AddForm({ api, onDone }: { api: Api; onDone: () => void }) {
  const [f, setF] = useState(EMPTY); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setMsg(""); setErr("");
    try { const j = await api<{ competitor: boolean; reason: string | null }>({ action: "add", ...f }); setMsg(j.competitor ? `Ajouté, mais marqué concurrent (${j.reason}) : il ne sera pas listé.` : "✅ Prospect ajouté."); setF(EMPTY); onDone(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return <details style={card}>
    <summary style={{ fontWeight: 700, fontSize: 17, cursor: "pointer" }}>➕ Ajouter un prospect</summary>
    <div style={{ display: "grid", gap: "0 12px", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))" }}>
      <div><label style={lab}>Nom</label><input style={input} value={f.name} onChange={set("name")} /></div>
      <div><label style={lab}>Type</label><select style={input} value={f.kind} onChange={set("kind")}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></div>
      <div><label style={lab}>Ville</label><input style={input} value={f.city} onChange={set("city")} /></div>
      <div><label style={lab}>Code postal</label><input style={input} value={f.postal_code} onChange={set("postal_code")} inputMode="numeric" /></div>
      <div><label style={lab}>Téléphone</label><input style={input} value={f.phone} onChange={set("phone")} type="tel" /></div>
      <div><label style={lab}>E-mail</label><input style={input} value={f.email} onChange={set("email")} type="email" /></div>
      <div><label style={lab}>Site</label><input style={input} value={f.website} onChange={set("website")} /></div>
      <div><label style={lab}>Réseau / marque</label><input style={input} value={f.brand_network} onChange={set("brand_network")} /></div>
    </div>
    <label style={lab}>Notes</label><textarea style={input} rows={2} value={f.notes} onChange={set("notes")} />
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {msg ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
    <button onClick={save} disabled={busy || f.name.trim().length < 2} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{busy ? "Ajout…" : "Ajouter"}</button>
  </details>;
}

function ImportBox({ api, onDone }: { api: Api; onDone: () => void }) {
  const [csv, setCsv] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setMsg(""); setErr("");
    try { const j = await api<{ lines: number; inserted: number; competitors: number; skipped: number }>({ action: "import", csv }); setMsg(`✅ ${j.inserted} prospect(s) ajouté(s) sur ${j.lines} ligne(s)${j.competitors ? `, dont ${j.competitors} marqué(s) concurrent(s)` : ""}. ${j.skipped} ignorée(s) (doublons, sans nom ou sans téléphone ni e-mail).`); setCsv(""); onDone(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return <details style={card}>
    <summary style={{ fontWeight: 700, fontSize: 17, cursor: "pointer" }}>📥 Importer une liste (copier-coller)</summary>
    <p style={hint}>Une ligne par prospect, colonnes dans cet ordre, séparées par « ; », « , » ou une tabulation (copie depuis un tableur) : <b>nom ; type ; ville ; code postal ; téléphone ; e-mail ; site</b>. Une ligne d’en-tête est acceptée. Les doublons (même nom et même ville) sont ignorés, les concurrents détectés automatiquement.</p>
    <textarea rows={6} value={csv} onChange={e => setCsv(e.target.value)} style={{ ...input, fontFamily: "monospace", fontSize: 14 }} placeholder={"Scooter Center;moto-scooter;Agen;47000;05 53 00 00 00;contact@exemple.fr;exemple.fr"} />
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {msg ? <p style={{ color: C.green, fontWeight: 600 }}>{msg}</p> : null}
    <button onClick={go} disabled={busy || !csv.trim()} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{busy ? "Import…" : "Importer"}</button>
  </details>;
}
