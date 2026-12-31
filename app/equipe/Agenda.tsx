"use client";
/**
 * 📅 Agenda de l'espace équipe (façon Google Agenda), le même pour chaque membre.
 * - Ordinateur : semaine (ou jour) en grille 8 h – 20 h, mini-calendrier du mois à gauche, clic sur une case vide = nouvelle entrée.
 * - Téléphone : un jour à la fois en liste verticale, avec une barre de jours pour changer de date.
 * - Mois (façon Google Agenda) et Liste complète (44 jours), sur ordinateur et téléphone : tout d'un coup d'œil, même code couleur et symboles.
 * Couleurs : 📞 rappels clients (orange, leads.next_followup_at), 🤝 rendez-vous clients (vert, team_agenda + lead_id),
 * 📝 mes notes / rendez-vous perso (bleu, team_agenda sans client). Les parties « client » n'existent qu'avec « Mes clients ».
 * Dates en heure locale du navigateur.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TempBadge } from "./CrmDashboard";
import { leadVisual } from "../../lib/lead-visual";

type Api = (b: object) => Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Client = { reserve?: boolean; nom: string; ville: string; tel: string; temp: string | null; last_note: string; statut: string; phase: string; optout?: boolean; rappel?: string | null };
type Callback = Client & { id: number; at: string };
type Entry = { id: number; title: string; starts_at: string; ends_at: string | null; note: string | null; lead_id: number | null; client: Client | null; reminder: boolean; done_at: string | null };
type Item = { k: string; s: number; e: number; cb: Callback | null; en: Entry | null };

const K = { bg: "#fbf7f1", line: "#ece6dd", ink: "#16202e", mute: "#6f6a64", brand: "#e8592a", soft: "#fff1e8", resa: "#fff7f3", resaLine: "#f8c8b0", blue: "#1d4ed8", blueBg: "#eef4ff", blueLine: "#c9dafb", green: "#0f766e", greenBg: "#e8f7f3", greenLine: "#b5e3d6", ok: "#15803d", bad: "#b91c1c" };
const H0 = 8, H1 = 20, PX = 60; // heures affichées, pixels par heure
const bt = (bg = K.ink): React.CSSProperties => ({ padding: "9px 14px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", fontSize: 15 });
const gh: React.CSSProperties = { padding: "8px 12px", borderRadius: 12, border: `1px solid ${K.line}`, background: "#fff", color: K.ink, fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14 };
const inp: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 12, border: `1px solid ${K.line}`, font: "inherit", fontSize: 16, background: "#fff", color: K.ink, userSelect: "text", WebkitUserSelect: "text" };
const pad = (n: number) => String(n).padStart(2, "0");
const dKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tKey = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hm = (s: string | number) => new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const longDay = (d: Date) => d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const dayStart = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d: Date) => { const x = dayStart(d); return addDays(x, -((x.getDay() + 6) % 7)); };
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const at = (d: Date, h: number, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
const isNum = (t: string) => /^[\d ]{10,}$/.test(t);
const noStamp = (s: string) => s.replace(/^\[[^\]]*\]\s*/, "");

/** Choix rapides communs : « Aujourd'hui à… » (heure à préciser), demain 10 h, demain 15 h, dans 3 jours 10 h. */
function quickChoices(): { key: string; label: string; hint: string; d: Date; focusTime?: boolean }[] {
  const n = new Date(); const soon = new Date(Math.ceil((n.getTime() + 30 * 60e3) / 900e3) * 900e3); const tom = addDays(n, 1); const d3 = addDays(n, 3);
  return [
    { key: "auj", label: "Aujourd'hui à…", hint: sameDay(soon, n) ? hm(soon.getTime()) : "choisir l'heure", d: sameDay(soon, n) ? soon : at(n, 19, 30), focusTime: true },
    { key: "dm", label: "Demain matin", hint: "10 h", d: at(tom, 10) },
    { key: "dam", label: "Demain après-midi", hint: "15 h", d: at(tom, 15) },
    { key: "d3", label: "Dans 3 jours", hint: `${d3.toLocaleDateString("fr-FR", { weekday: "short" })} 10 h`, d: at(d3, 10) },
  ];
}

/** Date + heure avec choix rapides. */
function When({ date, time, set }: { date: string; time: string; set: (date: string, time: string) => void }) {
  const qs = useMemo(() => quickChoices(), []); const [nowMs] = useState(() => Date.now()); const tRef = useRef<HTMLInputElement | null>(null);
  const when = date && time ? new Date(`${date}T${time}`) : null;
  return <div>
    <div className="ag-chips">{qs.map(q => { const on = date === dKey(q.d) && (q.focusTime ? date === dKey(new Date()) : time === tKey(q.d)); return <button key={q.key} type="button" className={on ? "on" : ""} onClick={() => { set(dKey(q.d), tKey(q.d)); if (q.focusTime) setTimeout(() => { tRef.current?.focus(); try { tRef.current?.showPicker?.(); } catch { /* navigateur sans showPicker */ } }, 30); }}>{q.label}<small>{q.hint}</small></button>; })}</div>
    <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 8, marginTop: 10 }}>
      <label className="ag-lb" style={{ marginTop: 0 }}>Date<input type="date" value={date} onChange={e => set(e.target.value, time)} style={inp} /></label>
      <label className="ag-lb" style={{ marginTop: 0 }}>Heure<input ref={tRef} type="time" step={300} value={time} onChange={e => set(date, e.target.value)} style={inp} /></label>
    </div>
    <div style={{ marginTop: 8, fontSize: 15, fontWeight: 800, color: when && when.getTime() < nowMs - 60e3 ? K.bad : K.ink }}>{when && !isNaN(when.getTime()) ? <>➜ {longDay(when)} à {hm(when.getTime())}{when.getTime() < nowMs - 60e3 ? " (déjà passé)" : ""}</> : <span style={{ color: K.mute, fontWeight: 600 }}>Choisissez un moment ci-dessus, ou la date et l&apos;heure.</span>}</div>
  </div>;
}

/**
 * « 📅 Ajouter à l'agenda » depuis une carte client ou la fiche : Rappel (leads.next_followup_at, visible aussi dans
 * « À rappeler aujourd'hui ») ou Rendez-vous (team_agenda rattaché au client). Petite fenêtre au-dessus de la page.
 */
