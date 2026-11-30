"use client";
import { useCallback, useEffect, useState } from "react";
import s from "../app.module.css";
import { Header, Loading, Login, api, useMe, type Me } from "../ui";

/**
 * Livraison chez le client (fondateur) : trouver le client, puis
 * 1) « Faire signer sur ce téléphone » : ouvre le bon de livraison ici, le client signe au doigt ;
 * 2) « Envoyer le lien » : SMS + e-mail au client, il signe sur son propre téléphone ;
 * 3) WhatsApp : même lien, message prêt.
 * Une fois signé : PDF du bon, et le client reçoit ses documents (manuel, batterie, pièces, carte grise).
 */
type Row = { id: number; name: string; ville: string; phone: string; email: boolean; statut: string; test: boolean; paid: boolean; signed: boolean; pdf: string | null; sent_at: string | null };
const intl = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "33" + d.slice(1) : d; };
const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function LivraisonApp() {
  const { me, setMe } = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(0);
  const load = useCallback(async () => { try { const j = await api<{ rows: Row[] }>("livraisons"); setRows(j.rows); setErr(""); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { if (me?.role === "fondateur") load(); }, [me, load]);
  if (me === undefined) return <Loading />;
  if (me === null) return <Login onDone={(u: Me) => setMe(u)} />;
  if (me.role !== "fondateur") return <main className={s.page}><Header me={me} back="/app" /><p className={s.err}>Réservé au fondateur.</p></main>;

  const signHere = async (r: Row) => {
    setBusy(r.id); setErr(""); setMsg("");
    try { const j = await api<{ url: string }>("livraison_link", { id: r.id }); location.href = j.url; }
    catch (e) { setErr((e as Error).message); setBusy(0); }
  };
  const send = async (r: Row) => {
    if (!confirm(`Envoyer le bon de livraison à signer à ${r.name} par SMS${r.email ? " et e-mail" : ""} ?`)) return;
    setBusy(r.id); setErr(""); setMsg("");
    try { const j = await api<{ sent: { sms: boolean; email: boolean } }>("livraison_send", { id: r.id }); setMsg(`✅ Envoyé à ${r.name} : ${[j.sent.sms && "SMS", j.sent.email && "e-mail"].filter(Boolean).join(" + ")}.`); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(0); }
  };
  const whatsapp = async (r: Row) => {
    setBusy(r.id); setErr("");
    try {
      const j = await api<{ url: string }>("livraison_link", { id: r.id });
      const first = r.name.split(" ")[0];
      const txt = `Bonjour ${first}, c'est Mansour de NeoDrive. Voici votre bon de livraison à signer (une seule signature) : ${j.url}`;
      location.href = `https://wa.me/${intl(r.phone)}?text=${encodeURIComponent(txt)}`;
    } catch (e) { setErr((e as Error).message); } finally { setBusy(0); }
  };

  const list = (rows || []).filter(r => !q.trim() || norm(`${r.name} ${r.ville} ${r.phone}`).includes(norm(q.trim())));
  const todo = list.filter(r => !r.signed), done = list.filter(r => r.signed);
  const card = (r: Row) => <div key={r.id} className={s.card} style={{ padding: 14, display: "grid", gap: 8 }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
      <strong style={{ fontSize: 18 }}>{r.name}{r.test ? " 🧪" : ""}</strong>
      <span className={s.muted} style={{ fontSize: 13 }}>{r.statut}</span>
    </div>
    <span className={s.muted}>{r.ville || "—"}{r.phone ? ` · ${r.phone}` : ""} · {r.paid ? "✅ payé" : "⏳ paiement non confirmé"}</span>
    {r.signed ? <>
      <b style={{ color: "#067647" }}>✅ Bon de livraison signé</b>
      {r.pdf && <a className={s.btn} href={r.pdf} target="_blank" rel="noreferrer">📄 Voir le bon signé (PDF)</a>}
    </> : <>
      {r.sent_at && <small className={s.muted}>Lien envoyé le {new Date(r.sent_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>}
      <button className={s.btn} disabled={busy === r.id} onClick={() => signHere(r)}>{busy === r.id ? "Ouverture…" : "✍️ Faire signer sur ce téléphone"}</button>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button className={`${s.btn} ${s.btnLight}`} disabled={busy === r.id || (!r.phone && !r.email)} onClick={() => send(r)}>📩 Envoyer par SMS</button>
        <button className={s.btn} style={{ background: "#16a34a" }} disabled={busy === r.id || !r.phone} onClick={() => whatsapp(r)}>💬 WhatsApp</button>
      </div>
    </>}
  </div>;

  return <main className={s.page}>
    <Header me={me} back="/app" sub="Livraison : faire signer" />
    <h1 className={s.h1}>Livraison chez le client</h1>
    <p className={s.sub}>Cherchez le client, puis faites signer le bon de livraison sur ce téléphone, ou envoyez-lui le lien. Le paiement n’est jamais affiché au client.</p>
    <input className={s.input} value={q} onChange={e => setQ(e.target.value)} placeholder="Nom, ville ou téléphone" style={{ marginBottom: 12 }} />
    {msg && <p className={s.ok}>{msg}</p>}
    {err && <p className={s.err}>{err}</p>}
    {!rows && !err && <p className={s.muted}>Chargement…</p>}
    {rows && <>
      <div style={{ display: "grid", gap: 10 }}>{todo.length ? todo.slice(0, 40).map(card) : <p className={s.muted}>Aucun client à faire signer.</p>}</div>
      {done.length > 0 && <><h2 className={s.h1} style={{ fontSize: 18, marginTop: 20 }}>Signés ces 3 derniers jours</h2><div style={{ display: "grid", gap: 10 }}>{done.map(card)}</div></>}
    </>}
    <button className={`${s.btn} ${s.btnLight}`} style={{ marginTop: 16 }} onClick={load}>🔄 Actualiser</button>
  </main>;
}
