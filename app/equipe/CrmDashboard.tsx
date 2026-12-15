"use client";
/**
 * Tableau de bord du closer, en haut de l'onglet « Mes clients » : file « 🎯 À appeler maintenant » (bouton « Appeler le suivant »),
 * compteurs 🔥 / 🌤 / ❄️ (filtres), progression du jour (repère 50–60, indicatif), série, record et badges.
 * Palette reprise de la page réservation (orange #e8592a → #f47a3b, crème #fbf7f1 / #fff1e8, ombres chaudes) et de la case
 * « Réservation en cours » de la fiche (#fff7f3 / #f8c8b0). Rien de public : pas de classement entre membres.
 */
import { useState } from "react";
import { QUEUE_KINDS, TEMPS, TEMP_KEYS, TEMP_RULES, type QueueKind, type Temperature } from "../../lib/lead-temperature";
import { cheer, type GameStats } from "../../lib/team-gamification";

export type Dash = { queue: { total: number; byKind: Partial<Record<QueueKind, number>>; next: { id: number; kind: QueueKind } | null }; temps: Record<Temperature, number>; game: GameStats };

export const W = { orange: "#e8592a", orange2: "#f47a3b", soft: "#fff1e8", cream: "#fbf7f1", sand: "#f6efe4", line: "#ece6dd", ink: "#16202e", mute: "#7a8594", shadow: "0 10px 28px rgba(120,80,40,.12)", btnShadow: "0 8px 22px rgba(232,89,42,.32)" };
export const warmBtn: React.CSSProperties = { background: `linear-gradient(180deg,${W.orange2},${W.orange})`, color: "#fff", border: 0, borderRadius: 14, fontWeight: 800, cursor: "pointer", font: "inherit", boxShadow: W.btnShadow };
const tile: React.CSSProperties = { background: "#fff", border: `1px solid ${W.line}`, borderRadius: 16, padding: "12px 14px", boxShadow: "0 4px 14px rgba(120,80,40,.06)" };

/** Badge de température (cartes et fiche). */
export function TempBadge({ t, big }: { t: string | null | undefined; big?: boolean }) {
  const k = (t === "chaud" || t === "tiede" || t === "froid") ? t : null; if (!k) return null;
  const x = TEMPS[k];
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: x.bg, color: x.color, border: `1px solid ${x.border}`, borderRadius: 999, padding: big ? "3px 12px" : "1px 9px", fontSize: big ? 14 : 12, fontWeight: 800, whiteSpace: "nowrap" }}>{x.emoji} {x.label}</span>;
}

function Ring({ value, min, max }: { value: number; min: number; max: number }) {
  const r = 34, c = 2 * Math.PI * r, p = Math.min(1, value / max);
  const done = value >= min;
  return <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={`${value} comptes rendus aujourd'hui, repère ${min}–${max}`}>
    <defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={W.orange2} /><stop offset="1" stopColor={done ? "#16a34a" : W.orange} /></linearGradient></defs>
    <circle cx="44" cy="44" r={r} fill="none" stroke={W.sand} strokeWidth="9" />
    <circle cx="44" cy="44" r={r} fill="none" stroke="url(#ringg)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 44 44)" style={{ transition: "stroke-dasharray .6s ease" }} />
    <text x="44" y="42" textAnchor="middle" fontSize="22" fontWeight="900" fill={W.ink}>{value}</text>
    <text x="44" y="58" textAnchor="middle" fontSize="10" fill={W.mute}>/ {min}–{max}</text>
  </svg>;
}

