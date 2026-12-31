/** Ce que comprennent les lignes « Carte grise » et « Livraison et préparation » : texte unique (lib/neodrive-pricing), sans état. */
import { REGISTRATION_PITCH, REGISTRATION_INCLUDES, REGISTRATION_TAX_NOTE } from "../../lib/neodrive-pricing";

export default function RegistrationIncludes({ pitch = true, tax = true, compact = false }: { pitch?: boolean; tax?: boolean; compact?: boolean }) {
  const fs = compact ? "0.9em" : undefined;
  return (
    <div style={{ fontSize: fs }}>
      {pitch ? <p style={{ margin: "0 0 8px", fontWeight: 600 }}>{REGISTRATION_PITCH}</p> : null}
      {REGISTRATION_INCLUDES.map(g => (
        <div key={g.title} style={{ margin: "0 0 8px" }}>
          <strong>{g.title}</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>
            {g.items.map(i => <li key={i}>{i}</li>)}
          </ul>
        </div>
      ))}
      {tax ? <p style={{ margin: 0, opacity: 0.8 }}>{REGISTRATION_TAX_NOTE}</p> : null}
    </div>
  );
}
