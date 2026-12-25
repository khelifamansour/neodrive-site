"use client";
import { useEffect, useState } from "react";
import type { Rev27Public } from "../../lib/revendeurs-2027";
import Offre from "./Offre";

/** Page cachée (aucun lien, non indexée). Fermée tant que le fondateur ne l'a pas ouverte depuis /strategie-revendeurs-2027. */
export default function Page() {
  const [o, setO] = useState<Rev27Public | null>(null); const [done, setDone] = useState(false);
  useEffect(() => { fetch("/api/revendeurs-2027").then(r => r.json()).then(j => { if (j?.published && j.offre) setO(j.offre); }).catch(() => { /* page fermée */ }).finally(() => setDone(true)); }, []);
  if (o) return <main style={{ background: "#f6f4f0", minHeight: "100vh" }}><Offre o={o} /></main>;
  return <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", fontFamily: "system-ui, Arial, sans-serif", color: "#555", padding: 24, textAlign: "center" }}>{done ? "Cette page n’est pas encore disponible." : "Chargement…"}</main>;
}
