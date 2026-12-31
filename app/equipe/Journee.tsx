"use client";
import { useCallback, useEffect, useState } from "react";
import CompteRendu, { type CrStatus } from "./CompteRendu";
import { AvisEntreprise, Retours } from "./Retours";
import { warmBtn } from "./warm";
import type { AgendaItem, RoleDay } from "../../lib/team-roles";

/* Espace équipe : « Ma journée » (repères du jour, objectifs indicatifs, contrat) et « Messages et rapports » (fil avec le fondateur). */
type Api = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Journee = {
  role?: string; role_day?: RoleDay | null; plage?: string;
  mission: { day: number; before: boolean; weekend: boolean; month: number; start: string } | null;
  training: { title: string; training: string[]; callsTarget: number | null; source: string } | null;
  objective: { month: number; calls_per_day: number | null; sales_target: number | null; note: string | null } | null;
  today: { calls: number; with_note: number; report_sent: boolean };
  month: { sales: number };
  contract: { title: string | null; status: string; version?: number; published_at?: string | null; accepted_at?: string | null };
};
type TM = { id: number; direction: "membre" | "fondateur"; kind: "message" | "rapport" | "contrat"; body: string; created_at: string; read_at: string | null };

const C = { card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit" });
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", background: "#fff" };
const dt = (s: string | null | undefined) => s ? new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
const dlong = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const tile: React.CSSProperties = { background: "#f6f4f0", borderRadius: 10, padding: "8px 10px" };
const CONTRACT_ST: Record<string, [string, string]> = { publie: ["📬 À lire et à accepter dans l’Espace RH", "#b45309"], accepte: ["✅ Accepté", C.ok], preparation: ["⏳ En préparation", C.mute], aucun: ["Pas encore de contrat", C.mute] };
const KIND: Record<TM["kind"], string> = { message: "Message", rapport: "📝 Compte rendu de prestation", contrat: "📄 Remarque sur le contrat" };

/** Agenda par défaut (rôle sans mission définie). */
const DEFAULT_AGENDA: AgendaItem[] = [
  { h: "9 h – 10 h", t: "🎓 Formation", d: "Le module du jour sur la NeoDrive Academy." },
  { h: "10 h – 12 h 30", t: "📞 Appels", d: "Les nouveaux d’abord, puis les rappels et le mélange récents + anciens." },
  { h: "14 h – 17 h 30", t: "📞 Appels et rappels", d: "« ⏰ À rappeler », puis reprise du mélange." },
  { h: "17 h 30 – 18 h", t: "📝 Compte rendu de prestation", d: "5 minutes dans « 💬 Messages et rapports »." },
];

export function MaJournee({ api, academy, goDossier, onDone }: { api: Api; academy: boolean; goDossier: () => void; onDone: (m: string) => void }) {
  const [j, setJ] = useState<Journee | null>(null); const [err, setErr] = useState("");
  const [rem, setRem] = useState(""); const [busy, setBusy] = useState(false); const [open, setOpen] = useState(true);
  const load = useCallback(async () => { try { setJ(await api({ action: "journee" })); setErr(""); } catch (e) { setErr((e as Error).message); } }, [api]);
  useEffect(() => { load(); const it = setInterval(load, 180000); return () => clearInterval(it); }, [load]);
  const sendRem = async () => { setBusy(true); try { await api({ action: "send_message", kind: "contrat", body: rem }); setRem(""); onDone("✅ Remarque envoyée à Mansour. Le contrat n’est pas modifié : il vous répondra dans « Messages et rapports »."); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };

  if (!j) return err ? <div style={box}><b>📅 Ma journée</b><p style={{ color: C.bad, margin: "6px 0 0" }}>{err}</p></div> : null;
  const m = j.mission; const o = j.objective;
  const calls = o?.calls_per_day || null;
  const st = CONTRACT_ST[j.contract.status] || [j.contract.status, C.mute];
  return <>
    <AvisEntreprise api={api} />
    <div style={{ ...box, borderColor: "#f8c8b0", background: "#fffaf6" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b style={{ fontSize: 18 }}>📅 Ma journée{m && !m.before ? ` · J${m.day}` : ""}{m && !m.before ? <span style={{ fontWeight: 500, color: C.mute, fontSize: 14 }}> · mois {m.month} de la mission</span> : null}</b>
        <button onClick={() => setOpen(!open)} style={{ ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}`, padding: "6px 10px", fontSize: 13 }}>{open ? "Replier" : "Afficher"}</button>
      </div>
      {!m ? <p style={{ color: C.mute, margin: "6px 0 0" }}>Votre date de début de mission n’est pas encore renseignée : Mansour l’ajoutera.</p>
        : m.before ? <p style={{ margin: "6px 0 0" }}>Votre mission commence le <b>{dlong(m.start)}</b> (J1). D’ici là, vous pouvez déjà découvrir la NeoDrive Academy.</p>
        : m.weekend ? <p style={{ margin: "6px 0 0" }}>Jour de repos : en dehors de la plage convenue. Prochain jour de mission : <b>J{m.day}</b>. Le programme ci-dessous est celui de ce jour-là.</p> : null}
      {open ? <>
        <p style={{ color: C.mute, fontSize: 13, margin: "6px 0 0" }}>🕘 Plage indicative convenue ensemble : <b>{j.plage || "du lundi au vendredi, de 9 h à 18 h"}</b>. Les horaires ci-dessous sont une organisation conseillée : vous organisez librement votre travail.</p>

        {j.role_day ? <div style={{ marginTop: 10 }}>
          <b>🎯 Ma mission</b> <span style={{ color: C.mute, fontSize: 13 }}>· {j.role_day.title}</span>
          <ul style={{ margin: "4px 0", paddingLeft: 20, fontSize: 14 }}>{j.role_day.mission.map((x, i) => <li key={i}>{x}</li>)}</ul>
          {j.role_day.note ? <p style={{ background: "linear-gradient(135deg,#fff7f3,#fff1e8)", border: "1px solid #f8c8b0", borderRadius: 14, padding: "8px 12px", margin: "6px 0", fontSize: 14 }}>🌱 {j.role_day.note}</p> : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 8, marginTop: 8 }}>
            <div style={tile}><b style={{ fontSize: 14 }}>📥 Qui me passe quoi</b><ul style={{ margin: "4px 0 0", paddingLeft: 18, fontSize: 13 }}>{j.role_day.receive.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
            <div style={tile}><b style={{ fontSize: 14 }}>➡️ À qui je passe</b><ul style={{ margin: "4px 0 0", paddingLeft: 18, fontSize: 13 }}>{j.role_day.give.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          </div>
        </div> : null}

        {j.training ? <div style={{ marginTop: 10 }}>
          <b>🎓 Formation du jour{m && !m.before ? ` (J${m.day})` : ""} : {j.training.title}</b>
          {j.training.training.length ? <ul style={{ margin: "4px 0", paddingLeft: 20, fontSize: 14 }}>{j.training.training.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
          <a href="/academy" style={{ ...btn(C.ink), display: "inline-block", textDecoration: "none", padding: "8px 12px", fontSize: 14, marginTop: 4 }}>Ouvrir la NeoDrive Academy →</a>
          {!academy ? <span style={{ color: C.mute, fontSize: 12, marginLeft: 8 }}>(si l’accès ne s’ouvre pas, prévenez Mansour)</span> : null}
        </div> : null}

        <div style={{ marginTop: 12 }}><b>📊 Mon activité</b>{o?.note ? <span style={{ color: C.mute, fontSize: 12 }}> · {o.note}</span> : null}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginTop: 6 }}>
          <div style={tile}><div style={{ fontSize: 12, color: C.mute }}>Appels aujourd’hui</div><div style={{ fontWeight: 800, fontSize: 18 }}>{j.today.calls}{calls ? <span style={{ fontWeight: 500, color: C.mute, fontSize: 14 }}> / {calls} (objectif indicatif)</span> : null}</div>{calls ? <div style={{ height: 6, background: "#e9e5df", borderRadius: 99, marginTop: 4 }}><div style={{ height: 6, width: `${Math.min(100, Math.round(j.today.calls / calls * 100))}%`, background: C.brand, borderRadius: 99 }} /></div> : null}</div>
          <div style={tile}><div style={{ fontSize: 12, color: C.mute }}>Comptes-rendus détaillés</div><div style={{ fontWeight: 800, fontSize: 18 }}>{j.today.with_note}<span style={{ fontWeight: 500, color: C.mute, fontSize: 14 }}> / {j.today.calls} appels</span></div><div style={{ fontSize: 12, color: C.mute }}>un compte-rendu après chaque appel</div></div>
          <div style={tile}><div style={{ fontSize: 12, color: C.mute }}>Réservations ce mois-ci</div><div style={{ fontWeight: 800, fontSize: 18 }}>{j.month.sales}{o?.sales_target ? <span style={{ fontWeight: 500, color: C.mute, fontSize: 14 }}> / {o.sales_target} (objectif indicatif)</span> : null}</div><div style={{ fontSize: 12, color: C.mute }}>comptes-rendus « Réservation »</div></div>
          <div style={tile}><div style={{ fontSize: 12, color: C.mute }}>Compte rendu de prestation</div><div style={{ fontWeight: 800, fontSize: 18 }}>{j.today.report_sent ? "✅ Envoyé" : "À envoyer"}</div><div style={{ fontSize: 12, color: C.mute }}>dans « Messages et rapports »</div></div>
        </div>

        <div style={{ marginTop: 12 }}><b>🗓 Mon agenda conseillé</b> <span style={{ color: C.mute, fontSize: 12 }}>· proposition d’organisation, à adapter librement</span></div>
        <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
          {(j.role_day?.agenda || DEFAULT_AGENDA).map(a => <div key={a.h + a.t} style={{ display: "flex", gap: 10, background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px" }}><div style={{ fontWeight: 800, fontSize: 13, minWidth: 92 }}>{a.h}</div><div style={{ fontSize: 14 }}><b>{a.t}</b><br /><span style={{ color: C.mute }}>{a.d}</span></div></div>)}
        </div>
        {j.role_day ? <p style={{ background: "#f1faf3", borderRadius: 10, padding: "8px 10px", margin: "10px 0 0", fontSize: 14 }}>📇 <b>Si j’ai fini : mes anciens contacts.</b> {j.role_day.oldContacts}</p> : null}
        <p style={{ fontSize: 13, margin: "8px 0 0" }}>Après chaque appel : <b>un commentaire sur la fiche</b> (joint ou non, ce qui s’est passé, comptant ou crédit, déjà acheté ailleurs…). Pas intéressé → « Pas intéressé » ; déjà équipé → « Déjà acheté ailleurs ». Ça trie le fichier pour toute l’équipe.</p>
        <p style={{ background: "#eef6ff", borderRadius: 10, padding: "8px 10px", margin: "10px 0 0", fontSize: 14 }}>🪪 <b>Déposez vos documents dans Mon dossier</b> (pièce d’identité, justificatifs, RIB…). <button onClick={goDossier} style={{ ...btn(C.ink), padding: "4px 10px", fontSize: 13, marginLeft: 6 }}>Ouvrir Mon dossier</button></p>
      </> : null}
    </div>

    <div style={box}>
      <b>📄 Mon contrat</b>
      <div style={{ marginTop: 6, fontSize: 15 }}>{j.contract.title ? <><b>{j.contract.title}</b>{j.contract.version ? <span style={{ color: C.mute }}> · version {j.contract.version}</span> : null}<br /></> : null}<span style={{ color: st[1], fontWeight: 700 }}>{st[0]}</span>{j.contract.status === "accepte" && j.contract.accepted_at ? <span style={{ color: C.mute }}> le {dt(j.contract.accepted_at)}</span> : null}</div>
      <p style={{ color: C.mute, fontSize: 13, margin: "6px 0" }}>Prestation indépendante, sans lien de subordination : vous restez libre de l’organisation de votre travail. Le texte complet se lit (et s’accepte) dans l’Espace RH.</p>
      <a href="/rh" style={{ ...btn(C.ink), display: "inline-block", textDecoration: "none", padding: "8px 12px", fontSize: 14 }}>Lire mon contrat dans l’Espace RH →</a>
      {j.contract.status !== "aucun" ? <div style={{ marginTop: 12 }}>
        <b style={{ fontSize: 14 }}>Mes remarques sur le contrat</b> <span style={{ color: C.mute, fontSize: 12 }}>· une question, un point à corriger : Mansour la reçoit, le contrat n’est pas modifié</span>
        <textarea value={rem} onChange={e => setRem(e.target.value)} rows={3} placeholder="Ex. : à l’article 4, je ne comprends pas…" style={{ ...input, marginTop: 6 }} />
        <button onClick={sendRem} disabled={busy || rem.trim().length < 2} style={{ ...btn(C.brand), marginTop: 6 }}>Envoyer ma remarque</button>
      </div> : null}
      {err ? <p style={{ color: C.bad, margin: "6px 0 0" }}>{err}</p> : null}
    </div>
  </>;
}

/** « 🔴 Mes étapes du jour » : le plan du jour écrit par le fondateur, en rouge tout en haut de l'espace. Les liens (https://… ou /academy…) sont cliquables. */
export function EtapesDuJour({ api, startOpen = true }: { api: Api; startOpen?: boolean }) {
  const [e, setE] = useState<{ id: number; title: string | null; body: string; created_at: string } | null>(null);
  const [open, setOpen] = useState(startOpen); const [done, setDone] = useState<number[]>([]);
  useEffect(() => { if (!e) return; try { setDone(JSON.parse(localStorage.getItem(`nd_etapes_${e.id}`) || "[]")); } catch { setDone([]); } }, [e?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let on = true; const load = () => api({ action: "etapes" }).then(r => { if (on) setE(r.etapes || null); }).catch(() => null); load(); const it = setInterval(load, 300000); return () => { on = false; clearInterval(it); }; }, [api]);
  if (!e) return null;
  const link = (t: string, k: number) => t.split(/(https?:\/\/[^\s]+|\/academy[^\s]*)/g).map((x, i) => /^(https?:\/\/|\/academy)/.test(x) ? <a key={`${k}-${i}`} href={x} target="_blank" rel="noreferrer" style={{ color: C.bad, fontWeight: 800 }}>{x.startsWith("/academy") ? "Ouvrir →" : x}</a> : x);
  const lines = e.body.split("\n");
  const stepIdx = lines.map((l, i) => /^\d+\.\s/.test(l.trim()) ? i : -1).filter(i => i >= 0);
  const cur = stepIdx.find(i => !done.includes(i));
  const toggle = (i: number) => { const n = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; setDone(n); try { localStorage.setItem(`nd_etapes_${e.id}`, JSON.stringify(n)); } catch { /* privé */ } };
  return <div role="note" style={{ background: "#fff5f5", border: `2px solid ${C.bad}`, borderRadius: 16, padding: "12px 14px", margin: "10px 0" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <b style={{ color: C.bad, fontSize: 18 }}>{e.title || "🔴 Mes étapes du jour"}</b>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>{stepIdx.length ? <b style={{ fontSize: 14, color: C.bad }}>{stepIdx.filter(i => done.includes(i)).length} / {stepIdx.length} faites</b> : null}<button onClick={() => setOpen(!open)} style={{ ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}`, padding: "6px 10px", fontSize: 13 }}>{open ? "Replier" : "Voir mes étapes →"}</button></span>
    </div>
    {!open && cur !== undefined ? <div style={{ marginTop: 8, background: "#fff", border: "1px solid #f3c1c1", borderRadius: 12, padding: "9px 11px", fontSize: 15, lineHeight: 1.45 }}><div style={{ fontSize: 12, fontWeight: 800, color: C.bad, textTransform: "uppercase", letterSpacing: .4 }}>Étape en cours</div>{link(lines[cur].trim(), cur)}</div> : null}
    {open ? <div style={{ marginTop: 8, fontSize: 15, lineHeight: 1.5 }}>{lines.map((l, i) => { const t = l.trim(); if (!t) return <div key={i} style={{ height: 6 }} />;
      if (!stepIdx.includes(i)) return <div key={i} style={{ padding: "3px 0" }}>{link(l, i)}</div>;
      const ok = done.includes(i); const isCur = i === cur;
      return <label key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 10px", margin: "6px 0", borderRadius: 12, cursor: "pointer", background: isCur ? "#fff" : "transparent", border: isCur ? `2px solid ${C.bad}` : "1px solid #f3c1c1", opacity: ok ? .55 : 1 }}>
        <input type="checkbox" checked={ok} onChange={() => toggle(i)} style={{ width: 22, height: 22, marginTop: 2, flex: "0 0 auto", accentColor: C.bad }} />
        <span style={{ fontWeight: isCur ? 800 : 600, textDecoration: ok ? "line-through" : "none" }}>{link(t, i)}</span>
      </label>; })}</div> : null}
  </div>;
}

export function Messages({ api, onDone, cr }: { api: Api; onDone: (m: string) => void; cr?: CrStatus | null }) {
  const [list, setList] = useState<TM[]>([]); const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [crOpen, setCrOpen] = useState(false); const [crSent, setCrSent] = useState(false);
  const load = useCallback(async () => { try { const r = await api({ action: "messages" }); setList(r.messages || []); } catch (e) { setErr((e as Error).message); } }, [api]);
  useEffect(() => { load(); const it = setInterval(load, 120000); return () => clearInterval(it); }, [load]);
  const send = async () => {
    setBusy(true); setErr("");
    try { await api({ action: "send_message", kind: "message", body: text }); setText(""); onDone("✅ Message envoyé à Mansour."); await load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return <><div style={{ ...box, marginTop: 24 }}>
    <b>💬 Messages et rapports</b>
    <p style={{ color: C.mute, fontSize: 13, margin: "4px 0 8px" }}>Votre fil avec Mansour : une question, une info, et votre compte rendu de prestation du jour.</p>
    {crOpen ? <CompteRendu api={api} kind="soir" status={cr} onCancel={() => setCrOpen(false)} onFinished={() => { setCrOpen(false); setCrSent(true); load(); }} />
      : cr?.todayDone || crSent ? <p style={{ fontSize: 14, margin: "0 0 8px" }}>✅ Compte rendu du jour envoyé.</p>
      : cr?.workday === false ? null
      : <button onClick={() => setCrOpen(true)} style={{ ...warmBtn, margin: "0 0 8px" }}>📝 Mon compte rendu du jour (5 min)</button>}
    <div ref={el => { if (el) el.scrollTop = el.scrollHeight; }} style={{ maxHeight: 380, overflow: "auto", padding: "0 2px" }}>
      {list.length ? list.map(m => <div key={m.id} style={{ margin: "6px 0", display: "flex", justifyContent: m.direction === "membre" ? "flex-end" : "flex-start" }}>
        <div style={{ maxWidth: "82%", background: m.direction === "membre" ? (m.kind === "rapport" ? "#fff4e5" : m.kind === "contrat" ? "#eef2ff" : "#dcf8c6") : "#f1f1f1", borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.mute, marginBottom: 2 }}>{m.direction === "membre" ? "Vous" : "Mansour"}{m.kind !== "message" ? ` · ${KIND[m.kind]}` : ""}</div>
          {m.body}
          <div style={{ fontSize: 11, color: C.mute }}>{dt(m.created_at)}{m.direction === "membre" && m.read_at ? " · lu" : ""}</div>
        </div>
      </div>) : <p style={{ color: C.mute, fontSize: 14 }}>Aucun message pour l’instant.</p>}
    </div>
    <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder="Votre message à Mansour…" style={{ ...input, marginTop: 8 }} />
    <button onClick={send} disabled={busy || text.trim().length < 2} style={{ ...btn(C.ink), marginTop: 6 }}>Envoyer</button>
    {err ? <p style={{ color: C.bad, margin: "6px 0 0" }}>{err}</p> : null}
  </div><Retours api={api} /></>;
}
