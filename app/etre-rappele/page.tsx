"use client";
import { useEffect, useState } from "react";
import CallbackForm from "../_components/CallbackForm";

/** Page « Je veux être rappelé » : /etre-rappele?l=<jeton signé de la fiche>. Sans jeton, le client laisse son numéro. */
export default function EtreRappele() {
  const [token, setToken] = useState<string | null>(null);
  const [info, setInfo] = useState<{ prenom: string; tel: string } | null>(null);
  const [state, setState] = useState<"load" | "ok" | "nolink">("load");

  useEffect(() => {
    const l = new URLSearchParams(window.location.search).get("l") || "";
    if (!l) { setState("nolink"); return; }
    fetch(`/api/crm/rappel-client?l=${encodeURIComponent(l)}`).then(r => r.json()).then(j => {
      if (j.ok) { setToken(l); setInfo({ prenom: j.prenom, tel: j.hasPhone ? j.tel : "" }); setState("ok"); } else setState("nolink");
    }).catch(() => setState("nolink"));
  }, []);

  return <main style={{ background: "#f6f4f0", minHeight: "70vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: "#141414" }}>
    <div style={{ maxWidth: 520, margin: "0 auto", padding: "24px 16px 60px" }}>
      <h1 style={{ fontSize: 28, margin: "0 0 6px" }}>{info?.prenom ? `${info.prenom}, on vous rappelle` : "On vous rappelle"}</h1>
      <p style={{ color: "#555", margin: "0 0 18px", lineHeight: 1.5 }}>
        Un seul clic, sans rendez-vous à prendre.{info?.tel ? <> Nous appellerons le <b>{info.tel}</b>.</> : null}
      </p>
      <div style={{ background: "#fff", border: "1px solid #e5e0d8", borderRadius: 16, padding: 16 }}>
        {state === "load" ? <p style={{ color: "#666", margin: 0 }}>Chargement…</p>
          : state === "ok" && token ? <CallbackForm token={token} askContact={!info?.tel} />
          : <CallbackForm askContact source="site_rappel" />}
      </div>
      <p style={{ color: "#666", fontSize: 14, marginTop: 16 }}>Vous préférez écrire ? <a href="https://wa.me/33676192234" style={{ color: "#f05a28", fontWeight: 700 }}>WhatsApp</a> · Voir les prix livrés chez vous : <a href="/prix-livre" style={{ color: "#f05a28", fontWeight: 700 }}>prix livré</a></p>
    </div>
  </main>;
}
