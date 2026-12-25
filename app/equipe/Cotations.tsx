"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

/* Espace équipe – Logistique – « 📨 Cotations » : une demande de prix envoyée en un clic à plusieurs prestataires,
 * réponses reçues ici avec le prix lu automatiquement, comparaison et décision. */
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Need = { kind: string; from_hub: string; destination: string; vehicles: number; period: string; details: string };
type Data = { requests: Row[]; todo: Row[]; partners: Row[]; classement?: Row[]; hubs: { id: string; name: string }[]; kinds: Record<string, string>; sent_today: number; daily_limit: number; max_partners: number };

const C = { card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c", blue: "#2563eb", amber: "#d97706", soft: "#f6f4f0" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit" });
const small = (bg = "#fff", fg = C.ink): React.CSSProperties => ({ ...btn(bg), color: fg, border: `1px solid ${bg === "#fff" ? C.line : bg}`, padding: "6px 10px", fontSize: 13, whiteSpace: "nowrap" });
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", background: "#fff" };
const step: React.CSSProperties = { display: "inline-block", width: 24, height: 24, lineHeight: "24px", textAlign: "center", borderRadius: 999, background: C.brand, color: "#fff", fontWeight: 800, fontSize: 13, marginRight: 8 };
const eur = (n: unknown) => n === null || n === undefined || !Number.isFinite(Number(n)) ? "—" : `${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;
const dt = (s: string | null) => s ? new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
const EMPTY: Need = { kind: "livraison", from_hub: "gennevilliers", destination: "", vehicles: 1, period: "", details: "" };

async function call<T = Row>(body: object): Promise<T> {
  const r = await fetch("/api/equipe/logistique", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau : vérifiez votre connexion et réessayez." }));
  if (j.logout) throw Object.assign(new Error(j.error || "Session expirée"), { logout: true });
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}

/** Prix total et par voiture d'une ligne, pour comparer les prestataires entre eux. */
function prices(it: Row, nb: number) {
  if (it.price_ht === null || it.price_ht === undefined) return null;
  const p = Number(it.price_ht); const n = Math.max(1, nb);
  return it.price_unit === "par voiture" ? { total: p * n, car: p } : { total: p, car: p / n };
}

function RequestCard({ r, onErr, reload }: { r: Row; onErr: (e: unknown) => void; reload: () => void }) {
  const [open, setOpen] = useState<number | null>(null); const [edit, setEdit] = useState<number | null>(null);
  const [f, setF] = useState({ price_ht: "", price_unit: "total", delay: "", conditions: "" }); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");
  const nb = Math.max(1, Number(r.vehicles) || 1);
  const items: Row[] = useMemo(() => [...(r.items || [])].sort((a, b) => (prices(a, nb)?.total ?? 1e12) - (prices(b, nb)?.total ?? 1e12) || Number(Boolean(b.reply_at)) - Number(Boolean(a.reply_at))), [r.items, nb]);
  const sent = items.filter(i => i.sent_at).length; const answered = items.filter(i => i.reply_at || i.price_ht != null).length;
  const best = items.find(i => prices(i, nb) && !i.refused);
  const run = async (key: string, body: object, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(key); setMsg("");
    try { const j = await call(body); if (j.message) setMsg(String(j.message)); reload(); } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); }
  };
  const read = (i: Row) => { const o = open === i.id ? null : Number(i.id); setOpen(o); if (o && i.reply_at && !i.read_at) call({ action: "quote_item", item_id: i.id, read: true }).then(reload).catch(() => {}); };
  const startEdit = (i: Row) => { setEdit(Number(i.id)); setF({ price_ht: i.price_ht != null ? String(i.price_ht) : "", price_unit: i.price_unit === "par voiture" ? "par voiture" : "total", delay: i.delay || "", conditions: i.conditions || "" }); };
  const [plan, setPlan] = useState<Row | null>(null); const [mail, setMail] = useState<{ item_id: number; partner: string; subject: string; body: string } | null>(null);
  const askPlan = async () => {
    setBusy("plan"); setMsg("");
    try { const j = await call<{ plan: Row }>({ action: "quote_plan", request_id: r.id }); setPlan(j.plan); setMail(j.plan.mail || null); } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); }
  };
  const sendMail = async () => { if (!mail) return; await run("mail", { action: "quote_mail", ...mail }, `Envoyer cet e-mail à ${mail.partner} ? Mansour est en copie.`); setMail(null); };
  const practice = r.status === "entraînement";
  const closed = !practice && r.status !== "envoyée";
  const canRelance = !closed && !practice && items.some(i => i.status === "envoyé" && !i.reply_at && !i.relance_at && Date.now() - new Date(i.sent_at).getTime() > 36 * 3600e3);
  return <div style={{ ...box, borderLeft: `5px solid ${practice ? C.amber : r.status === "décidée" ? C.ok : r.status === "annulée" ? "#bbb" : C.blue}`, background: practice ? "#fffbeb" : C.card }}>
    {practice ? <div style={{ marginBottom: 8, fontSize: 14 }}>
      <b>🎓 ENTRAÎNEMENT : aucun e-mail n&apos;est parti, les réponses sont des exemples.</b>
      <ol style={{ margin: "6px 0 0", paddingLeft: 20 }}>
        <li>Ouvrez chaque réponse avec « 📩 Lire ».</li>
        <li>Une réponse n&apos;a pas de prix lu : notez-le vous-même avec « ✏️ Noter le prix » (attention au supplément).</li>
        <li>Un prestataire ne répond pas : dans une vraie demande, vous l&apos;appelez.</li>
        <li>Choisissez le meilleur avec « ✅ Retenir » : le corrigé s&apos;affiche.</li>
      </ol>
    </div> : null}
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
      <b>Demande n° {r.id} · {nb} voiture{nb > 1 ? "s" : ""} · {r.from_label || "?"} → {r.destination || "?"}</b>
      <span style={{ color: C.mute, fontSize: 13 }}>{dt(r.created_at)} · {r.created_by} · {r.status === "envoyée" || practice ? `${answered} réponse${answered > 1 ? "s" : ""} sur ${sent}` : r.status}</span>
    </div>
    {r.period ? <div style={{ color: C.mute, fontSize: 13 }}>Date souhaitée : {r.period}</div> : null}
    {best && !closed ? <p style={{ margin: "8px 0", fontWeight: 700, color: C.ok }}>Meilleur prix pour l&apos;instant : {best.partner_name}, {eur(prices(best, nb)!.total)} HT{nb > 1 ? ` (${eur(prices(best, nb)!.car)} par voiture)` : ""}</p> : null}
    <div style={{ marginTop: 8 }}>
      {items.map(i => {
        const p = prices(i, nb); const chosen = Number(r.chosen_item_id) === Number(i.id); const fresh = i.reply_at && !i.read_at;
        return <div key={i.id} style={{ borderTop: `1px solid ${C.line}`, padding: "8px 0", background: chosen ? "#f0fdf4" : fresh ? "#fff7ed" : undefined }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ minWidth: 200, flex: 1 }}>
              <b>{chosen ? "✅ " : ""}{i.partner_name}</b>{fresh ? <span style={{ color: C.brand, fontWeight: 700, fontSize: 12 }}> · nouvelle réponse</span> : null}
              <div style={{ fontSize: 13, color: i.status === "erreur" ? C.bad : C.mute }}>
                {i.status === "erreur" ? `Envoi en échec : ${i.error || ""}` : i.refused ? "Ne fait pas ce transport" : i.reply_at ? (i.ai_summary || "A répondu : lisez le message") : `En attente de réponse${i.relance_at ? " (relancé)" : ""}`}
              </div>
              {i.delay || i.conditions ? <div style={{ fontSize: 13 }}>{i.delay ? `⏱ ${i.delay}` : ""}{i.delay && i.conditions ? " · " : ""}{i.conditions || ""}</div> : null}
            </div>
            <div style={{ textAlign: "right", minWidth: 120 }}>
              <div style={{ fontWeight: 800, fontSize: 17 }}>{p ? `${eur(p.total)} HT` : "—"}</div>
              {p && nb > 1 ? <div style={{ fontSize: 12, color: C.mute }}>{eur(p.car)} par voiture</div> : null}
              {p && i.price_source === "ia" ? <div style={{ fontSize: 11, color: C.amber }}>lu automatiquement, à vérifier</div> : null}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {i.phone && String(i.phone).replace(/[^\d]/g, "").length >= 9 ? <a href={`tel:${String(i.phone).split(/[·(]/)[0].replace(/[^\d+]/g, "")}`} title="Relancer par téléphone" style={{ ...small(i.reply_at ? "#fff" : C.ok, i.reply_at ? C.ink : "#fff"), textDecoration: "none" }}>📞 {String(i.phone).split(/[·(]/)[0].trim()}</a> : null}
              {i.reply_text ? <button onClick={() => read(i)} style={small()}>{open === i.id ? "Fermer" : "📩 Lire"}</button> : null}
              {!closed ? <button onClick={() => edit === i.id ? setEdit(null) : startEdit(i)} style={small()}>✏️ {p ? "Corriger" : "Noter le prix"}</button> : null}
              {!closed && p && !i.refused ? <button disabled={!!busy} onClick={() => run(`d${i.id}`, { action: "quote_decide", item_id: i.id }, practice ? `Entraînement : retenir ${i.partner_name} pour ${eur(p.total)} HT ?` : `Retenir ${i.partner_name} pour ${eur(p.total)} HT ? Mansour validera votre choix.`)} style={small(C.ok, "#fff")}>{busy === `d${i.id}` ? "…" : "✅ Retenir"}</button> : null}
            </div>
          </div>
          {open === i.id ? <div style={{ background: C.soft, borderRadius: 10, padding: 10, marginTop: 8, fontSize: 14, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            <div style={{ color: C.mute, fontSize: 12, marginBottom: 4 }}>De : {i.reply_from || i.to_email} · {dt(i.reply_at)}{i.reply_attachments ? ` · 📎 ${i.reply_attachments} pièce(s) jointe(s), lue(s) automatiquement (l'original est chez Mansour)` : ""}</div>
            {i.reply_text}
          </div> : null}
          {edit === i.id ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginTop: 8 }}>
            <input value={f.price_ht} onChange={e => setF({ ...f, price_ht: e.target.value })} inputMode="decimal" placeholder="Prix HT en euros" style={input} />
            <select value={f.price_unit} onChange={e => setF({ ...f, price_unit: e.target.value })} style={input}><option value="total">pour toute la demande</option><option value="par voiture">par voiture</option></select>
            <input value={f.delay} onChange={e => setF({ ...f, delay: e.target.value })} placeholder="Délai ou date proposée" style={input} />
            <input value={f.conditions} onChange={e => setF({ ...f, conditions: e.target.value })} placeholder="Conditions (gazole, attente…)" style={input} />
            <button disabled={!!busy} onClick={async () => { await run(`e${i.id}`, { action: "quote_item", item_id: i.id, ...f }); setEdit(null); }} style={btn(C.ink)}>{busy === `e${i.id}` ? "…" : "Enregistrer"}</button>
            <button disabled={!!busy} onClick={async () => { await run(`r${i.id}`, { action: "quote_item", item_id: i.id, refused: !i.refused }); setEdit(null); }} style={small()}>{i.refused ? "Annuler le refus" : "Il ne fait pas ce transport"}</button>
          </div> : null}
        </div>;
      })}
    </div>
    {plan ? <div style={{ border: `1px solid ${C.blue}`, borderRadius: 12, padding: 12, marginTop: 10, background: "#f5f9ff" }}>
      <b>🤖 Plan proposé : {String(plan.recommandation || "")}</b>
      <p style={{ margin: "6px 0", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{String(plan.pourquoi || "")}</p>
      <ul style={{ margin: "6px 0 0", paddingLeft: 20, lineHeight: 1.5 }}>{((plan.etapes as Row[]) || []).map((e, k) => <li key={k}><b>{String(e.prestataire)}</b> : {String(e.action)}. {String(e.raison)}</li>)}</ul>
      {mail ? <div style={{ marginTop: 10 }}>
        <b>✉️ E-mail proposé pour {mail.partner} (vous pouvez le corriger avant l&apos;envoi)</b>
        <input value={mail.subject} onChange={e => setMail({ ...mail, subject: e.target.value })} style={{ ...input, width: "100%", marginTop: 6, boxSizing: "border-box" }} />
        <textarea rows={9} value={mail.body} onChange={e => setMail({ ...mail, body: e.target.value })} style={{ ...input, width: "100%", marginTop: 6, boxSizing: "border-box", fontFamily: "inherit" }} />
        {!closed && !practice ? <button disabled={!!busy} onClick={sendMail} style={{ ...small(C.blue, "#fff"), marginTop: 6 }}>{busy === "mail" ? "Envoi…" : "Envoyer cet e-mail"}</button> : null}
      </div> : null}
      <p style={{ margin: "8px 0 0", fontSize: 13, color: "#666" }}>Ce plan est une proposition. Vérifiez les prix dans les réponses, appelez le prestataire pour confirmer, puis « ✅ Retenir » : Mansour valide avant toute confirmation.</p>
    </div> : null}
    {!closed ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
      <button disabled={!!busy} onClick={askPlan} title="À lancer une fois le client appelé et d'accord sur la période" style={small(C.ink, "#fff")}>{busy === "plan" ? "Analyse des réponses…" : "🤖 Proposer le plan logistique"}</button>
      {canRelance ? <button disabled={!!busy} onClick={() => run("rel", { action: "quote_relance", request_id: r.id }, "Relancer ceux qui n'ont pas répondu ?")} style={small(C.blue, "#fff")}>{busy === "rel" ? "…" : "🔔 Relancer les silencieux"}</button> : null}
      <button disabled={!!busy} onClick={() => run("cancel", { action: "quote_decide", request_id: r.id, cancel: true }, practice ? "Effacer cet entraînement ?" : "Classer cette demande sans suite ?")} style={small()}>{practice ? "🗑 Effacer l'entraînement" : "Classer sans suite"}</button>
    </div> : null}
    {msg ? <p style={{ fontWeight: 600, margin: "8px 0 0", color: msg.startsWith("❌") && !practice ? C.bad : practice ? C.ink : C.ok, whiteSpace: "pre-wrap" }}>{msg}</p> : null}
  </div>;
}

/** « Qui contacter en premier » : classement des transporteurs par distance et type d'envoi, d'après tous les prix déjà reçus. */
function Classement({ rows }: { rows: Row[] }) {
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  const groups = [...new Set(rows.map(r => `${r.distance_band} · ${r.type_envoi}`))];
  const tel = (p: unknown) => String(p || "").split(/[·(]/)[0].replace(/[^\d+]/g, "");
  return <div style={box}>
    <button onClick={() => setOpen(!open)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", fontWeight: 800, fontSize: 17, color: C.ink, width: "100%", textAlign: "left" }}>🏆 Qui contacter en premier (prix déjà reçus) {open ? "▾" : "▸"}</button>
    {open ? <>
      <p style={{ color: C.mute, fontSize: 13, margin: "6px 0" }}>Le moins cher en premier, pour chaque distance. Appelez le premier ; s'il ne peut pas, passez au suivant. Prix hors taxes par voiture.</p>
      {groups.map(g => <div key={g} style={{ marginTop: 10 }}>
        <div style={{ fontWeight: 800, fontSize: 14, background: C.soft, borderRadius: 8, padding: "5px 9px" }}>{g.replace(/^\d\. /, "")}</div>
        {rows.filter(r => `${r.distance_band} · ${r.type_envoi}` === g).map(r => <div key={`${g}${r.rang}${r.partner_name}`} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", borderBottom: `1px solid ${C.line}`, padding: "7px 2px", fontSize: 14 }}>
          <b style={{ color: Number(r.rang) === 1 ? C.ok : C.ink, minWidth: 22 }}>{r.rang}.</b>
          <span style={{ flex: "1 1 170px", minWidth: 0 }}><b>{r.partner_name}</b>{r.deja_livre ? <span style={{ color: C.ok, fontSize: 12 }}> · a déjà livré pour nous</span> : null}<br /><span style={{ color: C.mute, fontSize: 12 }}>{[r.contact, r.delais, `${r.nb_devis} prix reçu${Number(r.nb_devis) > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}</span></span>
          <span style={{ fontWeight: 800, whiteSpace: "nowrap" }}>{eur(r.prix_moyen_ht_voiture)}{r.eur_km_moyen ? <span style={{ color: C.mute, fontWeight: 500, fontSize: 12 }}> · {String(r.eur_km_moyen).replace(".", ",")} €/km</span> : null}</span>
          {tel(r.phone) ? <a href={`tel:${tel(r.phone)}`} style={{ ...small(C.ok, "#fff"), textDecoration: "none" }}>📞 {String(r.phone).split(/[·(]/)[0].trim()}</a> : null}
        </div>)}
      </div>)}
    </> : null}
  </div>;
}

export default function Cotations({ onErr }: { onErr: (e: unknown) => void }) {
  const [d, setD] = useState<Data | null>(null); const [need, setNeed] = useState<Need>(EMPTY); const [phrase, setPhrase] = useState("");
  const [resIds, setResIds] = useState<number[]>([]); const [sel, setSel] = useState<number[] | null>(null); const [all, setAll] = useState(false);
  const [subject, setSubject] = useState(""); const [body, setBody] = useState(""); const [showMail, setShowMail] = useState(false); const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState(""); const [showNew, setShowNew] = useState(true); const [training, setTraining] = useState(false);
  const load = useCallback(async () => { try { setD(await call<Data>({ action: "quotes" })); } catch (e) { onErr(e); } }, [onErr]);
  useEffect(() => { load(); const t = setInterval(load, 120_000); return () => clearInterval(t); }, [load]);
  // Transporteurs cochés par défaut (les autres prestataires restent disponibles avec « Voir tous »).
  const picked = useMemo(() => sel ?? (d ? d.partners.filter(p => p.carrier).slice(0, d.max_partners).map(p => Number(p.id)) : []), [sel, d]);
  // Le message suit le formulaire tant qu'il n'a pas été retouché à la main.
  useEffect(() => {
    if (edited || !need.destination) return;
    const t = setTimeout(() => { call<{ subject: string; body: string }>({ action: "quote_draft", need }).then(j => { setSubject(j.subject); setBody(j.body); }).catch(() => {}); }, 500);
    return () => clearTimeout(t);
  }, [need, edited]);
  if (!d) return <div style={box}>Chargement…</div>;

  const set = (k: keyof Need, v: string | number) => setNeed(n => ({ ...n, [k]: v }));
  const toggleRes = (r: Row) => {
    const ids = resIds.includes(r.id) ? resIds.filter(x => x !== r.id) : [...resIds, Number(r.id)];
    setResIds(ids);
    const rows = d.todo.filter(x => ids.includes(x.id));
    const dest = [...new Set(rows.map(x => [x.cp, x.ville].filter(Boolean).join(" ") || `département ${x.dep}`))].join(" ; ");
    setNeed(n => ({ ...n, destination: dest, vehicles: Math.max(1, rows.length) }));
  };
  const fill = async () => {
    setBusy("ai"); setMsg("");
    try { const j = await call<{ need: Need }>({ action: "quote_parse", text: phrase }); setNeed(j.need); setEdited(false); } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); }
  };
  const send = async () => {
    if (training) {
      setBusy("send"); setMsg("");
      try { const j = await call({ action: "quote_practice", need, subject, body }); setMsg(String(j.message)); setTraining(false); setNeed(EMPTY); setResIds([]); setPhrase(""); setEdited(false); setSubject(""); setBody(""); setShowMail(false); setShowNew(false); load(); }
      catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); }
      return;
    }
    if (!window.confirm(`Envoyer la demande à ${picked.length} prestataire${picked.length > 1 ? "s" : ""} (copie à Mansour) ?`)) return;
    setBusy("send"); setMsg("");
    try {
      const j = await call({ action: "quote_send", need, reservation_ids: resIds, partner_ids: picked, subject, body });
      setMsg(String(j.message)); setNeed(EMPTY); setResIds([]); setPhrase(""); setEdited(false); setSubject(""); setBody(""); setShowMail(false); setShowNew(false); load();
    } catch (e) { onErr(e); setMsg(`❌ ${(e as Error).message}`); } finally { setBusy(""); }
  };
  const shown = d.partners.filter(p => all || p.carrier || picked.includes(Number(p.id)));
  const left = d.daily_limit - d.sent_today;
  const ready = need.destination.trim().length >= 3 && picked.length > 0 && picked.length <= d.max_partners && body.length > 40 && left >= picked.length;
  const waiting = d.requests.filter(r => r.status === "envoyée" || r.status === "entraînement"); const done = d.requests.filter(r => r.status !== "envoyée" && r.status !== "entraînement");
  const canSend = training ? need.destination.trim().length >= 3 : ready;
  const todo = d.todo.filter(r => !r.partner);

  return <>
    <Classement rows={d.classement || []} />
    <div style={box}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b style={{ fontSize: 17 }}>📨 Demander des prix aux transporteurs</b>
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button onClick={() => { setTraining(t => !t); setShowNew(true); setMsg(""); }} style={small(training ? C.amber : "#fff", training ? "#fff" : C.ink)}>{training ? "🎓 Entraînement activé" : "🎓 S'entraîner"}</button>
          <button onClick={() => setShowNew(s => !s)} style={small()}>{showNew ? "Replier" : "➕ Nouvelle demande"}</button>
        </span>
      </div>
      {training ? <p style={{ background: "#fffbeb", border: `1px solid ${C.amber}`, borderRadius: 10, padding: 10, margin: "8px 0 0", fontSize: 14 }}><b>Mode entraînement : rien ne sera envoyé.</b> Remplissez la demande comme une vraie (par exemple « 1 voiture de Gennevilliers vers Lyon »), regardez le message, puis cliquez sur « Simuler l&apos;envoi ». Des réponses d&apos;exemple arrivent tout de suite : à vous de les lire, de noter les prix et de choisir.</p> : null}
      <p style={{ color: C.mute, fontSize: 13, margin: "4px 0 0" }}>Vous décrivez le besoin une seule fois : le message part à tous les prestataires cochés, les réponses reviennent ici et le prix est lu automatiquement. Il vous reste à appeler, comparer et décider.</p>
      {showNew ? <>
        <p style={{ margin: "14px 0 6px", fontWeight: 700 }}><span style={step}>1</span>Le besoin</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input value={phrase} onChange={e => setPhrase(e.target.value)} placeholder="En une phrase : « 3 voitures de Gennevilliers vers Grenoble avant le 31 décembre »" style={{ ...input, flex: 1, minWidth: 220 }} />
          <button onClick={fill} disabled={!!busy || phrase.trim().length < 8} style={btn("#555")}>{busy === "ai" ? "Lecture…" : "✨ Remplir pour moi"}</button>
        </div>
        {todo.length ? <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 13, color: C.mute, marginBottom: 4 }}>Ou cochez les réservations à livrer (ville seulement, jamais le nom du client dans le message) :</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{todo.map(r => <button key={r.id} onClick={() => toggleRes(r)} style={{ ...small(resIds.includes(r.id) ? C.ink : "#fff", resIds.includes(r.id) ? "#fff" : C.ink), textAlign: "left" }}>{resIds.includes(r.id) ? "☑" : "☐"} {r.prenom} · {r.cp} {r.ville || `dép. ${r.dep}`}{r.modele ? ` · ${r.modele}` : ""}{r.asked ? " · déjà demandé" : ""}</button>)}</div>
        </div> : null}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8, marginTop: 10 }}>
          <select value={need.from_hub} onChange={e => set("from_hub", e.target.value)} style={input}>{d.hubs.map(h => <option key={h.id} value={h.id}>Départ : {h.name}</option>)}</select>
          <input value={need.destination} onChange={e => set("destination", e.target.value)} placeholder="Arrivée : code postal et ville *" style={input} />
          <input value={String(need.vehicles)} onChange={e => set("vehicles", Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))} inputMode="numeric" placeholder="Nombre de voitures" style={input} />
          <input value={need.period} onChange={e => set("period", e.target.value)} placeholder="Date souhaitée (vide = dès que possible)" style={input} />
          <select value={need.kind} onChange={e => set("kind", e.target.value)} style={input}>{Object.entries(d.kinds).map(([k, l]) => <option key={k} value={k}>{l[0].toUpperCase() + l.slice(1)}</option>)}</select>
        </div>
        <textarea value={need.details} onChange={e => set("details", e.target.value)} rows={2} placeholder="Précisions pour le transporteur (facultatif). Jamais le nom ni l'adresse d'un client." style={{ ...input, marginTop: 8 }} />

        <p style={{ margin: "14px 0 6px", fontWeight: 700 }}><span style={step}>2</span>À qui ? <span style={{ fontWeight: 400, color: C.mute }}>{picked.length} coché{picked.length > 1 ? "s" : ""} (maximum {d.max_partners})</span></p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
          <button onClick={() => setSel(d.partners.filter(p => p.carrier).slice(0, d.max_partners).map(p => Number(p.id)))} style={small()}>Tous les transporteurs</button>
          <button onClick={() => setSel([])} style={small()}>Tout décocher</button>
          <button onClick={() => setAll(a => !a)} style={small()}>{all ? "Voir seulement les transporteurs" : `Voir tous les prestataires (${d.partners.length})`}</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 6, maxHeight: 260, overflowY: "auto", border: `1px solid ${C.line}`, borderRadius: 10, padding: 8 }}>
          {shown.map(p => { const on = picked.includes(Number(p.id)); return <label key={p.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, cursor: "pointer", padding: 4, borderRadius: 8, background: on ? C.soft : undefined }}>
            <input type="checkbox" checked={on} onChange={() => setSel(on ? picked.filter(x => x !== Number(p.id)) : [...picked, Number(p.id)])} style={{ marginTop: 3 }} />
            <span><b>{p.name}</b>{p.replies ? <span style={{ color: C.ok }}> · répond</span> : null}<br /><span style={{ color: C.mute }}>{[p.zone, p.city].filter(Boolean).join(" · ") || p.status}</span></span>
          </label>; })}
        </div>

        <p style={{ margin: "14px 0 6px", fontWeight: 700 }}><span style={step}>3</span>Envoyer</p>
        {body ? <>
          <button onClick={() => setShowMail(s => !s)} style={small()}>{showMail ? "Masquer le message" : "👁 Voir ou modifier le message"}</button>
          {showMail ? <>
            <input value={subject} onChange={e => { setSubject(e.target.value); setEdited(true); }} style={{ ...input, marginTop: 8, fontWeight: 700 }} />
            <textarea value={body} onChange={e => { setBody(e.target.value); setEdited(true); }} rows={18} style={{ ...input, marginTop: 8, fontSize: 14 }} />
            {edited ? <button onClick={() => setEdited(false)} style={{ ...small(), marginTop: 6 }}>↺ Revenir au message automatique</button> : null}
          </> : null}
        </> : <p style={{ color: C.mute, fontSize: 13, margin: 0 }}>Indiquez l&apos;arrivée : le message se prépare tout seul.</p>}
        <div style={{ marginTop: 10 }}>
          <button onClick={send} disabled={!canSend || !!busy} style={{ ...btn(canSend ? (training ? C.amber : C.ok) : "#aaa"), fontSize: 16, padding: "12px 18px" }}>{busy === "send" ? "Envoi en cours…" : training ? "🎓 Simuler l'envoi (rien ne part)" : `📨 Envoyer à ${picked.length} prestataire${picked.length > 1 ? "s" : ""}`}</button>
          <span style={{ color: C.mute, fontSize: 12, marginLeft: 10 }}>Mansour est en copie de chaque message. Encore {Math.max(0, left)} envoi{left > 1 ? "s" : ""} possible{left > 1 ? "s" : ""} aujourd&apos;hui.</span>
        </div>
      </> : null}
      {msg ? <p style={{ fontWeight: 600, color: msg.startsWith("❌") ? C.bad : C.ok }}>{msg}</p> : null}
    </div>

    <h3 style={{ margin: "16px 0 4px" }}>Demandes en cours ({waiting.length})</h3>
    {waiting.length ? waiting.map(r => <RequestCard key={r.id} r={r} onErr={onErr} reload={load} />) : <div style={{ ...box, color: C.mute }}>Aucune demande en attente.</div>}
    {done.length ? <details style={{ marginTop: 12 }}><summary style={{ cursor: "pointer", fontWeight: 700 }}>Demandes terminées ({done.length})</summary>{done.map(r => <RequestCard key={r.id} r={r} onErr={onErr} reload={load} />)}</details> : null}
  </>;
}
