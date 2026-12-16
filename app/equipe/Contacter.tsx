"use client";
/**
 * « ✉️ Contacter » : fenêtre en 3 étapes (canal → message → vérifier et envoyer), la même pour tous les membres.
 * Téléphone : feuille du bas pleine largeur ; ordinateur : fenêtre centrée. Textes = modèles validés (lib/crm-templates.ts),
 * jamais modifiables ici ; l'aperçu est exactement ce que reçoit le client. Envoi et garde-fous : app/api/equipe (contact_send).
 */
import { useEffect, useMemo, useState } from "react";
import { CHANNEL_EMOJI, CHANNEL_LABEL, renderTemplate, smsLength, templatesFor, contactTemplate, type ContactChannel } from "../../lib/crm-templates";

type Api = (b: object) => Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
type ChState = { ok: boolean; why: string };
type State = { client: string; conseiller: string; tel: string; next_rdv: string | null; channels: Record<ContactChannel, ChState>; email_hint: string; sent: { at: string; channel: ContactChannel; label: string; who: string }[]; dry_run?: boolean; simulated?: boolean };

const K = { bg: "#fbf7f1", line: "#ece6dd", ink: "#16202e", mute: "#6f6a64", brand: "#e8592a", soft: "#fff1e8", resa: "#fff7f3", resaLine: "#f8c8b0", ok: "#15803d", okBg: "#effaf2", bad: "#b91c1c", badBg: "#fdecec", wa: "#128c4a" };
const pad = (n: number) => String(n).padStart(2, "0");
const local = (iso: string | null) => { if (!iso) return { d: "", t: "" }; const x = new Date(iso); return { d: `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`, t: `${pad(x.getHours())}:${pad(x.getMinutes())}` }; };
const CH_COLOR: Record<ContactChannel, string> = { mail: "#1d4ed8", sms: K.brand, whatsapp: K.wa };
const CH_HINT: Record<ContactChannel, string> = { mail: "Envoyé par NeoDrive", sms: "Envoyé par NeoDrive", whatsapp: "S'ouvre sur votre WhatsApp" };

