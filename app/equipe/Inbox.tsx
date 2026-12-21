"use client";
/**
 * « 📬 Messagerie » de l'espace équipe (tous les membres) : messages du fondateur, notifications de Hana (rappel demandé, client chaud…)
 * et du système (nouveau client, fiche reçue, vente attribuée, rappels du jour). Source : team_messages (direction « fondateur »).
 * Non lus en gras, ouverture un par un, « marquer comme lu », petit carillon à l'arrivée d'un nouveau message (après un premier clic
 * sur la page, règle des navigateurs ; 🔔 activable / désactivable). Interrogée toutes les 45 s.
 */
import { useCallback, useEffect, useRef, useState } from "react";

type Api = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type InboxItem = { id: number; title: string; body: string; source: "fondateur" | "hana" | "systeme" | string; lead_id: number | null; created_at: string; read_at: string | null; mine: boolean };
const K = { ink: "#16202e", mute: "#6f6a64", line: "#ece6dd", brand: "#e8592a", soft: "#fff1e8", resa: "#fff7f3", resaLine: "#f8c8b0" };
const SRC: Record<string, { icon: string; label: string; bg: string; color: string }> = {
  fondateur: { icon: "✉️", label: "Mansour", bg: "#fff1e8", color: "#b4461b" },
  hana: { icon: "🤖", label: "Hana", bg: "#eef4ff", color: "#1d4ed8" },
  systeme: { icon: "🔔", label: "NeoDrive", bg: "#f4f1ec", color: "#5b5348" },
};
const when = (s: string) => { const d = new Date(s); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };

/** Petit carillon doux (deux notes), généré sans fichier son. */
function chime(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    [[880, 0], [1320, 0.16]].forEach(([f, d]) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.55);
      o.start(t + d); o.stop(t + d + 0.6);
    });
  } catch { /* son indisponible */ }
}

