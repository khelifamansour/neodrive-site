"use client";
import { useCallback, useEffect, useState } from "react";

type Alert = { key: string; level: "rouge" | "orange"; title: string; detail: string; who: string };
type Week = { member_id: number; name: string; calls: number; reached: number; results: Record<string, number>; refusal_share: number | null; median_report_min: number | null; burst: number; advice: string };

/** « 🚨 Opérations bloquées » : ce qui attend, chez qui, et la semaine de chaque membre. */
export default function Operations({ call }: { call: (body: object) => Promise<any> }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<{ alerts: Alert[]; week: Week[]; second: boolean } | null>(null);
  const [open, setOpen] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setData(await call({ action: "ops" })); setErr(""); } catch (e) { setErr((e as Error).message); } }, [call]);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = async () => {
    if (!data) return;
    const on = !data.second;
    if (!window.confirm(on ? "Activer le second opérateur ? À partir de maintenant, une fiche restée sans réponse (3 appels) ou avec un rappel en retard de 7 jours passera à un autre membre. Le stock ancien n'est pas redistribué." : "Désactiver le second opérateur ?")) return;
    setBusy(true);
    try { await call({ action: "second_operator", enabled: on }); await load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const red = data?.alerts.filter(a => a.level === "rouge").length || 0;
  return <section style={{ background: "#fff", border: `2px solid ${red ? "#f5b5ae" : "#e5e0d8"}`, borderRadius: 14, padding: 14, margin: "10px 0" }}>
    <button type="button" onClick={() => setOpen(!open)} style={{ border: 0, background: "none", padding: 0, font: "inherit", fontWeight: 900, fontSize: 17, cursor: "pointer", color: "#141414", textAlign: "left" }}>
      {red ? "🚨" : "✅"} Opérations bloquées {data ? `: ${data.alerts.length} point${data.alerts.length > 1 ? "s" : ""}${red ? `, dont ${red} rouge${red > 1 ? "s" : ""}` : ""}` : "…"} <span style={{ fontWeight: 400, color: "#666", fontSize: 13 }}>{open ? "▾ replier" : "▸ voir"}</span>
    </button>
    {err ? <p style={{ color: "#b91c1c", fontWeight: 700 }}>{err}</p> : null}
    {open && data ? <>
      {data.alerts.length ? data.alerts.map(a => <div key={a.key} style={{ display: "flex", gap: 8, padding: "8px 0", borderTop: "1px solid #f0ece6" }}>
        <span aria-hidden>{a.level === "rouge" ? "🔴" : "🟠"}</span>
        <span style={{ flex: 1, minWidth: 0 }}><b>{a.title}</b> <span style={{ color: "#b4461b", fontWeight: 700, fontSize: 13 }}>· {a.who}</span><span style={{ display: "block", color: "#666", fontSize: 14 }}>{a.detail}</span></span>
      </div>) : <p style={{ color: "#666" }}>Rien en retard.</p>}
      <p style={{ margin: "12px 0 6px", fontWeight: 800 }}>Les 7 derniers jours</p>
      <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", fontSize: 14, width: "100%" }}>
        <thead><tr style={{ textAlign: "left", color: "#666" }}>{["Membre", "Appels notés", "Joints", "Refus", "Délai du compte rendu", "Saisies en rafale"].map(h => <th key={h} style={{ padding: "4px 8px", whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
        <tbody>{data.week.map(w => <tr key={w.member_id} style={{ borderTop: "1px solid #f0ece6" }}>
          <td style={{ padding: "4px 8px" }}><b>{w.name}</b>{w.advice ? <span style={{ display: "block", color: "#b4461b", fontSize: 13 }}>{w.advice}</span> : null}</td>
          <td style={{ padding: "4px 8px" }} title={Object.entries(w.results).map(([k, v]) => `${k} : ${v}`).join(" · ")}>{w.calls}</td>
          <td style={{ padding: "4px 8px" }}>{w.reached}</td>
          <td style={{ padding: "4px 8px" }}>{w.refusal_share === null ? "—" : `${w.refusal_share} %`}</td>
          <td style={{ padding: "4px 8px" }}>{w.median_report_min === null ? "—" : `${w.median_report_min} min`}</td>
          <td style={{ padding: "4px 8px" }}>{w.burst || "—"}</td>
        </tr>)}</tbody>
      </table></div>
      <p style={{ color: "#666", fontSize: 13, margin: "6px 0" }}>Ces chiffres sont des indices à regarder avec la personne, pas une preuve. Une saisie « en rafale » = moins de 40 secondes après la précédente.</p>
      <p style={{ margin: "10px 0 0", fontSize: 14 }}>Second opérateur automatique : <b>{data.second ? "activé" : "désactivé"}</b> <button type="button" onClick={toggle} disabled={busy} style={{ marginLeft: 8, padding: "8px 12px", borderRadius: 10, border: 0, background: data.second ? "#6b6b6b" : "#f05a28", color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14 }}>{data.second ? "Désactiver" : "Activer"}</button></p>
    </> : null}
  </section>;
}
