"use client";
import { useCallback, useEffect, useState } from "react";

/* « 💬 Retours et suggestions » (boîte permanente) et « avis sur l'entreprise » (facultatif, à 30 jours puis tous les 3 mois). */
type Api = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Status = { categories: string[]; labels: Record<string, string>; unlock_in: number; survey: { due: boolean; show: boolean; questions: { key: string; q: string }[]; last: string | null }; mine: { id: number; category: string; body: string; created_at: string; read_at: string | null; file_name?: string | null; file_size?: number | null }[] };

import { W, warmBtn, warmCard, warmChip, warmGhost, warmInput, warmOk, warmPill, warmTitle } from "./warm";
const dt = (s: string) => new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function useStatus(api: Api) {
  const [st, setSt] = useState<Status | null>(null);
  const load = useCallback(async () => { try { setSt(await api({ action: "fb_status" })); } catch { /* boîte facultative */ } }, [api]);
  useEffect(() => { let on = true; api({ action: "fb_status" }).then(r => { if (on) setSt(r); }).catch(() => null); return () => { on = false; }; }, [api]);
  return [st, load] as const;
}

/** Avis sur l'entreprise : carte facultative (« Plus tard » = rappel au plus une fois par semaine). */
export function AvisEntreprise({ api, force, onClose }: { api: Api; force?: boolean; onClose?: () => void }) {
  const [st, load] = useStatus(api);
  const [a, setA] = useState<Record<string, string>>({}); const [rating, setRating] = useState(0);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [sent, setSent] = useState(false); const [hidden, setHidden] = useState(false);
  if (sent) return <div style={warmOk}><b>✅ Merci pour votre avis</b> : Mansour le lit attentivement.{onClose ? <button onClick={onClose} style={{ ...warmGhost, marginLeft: 8, padding: "5px 12px" }}>Fermer</button> : null}</div>;
  if (!st || hidden || !(force || st.survey.show)) return null;
  const later = async () => { setHidden(true); onClose?.(); if (!force) await api({ action: "fb_later" }).catch(() => null); };
  const send = async () => { setBusy(true); setErr(""); try { await api({ action: "fb_survey", answers: a, rating }); setSent(true); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <div style={warmCard}>
    <div style={warmTitle}>🗣 Votre avis sur l’entreprise <span style={warmPill}>facultatif · 3 min</span></div>
    <p style={{ color: W.mute, fontSize: 14, margin: "6px 0 10px", lineHeight: 1.45 }}>Vous avez maintenant assez de recul : qu’est-ce qui marche, qu’est-ce qui coince ? Quelques mots suffisent, répondez à ce que vous voulez.</p>
    {st.survey.questions.map(q => <label key={q.key} style={{ display: "block", margin: "10px 0" }}><span style={{ fontWeight: 800, fontSize: 14, color: W.ink }}>{q.q}</span>
      <textarea value={a[q.key] || ""} onChange={e => setA({ ...a, [q.key]: e.target.value })} rows={2} style={{ ...warmInput, marginTop: 5 }} /></label>)}
    <div style={{ margin: "8px 0", fontSize: 14 }}><b>Note globale (facultatif)</b> {[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => setRating(rating === n ? 0 : n)} style={{ background: "none", border: 0, cursor: "pointer", fontSize: 26, padding: "0 2px", color: n <= rating ? W.amber : "#e3c9b6" }} aria-label={`${n} sur 5`}>{n <= rating ? "★" : "☆"}</button>)}</div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button onClick={send} disabled={busy} style={{ ...warmBtn, opacity: busy ? 0.6 : 1 }}>Envoyer mon avis</button><button onClick={later} style={warmGhost}>{force ? "Fermer" : "Plus tard"}</button></div>
    {err ? <p style={{ color: W.bad, margin: "6px 0 0" }}>{err}</p> : null}
  </div>;
}

/** Boîte permanente « 💬 Retours et suggestions ». */
export function Retours({ api }: { api: Api }) {
  const [st, load] = useStatus(api);
  const [cat, setCat] = useState("plateforme"); const [text, setText] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState(""); const [avis, setAvis] = useState(false);
  if (!st) return null;
  const send = async () => { setBusy(true); setErr(""); setOk(""); try { await api({ action: "fb_send", category: cat, body: text }); setText(""); setOk("✅ Merci, Mansour reçoit votre retour."); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <div style={warmCard}>
    <div style={warmTitle}>💬 Retours et suggestions</div>
    <p style={{ color: W.mute, fontSize: 13, margin: "4px 0 10px" }}>À tout moment : une idée, un bug, quelque chose qui vous ralentit. Tout est lu.</p>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>{st.categories.map(k => <button key={k} onClick={() => setCat(k)} style={warmChip(cat === k)}>{st.labels[k] || k}</button>)}</div>
    {st.unlock_in > 0 ? <p style={{ color: W.mute, fontSize: 12, margin: "0 0 8px" }}>🔒 La catégorie « Entreprise / organisation » s’ouvrira dans {st.unlock_in} jour{st.unlock_in > 1 ? "s" : ""}, quand vous aurez un peu de recul.</p> : null}
    <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder={cat === "plateforme" ? "Ex. : il manque un filtre par ville ; la fiche met du temps à s’ouvrir…" : "Ex. : la passation des clients entre nous pourrait être plus claire…"} style={warmInput} />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
      <button onClick={send} disabled={busy || text.trim().length < 5} style={{ ...warmBtn, opacity: busy || text.trim().length < 5 ? 0.55 : 1 }}>Envoyer</button>
      {st.categories.includes("entreprise") && !avis ? <button onClick={() => setAvis(true)} style={warmGhost}>🗣 Donner mon avis sur l’entreprise</button> : null}
    </div>
    {avis ? <AvisEntreprise api={api} force onClose={() => setAvis(false)} /> : null}
    {ok ? <p style={{ color: W.ok, margin: "8px 0 0", fontWeight: 700 }}>{ok}</p> : null}
    {err ? <p style={{ color: W.bad, margin: "8px 0 0" }}>{err}</p> : null}
    {st.mine.length ? <div style={{ marginTop: 12, fontSize: 13, color: W.mute }}><b style={{ color: W.ink }}>Mes derniers retours</b>{st.mine.slice(0, 5).map(x => <div key={x.id} style={{ background: W.soft, borderRadius: 10, padding: "6px 10px", marginTop: 6 }}>{dt(x.created_at)} · {st.labels[x.category] || x.category}{x.read_at ? " · ✓ lu" : ""}<div style={{ color: W.ink }}>{x.body.slice(0, 140)}</div>{x.file_name ? <div style={{ color: W.ink, fontWeight: 700, marginTop: 2 }}>📎 {x.file_name}{x.file_size ? ` · ${x.file_size >= 1048576 ? `${(x.file_size / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(x.file_size / 1024))} Ko`}` : ""}</div> : null}</div>)}</div> : null}
  </div>;
}
