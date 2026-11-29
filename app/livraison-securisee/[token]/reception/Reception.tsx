"use client";
import { useEffect, useState } from "react";
import { C, H2, Pick, RibCard, Signed, Wrap, btn, card, input, uploadAll, type Rib } from "../ui";

type View = { ok: boolean; reference: string; prenom: string; total: number | null; rib: Rib; phone: string; signed: { at: string } | null; reception: { at: string; vin_tail: string } | null; paid: boolean; cancelled: boolean };
const KEYS = ["plaque", "bon_livraison", "virement"] as const;
type Key = (typeof KEYS)[number];
const VIN = /^[A-HJ-NPR-Z0-9]{17}$/;
const cleanVin = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/I/g, "1").replace(/[OQ]/g, "0");

export default function Reception({ token }: { token: string }) {
  const [v, setV] = useState<View | null>(null); const [missing, setMissing] = useState(false);
  const [files, setFiles] = useState<Record<Key, File | null>>({ plaque: null, bon_livraison: null, virement: null });
  const [sent, setSent] = useState<Record<Key, boolean>>({ plaque: false, bon_livraison: false, virement: false });
  const [vin, setVin] = useState(""); const [needVin, setNeedVin] = useState(false);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [done, setDone] = useState(false);
  const api = `/api/livraison-securisee/${token}`;

  useEffect(() => { fetch(api, { cache: "no-store" }).then(r => r.json()).then(j => j.ok ? setV(j) : setMissing(true)).catch(() => setMissing(true)); }, [api]);

  if (missing) return <Wrap><div style={card}><h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Lien introuvable</h1><p>Ce lien n’est pas valide. Appelez-nous au 06 89 78 17 10.</p></div></Wrap>;
  if (!v) return <Wrap><p style={{ textAlign: "center", color: C.grey }}>Chargement…</p></Wrap>;
  if (!v.signed) return <Wrap><div style={card}><h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Une étape avant</h1><p>Signez d’abord votre engagement sur votre page de livraison.</p><a href={`/livraison-securisee/${token}`} style={btn}>Ouvrir ma page de livraison</a></div><Signed /></Wrap>;
  if (v.paid) return <Wrap><section style={{ ...card, background: C.okBg, border: 0 }}><h1 style={{ fontSize: 22, margin: "0 0 8px" }}>💶 Paiement reçu, merci !</h1><p style={{ margin: 0 }}>Votre voiture vous appartient. Votre carte grise est lancée et votre chargeur part très vite à votre adresse.</p></section><Signed /></Wrap>;
  if (done) return <Wrap><section style={{ ...card, background: C.okBg, border: 0 }}>
    <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>✅ Merci{v.prenom ? ` ${v.prenom}` : ""} !</h1>
    <p style={{ margin: 0 }}>Nous avons bien reçu vos photos et la capture de votre virement. Nous vérifions l’arrivée du virement sur notre compte : dès qu’il est arrivé, nous lançons votre carte grise et nous vous expédions le chargeur. Vous recevez un SMS de confirmation.</p>
  </section><p style={{ textAlign: "center", color: C.grey }}>Une question ? <a href="tel:+33689781710" style={{ color: C.acc, fontWeight: 700 }}>{v.phone}</a></p><Signed /></Wrap>;

  const pick = (k: Key) => (f: File | null) => { setFiles({ ...files, [k]: f }); setSent({ ...sent, [k]: false }); };
  const submit = async () => {
    setErr("");
    const missingKey = KEYS.find(k => !files[k] && !sent[k]);
    if (missingKey) { setErr(missingKey === "plaque" ? "Prenez la photo de la plaque du numéro de série." : missingKey === "bon_livraison" ? "Prenez en photo le bon de livraison du transporteur." : "Ajoutez la capture d’écran de votre virement instantané."); return; }
    const typed = cleanVin(vin);
    if (typed && !VIN.test(typed)) { setErr("Le numéro de série fait 17 caractères (lettres et chiffres, sans I, O ni Q)."); return; }
    if (needVin && !typed) { setErr("Tapez le numéro de série inscrit sur la plaque."); return; }
    const todo = KEYS.filter(k => files[k] && !sent[k]).map(k => ({ key: k, file: files[k]! }));
    if (todo.some(t => t.file.size > 15 * 1024 * 1024)) { setErr("Un fichier est trop lourd (15 Mo maximum)."); return; }
    try {
      let up: { key: string; path: string; name: string; type: string; size: number }[] = [];
      if (todo.length) {
        setBusy("Envoi de vos photos…");
        const init = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reception_init", files: todo.map(t => ({ key: t.key, name: t.file.name, type: t.file.type, size: t.file.size })) }) }).then(r => r.json());
        if (!init.ok) throw new Error(init.error || "Envoi impossible");
        up = await uploadAll(init.bucket, init.uploads, todo);
        if (up.length < todo.length) throw new Error("L’envoi n’a pas abouti : vérifiez votre connexion et réessayez.");
      }
      setBusy("Lecture de vos photos… (jusqu’à une minute, ne fermez pas la page)");
      const fin = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reception_complete", files: up, vin: typed }) }).then(r => r.json());
      if (up.length) setSent(s => ({ ...s, ...Object.fromEntries(up.map(u => [u.key, true])) }));
      if (fin.need_vin) { setNeedVin(true); if (fin.ai_vin) setVin(fin.ai_vin); throw new Error(fin.error || "Tapez le numéro de série."); }
      if (!fin.ok) throw new Error(fin.error || "Envoi impossible");
      setDone(true); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* */ }
    } catch (e) { setErr((e as Error).message || "Pas de connexion, réessayez."); } finally { setBusy(""); }
  };
  const status = (k: Key) => sent[k] && !files[k] ? " (déjà reçu)" : "";

  return <Wrap>
    <p style={{ margin: 0, color: C.acc, fontWeight: 700, fontSize: 14 }}>NeoDrive · {v.reference} · Réception</p>
    <h1 style={{ fontSize: 26, lineHeight: 1.2, margin: "6px 0 4px" }}>Votre NeoDrive est là{v.prenom ? `, ${v.prenom}` : ""} !</h1>
    <p style={{ margin: 0, color: C.grey }}>Trois photos et votre virement : c’est tout.</p>
    <a href="/livraison-securisee/comment-ca-marche" target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, color: C.acc, fontWeight: 700 }}>📘 Comment ça marche (et si ma banque bloque le virement)</a>
    {v.reception ? <p style={{ ...card, background: C.okBg, border: 0, margin: "14px 0 0" }}>Réception déjà déclarée le {new Date(v.reception.at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}. Vous pouvez renvoyer vos photos si besoin.</p> : null}

    <section style={card}>
      <H2 n={1}>La plaque du numéro de série</H2>
      <p style={{ margin: "0 0 6px", color: C.grey, fontSize: 14 }}>L’étiquette qui porte le numéro de série à 17 caractères (sous le capot ou au bas du pare-brise). Photo bien nette, sans reflet.</p>
      <Pick title={`Prendre la photo de la plaque${status("plaque")}`} hint="Appareil photo ou galerie" accept="image/*" file={files.plaque} onPick={pick("plaque")} />
      <label style={{ display: "grid", gap: 4, fontSize: 14, fontWeight: 600, marginTop: 8 }}>Numéro de série (VIN){needVin ? "" : <span style={{ fontWeight: 400, color: C.grey }}>facultatif si la photo est bien lisible</span>}
        <input style={{ ...input, fontFamily: "Consolas, Menlo, monospace", letterSpacing: 1, borderColor: needVin ? C.acc : C.line }} value={vin} maxLength={20} autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="17 caractères" onChange={e => setVin(e.target.value.toUpperCase())} /></label>
      {vin ? <small style={{ color: VIN.test(cleanVin(vin)) ? C.ok : C.grey }}>{cleanVin(vin).length}/17 caractères</small> : null}
    </section>

    <section style={card}>
      <H2 n={2}>Le bon de livraison du transporteur</H2>
      <p style={{ margin: "0 0 6px", color: C.grey, fontSize: 14 }}>Le document que le transporteur vous a fait signer.</p>
      <Pick title={`Photo du bon de livraison${status("bon_livraison")}`} hint="Photo ou PDF" file={files.bon_livraison} onPick={pick("bon_livraison")} />
    </section>

    <section style={card}>
      <H2 n={3}>Votre virement instantané</H2>
      <p style={{ margin: "0 0 10px" }}>Faites le virement instantané du montant total, puis ajoutez la capture d’écran de la confirmation.</p>
      <RibCard rib={v.rib} reference={v.reference} total={v.total} />
      <Pick title={`Capture d’écran du virement${status("virement")}`} hint="Photo ou PDF" file={files.virement} onPick={pick("virement")} />
    </section>

    {err ? <p role="alert" style={{ color: C.bad, fontWeight: 600 }}>{err}</p> : null}
    <button type="button" style={{ ...btn, opacity: busy ? 0.7 : 1 }} disabled={!!busy} onClick={submit}>{busy || "Envoyer"}</button>
    <p style={{ margin: "10px 0 0", fontSize: 13, color: C.grey }}>Votre chargeur et vos documents partent dès que le virement est arrivé sur notre compte.</p>
    <p style={{ textAlign: "center", color: C.grey, marginTop: 18 }}>Une question ? <a href="tel:+33689781710" style={{ color: C.acc, fontWeight: 700 }}>{v.phone}</a></p>
    <Signed />
  </Wrap>;
}