export function AddToAgenda({ client, current, onSave, onClose }: { client: { id: number; nom: string; ville?: string }; current?: string | null; onSave: (kind: "rappel" | "rdv", iso: string | null, note: string, sms?: boolean) => Promise<boolean>; onClose: () => void }) {
  const [kind, setKind] = useState<"rappel" | "rdv">("rappel");
  const [date, setDate] = useState(""); const [time, setTime] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [sms, setSms] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const save = async (clear = false) => {
    const d = new Date(`${date}T${time}`);
    if (!clear && (!date || !time || isNaN(d.getTime()))) { setErr("Choisissez quand : un bouton rapide, ou la date et l'heure."); return; }
    setBusy(true); setErr("");
    const ok = await onSave(kind, clear ? null : d.toISOString(), note.trim(), kind === "rdv" && sms);
    setBusy(false); if (ok) onClose();
  };
  return <div className="ag-dlg-bg" onClick={onClose} onCopy={e => e.stopPropagation()}>
    <style>{AG_CSS}</style>
    <div className="ag-dlg" role="dialog" aria-modal="true" aria-label="Ajouter à l'agenda" onClick={e => e.stopPropagation()}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
        <div><div style={{ fontWeight: 900, fontSize: 20 }}>📅 Ajouter à l&apos;agenda</div><div style={{ fontSize: 15, marginTop: 2 }}>👤 <b>{client.nom}</b>{client.ville ? <span style={{ color: K.mute }}> · 📍 {client.ville}</span> : null}</div></div>
        <button onClick={onClose} aria-label="Fermer" style={{ ...gh, padding: "6px 10px" }}>✕</button>
      </div>
      <div className="ag-kind">
        <button type="button" className={kind === "rappel" ? "on cb" : ""} onClick={() => setKind("rappel")}>📞 Rappel<small>Je dois le rappeler</small></button>
        <button type="button" className={kind === "rdv" ? "on rv" : ""} onClick={() => setKind("rdv")}>🤝 Rendez-vous<small>Heure fixée avec le client</small></button>
      </div>
      <div className="ag-lb">Quand ?</div>
      <When date={date} time={time} set={(d, t) => { setDate(d); setTime(t); setErr(""); }} />
      <label className="ag-lb">Note <span style={{ fontWeight: 400 }}>(facultatif)</span><input value={note} onChange={e => setNote(e.target.value)} onKeyDown={e => { if (e.key === "Enter") save(); }} maxLength={500} placeholder={kind === "rappel" ? "Ex. : attend la réponse de sa banque" : "Ex. : essai du Tiggo 4, vient avec sa femme"} style={inp} /></label>
      {kind === "rdv" ? <SmsBox on={sms} set={setSms} /> : null}
      {kind === "rappel" && current ? <div style={{ fontSize: 13, color: K.mute, marginTop: 8 }}>Rappel déjà prévu : <b style={{ color: K.ink }}>{longDay(new Date(current))} à {hm(current)}</b>, il sera remplacé.</div> : null}
      {err ? <div role="alert" style={{ color: K.bad, fontWeight: 700, marginTop: 8 }}>{err}</div> : null}
      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={() => save()} disabled={busy} style={{ ...bt(kind === "rappel" ? K.brand : K.green), padding: "12px 18px", fontSize: 16, opacity: busy ? 0.6 : 1 }}>{busy ? "Enregistrement…" : kind === "rappel" ? "💾 Ajouter le rappel" : "💾 Ajouter le rendez-vous"}</button>
        <button onClick={onClose} style={gh}>Annuler</button>
        {kind === "rappel" && current ? <button onClick={() => save(true)} disabled={busy} style={{ ...gh, color: K.bad, marginLeft: "auto" }}>Retirer le rappel</button> : null}
      </div>
    </div>
  </div>;
}

/** Case « Envoyer la confirmation au client par SMS » (décochée par défaut) : modèle « Confirmation de rendez-vous ». */
function SmsBox({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 12, padding: "11px 12px", borderRadius: 14, border: `2px solid ${on ? K.brand : K.line}`, background: on ? K.soft : "#fff", cursor: "pointer", fontSize: 15 }}>
    <input type="checkbox" checked={on} onChange={e => set(e.target.checked)} style={{ width: 22, height: 22, marginTop: 1, accentColor: K.brand, flex: "0 0 auto" }} />
    <span><b>📱 Envoyer la confirmation au client par SMS</b><br /><small style={{ color: K.mute }}>« Je vous rappelle le … à … », signé de votre prénom. Texte validé par NeoDrive.</small></span>
  </label>;
}

type Dlg =
  | { kind: "view"; it: Item }
  | { kind: "list"; its: Item[] }
  | { kind: "move"; cb: Callback; date: string; time: string; note: string }
  | { kind: "entry"; id?: number; title: string; date: string; start: string; end: string; note: string; lead_id: number | null; lead_name: string | null; as: "rdv" | "rappel"; reminder: boolean; done: boolean; sms?: boolean };

