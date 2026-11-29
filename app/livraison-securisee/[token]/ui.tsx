"use client";
/** Éléments communs aux deux pages de la livraison sécurisée (mobile d'abord). */
import { useState } from "react";

export const C = { navy: "#16202e", acc: "#e8592a", grey: "#5b6573", soft: "#f4f6fa", line: "#e3e6ec", ok: "#067647", okBg: "#e7f6ec", bad: "#b42318", badBg: "#fde8e7" };
export const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: "18px 16px", margin: "14px 0" };
export const btn: React.CSSProperties = { display: "block", width: "100%", border: 0, borderRadius: 12, padding: "15px 16px", fontSize: 16, fontWeight: 700, cursor: "pointer", textAlign: "center", textDecoration: "none", background: C.acc, color: "#fff" };
export const ghost: React.CSSProperties = { ...btn, background: "#fff", color: C.navy, border: `1.5px solid ${C.line}`, padding: "10px 14px", fontSize: 15 };
export const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", border: `1.5px solid ${C.line}`, borderRadius: 10, padding: "11px 12px", fontSize: 16, fontFamily: "inherit", color: C.navy, background: "#fff" };
export const euro = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
export type Rib = { titulaire: string; banque: string; iban: string; ibanCompact: string; bic: string };
export type Upload = { key: string; path: string; token: string };

export const Wrap = ({ children }: { children: React.ReactNode }) =>
  <main style={{ background: C.soft, minHeight: "100vh", padding: "22px 16px 48px", color: C.navy, fontFamily: "inherit" }}><div style={{ maxWidth: 560, margin: "0 auto" }}>{children}</div></main>;

export const H2 = ({ n, children }: { n?: number; children: React.ReactNode }) =>
  <h2 style={{ fontSize: 18, margin: "0 0 10px", display: "flex", alignItems: "center", gap: 10 }}>{n ? <span style={{ background: C.acc, color: "#fff", borderRadius: 99, width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, flex: "0 0 26px" }}>{n}</span> : null}{children}</h2>;

export const Signed = () => <p style={{ margin: "22px 0 0", textAlign: "center", color: C.grey }}>L’équipe NeoDrive</p>;

/** Dépôt direct dans le stockage privé (URL signées données par le serveur, dans l'ordre des fichiers annoncés). */
export async function uploadAll(bucket: string, ups: Upload[], files: { key: string; file: File }[]) {
  const { supabase } = await import("../../../lib/supabase");
  const done = await Promise.all(ups.map(async (u, i) => {
    const f = files[i].file;
    const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(u.path, u.token, f, { contentType: f.type || "application/octet-stream" });
    return error ? null : { key: u.key, path: u.path, name: f.name, type: f.type, size: f.size };
  }));
  return done.filter(Boolean) as { key: string; path: string; name: string; type: string; size: number }[];
}

/** Gros bouton « photo ou PDF » (appareil photo ou galerie). */
export function Pick({ title, hint, file, onPick, accept = "image/*,application/pdf" }: { title: string; hint?: string; file: File | null; onPick: (f: File | null) => void; accept?: string }) {
  return <label style={{ display: "flex", gap: 12, alignItems: "center", border: `2px dashed ${file ? C.ok : "#c9c2b6"}`, background: file ? C.okBg : "#fff", borderRadius: 12, padding: "12px 14px", margin: "8px 0", cursor: "pointer" }}>
    <span style={{ fontSize: 24 }} aria-hidden="true">{file ? "✓" : "📷"}</span>
    <span style={{ display: "grid", minWidth: 0 }}><b>{title}</b><small style={{ color: C.grey, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file ? file.name : hint}</small></span>
    <input type="file" accept={accept} style={{ display: "none" }} onChange={e => { onPick(e.target.files?.[0] || null); e.target.value = ""; }} />
  </label>;
}

/** RIB de MK HOLDING avec copie de l'IBAN. */
export function RibCard({ rib, reference, total, advice }: { rib: Rib; reference: string; total: number | null; advice?: string[] }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(rib.ibanCompact); }
    catch { const t = document.createElement("textarea"); t.value = rib.ibanCompact; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  };
  const row = (k: string, v: string, mono = false) => <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "4px 0" }}><span style={{ color: C.grey }}>{k}</span><b style={{ fontFamily: mono ? "Consolas, Menlo, monospace" : undefined, textAlign: "right", wordBreak: "break-all" }}>{v}</b></div>;
  return <div style={{ border: `2px solid ${C.acc}`, borderRadius: 14, padding: "14px 14px" }}>
    {row("Titulaire", rib.titulaire)}{row("Banque", rib.banque)}{row("IBAN", rib.iban, true)}{row("BIC", rib.bic, true)}{row("Libellé", reference)}{total != null ? row("Montant", euro(total)) : null}
    <button type="button" style={{ ...ghost, marginTop: 10 }} onClick={copy}>{copied ? "✅ IBAN copié" : "Copier l’IBAN"}</button>
    {advice?.length ? <ol style={{ margin: "12px 0 0", paddingLeft: 20, display: "grid", gap: 6 }}>{advice.map((t, i) => <li key={i}>{t}</li>)}</ol> : null}
    <p style={{ margin: "10px 0 0", fontSize: 13, color: C.grey }}>🔒 Ce sont nos seules coordonnées bancaires : nous ne vous enverrons jamais un autre RIB. En cas de doute, appelez-nous avant de payer.</p>
  </div>;
}
