"use client";
import { useCallback, useEffect, useState } from "react";

/* Espace équipe – onglet « 📋 Suivi des réservations » : chaque client réservé, étape par étape, de la vente à l'avis Google.
   Rien n'est envoyé au client d'ici : on copie un texte ou on ouvre WhatsApp soi-même. */
type Step = { key: string; label: string; help: string; role: string; owner: string; done: boolean; at: string | null; by: string | null; auto: boolean; detail: string; skipped: boolean; tickable: boolean; untickable: boolean };
type Card = { cg_send?: boolean; id: number; statut: string; prenom: string; ville: string; dep: string; modele: string; couleur: string; seller: string; created_at: string; tel: string; wa: string; adresse: string; cg_link: string | null; cg_message: string | null; steps: Step[]; next: string | null; waiting_since: string | null; waiting_days: number; blocked: boolean; mine: boolean; notes: string[] };
type Data = { cards: Card[]; my_roles: string[]; read_only: boolean; blocked_days: number };

const C = { card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c", amber: "#d97706", soft: "#f6f4f0", orangeBg: "#fff4e5", redBg: "#fde8e8" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "12px 14px", minHeight: 44, borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 15 });
const ghost: React.CSSProperties = { ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}`, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 };
const chip = (on: boolean): React.CSSProperties => ({ ...btn(on ? C.ink : "#fff"), color: on ? "#fff" : C.ink, border: `1px solid ${on ? C.ink : C.line}`, padding: "10px 12px", whiteSpace: "nowrap" });
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", fontSize: 16, background: "#fff" };
const dfr = (s: string | null) => s ? new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) : "";
const STATUT_COLOR: Record<string, string> = { Nouvelle: "#2563eb", "Confirmée": "#7c3aed", "Planifiée": C.amber, "Livrée": C.ok };

async function call<T = { ok: boolean }>(body: object): Promise<T> {
  const r = await fetch("/api/equipe/suivi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau : vérifiez votre connexion et réessayez." }));
  if (j.logout) throw Object.assign(new Error(j.error || "Session expirée"), { logout: true });
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}

function StepRow({ s, card, isNext, readOnly, busy, onTick, onUntick, onSendCg }: { s: Step; card: Card; isNext: boolean; readOnly: boolean; busy: boolean; onTick: (s: Step) => void; onUntick: (s: Step) => void; onSendCg: () => void }) {
  const red = isNext && card.blocked; const orange = isNext && !red;
  const bg = red ? C.redBg : orange ? C.orangeBg : "transparent";
  const border = red ? C.bad : orange ? C.amber : "transparent";
  const icon = s.done ? "✅" : s.skipped ? "➖" : "⬜";
  const when = s.done ? [s.at ? `le ${dfr(s.at)}` : "", s.by ? `par ${s.by}` : s.auto ? "automatique" : ""].filter(Boolean).join(" · ") : "";
  return <div style={{ display: "flex", gap: 10, padding: "10px 8px", borderRadius: 10, background: bg, border: `2px solid ${border}`, marginTop: 4, opacity: s.skipped ? 0.55 : 1 }}>
    <div style={{ fontSize: 22, lineHeight: "26px" }} aria-label={s.done ? "fait" : "à faire"}>{icon}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontWeight: s.done ? 600 : 700, fontSize: 15 }}>{s.label}</div>
      <div style={{ fontSize: 13, color: C.mute }}>👤 {s.owner}{when ? ` · ${when}` : ""}{s.skipped ? " · non noté avant la livraison" : ""}</div>
      {s.detail ? <div style={{ fontSize: 13, marginTop: 2 }}>{s.detail}</div> : null}
      {isNext && !s.done ? <div style={{ fontSize: 13, marginTop: 4, color: red ? C.bad : C.ink }}>{red ? `⏳ En attente depuis ${card.waiting_days} jours. ` : ""}{s.help}</div> : null}
      {s.key === "cg_lien" && card.cg_message && !card.steps.find(x => x.key === "cg_lance")?.done ? <CgButtons card={card} /> : null}
      {s.key === "cg_lance" && !s.done && card.cg_send ? <button disabled={busy} onClick={onSendCg} style={{ ...btn(C.brand), width: "100%", marginTop: 8 }}>{busy ? "Envoi…" : "📤 Envoyer le dossier au prestataire carte grise"}</button> : null}
      {!readOnly && (s.tickable || s.untickable) ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        {s.tickable ? <button disabled={busy} onClick={() => onTick(s)} style={{ ...btn(C.ok), flex: "1 1 160px" }}>✅ C&apos;est fait</button> : null}
        {s.untickable ? <button disabled={busy} onClick={() => onUntick(s)} style={{ ...ghost, flex: "1 1 160px", justifyContent: "center" }}>↩️ Retirer ma coche</button> : null}
      </div> : null}
    </div>
  </div>;
}

function CgButtons({ card }: { card: Card }) {
  const [copied, setCopied] = useState("");
  const copy = async (t: string, k: string) => { try { await navigator.clipboard.writeText(t); setCopied(k); setTimeout(() => setCopied(""), 2000); } catch { window.prompt("Copiez le texte :", t); } };
  return <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
    <button onClick={() => copy(card.cg_message!, "m")} style={{ ...ghost, flex: "1 1 160px", justifyContent: "center" }}>{copied === "m" ? "✅ Copié" : "📋 Copier le message carte grise"}</button>
    {card.wa ? <a href={`https://wa.me/${card.wa}?text=${encodeURIComponent(card.cg_message!)}`} target="_blank" rel="noreferrer" style={{ ...ghost, flex: "1 1 160px", justifyContent: "center" }}>💬 Ouvrir dans WhatsApp</a> : null}
  </div>;
}