export default function Agenda({ api, crm, onOpenLead, onFait, onCopy, copied, say, refreshKey, onChanged }: { api: Api; crm: boolean; onOpenLead: (id: number) => void; onFait: (id: number) => void; onCopy: (id: number, tel: string) => void; copied: number | null; say: (t: string, bad?: boolean) => void; refreshKey: number; onChanged: () => void }) {
  const [view, setView] = useState<"day" | "week" | "month" | "list">("week"); const [anchor, setAnchor] = useState(() => dayStart(new Date()));
  const [phone, setPhone] = useState(false); const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [data, setData] = useState<{ entries: Entry[]; callbacks: Callback[]; late: Callback[] } | null>(null); const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState<Dlg | null>(null); const [saving, setSaving] = useState(false);
  const [cq, setCq] = useState(""); const [cres, setCres] = useState<{ id: number; nom: string; ville: string }[]>([]);
  const [lateOpen, setLateOpen] = useState(false); const [nowT, setNowT] = useState(() => Date.now());
  useEffect(() => { const m = window.matchMedia("(max-width: 760px)"); const f = () => setPhone(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  // Téléphone : Jour (avec la barre de la semaine), Mois ou Liste ; ordinateur : Jour, Semaine, Mois ou Liste.
  const eff = phone && view === "week" ? "day" : view;
  const from = eff === "day" ? anchor : monday(anchor); const days = eff === "day" ? [from] : Array.from({ length: 7 }, (_, i) => addDays(from, i));
  // Mois : grille de 6 semaines (lundi → dimanche) autour du mois affiché. Liste : 44 jours à partir du jour choisi.
  const mFirst = new Date(anchor.getFullYear(), anchor.getMonth(), 1); const mGridStart = monday(mFirst);
  const mGrid = Array.from({ length: addDays(mGridStart, 35).getMonth() === mFirst.getMonth() ? 42 : 35 }, (_, i) => addDays(mGridStart, i));
  // Chargement : la semaine entière (jour / semaine), la grille du mois, ou la période de la liste (45 jours au plus côté serveur).
  const range = eff === "month" ? [mGridStart, addDays(mGridStart, 42)] : eff === "list" ? [anchor, addDays(anchor, 44)] : [monday(anchor), addDays(monday(anchor), 7)];
  const fromIso = range[0].toISOString(), toIso = range[1].toISOString();

  const load = useCallback(async () => {
    setBusy(true);
    try { const j = await api({ action: "agenda_list", from: fromIso, to: toIso }); setData({ entries: j.entries || [], callbacks: j.callbacks || [], late: j.late || [] }); }
    catch (e) { say(`⚠️ Agenda : ${(e as Error).message}`, true); } finally { setBusy(false); }
  }, [api, fromIso, toIso, say]);
  useEffect(() => { load(); const it = setInterval(load, 120000); return () => clearInterval(it); }, [load, refreshKey]);
  useEffect(() => { const it = setInterval(() => setNowT(Date.now()), 60000); return () => clearInterval(it); }, []);
  useEffect(() => { setMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1)); }, [anchor]);
  useEffect(() => { if (!dlg) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setDlg(null); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [dlg]);
  // Recherche d'un client à rattacher (mêmes résultats que la recherche de « Mes clients »).
  const entryOpen = dlg?.kind === "entry";
  useEffect(() => { if (!crm || !entryOpen || cq.trim().length < 2) { setCres([]); return; } const t = setTimeout(() => api({ action: "list", q: cq.trim() }).then(j => setCres((j.leads || []).slice(0, 5))).catch(() => setCres([])), 300); return () => clearTimeout(t); }, [cq, entryOpen, api, crm]);

  const today = new Date(nowT);
  const shift = (n: number) => setAnchor(a => eff === "month" ? new Date(a.getFullYear(), a.getMonth() + n, 1) : addDays(a, n * (eff === "day" ? 1 : eff === "list" ? 30 : 7)));
  const changed = () => { load(); onChanged(); };
  const err = (x: unknown) => say(`⚠️ ${(x as Error).message}`, true);

  const newEntry = (d?: Date) => {
    const base = d || (sameDay(anchor, today) ? new Date(Math.ceil((Date.now() + 1800e3) / 1800e3) * 1800e3) : at(anchor, 10));
    setCq(""); setDlg({ kind: "entry", title: "", date: dKey(base), start: tKey(base), end: tKey(new Date(base.getTime() + 30 * 60e3)), note: "", lead_id: null, lead_name: null, as: "rdv", reminder: true, done: false });
  };
  const editEntry = (e: Entry) => { setCq(""); const s = new Date(e.starts_at); setDlg({ kind: "entry", id: e.id, title: e.title, date: dKey(s), start: tKey(s), end: e.ends_at ? tKey(new Date(e.ends_at)) : "", note: e.note || "", lead_id: e.lead_id, lead_name: e.client ? `${e.client.nom}${e.client.ville ? ` · ${e.client.ville}` : ""}` : null, as: "rdv", reminder: e.reminder, done: !!e.done_at }); };
  const moveCb = (cb: Callback) => { const s = new Date(cb.at); setDlg({ kind: "move", cb, date: dKey(s), time: tKey(s), note: "" }); };

  const saveEntry = async () => {
    if (dlg?.kind !== "entry") return;
    if (!dlg.date || !dlg.start) { say("Choisissez la date et l'heure.", true); return; }
    const s = new Date(`${dlg.date}T${dlg.start}`); if (isNaN(s.getTime())) { say("Date ou heure invalide.", true); return; }
    // « Rappel » d'un client : c'est le prochain rappel de la fiche (comme depuis la carte).
    if (dlg.as === "rappel" && dlg.lead_id) {
      setSaving(true);
      try { await api({ action: "rappel", id: dlg.lead_id, at: s.toISOString(), note: dlg.note }); say(`✅ Rappel ajouté : ${longDay(s)} à ${hm(s.getTime())}.`); setDlg(null); setAnchor(dayStart(s)); changed(); } catch (x) { err(x); } finally { setSaving(false); }
      return;
    }
    const title = dlg.title.trim() || (dlg.lead_name ? `Rendez-vous avec ${dlg.lead_name.split(" · ")[0]}` : "");
    if (title.length < 2) { say("Donnez un titre (ex. : point avec Mansour, relancer la banque…).", true); return; }
    const e = dlg.end ? new Date(`${dlg.date}T${dlg.end}`) : null;
    if (e && e <= s) { say("L'heure de fin doit être après l'heure de début.", true); return; }
    setSaving(true);
    try {
      const j = await api({ action: "agenda_save", id: dlg.id, title, starts_at: s.toISOString(), ends_at: e ? e.toISOString() : null, note: dlg.note, lead_id: dlg.lead_id, reminder: dlg.reminder, ...(dlg.sms && dlg.lead_id && !dlg.id ? { confirm_sms: true } : {}) });
      if (dlg.id) { const was = data?.entries.find(x => x.id === dlg.id); if (!!was?.done_at !== dlg.done) await api({ action: "agenda_done", id: dlg.id, done: dlg.done }); }
      if (j.sms && !j.sms.ok) say(`✅ Ajouté à l'agenda, mais SMS non envoyé : ${j.sms.error}`, true);
      else say(dlg.id ? "✅ Modifié." : `✅ Ajouté à l'agenda.${j.sms?.ok ? " 📱 SMS de confirmation envoyé." : ""}`); setDlg(null); setAnchor(dayStart(s)); changed();
    } catch (x) { err(x); } finally { setSaving(false); }
  };
  const delEntry = async (id: number) => { if (!window.confirm("Supprimer de l'agenda ?")) return; setSaving(true); try { await api({ action: "agenda_delete", id }); say("🗑 Supprimé de l'agenda."); setDlg(null); changed(); } catch (x) { err(x); } finally { setSaving(false); } };
  const toggleDone = async (e: Entry) => { try { await api({ action: "agenda_done", id: e.id, done: !e.done_at }); setDlg(null); changed(); } catch (x) { err(x); } };
  const saveMove = async (clear = false) => {
    if (dlg?.kind !== "move") return; const s = new Date(`${dlg.date}T${dlg.time}`);
    if (!clear && isNaN(s.getTime())) { say("Choisissez la date et l'heure.", true); return; }
    setSaving(true);
    try { await api({ action: "rappel", id: dlg.cb.id, at: clear ? "" : s.toISOString(), note: dlg.note }); say(clear ? `Rappel de ${dlg.cb.nom} retiré.` : `✅ Rappel de ${dlg.cb.nom} déplacé : ${longDay(s)} à ${hm(s.getTime())}.`); setDlg(null); if (!clear) setAnchor(dayStart(s)); changed(); }
    catch (x) { err(x); } finally { setSaving(false); }
  };

  /** Éléments d'un jour, triés, avec leur colonne (chevauchements côte à côte, comme Google Agenda). */
  const items = (d: Date) => {
    const cbs: Item[] = (data?.callbacks || []).filter(c => sameDay(new Date(c.at), d)).map(c => ({ k: `c${c.id}`, s: new Date(c.at).getTime(), e: new Date(c.at).getTime() + 30 * 60e3, cb: c, en: null }));
    const ens: Item[] = (data?.entries || []).filter(x => sameDay(new Date(x.starts_at), d)).map(x => ({ k: `e${x.id}`, s: new Date(x.starts_at).getTime(), e: x.ends_at ? new Date(x.ends_at).getTime() : new Date(x.starts_at).getTime() + 30 * 60e3, cb: null, en: x }));
    const all = [...cbs, ...ens].sort((a, b) => a.s - b.s || a.k.localeCompare(b.k));
    const out: (Item & { col: number; n: number; g: number })[] = []; let group: typeof out = []; let cols: number[] = []; let gEnd = 0; let gi = 0;
    const flush = () => { for (const g of group) g.n = Math.max(1, cols.length); group = []; cols = []; gi++; };
    for (const it of all) { if (it.s >= gEnd) flush(); let c = cols.findIndex(end => end <= it.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = it.e; gEnd = Math.max(gEnd, it.e); const x = { ...it, col: c, n: 1, g: gi }; group.push(x); out.push(x); }
    flush();
    return out;
  };
  /** Grille : trop de rendez-vous au même moment (plus de `maxc` côte à côte) = un seul bloc « N rappels », la liste s'ouvre au clic. */
  const layout = (d: Date, maxc: number) => {
    const its = items(d); const byG = new Map<number, typeof its>(); for (const it of its) byG.set(it.g, [...(byG.get(it.g) || []), it]);
    type Node = { cl: true; k: string; its: Item[]; s: number; e: number; col: number; n: number } | ((typeof its)[number] & { cl: false });
    // Les rendez-vous restent visibles chacun dans sa colonne ; seuls les rappels clients sont regroupés.
    return [...byG.values()].flatMap((g): Node[] => {
      if (g[0].n <= maxc) return g.map(it => ({ ...it, cl: false as const }));
      const cbs = g.filter(x => x.cb), ens = g.filter(x => !x.cb); const n = 1 + ens.length;
      if (cbs.length < 2) return g.map(it => ({ ...it, cl: false as const }));
      return [{ cl: true, k: `g${cbs[0].k}`, its: cbs, s: Math.min(...cbs.map(x => x.s)), e: Math.max(...cbs.map(x => x.s)) + 30 * 60e3, col: 0, n }, ...ens.map((it, i) => ({ ...it, col: i + 1, n, cl: false as const }))];
    });
  };
  const busyDays = useMemo(() => { const s = new Set<string>(); for (const c of data?.callbacks || []) s.add(dKey(new Date(c.at))); for (const e of data?.entries || []) s.add(dKey(new Date(e.starts_at))); return s; }, [data]);
  const yOf = (t: number, d: Date) => { const m = (t - at(d, H0).getTime()) / 60e3; return Math.max(0, Math.min((H1 - H0) * PX - 24, m * PX / 60)); };
  const kindOf = (it: Item) => it.cb ? "cb" : it.en?.lead_id ? "rv" : "en";
  const KIND_LABEL = { cb: "📞 Rappel client", rv: "🤝 Rendez-vous client", en: "📝 Mon rendez-vous / note" } as const;

  /** Détail d'un élément : nom, ville, numéro (copie), dernière note, et les actions. Sert dans la liste et dans la fenêtre. */
  const Detail = ({ it, big }: { it: Item; big?: boolean }) => {
    const k = kindOf(it); const c: Client | null = it.cb || it.en?.client || null; const lid = it.cb ? it.cb.id : it.en?.lead_id || null; const e = it.en;
    const late = !!it.cb && it.s < Date.now();
    return <div>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
        <b className={`ag-t ${k}`} style={{ color: late ? K.bad : undefined }}>{hm(it.s)}{e?.ends_at ? `–${hm(e.ends_at)}` : ""}{late ? " ⚠️" : ""}</b>
        {c && lid ? <button onClick={() => onOpenLead(lid)} className="ag-name" style={{ fontSize: big ? 21 : 18 }}>{c.nom}</button> : <span className="ag-name" style={{ fontSize: big ? 21 : 18, textDecoration: e?.done_at ? "line-through" : "none" }}>{e?.title}</span>}
        {c ? (() => { const v = leadVisual({ ...c, rappel: it.cb ? it.cb.at : c.rappel }); return <span title={v.hint} style={{ background: v.bg, color: v.color, border: `1px solid ${v.line}`, borderRadius: 999, padding: "2px 10px 2px 6px", fontSize: 13, fontWeight: 900 }}>{v.emoji} {v.label}</span>; })() : null}
        {c?.ville ? <span style={{ color: K.mute, fontSize: 14 }}>📍 {c.ville}</span> : null}
        {c?.temp ? <TempBadge t={c.temp} /> : null}
        {e?.reminder && !e.done_at ? <span title="Bandeau d'alerte 15 min avant" style={{ fontSize: 13 }}>🔔</span> : null}
        {e?.done_at ? <span style={{ fontSize: 13, color: K.ok, fontWeight: 800 }}>✅ fait</span> : null}
      </div>
      {c && e ? <div style={{ fontSize: 14, marginTop: 2, fontWeight: 700, color: K.green }}>{e.title}</div> : null}
      {e?.note ? <div className="ag-clamp" style={{ fontSize: 14, marginTop: 3 }}>🗒 {e.note}</div> : null}
      {c?.last_note ? <div className="ag-clamp" style={{ fontSize: 13, color: K.mute, marginTop: 3 }}>🕘 {noStamp(c.last_note)}</div> : null}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8, alignItems: "center" }}>
        {c?.reserve ? <span style={{ background: "#c0392b", color: "#fff", borderRadius: 10, padding: "6px 11px", fontWeight: 900, fontSize: 15 }}>⛔ NE PAS APPELER</span> : null}
        {c && lid && !c.reserve ? (isNum(c.tel) ? <button onClick={() => onCopy(lid, c.tel)} title="Copier le numéro" style={{ ...gh, padding: "6px 11px", fontWeight: 900, fontSize: 15, borderColor: copied === lid ? K.ok : K.resaLine, color: copied === lid ? K.ok : K.ink, background: copied === lid ? "#effaf2" : K.resa, cursor: "copy" }}>{copied === lid ? "✅ Copié" : `📋 ${c.tel}`}</button> : <span style={{ color: K.mute, fontSize: 14 }}>📞 {c.tel}</span>) : null}
        {it.cb ? <button onClick={() => { setDlg(null); onFait(it.cb!.id); }} style={{ ...bt(K.ok), padding: "7px 12px", fontSize: 14 }}>✅ Fait : noter l&apos;appel</button> : null}
        {e ? <button onClick={() => toggleDone(e)} style={{ ...gh, padding: "6px 11px" }}>{e.done_at ? "↩️ Pas fait" : "✅ Fait"}</button> : null}
        {c && lid ? <button onClick={() => { setDlg(null); onOpenLead(lid); }} style={{ ...gh, padding: "6px 11px" }}>👤 Fiche ›</button> : null}
        {it.cb ? <button onClick={() => moveCb(it.cb!)} style={{ ...gh, padding: "6px 11px" }}>🕓 Déplacer</button> : <button onClick={() => editEntry(e!)} style={{ ...gh, padding: "6px 11px" }}>✏️ Modifier</button>}
        {e && big ? <button onClick={() => delEntry(e.id)} disabled={saving} style={{ ...gh, padding: "6px 11px", color: K.bad }}>🗑</button> : null}
      </div>
    </div>;
  };
  const Row = ({ it }: { it: Item }) => <div className={`ag-row ${kindOf(it)}`} style={{ opacity: it.en?.done_at ? 0.6 : 1 }}><Detail it={it} /></div>;

  const late = (data?.late || []).filter(c => new Date(c.at).getTime() < dayStart(today).getTime());
  const title = eff === "month" ? mFirst.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : eff === "list" ? `Du ${anchor.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au ${addDays(anchor, 43).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : eff === "day" ? longDay(anchor) : (() => { const z = addDays(from, 6); return from.getMonth() === z.getMonth() ? `${from.getDate()} – ${z.getDate()} ${z.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}` : `${from.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} – ${z.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}`; })();
  const nowY = H0 <= today.getHours() && today.getHours() < H1 ? yOf(today.getTime(), today) : null;
  const gridCols = `46px repeat(${days.length}, minmax(0,1fr))`;
  const mStart = monday(month); const mDays = Array.from({ length: 42 }, (_, i) => addDays(mStart, i)).filter((d, i) => i < 35 || d.getMonth() === month.getMonth());

  const lateBox = crm && late.length ? <div className="ag-late">
    <button onClick={() => setLateOpen(!lateOpen)} style={{ border: 0, background: "none", padding: 0, font: "inherit", fontWeight: 800, fontSize: 15, color: K.bad, cursor: "pointer", textAlign: "left", width: "100%", display: "flex", justifyContent: "space-between", gap: 6 }}><span>⚠️ {late.length}{late.length >= 50 ? "+" : ""} rappel{late.length > 1 ? "s" : ""} en retard</span><span style={{ fontSize: 13, whiteSpace: "nowrap" }}>{lateOpen ? "▴ cacher" : "▾ voir"}</span></button>
    {lateOpen ? <div style={{ marginTop: 6 }}>{late.map(c => <div key={c.id} className="ag-row cb" style={{ borderLeftColor: K.bad }}><div style={{ fontSize: 13, color: K.bad, fontWeight: 800 }}>Prévu {new Date(c.at).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div><Detail it={{ k: `l${c.id}`, s: new Date(c.at).getTime(), e: 0, cb: c, en: null }} /></div>)}</div> : null}
  </div> : null;

  return <section style={{ margin: "10px 0" }}>
    <style>{AG_CSS}</style>
    <div className="ag-bar">
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <button onClick={() => setAnchor(dayStart(new Date()))} style={gh}>Aujourd&apos;hui</button>
        <button onClick={() => shift(-1)} aria-label="Précédent" className="ag-arrow">‹</button>
        <button onClick={() => shift(1)} aria-label="Suivant" className="ag-arrow">›</button>
      </div>
      <div className="ag-title"><span>{title}</span>{busy ? <span className="ag-busy">chargement…</span> : null}</div>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <div className="ag-seg">{(phone ? [["day", "Jour"], ["month", "Mois"], ["list", "Liste"]] as const : [["day", "Jour"], ["week", "Semaine"], ["month", "Mois"], ["list", "Liste"]] as const).map(([k, l]) => <button key={k} onClick={() => setView(k)} className={eff === k ? "on" : ""}>{l}</button>)}</div>
        <button onClick={() => newEntry()} style={bt(K.brand)}>＋ {phone ? "Ajouter" : "Nouveau"}</button>
      </div>
    </div>

    {eff === "month" ? <>
      {/* Mois (façon Google Agenda) : tout d'un coup d'œil. Ordinateur : jusqu'à 3 éléments par case ; téléphone : point + nombre, la liste du jour s'affiche dessous. */}
      {lateBox}
      <div className={`ag-month${phone ? " ph" : ""}`}>
        {["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."].map(x => <span key={x} className="mh">{phone ? x.slice(0, 1).toUpperCase() : x}</span>)}
        {mGrid.map(d => { const its = items(d); const out = d.getMonth() !== mFirst.getMonth(); const sel = sameDay(d, anchor); const max = 3;
          return <div key={d.toISOString()} className={`mc${out ? " out" : ""}${sameDay(d, today) ? " today" : ""}${sel ? " sel" : ""}`} title={phone ? "" : "Cliquer pour ajouter ce jour-là"} onClick={e => { if (phone) { setAnchor(dayStart(d)); return; } if (e.target === e.currentTarget) newEntry(at(d, sameDay(d, today) ? Math.min(19, Math.max(9, today.getHours() + 1)) : 10)); }}>
            <button className="md" onClick={ev => { ev.stopPropagation(); setAnchor(dayStart(d)); if (!phone) setView("day"); }} title={phone ? "" : "Voir ce jour"}>{d.getDate()}</button>
            {phone ? (its.length ? <span className="mn"><i className={its.some(x => x.cb) ? "cb" : its.some(x => x.en?.lead_id) ? "rv" : "en"} />{its.length}</span> : null)
            : <>{its.slice(0, max).map(it => { const k = kindOf(it); const c = it.cb || it.en?.client || null; return <button key={it.k} onClick={ev => { ev.stopPropagation(); setDlg({ kind: "view", it }); }} className={`mev ${k}${it.en?.done_at ? " done" : ""}${it.cb && it.s < Date.now() ? " late" : ""}`} title={`${hm(it.s)} · ${c ? c.nom : it.en?.title || ""}`}><i />{hm(it.s)} {c ? `${leadVisual({ ...c, rappel: it.cb ? it.cb.at : c.rappel }).emoji} ${c.nom}` : it.en?.title}</button>; })}
              {its.length > max ? <button className="mmore" onClick={ev => { ev.stopPropagation(); setDlg({ kind: "list", its }); }}>+ {its.length - max} autre{its.length - max > 1 ? "s" : ""}</button> : null}</>}
          </div>; })}
      </div>
      {phone ? <div style={{ marginTop: 12 }}>
        <div className={`ag-dayt${sameDay(anchor, today) ? " today" : ""}`}>{longDay(anchor)}</div>
        {(() => { const its = items(anchor); return its.length ? its.map(it => <Row key={it.k} it={it} />) : <div className="ag-empty">Rien de prévu ce jour-là.</div>; })()}
        <button onClick={() => newEntry(sameDay(anchor, today) ? undefined : at(anchor, 10))} style={{ ...bt(K.brand), width: "100%", marginTop: 8, padding: 13 }}>＋ Ajouter le {anchor.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" })}</button>
      </div> : <div className="ag-legend" style={{ flexDirection: "row", flexWrap: "wrap", gap: "4px 16px", marginTop: 10 }}>
        {crm ? <div><span className="ag-key cb" /> Rappel client</div> : null}{crm ? <div><span className="ag-key rv" /> Rendez-vous client</div> : null}<div><span className="ag-key en" /> Mes rendez-vous / notes</div>
        <div style={{ color: K.mute, fontSize: 13 }}>Clic sur une case vide = ajouter ce jour-là · clic sur un élément = voir, déplacer, modifier · clic sur le numéro du jour = vue Jour.</div>
      </div>}
    </> : eff === "list" ? <>
      {/* Liste complète : tout ce qui est prévu, jour par jour (44 jours à partir du jour choisi). */}
      {lateBox}
      {(() => { const ds = Array.from({ length: 44 }, (_, i) => addDays(anchor, i)).map(d => ({ d, its: items(d) })).filter(x => x.its.length);
        return ds.length ? ds.map(({ d, its }) => <div key={d.toISOString()} style={{ marginTop: 14 }}>
          <div className={`ag-dayt${sameDay(d, today) ? " today" : ""}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span>{sameDay(d, today) ? "Aujourd'hui · " : ""}{longDay(d)} <span style={{ fontWeight: 400, color: K.mute, fontSize: 14 }}>· {its.length}</span></span><button onClick={() => newEntry(at(d, 10))} style={{ ...gh, padding: "6px 10px" }} aria-label="Ajouter ce jour-là">＋</button></div>
          {its.map(it => <Row key={it.k} it={it} />)}
        </div>) : <div className="ag-empty" style={{ marginTop: 12 }}>Rien de prévu sur cette période.<br /><button onClick={() => newEntry()} style={{ ...gh, marginTop: 10 }}>＋ Ajouter quelque chose</button></div>; })()}
    </> : phone ? <>
      {/* Téléphone : barre des 7 jours de la semaine, puis la liste du jour choisi. */}
      <div className="ag-strip">{Array.from({ length: 7 }, (_, i) => addDays(monday(anchor), i)).map(d => <button key={d.toISOString()} onClick={() => setAnchor(d)} className={`${sameDay(d, anchor) ? "on" : ""}${sameDay(d, today) ? " today" : ""}`}><small>{d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}</small><b>{d.getDate()}</b><i className={busyDays.has(dKey(d)) ? "dot" : ""} /></button>)}</div>
      {sameDay(anchor, today) ? lateBox : null}
      <div style={{ marginTop: 10 }}>
        {(() => { const its = items(anchor); return its.length ? its.map(it => <Row key={it.k} it={it} />) : <div className="ag-empty">Rien de prévu ce jour-là.<br /><button onClick={() => newEntry()} style={{ ...gh, marginTop: 10 }}>＋ Ajouter quelque chose</button></div>; })()}
      </div>
    </> : <div className="ag-wrap">
      {/* Colonne de gauche : mini-calendrier du mois, légende, rappels en retard. */}
      <aside className="ag-side">
        <button onClick={() => newEntry()} style={{ ...bt(K.brand), width: "100%", padding: "11px 14px", borderRadius: 16, boxShadow: "0 6px 16px rgba(232,89,42,.25)" }}>＋ Créer</button>
        <div className="ag-mini">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <b style={{ textTransform: "capitalize", fontSize: 14 }}>{month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>
            <span><button onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))} aria-label="Mois précédent" className="ag-mnav">‹</button><button onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))} aria-label="Mois suivant" className="ag-mnav">›</button></span>
          </div>
          <div className="ag-mgrid">{["L", "M", "M", "J", "V", "S", "D"].map((x, i) => <span key={i} className="h">{x}</span>)}
            {mDays.map(d => { const inSel = eff === "day" ? sameDay(d, anchor) : d >= from && d < addDays(from, 7); return <button key={d.toISOString()} onClick={() => setAnchor(dayStart(d))} className={`${d.getMonth() !== month.getMonth() ? "out" : ""}${inSel ? " sel" : ""}${sameDay(d, today) ? " today" : ""}`}>{d.getDate()}{busyDays.has(dKey(d)) && inSel ? <i /> : null}</button>; })}
          </div>
        </div>
        <div className="ag-legend">
          {crm ? <div><span className="ag-key cb" /> Rappel client</div> : null}
          {crm ? <div><span className="ag-key rv" /> Rendez-vous client</div> : null}
          <div><span className="ag-key en" /> Mes rendez-vous / notes</div>
          <div style={{ color: K.mute, fontSize: 12, marginTop: 6 }}>Cliquez sur une case vide pour ajouter, sur un bloc pour voir le détail.</div>
        </div>
        {lateBox}
      </aside>

      <div className={`ag-main${eff === "day" ? " day" : ""}`}>
        {/* Grille horaire */}
        <div className="ag-grid">
          <div className="ag-head" style={{ gridTemplateColumns: gridCols }}><span />{days.map(d => <button key={d.toISOString()} onClick={() => { setAnchor(d); setView("day"); }} className={sameDay(d, today) ? "today" : ""} title="Voir ce jour"><small>{d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}</small><b>{d.getDate()}</b></button>)}</div>
          <div className="ag-scroll">
            <div className="ag-body" style={{ gridTemplateColumns: gridCols, height: (H1 - H0) * PX }}>
              <div className="ag-hours">{Array.from({ length: H1 - H0 }, (_, i) => <span key={i} style={{ top: i * PX }}>{H0 + i} h</span>)}</div>
              {days.map(d => <div key={d.toISOString()} className={`ag-col${sameDay(d, today) ? " today" : ""}`} title="Cliquer pour ajouter à cette heure" onClick={e => { if (e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect(); const m = Math.floor(((e.clientY - r.top) / PX * 60) / 30) * 30; newEntry(new Date(at(d, H0).getTime() + Math.max(0, m) * 60e3)); }}>
                {Array.from({ length: (H1 - H0) * 2 }, (_, i) => <div key={i} className={`ag-line${i % 2 ? " half" : ""}`} style={{ top: i * PX / 2 }} />)}
                {sameDay(d, today) && nowY !== null ? <div className="ag-now" style={{ top: nowY }} /> : null}
                {layout(d, eff === "day" ? 3 : 2).map(it => { const y = yOf(it.s, d); const h = Math.max(26, Math.min((it.e - it.s) / 60e3 * PX / 60, (H1 - H0) * PX - y) - 2); const hr = new Date(it.s).getHours(); const out = hr < H0 || hr >= H1;
                  if (it.cl) { const allLate = it.its.every(x => x.s < Date.now());
                    return <button key={it.k} onClick={ev => { ev.stopPropagation(); setDlg({ kind: "list", its: it.its }); }} className={`ag-ev cl${allLate ? " late" : ""}`} style={{ top: y, height: h, left: `calc(${(it.col / it.n) * 100}% + 2px)`, width: `calc(${100 / it.n}% - 4px)` }} title={it.its.map(x => `${hm(x.s)} ${x.cb?.nom || ""}`).join("\n")}>
                      <span className="l1"><b>{out ? "⚠️ " : ""}{hm(it.s)}</b> <b>{it.its.length} rappels</b></span>
                      {h >= 40 ? <span className="l2">{it.its.slice(0, 4).map(x => x.cb?.nom).join(", ")}{it.its.length > 4 ? "…" : ""}</span> : null}
                    </button>; }
                  const k = kindOf(it); const c = it.cb || it.en?.client || null;
                  return <button key={it.k} onClick={ev => { ev.stopPropagation(); setDlg({ kind: "view", it }); }} className={`ag-ev ${k}${it.en?.done_at ? " done" : ""}${it.cb && it.s < Date.now() ? " late" : ""}`} style={{ top: y, height: h, left: `calc(${(it.col / it.n) * 100}% + 2px)`, width: `calc(${100 / it.n}% - 4px)` }} title={`${hm(it.s)} · ${c ? `${c.nom}${c.ville ? ` · ${c.ville}` : ""}` : it.en?.title || ""}`}>
                    <span className="l1"><b>{out ? "⚠️ " : ""}{hm(it.s)}</b> {k === "cb" ? "📞" : k === "rv" ? "🤝" : ""} {c ? leadVisual({ ...c, rappel: it.cb ? it.cb.at : c.rappel }).emoji : ""} <b>{c ? c.nom : it.en?.title}</b></span>
                    {h >= 40 ? <span className="l2">{c ? [c.ville, k === "rv" ? it.en?.title : ""].filter(Boolean).join(" · ") || c.tel : it.en?.note || ""}</span> : null}
                  </button>; })}
              </div>)}
            </div>
          </div>
        </div>
        {/* Vue jour : le détail de chaque élément à côté de la grille. */}
        {eff === "day" ? <div className="ag-list">
          <div className={`ag-dayt${sameDay(anchor, today) ? " today" : ""}`}>{longDay(anchor)} <span style={{ fontWeight: 400, color: K.mute, fontSize: 14 }}>· {items(anchor).length || "rien de prévu"}</span></div>
          {items(anchor).map(it => <Row key={it.k} it={it} />)}
          {!items(anchor).length ? <div className="ag-empty">Rien de prévu ce jour-là. Cliquez dans la grille pour ajouter.</div> : null}
        </div> : null}
      </div>
    </div>}

    {dlg ? <div className="ag-dlg-bg" onClick={() => setDlg(null)} onCopy={e => e.stopPropagation()}><div className={`ag-dlg${dlg.kind === "view" ? ` v ${kindOf(dlg.it)}` : ""}`} role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
      {dlg.kind === "list" ? <>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 900, fontSize: 19, textTransform: "capitalize" }}>{longDay(new Date(dlg.its[0].s))} · {hm(dlg.its[0].s)}</div>
          <button onClick={() => setDlg(null)} aria-label="Fermer" style={{ ...gh, padding: "5px 10px" }}>✕</button>
        </div>
        <div style={{ color: K.mute, fontSize: 14, margin: "2px 0 10px" }}>📞 {dlg.its.length} rappels clients à ce moment-là</div>
        <div style={{ maxHeight: "62vh", overflowY: "auto" }}>{dlg.its.map(it => <Row key={it.k} it={it} />)}</div>
      </> : dlg.kind === "view" ? <>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span className={`ag-pill ${kindOf(dlg.it)}`}>{KIND_LABEL[kindOf(dlg.it)]}</span>
          <button onClick={() => setDlg(null)} aria-label="Fermer" style={{ ...gh, padding: "5px 10px" }}>✕</button>
        </div>
        <div style={{ color: K.mute, fontSize: 14, margin: "8px 0 4px", textTransform: "capitalize" }}>{longDay(new Date(dlg.it.s))}</div>
        <Detail it={dlg.it} big />
      </> : dlg.kind === "move" ? <>
        <div style={{ fontWeight: 900, fontSize: 19 }}>🕓 Déplacer le rappel</div>
        <div style={{ fontSize: 15, marginTop: 2 }}>👤 <b>{dlg.cb.nom}</b>{dlg.cb.ville ? <span style={{ color: K.mute }}> · 📍 {dlg.cb.ville}</span> : null} <span style={{ color: K.mute }}>· prévu {longDay(new Date(dlg.cb.at))} à {hm(dlg.cb.at)}</span></div>
        <div className="ag-lb">Nouveau moment</div>
        <When date={dlg.date} time={dlg.time} set={(d, t) => setDlg({ ...dlg, date: d, time: t })} />
        <label className="ag-lb">Note <span style={{ fontWeight: 400 }}>(facultatif)</span><input value={dlg.note} onChange={e => setDlg({ ...dlg, note: e.target.value })} maxLength={500} placeholder="Ex. : demande à être rappelé après 18 h" style={inp} /></label>
        <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
          <button onClick={() => saveMove()} disabled={saving} style={{ ...bt(K.brand), padding: "11px 16px", opacity: saving ? 0.6 : 1 }}>{saving ? "Enregistrement…" : "💾 Déplacer"}</button>
          <button onClick={() => setDlg(null)} style={gh}>Annuler</button>
          <button onClick={() => saveMove(true)} disabled={saving} style={{ ...gh, color: K.bad, marginLeft: "auto" }}>Retirer le rappel</button>
        </div>
      </> : <>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 900, fontSize: 19 }}>{dlg.id ? "✏️ Modifier" : "＋ Ajouter à l'agenda"}</div>
          <button onClick={() => setDlg(null)} aria-label="Fermer" style={{ ...gh, padding: "5px 10px" }}>✕</button>
        </div>
        {crm && !dlg.id ? <div className="ag-lb">Client <span style={{ fontWeight: 400 }}>(facultatif : laissez vide pour une note perso)</span>
          {dlg.lead_id ? <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4, flexWrap: "wrap" }}><b style={{ color: K.ink, fontSize: 16 }}>👤 {dlg.lead_name || `Client n° ${dlg.lead_id}`}</b><button onClick={() => setDlg({ ...dlg, lead_id: null, lead_name: null, as: "rdv" })} style={{ ...gh, padding: "3px 9px", fontSize: 13 }}>✕ Retirer</button></div>
          : <><input value={cq} onChange={e => setCq(e.target.value)} placeholder="🔎 Chercher un client : nom ou numéro" style={inp} />
            {cres.length ? <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>{cres.map(r => <button key={r.id} onClick={() => { setDlg({ ...dlg, lead_id: r.id, lead_name: `${r.nom}${r.ville ? ` · ${r.ville}` : ""}` }); setCq(""); }} style={{ ...gh, textAlign: "left", fontWeight: 600 }}>👤 {r.nom}{r.ville ? ` · ${r.ville}` : ""}</button>)}</div> : null}</>}
        </div> : dlg.lead_name ? <div style={{ marginTop: 8, fontWeight: 800 }}>👤 {dlg.lead_name}</div> : null}
        {dlg.lead_id && !dlg.id ? <div className="ag-kind">
          <button type="button" className={dlg.as === "rappel" ? "on cb" : ""} onClick={() => setDlg({ ...dlg, as: "rappel" })}>📞 Rappel<small>Je dois le rappeler</small></button>
          <button type="button" className={dlg.as === "rdv" ? "on rv" : ""} onClick={() => setDlg({ ...dlg, as: "rdv" })}>🤝 Rendez-vous<small>Heure fixée avec le client</small></button>
        </div> : null}
        {dlg.as === "rdv" || !dlg.lead_id ? <label className="ag-lb">Titre<input autoFocus={!crm} value={dlg.title} onChange={e => setDlg({ ...dlg, title: e.target.value })} maxLength={200} placeholder={dlg.lead_id ? "Facultatif : « Rendez-vous avec … » par défaut" : "Ex. : point avec Mansour, relancer la banque…"} style={inp} /></label> : null}
        <div className="ag-dt" style={{ display: "grid", gridTemplateColumns: dlg.as === "rappel" && dlg.lead_id ? "1.4fr 1fr" : "1.4fr 1fr 1fr", gap: 8 }}>
          <label className="ag-lb">Date<input type="date" value={dlg.date} onChange={e => setDlg({ ...dlg, date: e.target.value })} style={inp} /></label>
          <label className="ag-lb">{dlg.as === "rappel" && dlg.lead_id ? "Heure" : "Début"}<input type="time" step={300} value={dlg.start} onChange={e => { const v = e.target.value; const old = new Date(`${dlg.date}T${dlg.start}`), oe = dlg.end ? new Date(`${dlg.date}T${dlg.end}`) : null; const dur = oe && !isNaN(old.getTime()) ? oe.getTime() - old.getTime() : 0; const ns = new Date(`${dlg.date}T${v}`); setDlg({ ...dlg, start: v, end: dur > 0 && !isNaN(ns.getTime()) && sameDay(new Date(ns.getTime() + dur), ns) ? tKey(new Date(ns.getTime() + dur)) : dlg.end }); }} style={inp} /></label>
          {dlg.as === "rappel" && dlg.lead_id ? null : <label className="ag-lb">Fin <span style={{ fontWeight: 400 }}>(facult.)</span><input type="time" step={300} value={dlg.end} onChange={e => setDlg({ ...dlg, end: e.target.value })} style={inp} /></label>}
        </div>
        <label className="ag-lb">Note<textarea value={dlg.note} onChange={e => setDlg({ ...dlg, note: e.target.value })} rows={2} maxLength={1000} style={inp} /></label>
        {dlg.as === "rdv" || !dlg.lead_id ? <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, fontSize: 15 }}><input type="checkbox" checked={dlg.reminder} onChange={e => setDlg({ ...dlg, reminder: e.target.checked })} style={{ width: 18, height: 18 }} /> 🔔 M&apos;avertir 15 minutes avant (bandeau en haut de la page)</label> : null}
        {crm && dlg.lead_id && !dlg.id && dlg.as === "rdv" ? <SmsBox on={!!dlg.sms} set={v => setDlg({ ...dlg, sms: v })} /> : null}
        {dlg.id ? <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, fontSize: 15 }}><input type="checkbox" checked={dlg.done} onChange={e => setDlg({ ...dlg, done: e.target.checked })} style={{ width: 18, height: 18 }} /> ✅ Fait</label> : null}
        <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
          <button onClick={saveEntry} disabled={saving} style={{ ...bt(dlg.lead_id ? (dlg.as === "rappel" ? K.brand : K.green) : K.blue), padding: "11px 16px", opacity: saving ? 0.6 : 1 }}>{saving ? "Enregistrement…" : "💾 Enregistrer"}</button>
          <button onClick={() => setDlg(null)} style={gh}>Annuler</button>
          {dlg.id ? <button onClick={() => delEntry(dlg.id!)} disabled={saving} style={{ ...gh, color: K.bad, marginLeft: "auto" }}>🗑 Supprimer</button> : null}
        </div>
      </>}
    </div></div> : null}
  </section>;
}