export default function Contacter({ api, lead, onClose, onSent }: { api: Api; lead: { id: number; nom: string }; onClose: () => void; onSent: (line: string) => void }) {
  const [st, setSt] = useState<State | null>(null); const [loadErr, setLoadErr] = useState("");
  const [ch, setCh] = useState<ContactChannel | null>(null); const [tid, setTid] = useState<string | null>(null);
  const [date, setDate] = useState(""); const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState<{ ok: boolean; text: string; url?: string | null } | null>(null);
  useEffect(() => { api({ action: "contact_templates", id: lead.id }).then(j => { setSt(j as State); const l = local(j.next_rdv); setDate(l.d); setTime(l.t); }).catch(e => setLoadErr((e as Error).message)); }, [api, lead.id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  const t = tid ? contactTemplate(tid) : null;
  const whenIso = date && time && !isNaN(new Date(`${date}T${time}`).getTime()) ? new Date(`${date}T${time}`).toISOString() : null;
  const r = useMemo(() => st && t && ch ? renderTemplate(t, ch, { client: st.client, conseiller: st.conseiller, tel: st.tel, when: whenIso }) : null, [st, t, ch, whenIso]);
  const step = done ? 4 : !ch ? 1 : !t ? 2 : 3;
  const past = !!whenIso && new Date(whenIso).getTime() < Date.now() - 5 * 60e3;
  const who = st?.client || lead.nom;

  const send = async () => {
    if (!ch || !t) return;
    if (t.needsDate && (!whenIso || past)) return;
    // WhatsApp : l'onglet s'ouvre tout de suite (sinon le téléphone le bloque), puis reçoit le lien wa.me.
    const w = ch === "whatsapp" ? window.open("about:blank", "_blank") : null;
    setBusy(true);
    try {
      const j = await api({ action: "contact_send", id: lead.id, channel: ch, template: t.id, ...(t.needsDate ? { at: whenIso } : {}) });
      if (j.simulated) { if (w) w.close(); setDone({ ok: true, url: null, text: "Compte de test : aperçu seulement. Rien n'est envoyé au client ni noté dans sa fiche." }); return; }
      if (ch === "whatsapp" && j.url) { if (w) w.location.href = j.url; }
      onSent(j.line || "");
      setDone({ ok: true, url: ch === "whatsapp" ? j.url : null, text: ch === "whatsapp" ? `WhatsApp est ouvert avec le message pour ${who}. Appuyez sur « Envoyer » dans WhatsApp.` : `${ch === "mail" ? "Mail envoyé" : "SMS envoyé"} à ${who}${j.dry_run ? " (test : rien n'est vraiment parti)" : ""}.` });
    } catch (e) { if (w) w.close(); setDone({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  };

  return <div className="ct-bg" onClick={onClose} onCopy={e => e.stopPropagation()}>
    <style>{CT_CSS}</style>
    <div className="ct-sheet" role="dialog" aria-modal="true" aria-label={`Contacter ${lead.nom}`} onClick={e => e.stopPropagation()}>
      <div className="ct-grab" aria-hidden />
      <div className="ct-head">
        <div style={{ minWidth: 0 }}><div className="ct-title">✉️ Contacter <span>{lead.nom}</span></div>
          <div className="ct-steps">{["Canal", "Message", "Vérifier"].map((s, i) => <span key={s} className={step > i + 1 ? "done" : step === i + 1 ? "on" : ""}><b>{step > i + 1 ? "✓" : i + 1}</b>{s}</span>)}</div></div>
        <button onClick={onClose} aria-label="Fermer" className="ct-x">✕</button>
      </div>

      {loadErr ? <div className="ct-err">⚠️ {loadErr}</div> : !st ? <div className="ct-load">Chargement…</div>

      : done ? <div className="ct-done">
        <div className={`ct-big ${done.ok ? "ok" : "bad"}`}>{done.ok ? (ch === "whatsapp" ? "💬" : "✅") : "⚠️"}</div>
        <div style={{ fontWeight: 900, fontSize: 21, textAlign: "center" }}>{done.ok ? (st?.simulated ? "Test : rien n'est parti" : ch === "whatsapp" ? "Presque fini !" : "C'est envoyé !") : "Pas envoyé"}</div>
        <p style={{ textAlign: "center", fontSize: 16, margin: "8px 0 0", color: done.ok ? K.ink : K.bad, fontWeight: done.ok ? 500 : 700 }}>{done.text}</p>
        {done.ok && !st?.simulated ? <p style={{ textAlign: "center", fontSize: 14, color: K.mute, margin: "6px 0 0" }}>📝 Noté dans l&apos;historique du client.</p> : null}
        {done.ok && done.url ? <a href={done.url} target="_blank" rel="noreferrer" className="ct-send" style={{ background: K.wa, textDecoration: "none", marginTop: 14 }}>💬 Rouvrir WhatsApp</a> : null}
        <div className="ct-row2">
          <button onClick={() => { setDone(null); if (done.ok) { setCh(null); setTid(null); } }} className="ct-ghost">{done.ok ? "✉️ Envoyer autre chose" : "← Revenir au message"}</button>
          <button onClick={onClose} className="ct-ghost" style={{ fontWeight: 900 }}>Fermer</button>
        </div>
      </div>

      : step === 1 ? <>
        <div className="ct-q">Comment voulez-vous le contacter ?</div>
        <div className="ct-ch">{(["mail", "sms", "whatsapp"] as ContactChannel[]).map(c => { const s = st.channels[c]; return <button key={c} disabled={!s.ok} onClick={() => setCh(c)} style={{ "--c": CH_COLOR[c] } as React.CSSProperties}>
          <span className="e">{CHANNEL_EMOJI[c]}</span><b>{CHANNEL_LABEL[c]}</b><small>{s.ok ? (c === "mail" && st.email_hint ? st.email_hint : CH_HINT[c]) : s.why}</small>
        </button>; })}</div>
        {st.sent.length ? <div className="ct-sent"><b>Déjà envoyé ces 7 derniers jours</b>{st.sent.slice(0, 4).map((x, i) => <div key={i}>{CHANNEL_EMOJI[x.channel]} « {x.label} » · {x.who} · {new Date(x.at).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>)}</div> : null}
      </>

      : step === 2 ? <>
        <button onClick={() => setCh(null)} className="ct-back">← {CHANNEL_EMOJI[ch!]} {CHANNEL_LABEL[ch!]} · changer</button>
        <div className="ct-q">Quel message ?</div>
        <div className="ct-tpl">{templatesFor(ch!).map(x => <button key={x.id} onClick={() => setTid(x.id)}><span className="e">{x.emoji}</span><span><b>{x.label}</b><small>{x.description}</small></span><span className="go">›</span></button>)}</div>
      </>

      : <>
        <button onClick={() => setTid(null)} className="ct-back">← {CHANNEL_EMOJI[ch!]} {CHANNEL_LABEL[ch!]} · {t!.emoji} {t!.label} · changer</button>
        {t!.needsDate ? <div className="ct-when">
          <div className="ct-q" style={{ margin: "0 0 6px" }}>📅 Quand le rappelez-vous ?{st.next_rdv ? <small> (rempli avec son prochain rendez-vous)</small> : null}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 8 }}>
            <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
            <label>Heure<input type="time" step={300} value={time} onChange={e => setTime(e.target.value)} /></label>
          </div>
          {past ? <div style={{ color: K.bad, fontWeight: 700, marginTop: 6 }}>Cette heure est déjà passée.</div> : !whenIso ? <div style={{ color: K.mute, marginTop: 6, fontSize: 14 }}>Choisissez la date et l&apos;heure : elles s&apos;affichent dans le message.</div> : null}
        </div> : null}
        <div className="ct-q">Le client recevra exactement ceci :</div>
        {!r ? <div className="ct-prev-empty">Indiquez la date et l&apos;heure pour voir le message.</div>
        : ch === "mail" ? <div className="ct-mail">
          <div className="ct-mhead"><div><span>À</span>{st.email_hint || "client"}</div><div><span>Objet</span><b>{r.subject}</b></div></div>
          <iframe title="Aperçu du mail" srcDoc={r.html} sandbox="" />
        </div>
        : <div className={`ct-phone ${ch}`}><div className="ct-bubble">{r.text}</div><div className="ct-meta">{ch === "sms" ? `${smsLength(r.text)} caractères · ${r.parts} SMS` : "Message prêt dans WhatsApp, vous appuyez sur « Envoyer »"}</div></div>}
        <div className="ct-lock">🔒 Texte validé par NeoDrive : il ne se modifie pas.</div>
        <button onClick={send} disabled={busy || !r || past} className="ct-send" style={{ background: CH_COLOR[ch!], opacity: busy || !r || past ? 0.55 : 1 }}>{busy ? "Envoi…" : ch === "mail" ? "📤 Envoyer le mail" : ch === "sms" ? "📤 Envoyer le SMS" : "💬 Ouvrir WhatsApp"}</button>
      </>}
    </div>
  </div>;
}

const CT_CSS = `
.ct-bg{position:fixed;inset:0;z-index:75;background:rgba(30,20,10,.42);display:flex;align-items:center;justify-content:center;padding:16px}
.ct-sheet{background:${K.bg};color:${K.ink};width:min(580px,100%);max-height:92vh;overflow-y:auto;overscroll-behavior:contain;border-radius:22px;padding:14px 18px 20px;box-shadow:0 24px 60px rgba(0,0,0,.3);box-sizing:border-box;font-size:16px}
.ct-grab{display:none}
.ct-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;position:sticky;top:-14px;background:${K.bg};padding:6px 0 10px;z-index:2}
.ct-title{font-weight:900;font-size:21px;line-height:1.2}
.ct-title span{color:${K.brand}}
.ct-x{border:1px solid ${K.line};background:#fff;border-radius:12px;width:44px;height:44px;font:inherit;font-size:18px;cursor:pointer;flex:0 0 auto;color:${K.ink}}
.ct-steps{display:flex;gap:12px;margin-top:8px;flex-wrap:wrap}
.ct-steps span{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:800;color:#b3aca4}
.ct-steps b{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#ebe6df;color:#8a837b;font-size:12px}
.ct-steps span.on{color:${K.ink}}.ct-steps span.on b{background:${K.brand};color:#fff}
.ct-steps span.done{color:${K.ok}}.ct-steps span.done b{background:${K.ok};color:#fff}
.ct-q{font-weight:900;font-size:17px;margin:14px 0 8px}
.ct-q small{font-weight:600;font-size:13px;color:${K.mute}}
.ct-ch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.ct-ch button{border:2px solid ${K.line};background:#fff;border-radius:18px;padding:16px 10px 14px;min-height:128px;font:inherit;color:${K.ink};cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;box-shadow:0 4px 12px rgba(60,30,10,.06);transition:transform .1s,border-color .15s}
.ct-ch button:not(:disabled):hover{border-color:var(--c);transform:translateY(-1px)}
.ct-ch button:not(:disabled):active{transform:scale(.98)}
.ct-ch .e{font-size:34px;line-height:1}
.ct-ch b{font-size:19px;font-weight:900;color:var(--c)}
.ct-ch small{font-size:12.5px;color:${K.mute};line-height:1.25;word-break:break-word}
.ct-ch button:disabled{background:#f4f1ed;border-style:dashed;cursor:not-allowed}
.ct-ch button:disabled .e{filter:grayscale(1);opacity:.45}
.ct-ch button:disabled b{color:#a8a19a}
.ct-ch button:disabled small{color:${K.bad};font-weight:700}
.ct-sent{margin-top:14px;background:#fff;border:1px solid ${K.line};border-radius:14px;padding:10px 12px;font-size:14px;display:flex;flex-direction:column;gap:3px}
.ct-sent b{font-size:13px;color:${K.mute}}
.ct-back{border:0;background:${K.soft};color:#9a3412;font:inherit;font-weight:800;font-size:14px;border-radius:999px;padding:8px 14px;cursor:pointer;margin-top:4px;text-align:left}
.ct-tpl{display:flex;flex-direction:column;gap:8px}
.ct-tpl button{display:flex;align-items:center;gap:12px;border:2px solid ${K.line};background:#fff;border-radius:16px;padding:14px;min-height:68px;font:inherit;color:${K.ink};cursor:pointer;text-align:left;box-shadow:0 3px 10px rgba(60,30,10,.05)}
.ct-tpl button:hover{border-color:${K.brand};background:${K.resa}}
.ct-tpl .e{font-size:28px;flex:0 0 auto}
.ct-tpl b{display:block;font-size:17px;font-weight:900}
.ct-tpl small{display:block;font-size:14px;color:${K.mute};margin-top:2px}
.ct-tpl .go{margin-left:auto;color:${K.brand};font-size:26px;font-weight:900}
.ct-when{background:#fff;border:2px solid ${K.resaLine};border-radius:16px;padding:12px;margin-top:12px}
.ct-when label{display:block;font-size:13px;font-weight:800;color:${K.mute}}
.ct-when input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:11px;border-radius:12px;border:1px solid ${K.line};font:inherit;font-size:17px;background:#fff;color:${K.ink}}
.ct-mail{background:#fff;border:1px solid ${K.line};border-radius:16px;overflow:hidden}
.ct-mhead{padding:10px 12px;border-bottom:1px solid ${K.line};font-size:14px;display:flex;flex-direction:column;gap:3px}
.ct-mhead span{display:inline-block;width:46px;color:${K.mute};font-weight:700}
.ct-mail iframe{display:block;width:100%;height:430px;border:0;background:#f1f5f9}
.ct-phone{background:#e9e4dc;border-radius:18px;padding:14px 12px 10px}
.ct-phone.whatsapp{background:#e5ddd5}
.ct-bubble{background:#fff;border-radius:16px 16px 16px 4px;padding:11px 13px;white-space:pre-wrap;word-break:break-word;font-size:16px;line-height:1.4;max-width:92%;box-shadow:0 1px 2px rgba(0,0,0,.12)}
.ct-phone.whatsapp .ct-bubble{background:#dcf8c6;border-radius:16px 16px 4px 16px;margin-left:auto}
.ct-meta{font-size:12.5px;color:${K.mute};margin-top:8px;text-align:right}
.ct-lock{font-size:13px;color:${K.mute};margin:10px 0 0;text-align:center}
.ct-send{display:block;width:100%;box-sizing:border-box;border:0;color:#fff;font:inherit;font-weight:900;font-size:19px;padding:17px;border-radius:16px;cursor:pointer;margin-top:12px;text-align:center;box-shadow:0 8px 20px rgba(0,0,0,.15)}
.ct-done{padding:8px 0 4px}
.ct-big{width:84px;height:84px;border-radius:50%;margin:8px auto 10px;display:flex;align-items:center;justify-content:center;font-size:44px}
.ct-big.ok{background:${K.okBg};border:3px solid #a7dcb9}.ct-big.bad{background:${K.badBg};border:3px solid #f5c2c2}
.ct-row2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}
.ct-ghost{border:1px solid ${K.line};background:#fff;border-radius:14px;padding:13px 10px;font:inherit;font-weight:700;font-size:15px;cursor:pointer;color:${K.ink};min-height:50px}
.ct-err{background:${K.badBg};color:${K.bad};border-radius:12px;padding:12px;font-weight:700;margin-top:10px}
.ct-load{color:${K.mute};padding:30px 0;text-align:center}
.ct-prev-empty{background:#fff;border:1px dashed ${K.line};border-radius:14px;padding:16px;color:${K.mute};text-align:center}
@media (max-width:760px){
 .ct-bg{align-items:flex-end;padding:0}
 .ct-sheet{width:100%;max-height:94vh;border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom))}
 .ct-grab{display:block;width:44px;height:5px;border-radius:99px;background:#d6cfc6;margin:2px auto 6px}
 .ct-head{top:-8px}
 .ct-title{font-size:19px}
 .ct-ch{grid-template-columns:1fr;gap:8px}
 .ct-ch button{flex-direction:row;min-height:74px;padding:12px 14px;text-align:left;gap:12px}
 .ct-ch button>b{min-width:96px}
 .ct-mail iframe{height:380px}
}
`;