function ResaCard({ card, readOnly, onChanged, onErr }: { card: Card; readOnly: boolean; onChanged: () => Promise<void>; onErr: (e: unknown) => void }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState(""); const [ok, setOk] = useState(""); const [ko, setKo] = useState("");
  const run = async (body: object, done: string) => { setBusy(true); setOk(""); setKo(""); try { await call({ ...body, id: card.id }); await onChanged(); setOk(done); setTimeout(() => setOk(""), 3000); } catch (e) { if ((e as { logout?: boolean }).logout) onErr(e); else setKo(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); } };
  const tick = (s: Step) => {
    let detail = "";
    if (s.key === "transport") { const d = window.prompt("Qui livre et à quel prix ? (ex. : Mansour lui-même, ou nom du transporteur et prix HT)", ""); if (d === null) return; detail = d; }
    run({ action: "tick", step: s.key, detail }, "✅ Étape enregistrée");
  };
  const untick = (s: Step) => { if (window.confirm(`Retirer la coche « ${s.label} » ?`)) run({ action: "untick", step: s.key }, "Coche retirée"); };
  const sendCg = () => { if (window.confirm(`Envoyer le dossier carte grise de ${card.prenom} (réservation n° ${card.id}) au prestataire ? Mansour sera en copie. L'envoi ne peut pas être annulé.`)) run({ action: "cg_send" }, "✅ Dossier envoyé, Mansour en copie"); };
  const saveNote = async () => { if (note.trim().length < 2) return; await run({ action: "note", text: note }, "📝 Note enregistrée"); setNote(""); };
  const done = card.steps.filter(s => s.done).length; const total = card.steps.filter(s => !s.skipped).length;
  const edge = card.blocked ? C.bad : card.next ? C.amber : C.ok;
  return <div style={{ ...box, borderLeft: `6px solid ${edge}` }} id={`resa-${card.id}`}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>{card.prenom} · {card.ville || "Ville ?"}{card.dep ? ` (${card.dep})` : ""}</div>
        <div style={{ fontSize: 14 }}>🚗 {card.modele || "Modèle non précisé"}{card.couleur ? ` · ${card.couleur}` : ""}</div>
        <div style={{ fontSize: 13, color: C.mute }}>Vendu par {card.seller} le {dfr(card.created_at)} · réservation n° {card.id}</div>
      </div>
      <span style={{ background: STATUT_COLOR[card.statut] || "#888", color: "#fff", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{card.statut}</span>
    </div>
    <div style={{ fontSize: 13, marginTop: 6, fontWeight: 700, color: card.blocked ? C.bad : card.next ? C.amber : C.ok }}>{card.next ? `${done} / ${total} étapes faites${card.blocked ? ` · ⚠️ bloquée depuis ${card.waiting_days} jours` : ""}` : "🎉 Tout est fait"}</div>
    {card.tel || card.adresse ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8, alignItems: "center" }}>
      {card.wa ? <><a href={`tel:+${card.wa}`} style={ghost}>📞 {card.tel}</a><a href={`https://wa.me/${card.wa}`} target="_blank" rel="noreferrer" style={ghost}>💬 WhatsApp</a></> : <span style={{ fontSize: 13, color: C.mute }}>📞 {card.tel}</span>}
      {card.adresse ? <div style={{ fontSize: 13, width: "100%" }}>📍 {card.adresse}</div> : null}
    </div> : null}
    <div style={{ marginTop: 8 }}>{card.steps.map(s => <StepRow onSendCg={sendCg} key={s.key} s={s} card={card} isNext={card.next === s.key} readOnly={readOnly} busy={busy} onTick={tick} onUntick={untick} />)}</div>
    {ok ? <div style={{ color: C.ok, fontWeight: 700, marginTop: 8 }}>{ok}</div> : null}
    {ko ? <div role="alert" style={{ color: C.bad, fontWeight: 700, marginTop: 8 }}>⛔ {ko}</div> : null}
    <details style={{ marginTop: 10 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, padding: "8px 0" }}>📝 Note{card.notes.length ? ` · dernières notes (${card.notes.length})` : ""}</summary>
      {card.notes.length ? <div style={{ fontSize: 13, color: C.mute, background: C.soft, borderRadius: 10, padding: 8, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{card.notes.join("\n")}</div> : null}
      {readOnly ? <div style={{ fontSize: 13, color: C.mute, marginTop: 6 }}>Compte de test : lecture seule.</div> : <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={600} placeholder="Ex. : client rappelé, préfère être livré le samedi" style={{ ...input, flex: "1 1 220px" }} />
        <button disabled={busy || note.trim().length < 2} onClick={saveNote} style={{ ...btn(C.brand), flex: "0 0 auto" }}>Enregistrer</button>
      </div>}
    </details>
  </div>;
}

export default function Suivi({ onLogout, focus }: { onLogout: (e: unknown) => void; focus?: number | null }) {
  const [data, setData] = useState<Data | null>(null); const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<"mine" | "all" | "blocked" | "done" | null>(null);
  const onErr = useCallback((e: unknown) => { if ((e as { logout?: boolean }).logout) onLogout(e); else setErr(e instanceof Error ? e.message : "Erreur"); }, [onLogout]);
  const load = useCallback(async () => { setLoading(true); setErr(""); try { const d = await call<Data & { ok: boolean }>({ action: "list" }); setData(d); } catch (e) { onErr(e); } finally { setLoading(false); } }, [onErr]);
  useEffect(() => { load(); }, [load]);
  // Ouverture depuis une alerte : toutes les réservations, placées sur la bonne fiche.
  const loaded = !!data;
  useEffect(() => { if (!focus || !loaded) return; setPicked("all"); const t = setTimeout(() => document.getElementById(`resa-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120); return () => clearTimeout(t); }, [focus, loaded]);
  if (!data) return <div style={box}>{loading ? "Chargement du suivi des réservations…" : err || "Suivi indisponible."}</div>;
  const open = data.cards.filter(c => c.statut !== "Livrée"); const blocked = data.cards.filter(c => c.blocked); const delivered = data.cards.filter(c => c.statut === "Livrée");
  const mine = data.cards.filter(c => c.mine);
  // Par défaut : « À faire pour moi » si le membre a des étapes à faire, sinon « Toutes ».
  const filter = picked || (mine.length ? "mine" : "all");
  const shown = filter === "mine" ? mine : filter === "blocked" ? blocked : filter === "done" ? delivered : data.cards;
  const pick = (f: NonNullable<typeof picked>) => setPicked(f);
  return <div>
    <div style={box}>
      <div style={{ fontSize: 18, fontWeight: 800 }}>📋 Suivi des réservations</div>
      <div style={{ fontSize: 15, marginTop: 4 }}><b>{open.length}</b> en cours · <b style={{ color: blocked.length ? C.bad : C.ink }}>{blocked.length} bloquée{blocked.length > 1 ? "s" : ""}</b> · {delivered.length} livrée{delivered.length > 1 ? "s" : ""} (30 jours)</div>
      <div style={{ fontSize: 13, color: C.mute, marginTop: 4 }}>La vente conclut → le service client suit le client de A à Z → la logistique organise la livraison. <span style={{ background: C.orangeBg, padding: "0 4px" }}>Orange</span> = prochaine étape. <span style={{ background: C.redBg, padding: "0 4px" }}>Rouge</span> = bloquée depuis plus de {data.blocked_days} jours. Rien n&apos;est envoyé au client depuis cette page.</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
        {data.my_roles.some(r => r === "support" || r === "logistique") ? <button onClick={() => pick("mine")} style={chip(filter === "mine")}>🙋 À faire pour moi ({mine.length})</button> : null}
        <button onClick={() => pick("all")} style={chip(filter === "all")}>Toutes ({data.cards.length})</button>
        <button onClick={() => pick("blocked")} style={chip(filter === "blocked")}>⚠️ Bloquées ({blocked.length})</button>
        <button onClick={() => pick("done")} style={chip(filter === "done")}>Livrées ({delivered.length})</button>
        <button onClick={load} disabled={loading} style={chip(false)}>{loading ? "…" : "↻ Actualiser"}</button>
      </div>
      {data.read_only ? <div style={{ fontSize: 13, color: C.amber, marginTop: 8, fontWeight: 700 }}>Compte de test : lecture seule, les boutons « C&apos;est fait » sont cachés.</div> : null}
      {err ? <div style={{ color: C.bad, fontWeight: 700, marginTop: 8 }}>{err}</div> : null}
    </div>
    {shown.length ? shown.map(c => <ResaCard key={c.id} card={c} readOnly={data.read_only} onChanged={load} onErr={onErr} />) : <div style={box}>{filter === "mine" ? "Rien à faire pour vous en ce moment. 👍" : "Aucune réservation ici."}</div>}
  </div>;
}
