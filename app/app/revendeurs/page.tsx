"use client";
import { useCallback, useEffect, useState } from "react";
import s from "../app.module.css";
import { Header, Loading, Login, api, useMe, type Me } from "../ui";

/** Candidatures revendeurs (formulaire /devenir-partenaire) : coordonnées + message WhatsApp prêt avec l'offre revendeurs. */
type Row = { id: number; created_at: string; company: string; contact_name: string; phone: string; email: string; city: string; activity: string; formula: string; showroom: boolean; message: string };
const intl = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "33" + d.slice(1) : d; };
const SITE = "https://www.easydrive-auto.fr";

const offer = (r: Row) => `Bonjour ${r.contact_name.split(" ")[0] || ""},

Je reviens vers vous suite à votre demande sur notre site pour devenir revendeur NeoDrive${r.company ? ` (${r.company})` : ""}. Merci pour votre patience : nous avons pris le temps de bien préparer notre offre, et le programme revendeurs est maintenant lancé.

🚗 NeoDrive Confort : voiture sans permis 100 % électrique, en tôle d'acier, homologuée, livrée avec son COC.

💶 Prix revendeurs par voiture (HT) :
• 3 voitures : 3 990 €
• 9 voitures : 3 870 €
• 13 voitures et plus : 3 750 €
Prix de revente conseillé : 5 990 à 6 290 € TTC.

🔧 Pièces détachées : −40 % sur toutes les pièces, et −50 % sur les pièces défectueuses pendant 2 ans après la vente à votre client.

📍 Retrait gratuit à notre dépôt du port de Gennevilliers, ou livraison selon votre zone.

📘 Catalogue revendeurs : ${SITE}/catalogue-revendeurs-neodrive.pdf
📘 Catalogue particuliers : ${SITE}/catalogue-neodrive-2026.pdf

Seriez-vous disponible pour un appel cette semaine ?

Mansour – NeoDrive
06 89 78 17 10`;

export default function Revendeurs() {
  const { me, setMe } = useMe();
  const [rows, setRows] = useState<Row[] | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => { try { const j = await api<{ rows: Row[] }>("partenaires"); setRows(j.rows); setErr(""); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { if (me?.role === "fondateur") load(); }, [me, load]); // eslint-disable-line react-hooks/set-state-in-effect -- chargement initial
  if (me === undefined) return <Loading />;
  if (me === null) return <Login onDone={(u: Me) => setMe(u)} />;
  if (me.role !== "fondateur") return <main className={s.page}><Header me={me} back="/app" /><p className={s.err}>Réservé au fondateur.</p></main>;
  return <main className={s.page}>
    <Header me={me} back="/app" sub="Candidatures revendeurs" />
    <h1 className={s.h1}>Candidatures revendeurs</h1>
    <p className={s.sub}>Toutes les demandes du formulaire « Devenir partenaire », la plus récente en premier. Le bouton WhatsApp ouvre l’offre revendeurs déjà écrite.</p>
    {err && <p className={s.err}>{err}</p>}
    {!rows && !err && <p className={s.muted}>Chargement…</p>}
    {rows && !rows.length && <p className={s.muted}>Aucune candidature pour le moment.</p>}
    <div style={{ display: "grid", gap: 10 }}>
      {(rows || []).map(r => <div key={r.id} className={s.card} style={{ padding: 14, display: "grid", gap: 6 }}>
        <strong style={{ fontSize: 18 }}>{r.company || "—"}</strong>
        <span>{r.contact_name}{r.city ? ` · ${r.city}` : ""}</span>
        <span className={s.muted} style={{ fontSize: 14 }}>{new Date(r.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}{r.activity ? ` · ${r.activity}` : ""}{r.formula ? ` · ${r.formula}` : ""}{r.showroom ? " · showroom" : ""}</span>
        {r.message && <span style={{ fontSize: 14, background: "#f6f4f0", borderRadius: 10, padding: 8 }}>« {r.message} »</span>}
        <span style={{ fontSize: 15 }}>{r.phone && <a href={`tel:${r.phone.replace(/\s/g, "")}`}>📞 {r.phone}</a>}{r.email ? <> · <a href={`mailto:${r.email}`}>{r.email}</a></> : null}</span>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {r.phone && <a className={s.btn} style={{ background: "#16a34a", textAlign: "center" }} href={`https://wa.me/${intl(r.phone)}?text=${encodeURIComponent(offer(r))}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
          {r.email && <a className={`${s.btn} ${s.btnLight}`} style={{ textAlign: "center" }} href={`mailto:${r.email}?subject=${encodeURIComponent("NeoDrive – Offre revendeurs")}&body=${encodeURIComponent(offer(r))}`}>✉️ E-mail</a>}
        </div>
      </div>)}
    </div>
    <button className={`${s.btn} ${s.btnLight}`} style={{ marginTop: 16 }} onClick={load}>🔄 Actualiser</button>
  </main>;
}
