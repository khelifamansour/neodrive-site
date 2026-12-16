"use client";
/**
 * « 💬 Conversation WhatsApp (numéro NeoDrive) » dans la fiche client : tout le fil (client, agent IA, équipe, envois automatiques),
 * le plus récent en bas, rafraîchi toutes les 20 s. Le message part du numéro officiel de NeoDrive (celui de l'agent IA) :
 * le membre n'a pas besoin de WhatsApp. Texte libre dans les 24 h qui suivent le dernier message du client, sinon seulement
 * le message d'ouverture validé par WhatsApp. Règles et envoi : lib/crm-wa-chat.ts (app/api/equipe, actions wa_chat*).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { waChatProblem, WA_CHAT_MAX } from "../../lib/crm-wa-rules";

type Api = (b: object) => Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Item = { at: string; channel: string; from: "client" | "hana" | "neodrive" | "equipe" | "info"; who: string; body: string; status?: string };
type St = { block: string; open: boolean; until: string | null; last_in: string | null; tpl: { name: string; label: string; text: string; ok: boolean; why: string } | null; hana: { paused: boolean; since: string | null; until: string | null; by: string; reason: string }; simulated: boolean; dry_run: boolean; max: number; pro: boolean; items: Item[] };

const K = { line: "#ece6dd", ink: "#16202e", mute: "#6f6a64", brand: "#e8592a", soft: "#fff1e8", ok: "#15803d", okBg: "#effaf2", bad: "#b91c1c", badBg: "#fdecec", wa: "#128c4a", waBg: "#e7f7ee", warnBg: "#fff8e1", warnLine: "#f3d27a" };
const BUBBLE: Record<Item["from"], string> = { client: "#ffffff", hana: "#e7f0ff", neodrive: "#fff4e5", equipe: "#d9fdd3", info: "transparent" };
const WHO: Record<Item["from"], string> = { client: "👤 Client", hana: "🤖 Agent IA", neodrive: "📣 NeoDrive (automatique)", equipe: "🧑 Équipe", info: "" };
const hm = (s: string | null) => s ? new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
const when = (s: string) => { const x = new Date(s); const n = new Date(); const y = new Date(n.getTime() - 86400e3); const t = hm(s); return x.toDateString() === n.toDateString() ? t : x.toDateString() === y.toDateString() ? `hier ${t}` : `${x.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })} ${t}`; };
const ago = (s: string | null) => { if (!s) return ""; const m = Math.max(1, Math.round((Date.now() - new Date(s).getTime()) / 60e3)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} j`; };
const dayLong = (s: string | null) => s ? new Date(s).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" }) : "";

export default function WaChat({ api, leadId, onLine, say, focusKey }: { api: Api; leadId: number; onLine: (line: string) => void; say: (t: string, bad?: boolean) => void; focusKey?: number }) {
  const [st, setSt] = useState<St | null>(null); const [err, setErr] = useState("");
  const [text, setText] = useState(""); const [busy, setBusy] = useState(""); const [sendErr, setSendErr] = useState(""); const [confirmTpl, setConfirmTpl] = useState(false);
  const scroller = useRef<HTMLDivElement | null>(null); const ta = useRef<HTMLTextAreaElement | null>(null); const atBottom = useRef(true); const count = useRef(0);

  const load = useCallback(async () => {
    try { const j = await api({ action: "wa_chat", id: leadId }); setSt(j as St); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  }, [api, leadId]);
  // Nouvelle fiche : on repart de zéro ; puis toutes les 20 s tant que la fiche est ouverte et l'onglet visible.
  useEffect(() => { setSt(null); setText(""); setSendErr(""); setConfirmTpl(false); count.current = 0; atBottom.current = true; load(); const it = setInterval(() => { if (document.visibilityState === "visible") load(); }, 20000); return () => clearInterval(it); }, [load]);
  // Défilement automatique vers le bas : à l'ouverture et à chaque nouveau message (sauf si le membre est remonté lire plus haut).
  useEffect(() => { const el = scroller.current; if (!el || !st) return; if (st.items.length !== count.current && (atBottom.current || count.current === 0)) el.scrollTop = el.scrollHeight; count.current = st.items.length; }, [st]);
  useEffect(() => { if (focusKey) setTimeout(() => ta.current?.focus({ preventScroll: true }), 400); }, [focusKey]);

  const problem = text.trim() ? waChatProblem(text, st?.pro) : null;
  const send = async (kind: "text" | "template") => {
    if (kind === "text" && (problem || text.trim().length < 2)) { setSendErr(problem || "Écrivez votre message."); return; }
    setBusy(kind); setSendErr("");
    try {
      const j = await api({ action: "wa_chat_send", id: leadId, kind, ...(kind === "text" ? { text } : {}) });
      if (j.simulated) say("🧪 Compte de test : aperçu seulement, rien n'est envoyé au client.");
      else { say(kind === "text" ? "✅ Message envoyé sur WhatsApp (numéro NeoDrive)." : "✅ Message d'ouverture envoyé. Dès que le client répond, vous pourrez écrire librement."); if (j.line) onLine(String(j.line)); }
      if (kind === "text") setText(""); setConfirmTpl(false); atBottom.current = true; await load();
    } catch (e) { setSendErr((e as Error).message); } finally { setBusy(""); }
  };
  const resume = async () => {
    setBusy("resume");
    try { const j = await api({ action: "wa_chat_resume", id: leadId }); if (j.simulated) say("🧪 Compte de test : rien n'est changé."); else { say("🤖 L'agent IA reprend la conversation avec ce client."); if (j.line) onLine(String(j.line)); } await load(); }
    catch (e) { say(`⚠️ ${(e as Error).message}`, true); } finally { setBusy(""); }
  };
  const draft = async () => { setBusy("draft"); try { const j = await api({ action: "draft", id: leadId }); setText(String(j.text || "").slice(0, WA_CHAT_MAX)); } catch (e) { setSendErr((e as Error).message); } finally { setBusy(""); } };

  const items = st?.items || [];
  return <div id="wa-chat" style={{ background: "#fff", border: `2px solid ${K.wa}`, borderRadius: 16, margin: "10px 0", overflow: "hidden", scrollMarginTop: 150 }}>
    <div style={{ background: K.waBg, padding: "10px 12px", borderBottom: `1px solid ${K.line}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b style={{ fontSize: 17, flex: "1 1 auto" }}>💬 Conversation WhatsApp <span style={{ fontWeight: 600, color: K.wa }}>(numéro NeoDrive)</span></b>
        <button onClick={load} title="Actualiser" style={{ border: `1px solid ${K.line}`, background: "#fff", borderRadius: 10, padding: "5px 9px", cursor: "pointer", font: "inherit", fontSize: 13 }}>↻</button>
      </div>
      <div style={{ fontSize: 13, color: K.mute, marginTop: 2 }}>Le client reçoit vos messages du numéro officiel de NeoDrive : vous n&apos;avez pas besoin de WhatsApp. Mis à jour toutes les 20 s.</div>
      {st ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8, fontSize: 13, fontWeight: 700 }}>
        {st.block ? null : st.open ? <span style={{ background: "#fff", border: `1px solid ${K.wa}`, color: K.wa, borderRadius: 999, padding: "3px 10px" }}>🟢 A écrit il y a {ago(st.last_in)} · écriture libre jusqu&apos;à {dayLong(st.until)}</span>
          : <span style={{ background: "#fff", border: `1px solid ${K.warnLine}`, color: "#8a5a00", borderRadius: 999, padding: "3px 10px" }}>🔒 {st.last_in ? `Dernier message du client il y a ${ago(st.last_in)}` : "Le client n'a jamais écrit sur WhatsApp"}</span>}
        {st.hana.paused ? <span style={{ background: "#fff", border: `1px solid ${K.line}`, borderRadius: 999, padding: "3px 10px" }}>⏸️ Agent IA en pause{st.hana.by ? ` (${st.hana.by} a la main)` : ""} jusqu&apos;à {dayLong(st.hana.until)}</span>
          : <span style={{ background: "#fff", border: "1px solid #bcd0f7", color: "#1d4ed8", borderRadius: 999, padding: "3px 10px" }}>🤖 L&apos;agent IA répond au client</span>}
      </div> : null}
    </div>

    <div ref={scroller} onScroll={e => { const el = e.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }} style={{ maxHeight: 420, minHeight: 120, overflowY: "auto", padding: "8px 10px", background: "#efeae2" }}>
      {!st && !err ? <p style={{ color: K.mute, textAlign: "center" }}>Chargement…</p> : null}
      {err ? <p style={{ color: K.bad, fontWeight: 700 }}>⚠️ {err}</p> : null}
      {st && !items.length ? <p style={{ color: K.mute, textAlign: "center", background: "#fff", borderRadius: 10, padding: 10 }}>Aucun message WhatsApp avec ce client pour l&apos;instant.</p> : null}
      {items.map((m, i) => m.from === "info" ? <div key={i} style={{ textAlign: "center", margin: "6px 0" }}><span style={{ display: "inline-block", background: "#fff8", borderRadius: 8, padding: "2px 8px", fontSize: 12, color: K.mute }}>{m.body} · {when(m.at)}</span></div>
        : <div key={i} style={{ display: "flex", justifyContent: m.from === "client" ? "flex-start" : "flex-end", margin: "5px 0" }}>
          <div style={{ maxWidth: "84%", background: BUBBLE[m.from], borderRadius: m.from === "client" ? "4px 12px 12px 12px" : "12px 4px 12px 12px", padding: "6px 10px 4px", boxShadow: "0 1px 1px rgba(0,0,0,.08)", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 15, userSelect: "text", WebkitUserSelect: "text" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: m.from === "hana" ? "#1d4ed8" : m.from === "equipe" ? K.wa : m.from === "client" ? K.ink : "#b4461b", marginBottom: 2 }}>{m.from === "equipe" ? `🧑 ${m.who}` : m.from === "hana" && /relance/i.test(m.who) ? "🤖 Agent IA (relance automatique)" : WHO[m.from]}</div>
            {m.body}
            <div style={{ fontSize: 11, color: K.mute, textAlign: "right", marginTop: 2 }}>{when(m.at)}{m.status ? <span style={{ color: K.bad }}> · {m.status}</span> : null}</div>
          </div>
        </div>)}
    </div>

    <div style={{ padding: "10px 12px", borderTop: `1px solid ${K.line}` }}>
      {st?.simulated ? <div style={{ fontSize: 13, color: K.mute, marginBottom: 6 }}>🧪 Compte de test : aperçu seulement, rien n&apos;est envoyé au client.</div> : null}
      {!st ? null : st.block ? <div style={{ background: K.badBg, color: K.bad, borderRadius: 12, padding: "10px 12px", fontWeight: 700 }}>🚫 {st.block}</div>
      : st.open ? <>
        <textarea ref={ta} value={text} maxLength={WA_CHAT_MAX + 50} onChange={e => { setText(e.target.value); setSendErr(""); }} onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send("text"); } }} rows={3} placeholder="Votre message au client (vouvoiement, poli, précis)…" style={{ width: "100%", boxSizing: "border-box", padding: 11, borderRadius: 12, border: `1px solid ${problem ? K.bad : K.line}`, font: "inherit", fontSize: 16, color: K.ink, userSelect: "text", WebkitUserSelect: "text" }} onCopy={e => e.stopPropagation()} />
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, color: text.length > WA_CHAT_MAX ? K.bad : K.mute }}><span>Ctrl + Entrée pour envoyer</span><span>{text.length} / {WA_CHAT_MAX}</span></div>
        {problem ? <div role="alert" style={{ background: K.badBg, color: K.bad, borderRadius: 12, padding: "8px 10px", marginTop: 6, fontWeight: 700, fontSize: 14 }}>✋ {problem}</div> : null}
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <button onClick={() => send("text")} disabled={!!busy || !!problem || text.trim().length < 2} style={{ padding: "11px 18px", borderRadius: 12, border: 0, background: K.wa, color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", fontSize: 16, opacity: busy || problem || text.trim().length < 2 ? 0.55 : 1 }}>{busy === "text" ? "Envoi…" : "➤ Envoyer"}</button>
          <button onClick={draft} disabled={!!busy} style={{ padding: "10px 14px", borderRadius: 12, border: `1px solid ${K.line}`, background: "#fff", color: K.ink, fontWeight: 700, cursor: "pointer", font: "inherit" }}>{busy === "draft" ? "…" : "✨ Proposer une réponse"}</button>
        </div>
      </> : <>
        <div style={{ background: K.warnBg, border: `1px solid ${K.warnLine}`, borderRadius: 12, padding: "10px 12px", fontSize: 15, fontWeight: 700, color: "#6b4600" }}>🔒 Le client n&apos;a pas écrit depuis 24 h : vous pouvez seulement lui envoyer le message d&apos;ouverture. Dès qu&apos;il répond, vous pourrez écrire librement.</div>
        {st.tpl?.text ? <div style={{ marginTop: 8, background: "#fff", border: `1px dashed ${K.wa}`, borderRadius: 12, padding: "8px 10px", fontSize: 14, whiteSpace: "pre-wrap" }}><div style={{ fontSize: 12, fontWeight: 800, color: K.wa, marginBottom: 4 }}>📨 {st.tpl.label} · texte validé par WhatsApp, non modifiable</div>{st.tpl.text}</div> : null}
        {st.tpl && !st.tpl.ok && st.tpl.why ? <div style={{ marginTop: 8, color: K.bad, fontWeight: 700, fontSize: 14 }}>🚫 {st.tpl.why}</div> : null}
        {st.tpl?.ok ? (confirmTpl
          ? <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}><span style={{ fontSize: 14, fontWeight: 700 }}>Envoyer ce message au client ?</span><button onClick={() => send("template")} disabled={!!busy} style={{ padding: "10px 16px", borderRadius: 12, border: 0, background: K.wa, color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit" }}>{busy === "template" ? "Envoi…" : "✅ Oui, envoyer"}</button><button onClick={() => setConfirmTpl(false)} style={{ padding: "10px 14px", borderRadius: 12, border: `1px solid ${K.line}`, background: "#fff", cursor: "pointer", font: "inherit" }}>Annuler</button></div>
          : <button onClick={() => setConfirmTpl(true)} style={{ marginTop: 8, padding: "11px 18px", borderRadius: 12, border: 0, background: K.wa, color: "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", fontSize: 16 }}>📨 Envoyer le message d&apos;ouverture</button>) : null}
      </>}
      {sendErr ? <div role="alert" style={{ background: K.badBg, color: K.bad, borderRadius: 12, padding: "8px 10px", marginTop: 8, fontWeight: 700 }}>⚠️ {sendErr}</div> : null}
      {st && st.hana.paused && !st.block ? <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 10, paddingTop: 8, borderTop: `1px dashed ${K.line}` }}>
        <span style={{ fontSize: 13, color: K.mute, flex: "1 1 200px" }}>Quand vous écrivez, l&apos;agent IA se tait pour ce client (24 h après votre dernier message), pour ne pas parler en même temps que vous.</span>
        <button onClick={resume} disabled={!!busy} style={{ padding: "9px 12px", borderRadius: 12, border: "1px solid #bcd0f7", background: "#eef4ff", color: "#1e3a8a", fontWeight: 800, cursor: "pointer", font: "inherit", fontSize: 14 }}>{busy === "resume" ? "…" : "🤖 Rendre la main à l'agent IA"}</button>
      </div> : null}
    </div>
  </div>;
}