export default function Inbox({ api, onOpenLead, onUnread }: { api: Api; onOpenLead?: (id: number) => void; onUnread?: (n: number) => void }) {
  const [items, setItems] = useState<InboxItem[] | null>(null); const [openId, setOpenId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false); const [all, setAll] = useState(false); const [err, setErr] = useState("");
  const [sound, setSound] = useState(true); const [flash, setFlash] = useState(false);
  const [reply, setReply] = useState<Record<number, string>>({}); const [sending, setSending] = useState<number | null>(null);
  // « ✉️ Écrire un mail » : prestataire, client d'une réservation ou autre adresse. Tout part du système, Mansour en copie.
  const [compose, setCompose] = useState(false); const [targets, setTargets] = useState<{ partners: { key: string; label: string; phone: string }[]; clients: { id: number; label: string }[]; address: string | null } | null>(null);
  const [kind, setKind] = useState<"partner" | "client" | "other">("partner"); const [to, setTo] = useState(""); const [rid, setRid] = useState(0);
  const [subj, setSubj] = useState(""); const [txt, setTxt] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState("");
  const known = useRef<Set<number> | null>(null); const audio = useRef<AudioContext | null>(null); const auto = useRef(false);

  useEffect(() => { try { if (localStorage.getItem("equipe_sound") === "off") setSound(false); } catch {} }, []);
  // Les navigateurs n'autorisent le son qu'après une action de l'utilisateur : on prépare l'audio au premier clic / touche.
  useEffect(() => {
    const unlock = () => { try { const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!audio.current && AC) audio.current = new AC(); audio.current?.resume(); } catch {} };
    window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  const load = useCallback(async () => {
    try {
      const j = await api({ action: "inbox" }); const list = (j.items || []) as InboxItem[];
      const fresh = known.current ? list.filter(m => !m.read_at && !known.current!.has(m.id)) : [];
      known.current = new Set(list.map(m => m.id)); setItems(list); setErr(""); onUnread?.(list.filter(m => !m.read_at).length);
      if (!auto.current) { auto.current = true; if (list.some(m => !m.read_at)) setExpanded(true); }
      if (fresh.length) { setExpanded(true); setFlash(true); setTimeout(() => setFlash(false), 2400); if (sound) chime(audio.current); }
    } catch (e) { setErr((e as Error).message); }
  }, [api, onUnread, sound]);
  useEffect(() => { load(); const it = setInterval(load, 45000); const vis = () => { if (document.visibilityState === "visible") load(); }; document.addEventListener("visibilitychange", vis); return () => { clearInterval(it); document.removeEventListener("visibilitychange", vis); }; }, [load]);

  const markRead = async (id: number | "all") => {
    setItems(l => { const n = (l || []).map(m => (id === "all" || m.id === id) && !m.read_at ? { ...m, read_at: new Date().toISOString() } : m); onUnread?.(n.filter(m => !m.read_at).length); return n; });
    try { await api({ action: "inbox_read", id }); } catch (e) { setErr((e as Error).message); }
  };
  const sendReply = async (id: number) => {
    if (!window.confirm("Envoyer cette réponse par mail (copie à Mansour) ?")) return;
    setSending(id); setErr("");
    try { await api({ action: "mail_reply", id, text: reply[id] }); setReply(r => ({ ...r, [id]: "" })); await load(); } catch (e) { setErr((e as Error).message); } finally { setSending(null); }
  };
  const openCompose = async () => {
    setCompose(c => !c); setDone("");
    if (!targets) try { const j = await api({ action: "mail_targets" }); setTargets({ partners: j.partners || [], clients: j.clients || [], address: j.address || null }); if (!(j.partners || []).length) setKind((j.clients || []).length ? "client" : "other"); } catch (e) { setErr((e as Error).message); }
  };
  const sendNew = async () => {
    if (!window.confirm("Envoyer ce mail (copie à Mansour) ?")) return;
    setBusy(true); setErr(""); setDone("");
    try { const j = await api({ action: "mail_new", ...(kind === "client" ? { reservation_id: rid } : { to }), subject: subj, text: txt }); setDone(String(j.message || "✅ Mail envoyé.")); setSubj(""); setTxt(""); setTo(""); setRid(0); await load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const toggle = (m: InboxItem) => { setOpenId(openId === m.id ? null : m.id); if (!m.read_at) markRead(m.id); };
  const setSnd = () => { const v = !sound; setSound(v); try { localStorage.setItem("equipe_sound", v ? "on" : "off"); } catch {} if (v) chime(audio.current); };

  if (!items) return null;
  const unread = items.filter(m => !m.read_at).length;
  const unreadItems = items.filter(m => !m.read_at || m.id === openId);
  const shown = all ? items : (unreadItems.length ? unreadItems : items).slice(0, 4);
  // Message de Mansour non lu : épinglé tout en haut, texte complet, jusqu'à ce que le membre appuie sur « J'ai lu ».
  const pinned = items.filter(m => m.source === "fondateur" && !m.read_at);
  const pin = pinned.length ? <div role="alert" style={{ margin: "10px 0" }}>{pinned.slice(0, 3).map(m => <div key={m.id} style={{ background: "linear-gradient(135deg,#fff7f1,#ffeadb)", border: `2px solid ${K.brand}`, borderRadius: 18, padding: "14px 16px", marginBottom: 8, boxShadow: "0 8px 22px rgba(232,89,42,.16)" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <span style={{ background: K.brand, color: "#fff", borderRadius: 999, padding: "3px 11px", fontWeight: 900, fontSize: 13, whiteSpace: "nowrap" }}>✉️ Message de Mansour</span>
      <span style={{ color: K.mute, fontSize: 13 }}>{when(m.created_at)}</span>
    </div>
    <div style={{ fontWeight: 900, fontSize: 19, marginTop: 8, color: K.ink }}>{m.title}</div>
    <div style={{ whiteSpace: "pre-wrap", fontSize: 16, lineHeight: 1.5, marginTop: 6, color: K.ink, ...(openId === m.id || m.body.length <= 380 ? {} : { maxHeight: 220, overflow: "hidden", WebkitMaskImage: "linear-gradient(#000 75%,transparent)", maskImage: "linear-gradient(#000 75%,transparent)" }) }}>{m.body}</div>
    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
      {m.body.length > 380 ? <button onClick={() => setOpenId(openId === m.id ? null : m.id)} style={{ border: `1px solid ${K.resaLine}`, background: "#fff", borderRadius: 12, padding: "10px 14px", cursor: "pointer", font: "inherit", fontWeight: 700, fontSize: 15, color: K.ink }}>{openId === m.id ? "Réduire" : "Lire tout le message"}</button> : null}
      {m.mine ? <button onClick={() => markRead(m.id)} style={{ border: 0, background: K.brand, color: "#fff", borderRadius: 12, padding: "11px 16px", cursor: "pointer", font: "inherit", fontWeight: 900, fontSize: 15 }}>✓ J&apos;ai lu</button>
      : <span style={{ color: K.mute, fontSize: 13 }}>Compte de test : vous voyez le message du membre, il reste « non lu » pour lui.</span>}
      {m.lead_id && onOpenLead ? <button onClick={() => onOpenLead(m.lead_id!)} style={{ border: `1px solid ${K.resaLine}`, background: "#fff", borderRadius: 12, padding: "10px 14px", cursor: "pointer", font: "inherit", fontWeight: 700, fontSize: 15, color: K.ink }}>📝 Ouvrir la fiche du client</button> : null}
    </div>
  </div>)}</div> : null;
  return <>{pin}<section id="messagerie" style={{ background: "#fff", border: `1px solid ${unread ? K.resaLine : K.line}`, borderRadius: 18, margin: "10px 0", boxShadow: flash ? "0 0 0 4px rgba(232,89,42,.25)" : "0 4px 14px rgba(120,80,40,.06)", transition: "box-shadow .3s", scrollMarginTop: 12 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px" }}>
      <button onClick={() => setExpanded(!expanded)} style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", color: K.ink, flex: "1 1 auto", textAlign: "left" }}>
        <span style={{ fontSize: 20, fontWeight: 900, whiteSpace: "nowrap" }}>📬 Messagerie</span>
        {unread ? <span style={{ background: K.brand, color: "#fff", borderRadius: 999, padding: "3px 12px", fontWeight: 900, fontSize: 15 }}>{unread} non lu{unread > 1 ? "s" : ""}</span> : <span style={{ color: K.mute, fontSize: 14 }}>tout est lu</span>}
        <span style={{ marginLeft: "auto", color: K.brand, fontWeight: 700, fontSize: 14 }}>{expanded ? "▾" : "▸"}<span className="eq-hide-sm">{expanded ? " Replier" : " Ouvrir"}</span></span>
      </button>
      <button onClick={setSnd} title={sound ? "Son activé : cliquer pour couper" : "Son coupé : cliquer pour activer"} style={{ border: `1px solid ${K.line}`, background: "#fff", borderRadius: 10, padding: "6px 10px", cursor: "pointer", font: "inherit", fontSize: 14 }}>{sound ? "🔔" : "🔕"}<span className="eq-hide-sm">{sound ? " Son activé" : " Son coupé"}</span></button>
    </div>
    {expanded ? <div style={{ borderTop: `1px solid ${K.line}` }}>
      {!items.length ? <p style={{ color: K.mute, padding: "10px 14px", margin: 0 }}>Aucun message pour l'instant. Les messages de Mansour, les alertes de Hana et les nouveaux clients arrivent ici.</p> : null}
      {shown.map(m => { const s = SRC[m.source] || SRC.systeme; const o = openId === m.id; return <div key={m.id} style={{ borderBottom: `1px solid ${K.line}`, background: o ? K.resa : m.read_at ? "#fff" : "#fffaf6" }}>
        <button onClick={() => toggle(m)} style={{ display: "flex", gap: 10, alignItems: "center", width: "100%", background: "none", border: 0, padding: "11px 14px", cursor: "pointer", font: "inherit", color: K.ink, textAlign: "left" }}>
          <span aria-hidden style={{ width: 10, height: 10, borderRadius: 99, background: m.read_at ? "transparent" : K.brand, flex: "0 0 10px" }} />
          <span style={{ background: s.bg, color: s.color, borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>{s.icon} {s.label}</span>
          <span style={{ flex: 1, minWidth: 0, fontWeight: m.read_at ? 500 : 900, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: o ? "normal" : "nowrap" }}>{m.title}</span>
          <span style={{ color: K.mute, fontSize: 13, whiteSpace: "nowrap" }}>{when(m.created_at)}</span>
        </button>
        {o ? <div style={{ padding: "0 14px 12px 34px" }}>
          <div style={{ whiteSpace: "pre-wrap", fontSize: 15, lineHeight: 1.5 }}>{m.body}</div>
          {m.lead_id && onOpenLead ? <button onClick={() => onOpenLead(m.lead_id!)} style={{ marginTop: 10, padding: "10px 16px", borderRadius: 12, border: 0, background: "linear-gradient(180deg,#f47a3b,#e8592a)", color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit" }}>📝 Ouvrir la fiche du client</button> : null}
          {m.mine && /^De : .*@/m.test(m.body) ? <div style={{ marginTop: 12 }}>
            <textarea value={reply[m.id] || ""} onChange={e => setReply(r => ({ ...r, [m.id]: e.target.value }))} placeholder="Votre réponse par mail (Mansour est en copie)…" rows={4} style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${K.line}`, font: "inherit", fontSize: 15 }} />
            <button disabled={sending === m.id || (reply[m.id] || "").trim().length < 5} onClick={() => sendReply(m.id)} style={{ marginTop: 6, padding: "10px 16px", borderRadius: 12, border: 0, background: K.ink, color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", opacity: sending === m.id || (reply[m.id] || "").trim().length < 5 ? 0.5 : 1 }}>{sending === m.id ? "Envoi…" : "↩️ Répondre par mail"}</button>
          </div> : null}
        </div> : null}
      </div>; })}
      <div style={{ display: "flex", gap: 8, padding: "10px 14px", flexWrap: "wrap" }}>
        {items.length > shown.length || all ? <button onClick={() => setAll(!all)} style={{ border: `1px solid ${K.line}`, background: "#fff", borderRadius: 10, padding: "6px 12px", cursor: "pointer", font: "inherit", fontSize: 14 }}>{all ? "Voir moins" : `Voir tous les messages (${items.length})`}</button> : null}
        {unread ? <button onClick={() => markRead("all")} style={{ border: `1px solid ${K.line}`, background: "#fff", borderRadius: 10, padding: "6px 12px", cursor: "pointer", font: "inherit", fontSize: 14 }}>✓ Tout marquer comme lu</button> : null}
        <button onClick={openCompose} style={{ border: 0, background: K.ink, color: "#fff", borderRadius: 10, padding: "6px 12px", cursor: "pointer", font: "inherit", fontSize: 14, fontWeight: 700 }}>✉️ Écrire un mail</button>
        {err ? <span style={{ color: "#b91c1c", fontSize: 14 }}>{err}</span> : null}
      </div>
      {compose ? <div style={{ borderTop: `1px solid ${K.line}`, padding: "12px 14px", background: "#fbf9f6" }}>
        <div style={{ fontWeight: 800, fontSize: 16 }}>✉️ Nouveau mail</div>
        <p style={{ color: K.mute, fontSize: 13, margin: "4px 0 8px" }}>Le mail part de NeoDrive, Mansour est en copie, et la réponse arrive ici dans votre messagerie{targets?.address ? ` (votre adresse : ${targets.address})` : ""}.</p>
        {!targets ? <p style={{ color: K.mute }}>Chargement…</p> : <>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {([["partner", "🤝 Un prestataire", targets.partners.length > 0], ["client", "👤 Le client d'une réservation", targets.clients.length > 0], ["other", "✍️ Une autre adresse", true]] as const).filter(x => x[2]).map(([k, l]) => <button key={k} onClick={() => { setKind(k); setTo(""); setRid(0); }} style={{ border: `1px solid ${kind === k ? K.ink : K.line}`, background: kind === k ? K.ink : "#fff", color: kind === k ? "#fff" : K.ink, borderRadius: 10, padding: "6px 10px", cursor: "pointer", font: "inherit", fontSize: 14 }}>{l}</button>)}
          </div>
          {kind === "partner" ? <select value={to} onChange={e => setTo(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${K.line}`, font: "inherit", fontSize: 15, background: "#fff" }}><option value="">Choisir le prestataire…</option>{targets.partners.map(p => <option key={p.key + p.label} value={p.key}>{p.label}</option>)}</select>
          : kind === "client" ? <select value={rid} onChange={e => setRid(Number(e.target.value))} style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${K.line}`, font: "inherit", fontSize: 15, background: "#fff" }}><option value={0}>Choisir la réservation…</option>{targets.clients.map(c => <option key={c.id} value={c.id}>n° {c.id} · {c.label}</option>)}</select>
          : <input value={to} onChange={e => setTo(e.target.value)} type="email" placeholder="adresse@exemple.fr" style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${K.line}`, font: "inherit", fontSize: 15 }} />}
          {kind === "partner" && to && targets.partners.find(p => p.key === to)?.phone ? <div style={{ fontSize: 14, marginTop: 6 }}>Pas de réponse au mail ? Appelez : <a href={`tel:${String(targets.partners.find(p => p.key === to)!.phone).split(/[·(]/)[0].replace(/[^\d+]/g, "")}`} style={{ fontWeight: 800, color: "#15803d" }}>📞 {String(targets.partners.find(p => p.key === to)!.phone).split(/[·(]/)[0].trim()}</a></div> : null}
          <input value={subj} onChange={e => setSubj(e.target.value)} placeholder="Objet du mail" style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${K.line}`, font: "inherit", fontSize: 15, marginTop: 8, fontWeight: 700 }} />
          <textarea value={txt} onChange={e => setTxt(e.target.value)} rows={7} placeholder="Votre message. « MERCI DE RÉPONDRE À TOUS » et la signature NeoDrive sont ajoutés automatiquement." style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${K.line}`, font: "inherit", fontSize: 15, marginTop: 8 }} />
          <button disabled={busy || subj.trim().length < 4 || txt.trim().length < 10 || (kind === "client" ? !rid : !/^\S+@\S+\.\S+$/.test(to.trim()))} onClick={sendNew} style={{ marginTop: 8, padding: "11px 18px", borderRadius: 12, border: 0, background: "#15803d", color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", fontSize: 15, opacity: busy || subj.trim().length < 4 || txt.trim().length < 10 || (kind === "client" ? !rid : !/^\S+@\S+\.\S+$/.test(to.trim())) ? 0.5 : 1 }}>{busy ? "Envoi…" : "📨 Envoyer (copie à Mansour)"}</button>
          {done ? <p style={{ color: "#15803d", fontWeight: 700, margin: "8px 0 0" }}>{done}</p> : null}
        </>}
      </div> : null}
    </div> : null}
  </section></>;
}
