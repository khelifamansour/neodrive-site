"use client";
/** Tant que son contrat publié n'est pas signé, le membre le voit à chaque ouverture de ses outils. */
import { useEffect, useState } from "react";

export default function ContractReminder() {
  const [todo, setTodo] = useState(false); const [later, setLater] = useState(false);
  useEffect(() => {
    const check = () => fetch("/api/organisation", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { if (j) setTodo(!!j.contrat_a_signer); }).catch(() => {});
    check();
    const it = setInterval(check, 30000);
    return () => clearInterval(it);
  }, []);
  if (!todo) return null;
  const link: React.CSSProperties = { display: "block", textAlign: "center", background: "#e8592a", color: "#fff", borderRadius: 12, padding: "14px 16px", fontWeight: 800, textDecoration: "none", fontSize: 17 };
  if (later) return <a href="/rh" style={{ position: "fixed", left: 10, right: 10, bottom: 10, zIndex: 999, maxWidth: 520, margin: "0 auto", ...link, boxShadow: "0 8px 24px rgba(0,0,0,.3)" }}>📝 Votre contrat attend votre signature : le lire</a>;
  return <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.65)", display: "grid", placeItems: "center", padding: 16, fontFamily: "system-ui,-apple-system,Segoe UI,Arial,sans-serif" }}>
    <div style={{ background: "#fff", color: "#141414", borderRadius: 18, padding: 22, maxWidth: 420 }}>
      <h2 style={{ margin: "0 0 8px", fontSize: 21 }}>📝 Votre contrat à signer</h2>
      <p style={{ margin: "0 0 14px", lineHeight: 1.55 }}>Merci de le lire en entier, de noter vos remarques éventuelles, puis de le signer avec votre prénom et votre nom.</p>
      <a href="/rh" style={link}>Lire et signer mon contrat</a>
      <button onClick={() => setLater(true)} style={{ display: "block", margin: "10px auto 0", background: "none", border: 0, color: "#666", textDecoration: "underline", font: "inherit", cursor: "pointer" }}>Plus tard</button>
    </div>
  </div>;
}