export default function CrmDashboard({ dash, filter, busy, onNext, onFilter }: { dash: Dash | null; filter: string; busy: boolean; onNext: () => void; onFilter: (f: string) => void }) {
  const [rules, setRules] = useState(false); const [allBadges, setAllBadges] = useState(false); const [game, setGame] = useState(false);
  if (!dash) return <div style={{ ...tile, margin: "10px 0", color: W.mute }}>🎯 Préparation de votre file d'appels…</div>;
  const g = dash.game; const q = dash.queue;
  const kinds = (Object.keys(QUEUE_KINDS) as QueueKind[]).filter(k => q.byKind[k]);
  const got = g.badges.filter(b => b.got); const next = g.badges.find(b => !b.got);
  return <section style={{ margin: "8px 0 10px" }}>
    {/* 🎯 File d'appels (compacte : la liste des clients reste visible sans défiler) */}
    <div style={{ background: `linear-gradient(135deg,#fff7f1 0%,${W.soft} 55%,#ffe4d3 100%)`, border: "1px solid #f8c8b0", borderRadius: 18, padding: "12px 14px", boxShadow: W.shadow }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 20, color: W.ink }}>🎯 À appeler maintenant</div>
          <div style={{ color: "#7c4a2d", fontSize: 14, marginTop: 2 }}>{q.total ? <><b>{q.total}</b> client{q.total > 1 ? "s" : ""} dans votre file, du plus urgent au moins urgent.</> : "Tout est à jour, bravo ! Parcourez les 🌤 tièdes ou vos rappels."}</div>
        </div>
        <button onClick={onNext} disabled={busy || !q.total} style={{ ...warmBtn, padding: "12px 20px", fontSize: 17, flex: "1 1 220px", maxWidth: 340, opacity: busy || !q.total ? 0.6 : 1 }}>📞 Appeler le suivant →</button>
      </div>
      {kinds.length ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
        {kinds.map(k => <span key={k} style={{ background: "rgba(255,255,255,.85)", border: "1px solid #f3d2bf", borderRadius: 999, padding: "4px 10px", fontSize: 13, color: W.ink }}>{QUEUE_KINDS[k].emoji} {QUEUE_KINDS[k].label} · <b>{q.byKind[k]}</b></span>)}
        <button onClick={() => onFilter("file")} style={{ background: filter === "file" ? W.ink : "transparent", color: filter === "file" ? "#fff" : "#7c4a2d", border: `1px dashed ${filter === "file" ? W.ink : "#e9b597"}`, borderRadius: 999, padding: "4px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", font: "inherit" }}>Voir la file ↓</button>
      </div> : null}
    </div>

    {/* 🔥 / 🌤 / ❄️ */}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 8 }}>
      {TEMP_KEYS.map(k => { const x = TEMPS[k]; const on = filter === (k === "chaud" ? "chauds" : k === "tiede" ? "tiedes" : "froids"); return <button key={k} onClick={() => onFilter(k === "chaud" ? "chauds" : k === "tiede" ? "tiedes" : "froids")} style={{ background: x.grad, border: `${on ? 2 : 1}px solid ${on ? x.color : x.border}`, borderRadius: 14, padding: "6px 8px", cursor: "pointer", font: "inherit", textAlign: "center", boxShadow: on ? `0 6px 16px ${x.border}` : "0 3px 10px rgba(120,80,40,.05)", color: x.color }}>
        <div style={{ fontWeight: 900, fontSize: 19, lineHeight: 1.2 }}>{x.emoji} {dash.temps[k] ?? 0}</div>
        <div style={{ fontSize: 12, fontWeight: 700 }}>{x.plural}</div>
      </button>; })}
    </div>
    <button onClick={() => setRules(!rules)} style={{ background: "none", border: 0, color: W.mute, fontSize: 12, cursor: "pointer", padding: "6px 2px", font: "inherit" }}>{rules ? "▾" : "▸"} Comment la température est calculée ?</button>
    {rules ? <ul style={{ ...tile, margin: "0 0 6px", paddingLeft: 28, fontSize: 13, color: W.ink, lineHeight: 1.5 }}>{TEMP_RULES.map((r, i) => <li key={i}>{r}</li>)}<li style={{ listStyle: "none", marginLeft: -14, color: W.mute }}>Calcul automatique à partir des échanges avec Hana : un repère pour prioriser, votre appel fait foi.</li></ul> : null}

    {/* Ma journée en jeu : résumé sur une ligne, détail au clic */}
    <button onClick={() => setGame(!game)} style={{ ...tile, width: "100%", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "8px 12px", marginTop: 2, cursor: "pointer", font: "inherit", textAlign: "left", color: W.ink }}>
      <b>📈 {g.today.calls} compte{g.today.calls > 1 ? "s" : ""} rendu{g.today.calls > 1 ? "s" : ""} aujourd'hui</b>
      <span style={{ fontSize: 13, color: W.mute }}>repère {g.repere.min}–{g.repere.max} · {g.streak >= 3 ? "🔥" : "📅"} série {g.streak} j · 🎖 {got.length}/{g.badges.length} badges</span>
      <span style={{ marginLeft: "auto", fontSize: 13, color: W.orange, fontWeight: 700 }}>{game ? "▾ Masquer" : "▸ Ma progression"}</span>
    </button>
    {game ? <>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginTop: 4 }}>
      <div style={{ ...tile, display: "flex", alignItems: "center", gap: 10, gridColumn: "1 / -1", minWidth: 0 }}>
        <Ring value={g.today.calls} min={g.repere.min} max={g.repere.max} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800 }}>Comptes rendus aujourd'hui</div>
          <div style={{ fontSize: 13, color: W.mute }}>Repère {g.repere.min}–{g.repere.max} (indicatif) · {g.today.reached} client{g.today.reached > 1 ? "s" : ""} joint{g.today.reached > 1 ? "s" : ""}{g.today.hot ? ` · ${g.today.hot} 🔥` : ""}</div>
          <div style={{ fontSize: 13, marginTop: 4, color: "#7c4a2d" }}>{cheer(g.today.calls)}</div>
        </div>
      </div>
      <div style={{ ...tile, textAlign: "center" }}><div style={{ fontSize: 22 }}>{g.streak >= 3 ? "🔥" : "📅"}</div><div style={{ fontWeight: 900, fontSize: 20 }}>{g.streak} j</div><div style={{ fontSize: 12, color: W.mute }}>Série de jours ouvrés avec des appels</div></div>
      <div style={{ ...tile, textAlign: "center" }}><div style={{ fontSize: 22 }}>🏅</div><div style={{ fontWeight: 900, fontSize: 20 }}>{g.record.calls}</div><div style={{ fontSize: 12, color: W.mute }}>Mon record{g.record.day ? ` (${new Date(g.record.day + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})` : ""}</div></div>
      <div style={{ ...tile, textAlign: "center", background: g.today.reservations ? "linear-gradient(135deg,#f0fbf4,#dcf5e5)" : "#fff" }}><div style={{ fontSize: 22 }}>🚗</div><div style={{ fontWeight: 900, fontSize: 20 }}>{g.today.reservations}</div><div style={{ fontSize: 12, color: W.mute }}>Réservation{g.today.reservations > 1 ? "s" : ""} aujourd'hui</div></div>
    </div>
    <div style={{ ...tile, marginTop: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b>🎖 Mes badges · {got.length}/{g.badges.length}</b>
        <button onClick={() => setAllBadges(!allBadges)} style={{ background: "none", border: 0, color: W.orange, fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 13 }}>{allBadges ? "Masquer" : "Tout voir"}</button>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        {(allBadges ? g.badges : got).map(b => <span key={b.key} title={b.hint} style={{ background: b.got ? W.soft : "#f4f2ef", border: `1px solid ${b.got ? "#f8c8b0" : W.line}`, color: b.got ? W.ink : "#a3a3a3", borderRadius: 999, padding: "4px 10px", fontSize: 13, filter: b.got ? "none" : "grayscale(1)" }}>{b.emoji} {b.label}</span>)}
        {!allBadges && !got.length ? <span style={{ fontSize: 13, color: W.mute }}>Votre premier badge arrive avec le premier compte rendu d'appel 🎬</span> : null}
      </div>
      {next ? <div style={{ fontSize: 12, color: W.mute, marginTop: 6 }}>Prochain : {next.emoji} {next.label} – {next.hint}</div> : null}
    </div>
    </> : null}
  </section>;
}
