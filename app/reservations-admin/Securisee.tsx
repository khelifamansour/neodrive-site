"use client";
import { useCallback, useEffect, useState } from "react";
import c from "../giga/giga.module.css";

type Link = { url: string; reception_url: string; step1: string; step2: string; transporteur: string; whatsapp1: string | null; whatsapp2: string | null; sms1: string | null; sms2: string | null };
type FileLink = { key: string; label: string; name: string; url: string | null };
type Transfer = { available: boolean; error?: string; montant?: number | null; beneficiaire?: string; iban?: string; date?: string; instantane?: boolean | null; statut?: string; libelle?: string; checks?: Record<string, boolean | null>; verdict?: string };
type VinAi = { available: boolean; error?: string; vin?: string | null; check_ok?: boolean; doubt?: string };
type Status = Link & {
  ok: boolean; exists: boolean; total: number | null; paid: boolean; vin: string | null; pending_files: number;
  engagement: { signed_at: string; ip: string; ua: string; signer: string; text: string; adresse_ok: boolean; adresse_correction: string; pdf: string | null; signature: string | null; mandat_sans_vin: string | null } | null;
  reception: { at: string; vin: string; vin_source: string; vin_typed?: string | null; flags: string[]; files: FileLink[]; ai: { vin: VinAi; transfer: Transfer } } | null;
  dossier: { id: number; admin_url: string; ref: string; status: string; vin: string | null; sent_to_provider_at: string | null; files: FileLink[] } | null;
  docs: { vin: string; at: string; warnings: string[] } | null;
  paiement_verifie: { at: string; by: string; carte_grise?: string; dossier_id?: number } | null;
  chargeur: { a_expedier_at: string; adresse: string; expedie_at?: string } | null;
};
const code = () => { try { return sessionStorage.getItem("nd_pc") || ""; } catch { return ""; } };
async function call<T>(body: object): Promise<T> {
  const r = await fetch("/api/livraison-securisee/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: code(), ...body }) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}
const dt = (s?: string | null) => s ? new Date(s).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "—";
const eur = (n?: number | null) => n == null ? "?" : `${Math.round(n).toLocaleString("fr-FR")} €`;
const mark = (b?: boolean | null) => b === true ? "✅" : b === false ? "⚠️" : "?";
const box = { border: "1px solid #eee", borderRadius: 12, padding: 10, display: "grid", gap: 6 } as const;

/** Livraison sécurisée par transporteur : lien du client (rien n'est envoyé automatiquement), toutes les pièces, validation du paiement. */
export default function Securisee({ r, onDone }: { r: { id: number; prenom: string; nom: string; secure_delivery?: { token?: string } | null }; onDone: (msg: string) => void }) {
  const [s, setS] = useState<Status | null>(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [showText, setShowText] = useState(false);
  const load = useCallback(() => call<Status>({ action: "status", id: r.id }).then(setS).catch(e => setMsg("❌ " + (e as Error).message)), [r.id]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn: () => Promise<string>) => { setBusy(true); setMsg(""); try { const m = await fn(); setMsg(m); await load(); onDone(m); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(false); } };
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => setMsg("📋 Copié."));
  const who = `${r.prenom} ${r.nom}`.trim();

  if (!s) return <div style={{ borderTop: "1px solid #eee", paddingTop: 10 }}>{msg || <span className={c.muted}>Chargement…</span>}</div>;
  if (!s.exists) return <div style={{ display: "grid", gap: 8, borderTop: "1px solid #eee", paddingTop: 10 }}>
    <b>🛡️ Livraison sécurisée par transporteur</b>
    <span className={c.muted}>Voiture remise uniquement au signataire (pièce d’identité contrôlée), sans chargeur ni documents, paiement par virement instantané à la remise. Le lien n’est pas envoyé automatiquement.</span>
    <div><button className={`${c.btn} ${c.btnBrand}`} disabled={busy} onClick={() => run(async () => { await call({ action: "create_link", id: r.id }); return "🛡️ Lien livraison sécurisée créé (non envoyé)."; })}>Créer le lien livraison sécurisée</button></div>
    {msg ? <span>{msg}</span> : null}
  </div>;

  const e = s.engagement; const rec = s.reception; const t = rec?.ai.transfer;
  const files = (l: FileLink[]) => <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{l.map((f, i) => f.url ? <a key={i} className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} href={f.url} target="_blank" rel="noreferrer">{f.label}</a> : <span key={i} className={c.muted}>{f.label} (introuvable)</span>)}</div>;
  const send = (label: string, text: string, wa: string | null, sms: string | null) => <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
    <b style={{ fontSize: 14 }}>{label}</b>
    <button className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} onClick={() => copy(text)}>📋 Copier le texte</button>
    {wa ? <a className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} href={wa} target="_blank" rel="noreferrer">💬 WhatsApp</a> : null}
    {sms ? <a className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} href={sms}>📱 SMS</a> : null}
  </div>;

  return <div style={{ display: "grid", gap: 10, borderTop: "1px solid #eee", paddingTop: 10 }}>
    <b>🛡️ Livraison sécurisée par transporteur</b>
    {msg ? <span style={{ fontWeight: 700 }}>{msg}</span> : null}

    <div style={box}>
      <b>1. Liens du client (à envoyer vous-même)</b>
      <span style={{ fontSize: 13, wordBreak: "break-all" }}>Avant l’expédition : <a href={s.url} target="_blank" rel="noreferrer">{s.url}</a></span>
      {send("Étape 1", s.step1, s.whatsapp1, s.sms1)}
      <span style={{ fontSize: 13, wordBreak: "break-all" }}>Jour de la réception : <a href={s.reception_url} target="_blank" rel="noreferrer">{s.reception_url}</a></span>
      {send("Étape 2", s.step2, s.whatsapp2, s.sms2)}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><button className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} onClick={() => copy(s.transporteur)}>🚛 Copier la consigne pour le transporteur</button><a className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} href="/livraison-securisee/comment-ca-marche" target="_blank" rel="noreferrer">📘 Page « Comment ça marche »</a></div>
    </div>

    <div style={box}>
      <b>2. Engagement + mandat {e ? "✅" : "⏳ pas encore signé"}</b>
      {e ? <>
        <span>Signé par <b>{e.signer}</b> le {dt(e.signed_at)} · IP {e.ip || "?"}</span>
        <span className={c.muted} style={{ fontSize: 12, wordBreak: "break-all" }}>{e.ua}</span>
        {e.adresse_ok ? <span>📍 Adresse confirmée</span> : <span style={{ color: "#b42318", fontWeight: 700 }}>📍 Adresse à corriger : « {e.adresse_correction} »</span>}
        {files([{ key: "e", label: "📄 Engagement signé (PDF)", name: "", url: e.pdf }, { key: "s", label: "✍️ Signature", name: "", url: e.signature }, { key: "m", label: "📄 Mandat signé (sans VIN)", name: "", url: e.mandat_sans_vin }])}
        <button className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px", justifySelf: "start" }} onClick={() => setShowText(!showText)}>{showText ? "Masquer" : "Voir"} le texte accepté</button>
        {showText ? <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, margin: 0 }}>{e.text}</pre> : null}
      </> : null}
    </div>

    <div style={box}>
      <b>3. Dossier carte grise {s.dossier ? `(${s.dossier.ref} · ${s.dossier.status})` : "⏳ pièces pas encore envoyées"}</b>
      {s.dossier ? files(s.dossier.files.map(f => ({ ...f, label: f.label || f.key }))) : null}
      {s.dossier ? (s.dossier.sent_to_provider_at ? <span>✅ Envoyé à NK Services le {dt(s.dossier.sent_to_provider_at)}</span>
        : <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}><a className={`${c.btn} ${c.btnGhost}`} style={{ padding: "5px 10px" }} href={s.dossier.admin_url} target="_blank" rel="noreferrer">🪪 Ouvrir le dossier carte grise (envoi à NK Services)</a><span className={c.muted} style={{ fontSize: 12 }}>L’envoi à NK Services se fait uniquement là, par un clic séparé.</span></div>) : null}
      {s.docs?.warnings.length ? <span style={{ color: "#b54708" }}>⚠️ {s.docs.warnings.join(" · ")}</span> : null}
    </div>

    <div style={box}>
      <b>4. Réception {rec ? "✅" : s.pending_files ? `⏳ ${s.pending_files} fichier(s) reçus, VIN manquant` : "⏳ pas encore déclarée"}</b>
      {rec ? <>
        <span>Déclarée le {dt(rec.at)} · VIN <b style={{ fontFamily: "monospace" }}>{rec.vin}</b> ({rec.vin_source}){s.vin && s.vin !== rec.vin ? ` · VIN réservation : ${s.vin}` : ""}</span>
        <span>🤖 Lecture du VIN : {rec.ai.vin.available ? `${rec.ai.vin.vin || "illisible"}${rec.ai.vin.vin ? ` (clé de contrôle ${rec.ai.vin.check_ok ? "✅" : "⚠️"})` : ""}${rec.ai.vin.doubt ? ` · doute : ${rec.ai.vin.doubt}` : ""}` : `non disponible (${rec.ai.vin.error || "?"})`}</span>
        <span>🤖 Analyse du virement : {t?.available ? <>montant {eur(t.montant)} {mark(t.checks?.montant)} (attendu {eur(s.total)}) · bénéficiaire « {t.beneficiaire || "?"} » {mark(t.checks?.beneficiaire)} · date {t.date || "?"} {mark(t.checks?.date)}{t.iban ? <> · IBAN {t.iban} {mark(t.checks?.iban)}</> : null}{t.statut ? ` · ${t.statut}` : ""}{t.instantane != null ? ` · ${t.instantane ? "instantané" : "pas instantané ?"}` : ""} → <b>{t.verdict}</b></> : `non disponible (${t?.error || "?"})`}</span>
        <span className={c.muted} style={{ fontSize: 12 }}>Indicatif seulement : une capture peut être fausse. Vérifiez le compte bancaire.</span>
        {rec.flags.length ? <span style={{ color: "#b42318" }}>⚠️ {rec.flags.join(" · ")}</span> : null}
        {files(rec.files)}
      </> : null}
    </div>

    <div style={{ ...box, borderColor: s.paiement_verifie ? "#067647" : "#e8592a", borderWidth: 2 }}>
      {s.paiement_verifie ? <>
        <b>💶 Argent reçu, validé par {s.paiement_verifie.by} le {dt(s.paiement_verifie.at)}</b>
        {s.paiement_verifie.carte_grise ? <span>🪪 Carte grise : {s.paiement_verifie.carte_grise}</span> : null}
        {s.chargeur ? <span>📦 Chargeur : {s.chargeur.expedie_at ? `expédié le ${dt(s.chargeur.expedie_at)}` : <b style={{ color: "#b42318" }}>À EXPÉDIER à {s.chargeur.adresse}</b>}</span> : null}
        {s.chargeur && !s.chargeur.expedie_at ? <div><button className={`${c.btn} ${c.btnGhost}`} disabled={busy} onClick={() => run(async () => { await call({ action: "charger_sent", id: r.id }); return "📦 Chargeur noté comme expédié."; })}>📦 Chargeur expédié</button></div> : null}
      </> : <>
        <span>Cliquez seulement après avoir vu l’argent arriver sur le compte MK HOLDING{s.total != null ? ` (${eur(s.total)})` : ""}. Paiement confirmé, voiture passée « Livrée », dossier carte grise complété (vous recevez « Carte grise à valider » ; l’envoi à NK Services reste votre clic séparé), chargeur à expédier, SMS de confirmation au client.</span>
        <div><button className={`${c.btn} ${c.btnBrand}`} disabled={busy || !e || !rec} title={!e ? "Engagement pas encore signé" : !rec ? "Réception pas encore déclarée" : undefined}
          onClick={() => { if (confirm(`Avez-vous VU l’argent de ${who}${s.total != null ? ` (${eur(s.total)})` : ""} arriver sur le compte MK HOLDING ?\n\nOK = paiement confirmé, dossier carte grise complété (rien n’est envoyé à NK Services), chargeur à expédier, SMS au client.`)) run(async () => { const j = await call<{ already?: boolean; carte_grise?: string; warnings?: string[] }>({ action: "validate", id: r.id }); return j.already ? "Déjà validé." : `💶 Paiement validé. Carte grise : ${j.carte_grise || "?"}${j.warnings?.length ? ` · ⚠️ ${j.warnings.join(" ; ")}` : ""}. 📦 Chargeur à expédier.`; }); }}>
          {busy ? "…" : "💶 Argent reçu sur le compte – valider"}</button></div>
      </>}
    </div>
  </div>;
}
