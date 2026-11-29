"use client";
import { useCallback, useEffect, useState } from "react";
import SignaturePad from "../../livreur/SignaturePad";
import { trimSignature } from "../../reservation-carte-grise/SignOnScreen";
import { C, H2, Pick, RibCard, Signed, Wrap, btn, card, euro, ghost, input, uploadAll, type Rib } from "./ui";

type Client = { prenom: string; nom: string; adresse: string; code_postal: string; ville: string; telephone: string; email: string };
type Piece = { files: number; status: string; reason: string };
type View = {
  ok: boolean; error?: string; reference: string; prenom: string; modele: string; couleur: string;
  lines: { label: string; detail?: string; amount: number }[]; total: number | null; adresse: string; client: Client; cgToken: string;
  pieces: { cni: Piece; justificatif_domicile: Piece }; rib: Rib; avantJourJ: string[]; phone: string;
  engagement: { paragraphs: string[]; version: string; signer: string }; signed: { at: string; signer: string } | null;
  reception: { at: string } | null; paid: boolean; cancelled: boolean;
};
const MAX = 25 * 1024 * 1024;
const cgPost = (token: string, body: object) => fetch("/api/carte-grise/preparer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }) })
  .then(r => r.json()).catch(() => ({ ok: false, error: "Erreur réseau : vérifiez votre connexion et réessayez" }));

export default function Secure({ token }: { token: string }) {
  const [v, setV] = useState<View | null>(null); const [missing, setMissing] = useState(false);
  const [client, setClient] = useState<Client | null>(null);
  const [recto, setRecto] = useState<File | null>(null); const [verso, setVerso] = useState<File | null>(null); const [dom, setDom] = useState<File | null>(null);
  const [docBusy, setDocBusy] = useState(""); const [docErr, setDocErr] = useState(""); const [editDocs, setEditDocs] = useState(false);
  const [adresseOk, setAdresseOk] = useState<boolean | null>(null); const [correction, setCorrection] = useState("");
  const [accept, setAccept] = useState(false); const [mandat, setMandat] = useState(false); const [sig, setSig] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const j = await fetch(`/api/livraison-securisee/${token}`, { cache: "no-store" }).then(r => r.json()).catch(() => ({ ok: false }));
    if (j.ok) { setV(j); setClient(c => c || j.client); } else setMissing(true);
  }, [token]);
  useEffect(() => { load(); }, [load]);

  if (missing) return <Wrap><div style={card}><h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Lien introuvable</h1><p>Ce lien n’est pas valide. Vérifiez le message reçu ou appelez-nous au 06 89 78 17 10.</p></div></Wrap>;
  if (!v || !client) return <Wrap><p style={{ textAlign: "center", color: C.grey }}>Chargement…</p></Wrap>;

  const has = (k: "cni" | "justificatif_domicile") => v.pieces[k].files > 0;
  const docsOk = has("cni") && has("justificatif_domicile");
  const showDocs = !docsOk || editDocs;
  const sendDocs = async () => {
    setDocErr("");
    if (!client.prenom.trim() || !client.nom.trim() || !client.adresse.trim() || !client.code_postal.trim() || !client.ville.trim()) { setDocErr("Complétez vos nom, prénom et adresse."); return; }
    if (!recto && !has("cni")) { setDocErr("Ajoutez votre pièce d’identité (recto)."); return; }
    if (verso && !recto) { setDocErr("Ajoutez aussi le recto de votre pièce d’identité."); return; }
    if (!dom && !has("justificatif_domicile")) { setDocErr("Ajoutez votre justificatif de domicile."); return; }
    const files = [...(recto ? [{ key: "cni", file: recto }] : []), ...(verso ? [{ key: "cni", file: verso }] : []), ...(dom ? [{ key: "justificatif_domicile", file: dom }] : [])];
    if (!files.length) { setDocErr("Ajoutez le document à remplacer."); return; }
    if (files.some(f => f.file.size > MAX)) { setDocErr("Un fichier est trop lourd (25 Mo maximum)."); return; }
    setDocBusy("Envoi de vos documents…");
    try {
      const init = await cgPost(v.cgToken, { action: "init", client, files: files.map(({ key, file }) => ({ key, name: file.name, type: file.type, size: file.size })) });
      if (!init.ok) throw new Error(init.error || "Envoi impossible");
      const ok = await uploadAll(init.bucket, init.uploads, files);
      if (ok.length < files.length) throw new Error("L’envoi n’a pas abouti : vérifiez votre connexion et réessayez.");
      setDocBusy("Vérification de vos documents… (jusqu’à une minute, ne fermez pas la page)");
      const fin = await cgPost(v.cgToken, { action: "complete", files: ok });
      if (!fin.ok) throw new Error(fin.error || "Envoi impossible");
      setRecto(null); setVerso(null); setDom(null); setEditDocs(false); await load();
    } catch (e) { setDocErr((e as Error).message); } finally { setDocBusy(""); }
  };

  const sign = async () => {
    setErr("");
    if (!docsOk) { setErr("Ajoutez d’abord votre pièce d’identité et votre justificatif de domicile (étape 3)."); return; }
    if (adresseOk === null || (adresseOk === false && !correction.trim())) { setErr("Confirmez l’adresse de livraison (étape 2)."); return; }
    if (!accept || !mandat) { setErr("Cochez les deux cases avant de signer."); return; }
    if (!sig) { setErr("Signez avec votre doigt dans le cadre."); return; }
    setBusy(true);
    try {
      const t = await trimSignature(sig);
      const j = await fetch(`/api/livraison-securisee/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sign", png: t.png, w: t.w, h: t.h, version: v.engagement.version, accept, mandat, adresse_ok: adresseOk, adresse_correction: correction }) }).then(r => r.json());
      if (!j.ok) throw new Error(j.error || "Signature impossible, réessayez.");
      await load(); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* */ }
    } catch (e) { setErr((e as Error).message || "Pas de connexion, réessayez."); } finally { setBusy(false); }
  };

  const set = (k: keyof Client) => (e: React.ChangeEvent<HTMLInputElement>) => setClient({ ...client, [k]: e.target.value });
  const field = (k: keyof Client, label: string, o: { wide?: boolean; mode?: "numeric" | "tel" | "email"; opt?: boolean } = {}) =>
    <label style={{ display: "grid", gap: 4, fontSize: 14, fontWeight: 600, gridColumn: o.wide ? "1 / -1" : undefined }}>{label}{o.opt ? <span style={{ fontWeight: 400, color: C.grey }}> (facultatif)</span> : null}
      <input style={input} value={client[k]} inputMode={o.mode} onChange={set(k)} /></label>;
  const pieceLine = (k: "cni" | "justificatif_domicile", label: string) => {
    const p = v.pieces[k];
    return <li style={{ color: !p.files || p.status === "à refaire" ? C.bad : C.ok }}>{label} : {!p.files ? "à ajouter" : p.status === "à refaire" ? `à refaire (${p.reason})` : "reçu ✅"}</li>;
  };

  return <Wrap>
    <p style={{ margin: 0, color: C.acc, fontWeight: 700, fontSize: 14 }}>NeoDrive · {v.reference} · Livraison sécurisée</p>
    <h1 style={{ fontSize: 26, lineHeight: 1.2, margin: "6px 0 4px" }}>{v.prenom ? `${v.prenom}, préparons` : "Préparons"} votre livraison</h1>
    <p style={{ margin: 0, color: C.grey }}>Votre NeoDrive est livrée par notre transporteur partenaire. Quelques minutes suffisent : vérifiez votre commande, ajoutez vos documents et signez.</p>
    <a href="/livraison-securisee/comment-ca-marche" target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, color: C.acc, fontWeight: 700 }}>📘 Comment ça marche, et pourquoi le chargeur arrive après le paiement</a>

    {v.cancelled ? <div style={{ ...card, background: C.badBg }}>Cette réservation est annulée.</div> : null}
    {v.signed ? <section style={{ ...card, background: C.okBg, border: 0 }}>
      <h2 style={{ fontSize: 20, margin: "0 0 6px" }}>✅ Merci, c’est signé</h2>
      <p style={{ margin: 0 }}>Engagement et mandat d’immatriculation signés par {v.signed.signer} le {new Date(v.signed.at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}. Une copie vous a été envoyée par e-mail.</p>
      {v.paid ? <p style={{ margin: "10px 0 0", fontWeight: 700 }}>💶 Paiement reçu, merci ! Votre chargeur et votre carte grise suivent.</p>
        : <>
          <p style={{ margin: "10px 0 0" }}><b>Le jour de la livraison :</b> après la remise de la voiture, faites le virement instantané puis ouvrez la page de réception.</p>
          <a href={`/livraison-securisee/${token}/reception`} style={{ ...btn, marginTop: 12 }}>{v.reception ? "Réception déclarée ✅ (modifier)" : "J’ai reçu ma voiture"}</a>
        </>}
    </section> : null}

    <section style={card}>
      <H2 n={1}>Votre commande</H2>
      <p style={{ margin: "0 0 8px" }}><b>{v.modele}</b>{v.couleur ? ` · ${v.couleur}` : ""}</p>
      {v.lines.map((l, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderBottom: `1px solid ${C.line}` }}>
        <span>{l.label}{l.detail ? <small style={{ display: "block", color: C.grey }}>{l.detail}</small> : null}</span><b style={{ whiteSpace: "nowrap" }}>{l.amount < 0 ? `- ${euro(-l.amount)}` : euro(l.amount)}</b></div>)}
      <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0 0", fontSize: 18 }}><b>Total TTC</b><b>{v.total == null ? "à confirmer" : euro(v.total)}</b></div>
      <ul style={{ margin: "12px 0 0", paddingLeft: 20, color: C.grey, fontSize: 14, display: "grid", gap: 4 }}>
        <li>Livrée rétroviseurs montés, batterie chargée à environ 80 %.</li>
        <li>Livrée sans son chargeur ni ses documents : ils vous sont envoyés dès réception de votre paiement.</li>
        <li>Le transporteur remet la voiture uniquement à vous, sur présentation de votre pièce d’identité. Il n’encaisse rien.</li>
      </ul>
    </section>

    <section style={card}>
      <H2 n={2}>Adresse de livraison</H2>
      <p style={{ margin: "0 0 10px", fontSize: 17 }}>📍 <b>{v.adresse || "à préciser"}</b></p>
      {v.signed ? null : <div style={{ display: "grid", gap: 8 }}>
        <label style={{ display: "flex", gap: 10, alignItems: "center" }}><input type="radio" name="adr" checked={adresseOk === true} onChange={() => setAdresseOk(true)} style={{ width: 20, height: 20 }} /> Cette adresse est exacte</label>
        <label style={{ display: "flex", gap: 10, alignItems: "center" }}><input type="radio" name="adr" checked={adresseOk === false} onChange={() => setAdresseOk(false)} style={{ width: 20, height: 20 }} /> Ce n’est pas la bonne adresse</label>
        {adresseOk === false ? <input style={input} value={correction} onChange={e => setCorrection(e.target.value)} placeholder="Adresse complète de livraison" /> : null}
      </div>}
    </section>

    <section style={card}>
      <H2 n={3}>Vos documents pour la carte grise</H2>
      {showDocs ? <>
        <p style={{ margin: "0 0 10px", color: C.grey, fontSize: 14 }}>La carte grise sera à ce nom et à cette adresse.</p>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
          {field("prenom", "Prénom")}{field("nom", "Nom")}{field("adresse", "Adresse", { wide: true })}{field("code_postal", "Code postal", { mode: "numeric" })}{field("ville", "Ville")}
          {field("telephone", "Téléphone", { mode: "tel", opt: true })}{field("email", "E-mail", { mode: "email", opt: true })}
        </div>
        <p style={{ margin: "14px 0 0", fontWeight: 700 }}>Pièce d’identité</p>
        <p style={{ margin: "2px 0 0", color: C.grey, fontSize: 14 }}>Carte d’identité (recto et verso) ou passeport, en cours de validité : c’est elle que le transporteur contrôlera.</p>
        <Pick title="Ajouter le recto" hint="Photo ou PDF" file={recto} onPick={setRecto} />
        <Pick title="Ajouter le verso" hint="Pas de verso pour un passeport" file={verso} onPick={setVerso} />
        <p style={{ margin: "14px 0 0", fontWeight: 700 }}>Justificatif de domicile</p>
        <p style={{ margin: "2px 0 0", color: C.grey, fontSize: 14 }}>De moins de 6 mois, à votre nom : facture d’électricité, de gaz, d’eau, de téléphone ou d’internet, ou attestation d’assurance habitation.</p>
        <Pick title="Ajouter le justificatif" hint="Photo ou PDF" file={dom} onPick={setDom} />
        <p style={{ margin: "8px 0 0", fontSize: 12, color: C.grey }}>🔒 Vos documents servent uniquement à vérifier votre identité à la livraison et à faire votre carte grise ; ils sont conservés le temps de ces démarches et des obligations légales, puis supprimés.</p>
        {docErr ? <p role="alert" style={{ color: C.bad, fontWeight: 600 }}>{docErr}</p> : null}
        <button type="button" style={{ ...btn, marginTop: 10, opacity: docBusy ? 0.7 : 1 }} disabled={!!docBusy} onClick={sendDocs}>{docBusy || "Envoyer mes documents"}</button>
        {editDocs ? <button type="button" style={{ ...ghost, marginTop: 8 }} onClick={() => setEditDocs(false)}>Annuler</button> : null}
      </> : <>
        <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>{pieceLine("cni", "Pièce d’identité")}{pieceLine("justificatif_domicile", "Justificatif de domicile")}</ul>
        {v.signed ? null : <button type="button" style={{ ...ghost, marginTop: 10 }} onClick={() => setEditDocs(true)}>Modifier mes documents</button>}
      </>}
    </section>

    <section style={card}>
      <H2 n={4}>Paiement le jour de la livraison</H2>
      <p style={{ margin: "0 0 10px" }}>Le paiement se fait <b>par virement instantané, à la remise de la voiture</b>. Ajoutez dès maintenant notre RIB comme bénéficiaire :</p>
      <RibCard rib={v.rib} reference={v.reference} total={v.total} advice={v.avantJourJ} />
    </section>

    {v.signed ? null : <section style={card}>
      <H2 n={5}>Votre engagement</H2>
      <p style={{ margin: "0 0 8px", color: C.grey, fontSize: 14 }}>À lire attentivement avant de signer.</p>
      <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, fontSize: 15, lineHeight: 1.5 }}>{v.engagement.paragraphs.map((p, i) => <li key={i}>{p}</li>)}</ol>
      <div style={{ background: C.soft, borderRadius: 12, padding: "12px 14px", margin: "14px 0 0", fontSize: 14, lineHeight: 1.5 }}>
        <b>Mandat d’immatriculation</b> ({client.prenom} {client.nom}, {client.adresse} {client.code_postal} {client.ville})<br />
        « Je soussigné(e), donne mandat à la société MK HOLDING, exploitant la marque Neodrive, afin d’effectuer en mon nom les démarches nécessaires à l’immatriculation de mon véhicule. Je certifie l’exactitude des informations communiquées et m’engage à fournir les justificatifs nécessaires au traitement du dossier. »
        <br /><span style={{ color: C.grey }}>Le numéro de série (VIN) sera ajouté sur le mandat à la réception de votre voiture.</span>
      </div>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "14px 0 0" }}><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} style={{ width: 22, height: 22, flex: "0 0 22px" }} /> <span>J’ai lu et j’accepte l’engagement ci-dessus (mention « Lu et approuvé »).</span></label>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "10px 0 12px" }}><input type="checkbox" checked={mandat} onChange={e => setMandat(e.target.checked)} style={{ width: 22, height: 22, flex: "0 0 22px" }} /> <span>Je signe le mandat d’immatriculation à mon nom.</span></label>
      <SignaturePad onChange={setSig} />
      {err ? <p role="alert" style={{ color: C.bad, fontWeight: 600 }}>{err}</p> : null}
      <button type="button" style={{ ...btn, marginTop: 12, opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={sign}>{busy ? "Signature en cours…" : `Signer (${v.engagement.signer})`}</button>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: C.grey }}>La date, l’heure, l’adresse IP et le navigateur utilisés sont enregistrés avec votre signature.</p>
    </section>}

    <p style={{ textAlign: "center", color: C.grey, marginTop: 18 }}>Une question ? Appelez-nous au <a href="tel:+33689781710" style={{ color: C.acc, fontWeight: 700 }}>{v.phone}</a>.</p>
    <Signed />
  </Wrap>;
}