const AG_CSS = `
.ag-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#fff;border:1px solid ${K.resaLine};border-radius:18px;padding:10px 12px;box-shadow:0 6px 18px rgba(232,89,42,.08)}
.ag-title{font-weight:900;font-size:20px;flex:1 1 180px;min-width:0}
.ag-title>span:first-child{text-transform:capitalize}
.ag-busy{font-weight:500;font-size:13px;color:${K.mute};margin-left:8px}
.ag-arrow{border:0;background:none;font:inherit;font-size:24px;line-height:1;width:36px;height:36px;border-radius:50%;cursor:pointer;color:${K.ink}}
.ag-arrow:hover{background:${K.soft}}
.ag-seg{display:inline-flex;border:1px solid ${K.line};border-radius:12px;overflow:hidden}
.ag-seg button{border:0;background:#fff;padding:8px 13px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;color:${K.ink}}
.ag-seg button.on{background:${K.ink};color:#fff}
.ag-wrap{display:grid;grid-template-columns:232px minmax(0,1fr);gap:14px;margin-top:12px;align-items:start}
.ag-side{display:flex;flex-direction:column;gap:12px;position:sticky;top:8px}
.ag-mini{background:#fff;border:1px solid ${K.line};border-radius:16px;padding:10px}
.ag-mnav{border:0;background:none;font:inherit;font-size:18px;width:28px;height:28px;border-radius:50%;cursor:pointer;color:${K.ink}}
.ag-mnav:hover{background:${K.soft}}
.ag-mgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}
.ag-mgrid .h{font-size:11px;font-weight:800;color:${K.mute};padding:2px 0}
.ag-mgrid button{position:relative;border:0;background:none;font:inherit;font-size:13px;height:28px;border-radius:50%;cursor:pointer;color:${K.ink};padding:0}
.ag-mgrid button:hover{background:${K.soft}}
.ag-mgrid button.out{color:#b9b3ab}
.ag-mgrid button.sel{background:${K.soft};font-weight:800}
.ag-mgrid button.today{background:${K.brand};color:#fff;font-weight:900}
.ag-mgrid button i{position:absolute;left:50%;bottom:2px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:${K.brand}}
.ag-mgrid button.today i{background:#fff}
.ag-legend{background:#fff;border:1px solid ${K.line};border-radius:16px;padding:10px 12px;font-size:14px;display:flex;flex-direction:column;gap:5px}
.ag-key{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-1px;margin-right:6px}
.ag-key.cb{background:${K.brand}}.ag-key.rv{background:${K.green}}.ag-key.en{background:${K.blue}}
.ag-late{background:#fdecec;border:1px solid #f5c2c2;border-radius:14px;padding:8px 10px;margin-top:10px}
.ag-side .ag-late{margin-top:0}
.ag-main{min-width:0}
.ag-main.day{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}
.ag-grid{background:#fff;border:1px solid ${K.line};border-radius:18px;padding:8px 8px 8px 2px;min-width:0}
.ag-head{display:grid;margin-bottom:4px;border-bottom:1px solid ${K.line};padding-bottom:4px}
.ag-head button{border:0;background:none;font:inherit;cursor:pointer;padding:2px 0;display:flex;flex-direction:column;align-items:center;gap:1px;color:${K.mute}}
.ag-head small{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em}
.ag-head b{font-size:20px;color:${K.ink};width:36px;height:36px;line-height:36px;border-radius:50%}
.ag-head button:hover b{background:${K.soft}}
.ag-head button.today small{color:${K.brand}}
.ag-head button.today b{background:${K.brand};color:#fff}
.ag-scroll{max-height:calc(100vh - 150px);min-height:420px;overflow-y:auto;padding-top:8px}
.ag-body{display:grid;position:relative}
.ag-hours{position:relative}
.ag-hours span{position:absolute;right:6px;transform:translateY(-50%);font-size:11px;color:${K.mute};font-weight:700}
.ag-col{position:relative;border-left:1px solid ${K.line};cursor:copy}
.ag-col.today{background:#fffaf6}
.ag-col:hover{background:#fffdfb}
.ag-line{position:absolute;left:0;right:0;border-top:1px solid #efe9e1;pointer-events:none}
.ag-line.half{border-top:1px dashed #f5f0ea}
.ag-now{position:absolute;left:-5px;right:0;border-top:2px solid ${K.bad};z-index:3;pointer-events:none}
.ag-now:before{content:"";position:absolute;left:0;top:-6px;width:10px;height:10px;border-radius:50%;background:${K.bad}}
.ag-ev{position:absolute;z-index:2;overflow:hidden;text-align:left;font:inherit;font-size:12.5px;line-height:1.25;border-radius:8px;padding:3px 6px;cursor:pointer;display:flex;flex-direction:column;gap:1px;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.ag-ev span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.ag-ev .l2{opacity:.85;font-size:12px}
.ag-ev.cb{background:${K.brand};border:1px solid #d24a1f;color:#fff}
.ag-ev.cb.late{background:#fbe3d8;border:1px dashed ${K.brand};color:#7c2d12}
.ag-ev.rv{background:${K.green};border:1px solid #0b5f58;color:#fff}
.ag-ev.en{background:${K.blue};border:1px solid #1e40af;color:#fff}
.ag-ev.cl{background:repeating-linear-gradient(135deg,${K.brand},${K.brand} 8px,#ef6a3c 8px,#ef6a3c 16px);border:1px solid #d24a1f;color:#fff}
.ag-ev.cl.late{background:#fbe3d8;border:1px dashed ${K.brand};color:#7c2d12}
.ag-ev.done{opacity:.5;text-decoration:line-through}
.ag-ev:hover{filter:brightness(1.06);z-index:4;box-shadow:0 4px 12px rgba(0,0,0,.2)}
.ag-list{min-width:0}
.ag-dayt{font-weight:900;font-size:17px;margin:4px 0 8px;text-transform:capitalize}
.ag-dayt.today{color:${K.brand}}
.ag-row{background:#fff;border:1px solid ${K.line};border-left:6px solid ${K.blue};border-radius:14px;padding:10px 12px;margin:0 0 9px;box-shadow:0 3px 10px rgba(60,30,10,.05)}
.ag-row.cb{border-left-color:${K.brand}}.ag-row.rv{border-left-color:${K.green}}
.ag-t{font-size:16px;font-weight:900}
.ag-t.cb{color:${K.brand}}.ag-t.rv{color:${K.green}}.ag-t.en{color:${K.blue}}
.ag-name{border:0;background:none;padding:0;font:inherit;font-weight:900;color:${K.ink};cursor:pointer;text-align:left;letter-spacing:-.2px}
button.ag-name:hover{color:${K.brand};text-decoration:underline}
.ag-empty{background:#fff;border:1px dashed ${K.line};border-radius:14px;padding:16px;color:${K.mute};text-align:center}
.ag-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ag-strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:10px;background:#fff;border:1px solid ${K.line};border-radius:16px;padding:6px}
.ag-strip button{border:0;background:none;font:inherit;display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 0 4px;border-radius:12px;cursor:pointer;color:${K.ink}}
.ag-strip small{font-size:11px;font-weight:800;color:${K.mute};text-transform:uppercase}
.ag-strip b{font-size:18px}
.ag-strip i{width:5px;height:5px;border-radius:50%}
.ag-strip i.dot{background:${K.brand}}
.ag-strip button.today b{color:${K.brand}}
.ag-strip button.on{background:${K.brand}}
.ag-strip button.on small,.ag-strip button.on b{color:#fff}
.ag-strip button.on i.dot{background:#fff}
.ag-month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));margin-top:12px;background:#fff;border:1px solid ${K.line};border-radius:18px;overflow:hidden}
.ag-month .mh{font-size:12px;font-weight:800;color:${K.mute};text-transform:uppercase;text-align:center;padding:8px 0;border-bottom:1px solid ${K.line}}
.ag-month .mc{min-height:118px;border-right:1px solid #f1ece5;border-bottom:1px solid #f1ece5;padding:4px;display:flex;flex-direction:column;gap:2px;cursor:copy;min-width:0}
.ag-month .mc:nth-child(7n){border-right:0}
.ag-month .mc:hover{background:#fffdfb}
.ag-month .mc.out{background:#faf8f5}
.ag-month .mc.out .md{color:#b9b3ab}
.ag-month .md{align-self:center;border:0;background:none;font:inherit;font-size:13px;font-weight:800;width:28px;height:28px;border-radius:50%;cursor:pointer;color:${K.ink};flex:0 0 auto}
.ag-month .md:hover{background:${K.soft}}
.ag-month .mc.today .md{background:${K.brand};color:#fff}
.ag-month .mev{display:flex;align-items:center;gap:4px;border:0;background:none;font:inherit;font-size:12.5px;line-height:1.25;text-align:left;padding:2px 4px;border-radius:6px;cursor:pointer;color:${K.ink};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;width:100%}
.ag-month .mev i{flex:0 0 8px;width:8px;height:8px;border-radius:50%;background:${K.blue}}
.ag-month .mev.cb i{background:${K.brand}}.ag-month .mev.rv i{background:${K.green}}
.ag-month .mev.late{color:${K.bad}}
.ag-month .mev.done{opacity:.5;text-decoration:line-through}
.ag-month .mev:hover{background:${K.soft}}
.ag-month .mmore{border:0;background:none;font:inherit;font-size:12.5px;font-weight:800;color:${K.brand};text-align:left;padding:2px 4px;cursor:pointer}
.ag-month.ph .mc{min-height:58px;align-items:center;cursor:pointer;padding:3px 1px}
.ag-month.ph .mc.sel{background:${K.soft}}
.ag-month.ph .mc.sel .md{outline:2px solid ${K.brand}}
.ag-month.ph .md{width:32px;height:32px;font-size:15px;pointer-events:none}
.ag-month .mn{display:inline-flex;align-items:center;gap:3px;font-size:12px;font-weight:900;color:${K.ink}}
.ag-month .mn i{width:7px;height:7px;border-radius:50%;background:${K.blue}}
.ag-month .mn i.cb{background:${K.brand}}.ag-month .mn i.rv{background:${K.green}}
.ag-dlg-bg{position:fixed;inset:0;z-index:70;background:rgba(30,20,10,.38);display:flex;align-items:flex-start;justify-content:center;padding:7vh 12px;overflow-y:auto}
.ag-dlg{background:${K.bg};border-radius:20px;padding:16px;width:min(520px,100%);box-shadow:0 20px 50px rgba(0,0,0,.25);color:${K.ink};box-sizing:border-box}
.ag-dlg.v{background:#fff;border-top:8px solid ${K.blue}}
.ag-dlg.v.cb{border-top-color:${K.brand}}.ag-dlg.v.rv{border-top-color:${K.green}}
.ag-pill{display:inline-block;border-radius:999px;padding:3px 11px;font-size:13px;font-weight:800;background:${K.blueBg};color:${K.blue}}
.ag-pill.cb{background:${K.soft};color:#b4461b}.ag-pill.rv{background:${K.greenBg};color:${K.green}}
.ag-lb{display:block;font-size:13px;font-weight:800;color:${K.mute};margin-top:12px}
.ag-lb input,.ag-lb textarea{margin-top:4px}
.ag-kind{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.ag-kind button{border:2px solid ${K.line};background:#fff;border-radius:14px;padding:10px;font:inherit;font-size:17px;font-weight:900;cursor:pointer;color:${K.ink};display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left}
.ag-kind small{font-size:12px;font-weight:600;color:${K.mute}}
.ag-kind button.on.cb{border-color:${K.brand};background:${K.soft};color:#9a3412}
.ag-kind button.on.rv{border-color:${K.green};background:${K.greenBg};color:${K.green}}
.ag-chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px}
.ag-chips button{border:1px solid ${K.line};background:#fff;border-radius:12px;padding:8px 10px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;color:${K.ink};display:flex;justify-content:space-between;gap:6px;align-items:baseline;text-align:left}
.ag-chips small{font-size:12px;font-weight:600;color:${K.mute};white-space:nowrap}
.ag-chips button.on{background:${K.ink};border-color:${K.ink};color:#fff}
.ag-chips button.on small{color:#e5e7eb}
@media (max-width:1100px){.ag-wrap{grid-template-columns:minmax(0,1fr)}.ag-side{display:none}.ag-main.day{grid-template-columns:minmax(0,1fr)}}
@media (max-width:760px){.ag-dt{grid-template-columns:1fr 1fr !important}.ag-dt>label:first-child{grid-column:1/-1}.ag-bar{padding:8px;gap:8px}.ag-title{font-size:17px;order:3;flex-basis:100%}.ag-dlg-bg{padding:12px 8px;align-items:flex-end}.ag-dlg{border-radius:20px 20px 14px 14px}}
`;
