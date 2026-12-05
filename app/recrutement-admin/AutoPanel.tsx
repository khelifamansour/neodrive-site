"use client";
/* eslint-disable react/no-unescaped-entities */
import { useEffect, useState } from "react";
import s from "../planificateur/planif.module.css";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type Call = (url: string, method: string, body: object) => Promise<Row>;
const LABEL: Record<string, string> = { invite: "Invitation (dès que le CV est noté)", reminder1: "Relance 1 (24 h après, si formulaire non rempli)", reminder2: "Relance 2 (72 h après, la dernière)", top: "Top candidat (formulaire rempli, note ≥ seuil)", reject: "Refus poli (24 h après la décision, une seule fois)" };

/** Recrutement automatique : interrupteur général, seuils, ancien stock, aperçu, journal, test de l'agent recruteur. */
export default function AutoPanel({ call, logs, onChange }: { call: Call; logs: Row[]; onChange: () => void }) {
  const [d, setD] = useState<Row | null>(null); const [msg, setMsg] = useState(""); const [prev, setPrev] = useState<Row | null>(null); const [busy, setBusy] = useState(false);
  const [agent, setAgent] = useState({ phone: "", text: "Bonjour, est-ce que c'est un CDI ? Et combien c'est payé ?", out: null as Row | null });
  const load = () => call("/api/candidatures/auto", "PUT", { action: "settings" }).then(setD).catch(e => setMsg((e as Error).message));
  useEffect(() => { load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!d) return <section className={s.card}><h2>🤖 Recrutement automatique</h2><p className={s.muted}>{msg || "Chargement…"}</p></section>;
  const st = d.settings as Row;
  const save = async (patch: Row) => { try { const j = await call("/api/candidatures/auto", "PUT", { action: "save", patch }); setD(x => ({ ...x, settings: j.settings })); setMsg("✅ Réglage enregistré"); } catch (e) { setMsg((e as Error).message); } };
  const num = (k: string, label: string) => <label style={{ display: "inline-flex", gap: 6, alignItems: "center", marginRight: 14 }}>{label}<input type="number" defaultValue={st[k]} style={{ width: 70 }} onBlur={e => Number(e.target.value) !== st[k] && save({ [k]: Number(e.target.value) })} /></label>;
  const backlog = async () => {
    if (!d.backlog) return;
    if (!confirm(`Inviter automatiquement ${d.backlog} candidat(s) en attente (CV ≥ ${st.invite_min}, jamais invités, formulaire non rempli) ?\n\nIls recevront l'invitation par SMS + e-mail, puis 2 relances au maximum, de 8 h à 20 h 30 (Alger), ${st.max_per_run} messages par passage de 5 min.`)) return;
    setBusy(true); try { const j = await call("/api/candidatures/auto", "PUT", { action: "backlog_invite" }); setMsg(`✅ ${j.activated} candidat(s) passés en automatique : les invitations partent au prochain passage.`); load(); onChange(); } catch (e) { setMsg((e as Error).message); } setBusy(false);
  };
  const preview = async () => { setBusy(true); try { setPrev(await call("/api/candidatures/auto", "PUT", { action: "preview" })); } catch (e) { setMsg((e as Error).message); } setBusy(false); };
  const testAgent = async () => { setBusy(true); try { const j = await call("/api/candidatures/auto", "PUT", { action: "agent_test", phone: agent.phone, text: agent.text }); setAgent(a => ({ ...a, out: j })); } catch (e) { setMsg((e as Error).message); } setBusy(false); };
  const autoLogs = logs.filter(l => l.kind === "auto" || l.kind === "rdv").slice(0, 40);
  const actions = Array.isArray(prev?.messages) ? prev!.messages as Row[] : [];

  return <section className={s.card} style={{ borderColor: st.enabled ? "#86efac" : "#fca5a5" }}>
    <h2>🤖 Recrutement automatique — {st.enabled ? "ACTIVÉ" : "COUPÉ"}</h2>
    <p className={s.muted}>Toutes les 5 min : les CV reçus (appli Android, ZIP) sont notés ; les bons profils reçoivent l'invitation au formulaire, puis 2 relances au maximum ; les formulaires remplis sont analysés et notés ; les tops reçoivent une proposition d'appel ; les profils écartés un refus poli. Messages aux candidats uniquement de 8 h à 20 h 30 (heure d'Alger). Vous recevez <b>un seul e-mail par jour</b> (entre 18 h et 22 h, Alger) avec les nouveaux tops, et <b>un SMS immédiat</b> pour chaque candidat intéressant (formulaire ≥ 75 ou top automatique ; de 22 h à 8 h à Paris, envoyé à 8 h). L'ancien stock n'est jamais contacté sans votre bouton ci-dessous.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", margin: "8px 0" }}>
      <button className={st.enabled ? s.ghost : s.primary} onClick={() => save({ enabled: !st.enabled })}>{st.enabled ? "⏸ Tout couper" : "▶️ Activer l'automatisation"}</button>
      <button className={s.primary} disabled={busy || !d.backlog} onClick={backlog}>📨 Inviter les candidats en attente ({d.backlog})</button>
      <button className={s.ghost} disabled={busy} onClick={preview}>👁 Aperçu du prochain passage (rien n'est envoyé)</button>
    </div>
    <div style={{ fontSize: 14, margin: "6px 0" }}>{num("invite_min", "Inviter si note CV ≥")}{num("top_min", "Top si note NeoDrive ≥")}{num("reject_below", "Refus si note <")}{num("max_per_run", "Messages max / passage")}</div>
    <div style={{ fontSize: 14, margin: "6px 0", display: "grid", gap: 6 }}>
      <label>WhatsApp pour le vocal des tops (facultatif, ex. 33612345678) : <input defaultValue={st.contact_wa || ""} style={{ width: 160 }} onBlur={e => e.target.value.replace(/\D/g, "") !== (st.contact_wa || "") && save({ contact_wa: e.target.value })} /> <small className={s.muted}>vide = seulement le lien de choix des créneaux</small></label>
      <label><input type="checkbox" checked={!!st.whatsapp} onChange={e => save({ whatsapp: e.target.checked })} /> Invitations par WhatsApp (modèle Meta « neodrive_recrutement_test ») au lieu du SMS — {d.whatsapp_sending ? "envois WhatsApp autorisés" : "⚠️ envois WhatsApp en pause (WHATSAPP_SENDING), le SMS sera utilisé"}. <small className={s.muted}>Les réponses des candidats arriveraient chez Hana (commerciale) : à n'activer qu'avec l'agent recruteur.</small></label>
      <label><input type="checkbox" checked={!!st.hana_recruiter} onChange={e => { if (e.target.checked && !confirm("L'agent recruteur n'est PAS encore branché sur Hana : cocher cette case ne change rien tant que le branchement n'a pas été déployé (sur votre accord « OK, déploie Hana »). Continuer ?")) return; save({ hana_recruiter: e.target.checked }); }} /> Agent recruteur Hana (non branché : aucun effet sur Hana aujourd'hui)</label>
    </div>
    {msg ? <p><b>{msg}</b></p> : null}
    <details style={{ margin: "8px 0" }}><summary style={{ cursor: "pointer", fontWeight: 700 }}>✉️ Textes exacts des messages (SMS, exemple)</summary>
      <div style={{ display: "grid", gap: 8, marginTop: 6, fontSize: 13.5 }}>{Object.entries(d.samples || {}).map(([k, v]) => <div key={k}><b>{LABEL[k] || k}</b><div style={{ background: "#f8fafc", borderRadius: 8, padding: 8 }}>{String(v)}</div></div>)}</div>
      <p className={s.muted}>Invitation et top : SMS + e-mail. Relances et refus : SMS (e-mail seulement sans portable). Jamais de montant de rémunération.</p>
    </details>
    {d.jobs?.length ? <details><summary style={{ cursor: "pointer", fontWeight: 700 }}>📱 ZIP envoyés depuis l'appli ({d.jobs.length})</summary><div style={{ fontSize: 13.5 }}>{d.jobs.map((j: Row) => <div key={j.id}>• {j.name || j.id} — {j.status} {j.total ? `(${j.next}/${j.total}, ${j.imported} nouveaux)` : ""}{j.error ? ` — ${j.error}` : ""}</div>)}</div></details> : null}
    {prev ? <div style={{ background: "#f8fafc", borderRadius: 10, padding: 10, margin: "8px 0", fontSize: 13.5 }}>
      <b>Aperçu ({new Date(prev.at).toLocaleTimeString("fr-FR")}, {prev.algiers_hour} h à Alger) :</b> {prev.skipped || ""}
      {prev.decisions?.length ? <div>Décisions : {prev.decisions.map((x: Row) => `${x.name} → ${x.decision} (${x.note})`).join(" · ")}</div> : null}
      {typeof prev.messages === "string" ? <div>{prev.messages}</div> : actions.length ? actions.map((a, i) => <div key={i}>• <b>{a.label}</b> — {a.name} ({(a.via || []).join(" + ") || "injoignable"}) : <i>{a.sms}</i></div>) : <div>Aucun message à envoyer.</div>}
      <div>Résumé du jour : {prev.digest?.sent ? "envoyé" : prev.digest?.reason || (prev.digest?.tops ? `à envoyer (${prev.digest.tops.length} top)` : "—")}</div>
      <button className={s.ghost} style={{ padding: "2px 8px", marginTop: 4 }} onClick={() => setPrev(null)}>Fermer</button>
    </div> : null}
    <details style={{ margin: "8px 0" }}><summary style={{ cursor: "pointer", fontWeight: 700 }}>🕑 Journal automatique ({autoLogs.length})</summary>
      <div style={{ fontSize: 13, maxHeight: 280, overflow: "auto" }}>{autoLogs.map(l => <div key={l.id}>• {new Date(l.created_at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} — <b>{l.full_name}</b> : {l.note}</div>)}</div>
    </details>
    <details><summary style={{ cursor: "pointer", fontWeight: 700 }}>🧪 Tester l'agent recruteur (rien n'est envoyé)</summary>
      <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
        <input placeholder="Téléphone d'un candidat connu (ex. 213555…)" value={agent.phone} onChange={e => setAgent(a => ({ ...a, phone: e.target.value }))} />
        <textarea rows={2} value={agent.text} onChange={e => setAgent(a => ({ ...a, text: e.target.value }))} />
        <button className={s.ghost} disabled={busy} onClick={testAgent}>Simuler la réponse</button>
        {agent.out ? <div style={{ background: "#f8fafc", borderRadius: 8, padding: 8, fontSize: 13.5 }}>{agent.out.candidate ? <>Candidat : <b>{agent.out.name}</b> ({agent.out.stage}){agent.out.escalate ? " · ⚠️ transmis au fondateur" : ""}<br />Réponse : <i>{agent.out.reply || agent.out.error}</i></> : "Ce numéro n'est pas un candidat connu : Hana répondrait normalement (commercial)."}</div> : null}
      </div>
    </details>
  </section>;
}
