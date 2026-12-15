/* Palette chaleureuse de l'espace équipe (celle de la carte « réservation » du site) : orangés / ambrés, dégradés doux, cartes arrondies, ombres légères. */
import type { CSSProperties } from "react";

export const W = { brand: "#f05a28", amber: "#ff8a00", ink: "#1f1a17", mute: "#7a6a60", line: "#f3d9c8", soft: "#fff7f0", ok: "#15803d", bad: "#b91c1c" };
export const warmCard: CSSProperties = { background: "linear-gradient(180deg, #fff7f0 0%, #ffffff 70%)", border: `1px solid ${W.line}`, borderRadius: 18, padding: "16px 16px 14px", margin: "12px 0", boxShadow: "0 10px 28px rgba(240, 90, 40, 0.10)" };
export const warmOk: CSSProperties = { ...warmCard, background: "linear-gradient(180deg, #f1fbf4 0%, #ffffff 75%)", border: "1px solid #c7e9d2", boxShadow: "0 10px 26px rgba(21, 128, 61, 0.10)" };
export const warmBtn: CSSProperties = { padding: "11px 16px", borderRadius: 12, border: 0, background: `linear-gradient(135deg, ${W.amber}, ${W.brand})`, color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", boxShadow: "0 8px 20px rgba(240, 90, 40, 0.28)" };
export const warmGhost: CSSProperties = { padding: "10px 14px", borderRadius: 12, border: `1px solid ${W.line}`, background: "#fff", color: W.ink, fontWeight: 700, cursor: "pointer", font: "inherit" };
export const warmInput: CSSProperties = { width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 12, border: `1px solid ${W.line}`, font: "inherit", fontSize: 16, background: "#fffdfb", color: W.ink, outline: "none" };
export const warmChip = (on: boolean): CSSProperties => ({ padding: "7px 12px", borderRadius: 999, border: `1px solid ${on ? W.brand : W.line}`, background: on ? `linear-gradient(135deg, ${W.amber}, ${W.brand})` : "#fff", color: on ? "#fff" : W.ink, fontWeight: 700, fontSize: 13, cursor: "pointer", font: "inherit" });
export const warmTitle: CSSProperties = { fontSize: 18, fontWeight: 900, color: W.ink, display: "flex", alignItems: "center", gap: 8 };
export const warmPill: CSSProperties = { display: "inline-block", background: "#ffe9d9", color: "#b4461b", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 };
