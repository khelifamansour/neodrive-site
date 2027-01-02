"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

/* « 📌 Réclamations et suivis » : une affaire = des infos, des images, un suivi daté et signé, chaque jour. */
type Event = { id: number; at: string; by: string; kind: string; text: string; file: { name: string; url: string | null } | null };
type Case = { id: number; title: string; details: string; status: "en_cours" | "attente" | "termine" | "abandonne"; next_on: string | null; due_at: string | null; member: string; done_today: boolean; history: Event[] };
type Training = { done: number; total: number; late: number; next: { title: string; due_at: string } | null };
type Data = { cases: Case[]; members: { id: number; name: string }[]; training?: Training | null; read_only: boolean };
type Api = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const C = { card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "12px 14px", minHeight: 44, borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 15 });
const ghost: React.CSSProperties = { ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}` };
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", fontSize: 16, background: "#fff" };
const when = (s: string) => new Date(s).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const day = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const STATUS = { en_cours: ["En cours", "#b45309"], attente: ["⏳ Attente de remboursement", "#6d28d9"], termine: ["Terminé", C.ok], abandonne: ["Abandonné", C.mute] } as const;

/** Temps restant avant l'échéance (ou retard), en clair. */
function countdown(due: string, now: number) {
  const ms = Date.parse(due) - now; const m = Math.round(Math.abs(ms) / 60000);
  const span = m >= 2880 ? `${Math.floor(m / 1440)} jours` : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
  return ms < 0 ? `en retard de ${span}` : `il reste ${span}`;
}
const dueLabel = (s: string) => new Date(s).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Texte avec les adresses web et e-mail cliquables. */
function Linked({ text }: { text: string }) {
  return <>{text.split(/(https?:\/\/[^\s]+[^\s.,)]|[\w.+-]+@[\w-]+\.[\w.]+\w)/g).map((p, i) => i % 2 ? <a key={i} href={p.startsWith("http") ? p : `mailto:${p}`} target="_blank" rel="noreferrer" style={{ color: C.brand, wordBreak: "break-all" }}>{p}</a> : p)}</>;
}

function CaseCard({ c, api, readOnly, founder, reload, current, now }: { c: Case; api: Api; readOnly: boolean; founder: boolean; reload: () => Promise<void>; current: boolean; now: number }) {
  const [text, setText] = useState(""); const [next, setNext] = useState(""); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const isOpen = c.status === "en_cours" || c.status === "attente";
  const [open, setOpen] = useState(current);
  // Dès que la tâche précédente est faite, la suivante s'ouvre toute seule.
  useEffect(() => { if (current) setOpen(true); }, [current]);
  const run = async (k: string, f: () => Promise<unknown>, done: string) => {
    setBusy(k); setErr(""); setOk("");
    try { await f(); setOk(done); await reload(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const save = () => run("save", async () => { await api({ action: "comment", id: c.id, text, next_on: next || undefined }); setText(""); setNext(""); }, "✅ Suivi enregistré.");
  const upload = (f?: File) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) { setErr("Fichier trop lourd (15 Mo maximum)."); return; }
    const ext = (f.name.split(".").pop() || (f.type.includes("pdf") ? "pdf" : "jpg")).toLowerCase();
    run("file", async () => {
      const u = await api({ action: "upload_url", id: c.id, ext });
      const { error } = await supabase.storage.from(u.bucket).uploadToSignedUrl(u.path, u.token, f, { contentType: f.type || undefined });
      if (error) throw new Error("L'envoi de l'image n'a pas abouti. Vérifiez votre connexion et réessayez.");
      await api({ action: "upload_done", id: c.id, path: u.path, filename: f.name, text });
      setText("");
    }, "✅ Image ajoutée.");
  };
  const setStatus = (status: string) => {
    const t = status === "en_cours" || status === "attente" ? "" : window.prompt(status === "termine" ? "Résultat (ex. remboursé, montant, date) :" : "Pourquoi abandonner ?")?.trim();
    if (t === undefined) return;
    run("status", () => api({ action: "status", id: c.id, status, text: t }), "✅ Enregistré.");
  };
  const images = c.history.filter(e => e.file);
  const [label, color] = STATUS[c.status];
  const todo = isOpen && !c.done_today;
  const late = !!c.due_at && Date.parse(c.due_at) < now;
  return <article id={`affaire-${c.id}`} style={{ ...box, border: `2px solid ${current ? C.brand : todo ? "#f5b5ae" : C.line}` }}>
    {current ? <p style={{ margin: "0 0 6px", fontWeight: 800, color: C.brand }}>👉 À faire maintenant</p> : null}
    <button type="button" onClick={() => setOpen(!open)} style={{ border: 0, background: "none", padding: 0, font: "inherit", textAlign: "left", cursor: "pointer", color: C.ink, width: "100%" }}>
      <b style={{ fontSize: 17, display: "block" }}>{open ? "▾" : "▸"} {c.title}</b>
      <span style={{ fontSize: 14, color, fontWeight: 800 }}>{label}</span>
      {isOpen ? <span style={{ fontSize: 14, fontWeight: 800, color: todo ? C.bad : C.ok }}> · {todo ? "🔴 suivi du jour à faire" : "✅ suivi fait aujourd'hui"}</span> : null}
      {founder ? <span style={{ fontSize: 14, color: C.mute }}> · suivi par {c.member}</span> : null}
      {todo && c.due_at ? <span style={{ display: "block", fontSize: 15, fontWeight: 800, color: late ? C.bad : C.ink }}>⏱️ {countdown(c.due_at, now)} · à finir {dueLabel(c.due_at)}</span> : null}
      {isOpen && c.next_on ? <span style={{ fontSize: 14, color: C.mute }}> · prochaine relance {day(c.next_on)}</span> : null}
    </button>
    {open ? <>
      {c.details ? <p style={{ whiteSpace: "pre-wrap", fontSize: 14, margin: "10px 0", overflowWrap: "anywhere" }}><Linked text={c.details} /></p> : null}
      {images.length ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>{images.map(e => e.file?.url ? <a key={e.id} href={e.file.url} target="_blank" rel="noreferrer" title={e.text || e.file.name} style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: "hidden", width: 90, height: 120, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: C.ink, fontSize: 13 }}>
        {/\.pdf$/i.test(e.file.name) ? "📄 PDF" : /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.file.url} alt={e.text || e.file.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </a> : null)}</div> : null}
      {!readOnly ? <div style={{ background: "#f6f4f0", borderRadius: 12, padding: 10, marginTop: 8 }}>
        <label style={{ fontWeight: 800, fontSize: 14 }}>{founder ? "Ajouter un commentaire" : "Mon suivi du jour"}
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder="Ce que j'ai fait, la réponse reçue, la suite…" style={{ ...input, marginTop: 4, resize: "vertical" }} />
        </label>
        {isOpen ? <label style={{ fontSize: 13, color: C.mute, display: "block", marginTop: 6 }}>Date de la prochaine relance (facultatif)
          <input type="date" value={next} onChange={e => setNext(e.target.value)} style={{ ...input, marginTop: 4 }} />
        </label> : null}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <button disabled={!!busy || text.trim().length < 3} onClick={save} style={{ ...btn(C.brand), flex: "1 1 180px", opacity: text.trim().length < 3 ? 0.5 : 1 }}>{busy === "save" ? "Enregistrement…" : "Enregistrer le suivi"}</button>
          <label style={{ ...ghost, flex: "1 1 140px", textAlign: "center", boxSizing: "border-box" }}>{busy === "file" ? "Envoi…" : "📷 Ajouter une image"}
            <input type="file" accept="image/*,application/pdf" hidden disabled={!!busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          {isOpen ? <>
            <button disabled={!!busy} onClick={() => setStatus(c.status === "attente" ? "en_cours" : "attente")} style={{ ...ghost, flex: "1 1 100%" }}>{c.status === "attente" ? "↩️ Repasser en cours" : "⏳ Attente de remboursement"}</button>
            <button disabled={!!busy} onClick={() => setStatus("termine")} style={{ ...ghost, flex: "1 1 160px" }}>✅ Terminé (remboursé)</button>
            <button disabled={!!busy} onClick={() => setStatus("abandonne")} style={{ ...ghost, flex: "1 1 120px" }}>Abandonner</button>
          </> : <button disabled={!!busy} onClick={() => setStatus("en_cours")} style={ghost}>↩️ Rouvrir</button>}
        </div>
      </div> : null}
      {err ? <p style={{ color: C.bad, fontWeight: 700 }}>⛔ {err}</p> : null}
      {ok ? <p style={{ color: C.ok, fontWeight: 700 }}>{ok}</p> : null}
      <p style={{ fontWeight: 800, margin: "12px 0 4px" }}>Historique</p>
      {c.history.map(e => <div key={e.id} style={{ borderTop: "1px solid #f0ece6", padding: "7px 0", fontSize: 14 }}>
        <div style={{ color: C.mute, fontSize: 13 }}>{when(e.at)} · <b>{e.by}</b></div>
        <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.file ? <>📷 {e.file.url ? <a href={e.file.url} target="_blank" rel="noreferrer" style={{ color: C.brand }}>{e.file.name}</a> : e.file.name}{e.text ? " : " : ""}</> : null}<Linked text={e.text} /></div>
      </div>)}
    </> : null}
  </article>;
}

export default function Affaires({ api, founder = false }: { api: Api; founder?: boolean }) {
  const [data, setData] = useState<Data | null>(null); const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false); const [form, setForm] = useState({ title: "", details: "", member_id: "" }); const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const load = useCallback(async () => { try { setData(await api({ action: "list" })); setErr(""); } catch (e) { setErr((e as Error).message); } }, [api]);
  useEffect(() => { load(); }, [load]);
  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api({ action: "create", title: form.title, details: form.details, member_id: Number(form.member_id) || undefined }); setForm({ title: "", details: "", member_id: "" }); setAdding(false); await load(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return <section>
    <h2 style={{ fontSize: 19, margin: "10px 0 2px" }}>📌 Mes tâches et suivis</h2>
    <p style={{ color: C.mute, fontSize: 14, margin: "0 0 6px" }}>Faites la tâche du haut, notez ce que vous avez fait : la suivante s&apos;affiche. Chaque affaire en cours demande un suivi chaque jour.</p>
    {err ? <p style={{ color: C.bad, fontWeight: 700 }}>⛔ {err}</p> : null}
    {!data ? <p style={{ color: C.mute }}>Chargement…</p> : <>
      {data.training?.next ? <div style={{ ...box, border: `2px solid ${data.training.late ? C.bad : C.brand}` }}>
        <b style={{ fontSize: 17, display: "block" }}>🎓 Formation : {data.training.done} / {data.training.total} modules validés</b>
        {data.training.late ? <p style={{ color: C.bad, fontWeight: 800, margin: "6px 0" }}>⏰ Système : {data.training.late} module{data.training.late > 1 ? "s" : ""} en retard. Rattrapez maintenant.</p> : null}
        <p style={{ margin: "6px 0", fontSize: 15 }}><b>{data.training.next.title}</b><br />⏱️ {countdown(data.training.next.due_at, now)} · à valider {dueLabel(data.training.next.due_at)}</p>
        <a href="/academy" style={{ ...btn(C.brand), display: "inline-block", textDecoration: "none" }}>Ouvrir le module</a>
      </div> : null}
      {data.cases.length && !data.cases.some(c => (c.status === "en_cours" || c.status === "attente") && !c.done_today) && !founder ? <p style={{ fontWeight: 800, color: C.ok }}>✅ Tâches du jour faites. Avancez la formation ou vos clients.</p> : null}
      {data.cases.length ? data.cases.map(c => <CaseCard key={c.id} c={c} api={api} readOnly={data.read_only} founder={founder} reload={load} now={now} current={!founder && c.id === data.cases.find(x => x.status === "en_cours" && !x.done_today)?.id} />) : <p style={{ color: C.mute }}>Aucune affaire pour le moment.</p>}
      {data.read_only ? null : adding ? <form onSubmit={create} style={box}>
        <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Titre (ex. Colis perdu, fournisseur X)" style={input} />
        <textarea value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} rows={4} placeholder="Les informations : numéros, dates, contacts, ce qu'il faut obtenir" style={{ ...input, marginTop: 8 }} />
        {founder ? <select value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })} style={{ ...input, marginTop: 8 }}>
          <option value="">Qui fait le suivi ?</option>{data.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select> : null}
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button disabled={busy} style={{ ...btn(C.brand), flex: 1 }}>{busy ? "Création…" : "Créer l'affaire"}</button>
          <button type="button" onClick={() => setAdding(false)} style={ghost}>Annuler</button>
        </div>
      </form> : <button type="button" onClick={() => setAdding(true)} style={{ ...ghost, width: "100%" }}>➕ Nouvelle affaire</button>}
    </>}
  </section>;
}
