"use client";
import { useCallback, useEffect, useState } from "react";

export type OpsItem = { key: string; level: "rouge" | "orange"; title: string; detail: string; reservation_id: number | null };

/** « 🚨 À traiter » : les points en retard, en haut de l'écran, jusqu'à ce qu'ils soient réglés. */
export default function ATraiter({ api, onOpen, refresh }: { api: (body: object) => Promise<any>; onOpen: (item: OpsItem) => void; refresh: number }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const [items, setItems] = useState<OpsItem[]>([]); const [all, setAll] = useState(false);
  const load = useCallback(() => { api({ action: "alertes_ops" }).then(j => setItems(j.alerts || [])).catch(() => null); }, [api]);
  useEffect(() => { load(); const it = setInterval(load, 300000); return () => clearInterval(it); }, [load, refresh]);
  if (!items.length) return null;
  const red = items.filter(i => i.level === "rouge").length;
  const shown = all ? items : items.slice(0, 4);
  return <div role="alert" style={{ background: red ? "#fdecec" : "#fff7e6", border: `2px solid ${red ? "#d92d20" : "#f59e0b"}`, borderRadius: 16, padding: "10px 12px", margin: "10px 0" }}>
    <div style={{ fontWeight: 900, fontSize: 17, color: red ? "#b42318" : "#92500a" }}>{red ? "🚨" : "🟠"} À traiter : {items.length} point{items.length > 1 ? "s" : ""} en retard</div>
    {shown.map(i => <button key={i.key} type="button" onClick={() => onOpen(i)} style={{ display: "flex", gap: 10, alignItems: "center", width: "100%", textAlign: "left", background: "#fff", border: "1px solid #eadfd3", borderRadius: 12, padding: "9px 11px", marginTop: 8, cursor: "pointer", font: "inherit" }}>
      <span aria-hidden>{i.level === "rouge" ? "🔴" : "🟠"}</span>
      <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 15 }}>{i.title}</b><span style={{ display: "block", fontSize: 13, color: "#6b625b" }}>{i.detail}</span></span>
      <span aria-hidden style={{ color: "#e8592a", fontWeight: 800 }}>›</span>
    </button>)}
    {items.length > 4 ? <button type="button" onClick={() => setAll(!all)} style={{ border: 0, background: "none", color: "#b4461b", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14, padding: "8px 0 0" }}>{all ? "Voir moins" : `Voir les ${items.length - 4} autres`}</button> : null}
  </div>;
}
