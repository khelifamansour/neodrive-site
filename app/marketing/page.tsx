"use client";
import { useEffect, useState } from "react";
import type { PlanSection } from "../../lib/marketing-plan-100";

/**
 * Plan marketing « 100 voitures par mois » (organisation › Marketing). Le contenu est servi par /api/marketing-plan,
 * uniquement au fondateur connecté avec son code sur la page Organisation.
 */
const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28", red: "#c8102e" };
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 16, marginTop: 14 };

/** Gras **…** dans une ligne de texte. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((p, i) => p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>)}</>;
}

function Block({ s }: { s: PlanSection }) {
  return <section style={card} id={s.id}>
    <h2 style={{ fontSize: 19, margin: "0 0 8px" }}>{s.title}</h2>
    {s.intro ? <p style={{ margin: "0 0 8px", lineHeight: 1.5 }}><Rich text={s.intro} /></p> : null}
    {s.items?.length ? <ul style={{ margin: "0 0 8px", paddingLeft: 20, lineHeight: 1.55 }}>{s.items.map((it, i) => <li key={i} style={{ marginBottom: 4 }}><Rich text={it} /></li>)}</ul> : null}
    {s.table ? <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }}>
      <thead><tr>{s.table.head.map(h => <th key={h} style={{ textAlign: "left", padding: "6px 8px", borderBottom: `2px solid ${C.line}`, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
      <tbody>{s.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={{ padding: "6px 8px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top" }}><Rich text={c} /></td>)}</tr>)}</tbody>
    </table></div> : null}
    {s.note ? <p style={{ margin: "8px 0 0", fontSize: 13, color: C.mute }}><Rich text={s.note} /></p> : null}
  </section>;
}

export default function MarketingPlan() {
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [plan, setPlan] = useState<{ title: string; updated: string; summary: string; sections: PlanSection[] } | null>(null);
  useEffect(() => {
    (async () => {
      let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* navigation privée */ }
      const r = await fetch("/api/marketing-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc }) }).catch(() => null);
      const j = r ? await r.json().catch(() => null) : null;
      if (j?.ok) { setPlan(j.plan); setState("ok"); } else setState("denied");
    })();
  }, []);

  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "20px 16px 80px" }}>
      <a href="/organisation" style={{ color: C.ink, textDecoration: "none", fontWeight: 800 }}>← NeoDrive · Organisation</a>
      {state === "loading" ? <p style={{ color: C.mute }}>Chargement…</p> : state === "denied" || !plan ? <div style={card}>Accès réservé au fondateur. <a href="/organisation" style={{ color: C.brand }}>Connectez-vous sur la page Organisation</a>.</div> : <>
        <h1 style={{ fontSize: 26, margin: "18px 0 4px" }}>{plan.title}</h1>
        <p style={{ color: C.mute, margin: 0 }}>Mis à jour le {plan.updated}</p>
        <div style={{ ...card, borderColor: C.brand }}><p style={{ margin: 0, lineHeight: 1.55 }}><Rich text={plan.summary} /></p></div>
        <nav style={{ ...card, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {plan.sections.map(s => <a key={s.id} href={`#${s.id}`} style={{ padding: "6px 10px", border: `1px solid ${C.line}`, borderRadius: 999, color: C.ink, textDecoration: "none", fontSize: 13 }}>{s.title.replace(/^\d+\.\s*/, "")}</a>)}
        </nav>
        {plan.sections.map(s => <Block key={s.id} s={s} />)}
      </>}
    </div>
  </main>;
}
