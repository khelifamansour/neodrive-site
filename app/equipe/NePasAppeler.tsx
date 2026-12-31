/** Règle du fondateur (31/12) : une personne qui a réservé n'est ni appelée ni contactée par l'équipe. */
export default function NePasAppeler({ small }: { small?: boolean }) {
  return <div role="note" style={{ flex: "1 1 100%", width: "100%", background: "#c0392b", color: "#fff", borderRadius: 14, padding: small ? "10px 12px" : "14px 16px", textAlign: "center", lineHeight: 1.3 }}>
    <div style={{ fontSize: small ? 19 : 24, fontWeight: 900 }}>⛔ NE PAS APPELER</div>
    <div style={{ fontSize: small ? 13 : 15, fontWeight: 700, marginTop: 4 }}>La direction s&apos;occupe du client, vous organisez la logistique.</div>
  </div>;
}
