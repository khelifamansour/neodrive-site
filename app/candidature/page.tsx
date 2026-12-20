"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import s from "../devenir-partenaire/partenaire.module.css";
import { COMMON, POSTES, BAC_SUBJECTS, BAC_OPTIONAL, isPoste, type PosteKey, type Question } from "../../lib/hiring";
import RecruitTest, { type TestInfo } from "./RecruitTest";

const DRAFT_KEY = "nd_cand_draft_v1";
type Draft = Record<string, string>;
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
/** Champs du formulaire à sauvegarder (ni fichier, ni champs techniques). */
const draftFields = (f: HTMLFormElement | null): Field[] => f ? (Array.from(f.elements) as Field[]).filter(el => el.name && !["file", "hidden", "submit", "button"].includes(el.type) && el.name !== "website") : [];

export default function CandidaturePage() {
  const [poste, setPoste] = useState<PosteKey | "">("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [pastes, setPastes] = useState(0);
  const [test, setTest] = useState<TestInfo | null>(null);
  const [hiddenTotal, setHiddenTotal] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const [savedAt, setSavedAt] = useState("");
  const draft = useRef<Draft>({}); const dirty = useRef(false); const sidRef = useRef(""); const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Sauvegarde automatique : chaque réponse est gardée sur l'appareil, et sur nos serveurs dès que le test a démarré.
  const collect = useCallback(() => { const d: Draft = { ...draft.current }; for (const el of draftFields(formRef.current)) { const v = el.type === "checkbox" ? ((el as HTMLInputElement).checked ? "oui" : "") : el.value; if (v) d[el.name] = v; else delete d[el.name]; } return d; }, []);
  const saveLocal = useCallback(() => { const p = formRef.current ? String((formRef.current.elements.namedItem("poste") as HTMLInputElement | null)?.value || "") : ""; if (!p) return; draft.current = collect(); dirty.current = true; try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ poste: p, at: Date.now(), fields: draft.current })); setSavedAt(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })); } catch { } }, [collect]);
  const onEdit = useCallback(() => { if (saveTimer.current) clearTimeout(saveTimer.current); saveTimer.current = setTimeout(saveLocal, 700); }, [saveLocal]);
  const pushServer = useCallback(() => { if (!dirty.current || !sidRef.current) return; dirty.current = false; fetch("/api/candidatures/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "draft", sid: sidRef.current, fields: draft.current }), keepalive: true }).catch(() => { dirty.current = true; }); }, []);
  /** Remet le brouillon dans les champs encore vides (jamais par-dessus ce que le candidat vient d'écrire). */
  const applyDraft = useCallback(() => { for (const el of draftFields(formRef.current)) { const v = draft.current[el.name]; if (!v) continue; if (el.type === "checkbox") { if (v === "oui") (el as HTMLInputElement).checked = true; } else if (!el.value) el.value = v; } }, []);
  useEffect(() => { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); if (d?.fields && Date.now() - (d.at || 0) < 30 * 86400000) { draft.current = d.fields; if (isPoste(d.poste) && !isPoste(new URLSearchParams(window.location.search).get("poste"))) setPoste(d.poste); } } catch { } }, []);
  useEffect(() => { if (poste) applyDraft(); }, [poste, test?.scenario, applyDraft]);
  useEffect(() => { sidRef.current = test?.sid || ""; if (test?.draft) { draft.current = { ...test.draft, ...draft.current }; applyDraft(); } }, [test, applyDraft]);
  useEffect(() => { const t = setInterval(pushServer, 15000); const bye = () => { saveLocal(); pushServer(); }; const vis = () => { if (document.visibilityState === "hidden") bye(); }; window.addEventListener("pagehide", bye); document.addEventListener("visibilitychange", vis); return () => { clearInterval(t); window.removeEventListener("pagehide", bye); document.removeEventListener("visibilitychange", vis); }; }, [pushServer, saveLocal]);
  const identity = useCallback(() => { const f = formRef.current; const v = (n: string) => String((f?.elements.namedItem(n) as HTMLInputElement | null)?.value || ""); return { phone: v("phone"), name: v("full_name"), poste: v("poste") }; }, []);
  // Sorties de la page pendant tout le formulaire (onglet, application, écran verrouillé).
  useEffect(() => {
    if (!poste) return; let last = 0;
    const hit = () => { const t = Date.now(); if (t - last > 1500) { last = t; setHiddenTotal(n => n + 1); } };
    const vis = () => { if (document.visibilityState === "hidden") hit(); };
    document.addEventListener("visibilitychange", vis); window.addEventListener("blur", hit);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("blur", hit); };
  }, [poste]);
  useEffect(() => { if (poste && !startedAt) setStartedAt(Date.now()); }, [poste, startedAt]);
  const noPaste = (e: React.ClipboardEvent) => { e.preventDefault(); setPastes(n => n + 1); };
  useEffect(() => { try { const p = new URLSearchParams(window.location.search).get("poste"); if (isPoste(p)) setPoste(p); } catch { } }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(""); saveLocal(); pushServer();
    // Contrôle des champs avec un message lisible : sur téléphone, le contrôle du navigateur bloquait l'envoi sans rien afficher.
    const stop = (el: Field, msg: string) => { setErr(msg); el.scrollIntoView({ block: "center" }); try { el.focus({ preventScroll: true }); } catch { } };
    for (const el of Array.from(e.currentTarget.elements) as Field[]) {
      if (!el.name && el.type !== "checkbox") continue;
      const label = (el.closest("label")?.textContent || el.name).replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim().slice(0, 90);
      if (el.name === "writing" && el.value.trim().length < 500) return stop(el, `La rédaction est trop courte : ${el.value.trim().length} caractères sur 500 au minimum (10 à 15 lignes).`);
      if (!el.checkValidity()) return stop(el, el.validity.valueMissing ? `Il manque une réponse : « ${label} ».` : `Réponse à corriger : « ${label} »${el.type === "email" ? " (adresse e-mail incomplète)" : (el as HTMLInputElement).pattern ? " (écrivez seulement un nombre, par exemple 12,5)" : ""}.`);
    }
    if (!test?.complete) { setErr("Terminez d'abord le test (français, logique et énigmes) avant d'envoyer votre candidature."); return; }
    setState("sending");
    const fd = new FormData(e.currentTarget);
    // Les serveurs refusent les envois de plus de 4,5 Mo : un CV trop lourd (photo de téléphone) bloquait tout le formulaire.
    // Dans ce cas on envoie le formulaire sans le fichier : nous avons déjà le CV reçu via Emploitic.
    const cvFile = fd.get("cv"); let cvDropped = false;
    if (cvFile && typeof cvFile !== "string" && cvFile.size > 3.5 * 1024 * 1024) { fd.delete("cv"); cvDropped = true; }
    let r: Response | null = null;
    for (let i = 0; i < 2 && !r; i++) r = await fetch("/api/candidatures", { method: "POST", body: fd }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (r?.ok && j?.ok) { try { localStorage.removeItem(DRAFT_KEY); } catch { } setState("done"); window.scrollTo({ top: 0 }); if (cvDropped) setErr("Votre CV était trop lourd : nous utiliserons celui reçu via Emploitic."); }
    else { setState("idle"); setErr(j?.error || (!r ? "Connexion interrompue : vérifiez votre réseau (Wi-Fi si possible) puis appuyez de nouveau sur Envoyer. Vos réponses sont conservées." : r.status === 413 ? "Fichier trop lourd : retirez le CV ou envoyez un PDF de moins de 3 Mo, puis réessayez." : `Envoi impossible (erreur ${r.status}), réessayez dans un instant. Vos réponses sont conservées.`)); }
  }
  const field = (q: Question) => <label key={q.id} className={q.type === "long" ? s.full : undefined}>{q.label}{q.required ? " *" : ""}
    {q.type === "choice" ? <select name={q.id} required={q.required} defaultValue=""><option value="" disabled>Choisir…</option>{q.options!.map(o => <option key={o}>{o}</option>)}</select>
      : q.type === "long" ? <textarea name={q.id} rows={4} required={q.required} onPaste={noPaste} /> : <input name={q.id} required={q.required} />}</label>;

  if (state === "done") return <main className={s.page}><section className={s.formSection} style={{ paddingTop: 50 }}><div className={s.done}><b>Merci, votre candidature est bien reçue ✅</b><p>Nous étudions chaque dossier avec attention. Les candidats retenus sont contactés sous 7 jours pour un entretien et une mise en situation.</p></div></section></main>;
  return <main className={s.page}>
    <section className={s.whyTop}>
      <span className={s.eyebrow}>NEODRIVE RECRUTE · FREELANCE · ALGER</span>
      <h1>Rejoignez <em>NeoDrive</em></h1>
      <p style={{ maxWidth: 760, margin: "10px auto 0", background: "#fef3c7", color: "#1f2937", border: "1px solid #fcd34d", borderRadius: 12, padding: "10px 14px", fontSize: 16, fontWeight: 700 }}>⏱ Prévoyez environ 45 minutes au calme, en une seule fois, avant de commencer.</p>
      <p className={s.lead}>Nous avons bien reçu votre candidature sur Emploitic, merci. NeoDrive est une marque française de voitures sans permis électriques neuves, livrées partout en France.</p>
      <figure style={{ maxWidth: 760, margin: "18px auto 6px" }}>
        <img src="/livraisons-clients/livraison-client-04.jpg" alt="Porte-voitures chargé de voitures sans permis NeoDrive" style={{ width: "100%", maxHeight: 420, objectFit: "cover", borderRadius: 16, display: "block" }} />
        <figcaption style={{ fontSize: 13, opacity: 0.8, marginTop: 6 }}>Arrivée d&apos;un porte-voitures NeoDrive : nos voitures sont livrées chez nos clients partout en France.</figcaption>
      </figure>
      <div style={{ maxWidth: 760, background: "#fff7ed", color: "#1f2937", textAlign: "left", border: "1px solid #fed7aa", borderRadius: 16, padding: "14px 16px", margin: "12px auto", fontSize: 15, lineHeight: 1.5 }}><b>Notre sélection est exigeante : nous recherchons des profils brillants.</b><ol style={{ margin: "8px 0 0", paddingLeft: 20 }}><li>Ce formulaire et ses tests (environ 45 min)</li><li>Pour les meilleurs : un test d'excellence chronométré (24 questions, 40 secondes chacune)</li><li>Un entretien téléphonique avec le fondateur</li><li>Une semaine d'essai rémunérée</li><li>La NeoDrive Academy : formation intensive et certifications, avec une rémunération qui évolue avec votre niveau</li></ol></div>
      <div style={{ maxWidth: 760, margin: "18px auto 0", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)", borderRadius: 16, padding: "14px 18px", textAlign: "left", color: "#fff", lineHeight: 1.6 }}>
        <b>Conditions de la mission :</b><br />
        • Statut : <b>prestataire freelance</b> (vous facturez NeoDrive chaque mois), ce n'est pas un contrat salarié.<br />
        • Lieu : <b>en présentiel à Alger</b>.<br />
        • Jours : <b>du lundi au samedi</b>, aux horaires français. Selon les besoins de l'entreprise, le planning peut varier et inclure ponctuellement le <b>dimanche</b>.<br />
        • Rémunération : fixe + primes, à définir en entretien.
      </div>
    </section>
    <section className={s.formSection} style={{ paddingTop: 30 }}>
      <div className={s.heading}><span className={s.eyebrow}>1. CHOISISSEZ LE POSTE</span></div>
      <div className={s.grid} style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))" }}>
        {(Object.keys(POSTES) as PosteKey[]).map(k => <article key={k} className={poste === k ? s.featured : undefined} style={{ cursor: "pointer" }} onClick={() => setPoste(k)}>
          <span className={s.tag}>{poste === k ? "SÉLECTIONNÉ" : "POSTE"}</span><h3 style={{ fontSize: 22 }}>{POSTES[k].title}</h3><p>{POSTES[k].summary}</p></article>)}
      </div>
    </section>
    {poste ? <section className={s.formSection} id="formulaire">
      <div className={s.heading}><span className={s.eyebrow}>2. VOTRE CANDIDATURE</span><h2>{POSTES[poste].short}</h2><p>Comptez environ 45 minutes, en une seule fois. Le copier-coller est désactivé et le temps est mesuré : répondez avec vos propres mots, sans aide extérieure ni outil d’IA.</p></div>
      <div style={{ background: "#b91c1c", color: "#fff", borderRadius: 16, padding: "18px 20px", margin: "0 0 18px", fontSize: 22, fontWeight: 950, lineHeight: 1.3, textAlign: "center" }}>⚠️ À FAIRE SEUL(E), SANS AUCUNE AIDE : NI PERSONNE, NI CHATGPT, NI AUCUN OUTIL D’INTELLIGENCE ARTIFICIELLE.<div style={{ fontSize: 15, fontWeight: 600, marginTop: 6 }}>Le copier-coller est bloqué, le temps est chronométré et les réponses sont vérifiées. Toute réponse rédigée par une IA entraîne l’élimination.</div></div>
      <p style={{ background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0", borderRadius: 12, padding: "10px 14px", margin: "0 0 14px", fontSize: 15, lineHeight: 1.45 }}><b>💾 Vos réponses sont enregistrées automatiquement.</b> En cas de coupure ou de fermeture de la page, rouvrez ce lien sur le même appareil : vous retrouvez vos réponses et vous reprenez le test là où vous étiez.{savedAt ? ` Dernière sauvegarde à ${savedAt}.` : ""}</p>
      <form ref={formRef} className={s.form} onSubmit={submit} onInput={onEdit} onChange={onEdit} noValidate>
        <input type="hidden" name="poste" value={poste} />
        <label>Nom et prénom *<input name="full_name" required /></label>
        <label>Téléphone / WhatsApp *<input name="phone" type="tel" required placeholder="+213 …" /></label>
        <label>E-mail<input name="email" type="email" /></label>
        <label>Ville<input name="city" placeholder="Alger" /></label>
        <label>Diplôme le plus élevé<input name="education" placeholder="Licence commerce, BTS transit…" /></label>
        <label>Années d'expérience sur ce type de poste<input name="experience_years" inputMode="numeric" /></label>
        <label className={s.full}>CV (facultatif, PDF de préférence, 3 Mo max)<input type="file" name="cv" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" /></label>
        <p className={s.full} style={{ margin: "10px 0 0", fontWeight: 900 }}>Conditions de la mission</p>
        {COMMON.map(field)}
        <label>Baccalauréat : filière *<input name="bac_stream" required placeholder="Sciences expérimentales, Gestion…" /></label>
        <label>Année du bac *<input name="bac_year" required inputMode="numeric" placeholder="2018" /></label>
        <label>Moyenne générale au bac (sur 20) *<input name="bac_average" required inputMode="decimal" placeholder="12,45" /></label>
        <p className={s.full} style={{ margin: "4px 0 0", fontSize: 14 }}>Notes du bac obligatoires (même approximatives). Sans votre moyenne et ces notes, la candidature ne peut pas être étudiée.</p>
        {BAC_SUBJECTS.map(([id, l]) => <label key={id}>Note au bac en {l} (sur 20) *<input name={id} required inputMode="decimal" pattern="[0-9]{1,2}([.,][0-9]{1,2})?" /></label>)}
        {BAC_OPTIONAL.map(([id, l]) => <label key={id}>Note au bac en {l} (sur 20, si vous l'avez passée)<input name={id} inputMode="decimal" pattern="[0-9]{1,2}([.,][0-9]{1,2})?" /></label>)}
        <label>Matière principale de votre filière *<input name="bac_main_subject" required placeholder="Sciences naturelles, Gestion…" /></label>
        <label>Note dans cette matière (sur 20) *<input name="bac_main_grade" required inputMode="decimal" /></label>
        <p className={s.full} style={{ margin: "10px 0 0", fontWeight: 900 }}>Votre dernière expérience professionnelle</p>
        <label>Dernier employeur (entreprise) *<input name="emp_company" required /></label>
        <label>Poste occupé *<input name="emp_role" required /></label>
        <label>Dates (de … à …) *<input name="emp_dates" required placeholder="03/2023 – 09/2026" /></label>
        <label>Comment s'est passé votre départ ? *<select name="emp_departure" required defaultValue=""><option value="" disabled>Choisir…</option><option>En bons termes</option><option>Neutre</option><option>Désaccord / conflit</option><option>Je suis toujours en poste</option></select></label>
        <label className={s.full}>Pourquoi avez-vous quitté (ou voulez-vous quitter) cet employeur ? *<textarea name="emp_reason" rows={3} required onPaste={noPaste} /></label>
        <label>Personne de référence chez cet employeur (nom et fonction)<input name="ref_name" placeholder="Mme X, responsable commerciale" /></label>
        <label>Téléphone de la référence<input name="ref_phone" type="tel" /></label>
        <label className={s.check}><input type="checkbox" name="ref_consent" value="oui" /> J'accepte que NeoDrive contacte cette référence.</label>
        <p className={s.full} style={{ margin: "10px 0 0", fontWeight: 900 }}>Test chronométré : français, logique et énigmes (sans calculatrice ni aide extérieure)</p>
        <RecruitTest identity={identity} onInfo={setTest} onPaste={() => setPastes(n => n + 1)} />
        <input type="hidden" name="test_sid" value={test?.sid || ""} /><input type="hidden" name="hidden_total" value={hiddenTotal} />
        <p className={s.full} style={{ margin: "10px 0 0", fontWeight: 900 }}>Rédaction</p>
        {test?.scenario ? <label className={s.full}>{test.scenario} *<textarea name="writing" rows={12} required minLength={500} onPaste={noPaste} /></label>
          : <p className={s.full} style={{ margin: 0, fontSize: 14 }}>Le sujet de la rédaction s&apos;affiche dès que vous démarrez le test ci-dessus.</p>}
        <input type="hidden" name="started_at" value={startedAt} /><input type="hidden" name="paste_count" value={pastes} />
        <p className={s.full} style={{ margin: "10px 0 0", fontWeight: 900 }}>Questions et mises en situation</p>
        {POSTES[poste].questions.map(field)}
        <input className={s.hp} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <label className={s.check}><input type="checkbox" required /> J'accepte que NeoDrive (MK HOLDING) conserve ma candidature 2 ans maximum et l'analyse, y compris avec un outil d'intelligence artificielle, pour ce recrutement. *</label>
        {err ? <p className={s.err}>{err}</p> : null}
        <button className={s.primary} disabled={state === "sending"}>{state === "sending" ? "Envoi et analyse…" : "Envoyer ma candidature"}</button>
      </form>
    </section> : null}
  </main>;
}
