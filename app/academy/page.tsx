"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ARGUMENTAIRE, CHECKLISTS, PARCOURS_TRACKS, PARTS, PASS_MARK, TRACKS, audienceIncludes, trackFor, trackModules, type LessonImage, type Module, type Part, type Track } from "../../lib/academy";
import { ROLEPLAY_MAX_TURNS, ROLEPLAY_PROFILES, SCRIPT_SCENARIOS, findQuestion, isUnlocked } from "../../lib/academy-exercises";
import { LATER_WEEKS, MORNING_ROUTINE, PARCOURS_10_JOURS } from "../../lib/academy-programme";
import { findPractice, practicesFor, type Practice } from "../../lib/academy-practice";
import { MON_SCRIPT_EXERCISES, MON_SCRIPT_MAX_CHARS, MON_SCRIPT_MIN_CHARS, forbiddenWords, monScriptForTrack, type MonScriptExercise } from "../../lib/academy-mon-script";

/* NeoDrive Academy : formation en deux parcours, commercial (closer) et support, selon le rôle du membre (leçons, QCM, argumentaire). Membre : cookie d'équipe + section « academy ». Fondateur : code principal (aperçu de chaque parcours + suivi de l'équipe). */

const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28", soft: "#fff1ea", green: "#15803d", greenBg: "#dcfce7", red: "#b91c1c", redBg: "#fee2e2" };
const btn = (bg = C.ink, small = false): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: small ? "8px 12px" : "13px 18px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: small ? 14 : 16, textDecoration: "none", lineHeight: 1.2 });
const ghost: React.CSSProperties = { ...btn("#fff", true), color: C.ink, border: "1px solid #d8d2c8" };
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: 14 };
const input: React.CSSProperties = { width: "100%", padding: 12, borderRadius: 12, border: "1px solid #d8d2c8", font: "inherit", fontSize: 16, boxSizing: "border-box", background: "#fff" };

type Progress = { module_key: string; best_score: number; last_score: number | null; attempts: number; read_at: string | null; passed_at: string | null };
type Me = { who: "owner" | "member"; name: string; track?: Track };
type Result = { score: number; good: number; total: number; passed: boolean; best: number; attempts: number; firstPass: boolean; results: { chosen: number; correct: number; ok: boolean }[] };
type AiRow = { kind: string; scenario: string | null; score: number | null; created_at: string };
type AdminMember = { id: number; name: string; role: string; track?: Track; active: boolean; progress: Progress[]; ai?: AiRow[]; review?: { total: number; due: number; mastered: number; rate: number | null } };

const isMemberCode = (c: string) => /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(c.toUpperCase());
const shuffle = (n: number) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtDay = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) : "";
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function Academy() {
  const [pc, setPc] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [view, setView] = useState("");
  const [err, setErr] = useState("");
  const [due, setDue] = useState(0);
  /** Parcours affiché en aperçu par le fondateur (un membre voit toujours le parcours de son rôle). */
  const [ownerTrack, setOwnerTrack] = useState<Track>("closer");
  const trackRef = useRef<Track>("closer");

  const api = useCallback(async (body: Record<string, unknown>, p = pc) => {
    const r = await fetch("/api/academy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: p, track: trackRef.current, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (r.status === 401) { setMe(null); throw new Error("Non connecté"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  }, [pc]);

  const loadMe = useCallback(async (p: string) => {
    try { const j = await api({ action: "me" }, p); setMe(j.me); setProgress(j.progress || []); setDue(j.reviewsDue || 0); return true; } catch { return false; }
  }, [api]);

  useEffect(() => {
    (async () => { let p = ""; try { p = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ } setPc(p); await loadMe(p); setReady(true); })();
    const onHash = () => { setView(decodeURIComponent(location.hash.slice(1))); window.scrollTo(0, 0); };
    onHash(); window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Temps de travail : même signal que l'espace équipe (une fois par minute, onglet visible).
  useEffect(() => {
    if (me?.who !== "member") return;
    const ping = () => fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ping", visible: document.visibilityState === "visible" }) }).catch(() => null);
    ping(); const it = setInterval(ping, 60000); return () => clearInterval(it);
  }, [me?.who]);

  const go = (v: string) => { if (location.hash.slice(1) === v) window.scrollTo(0, 0); else location.hash = v; };
  const byKey = useMemo(() => Object.fromEntries(progress.map(p => [p.module_key, p])), [progress]);
  const upsert = (p: Progress) => setProgress(l => [...l.filter(x => x.module_key !== p.module_key), p]);
  const track: Track = me?.who === "member" ? (me.track || "closer") : ownerTrack;
  useEffect(() => { trackRef.current = track; }, [track]);
  const MODULES = useMemo(() => trackModules(track), [track]);
  const PARCOURS = PARCOURS_TRACKS[track];
  /** Parcours verrouillé : un membre n'ouvre un module que si le précédent est validé. Le fondateur voit tout. */
  const open = (i: number) => me?.who !== "member" || isUnlocked(MODULES, i, k => !!byKey[k]?.passed_at);

  if (!ready) return <Shell><p style={{ color: C.mute }}>Chargement…</p></Shell>;
  if (!me) return <Shell><Login onOwner={async c => { if (await loadMe(c)) { try { sessionStorage.setItem("nd_pc", c); } catch { /* privé */ } setPc(c); return true; } return false; }} onMember={async () => loadMe("")} /></Shell>;

  const [kind, key] = view.split(":");
  const mod = MODULES.find(m => m.key === key);
  const idx = mod ? MODULES.indexOf(mod) : -1;

  if ((kind === "module" || kind === "qcm") && mod && !open(idx)) return <Shell me={me}><Locked mod={mod} prev={MODULES[idx - 1]} go={go} /></Shell>;
  if (kind === "revision") return <Shell me={me}><RevisionView api={api} owner={me.who === "owner"} go={go} onDone={left => setDue(left)} /></Shell>;
  if (kind === "script" && track === "closer") return <Shell me={me}><ScriptView go={go} pc={pc} /></Shell>;
  if (kind === "monscript") return <Shell me={me}><MonScriptView go={go} pc={pc} exKey={key} track={track} /></Shell>;
  if (kind === "question") return <Shell me={me}><QuestionView go={go} pc={pc} /></Shell>;
  if (kind === "exos") return <Shell me={me}><PracticeList track={track} go={go} /></Shell>;
  if (kind === "exo" && findPractice(key)) return <Shell me={me}><PracticeView key={key} ex={findPractice(key)!} list={practicesFor(track)} go={go} done={errors => api({ action: "practice_done", practice: key, errors }).catch(() => null)} /></Shell>;
  if (kind === "roleplay") return <Shell me={me}><RoleplayView go={go} pc={pc} /></Shell>;
  if (kind === "module" && mod) return <Shell me={me}>
    <LessonView mod={mod} n={idx + 1} total={MODULES.length} p={byKey[mod.key]} onOpen={() => { if (me.who === "member" && !byKey[mod.key]?.read_at) { api({ action: "read", module: mod.key }).catch(() => null); upsert({ ...(byKey[mod.key] || { module_key: mod.key, best_score: 0, last_score: null, attempts: 0, passed_at: null }), read_at: new Date().toISOString() }); } }} go={go} />
  </Shell>;
  if (kind === "qcm" && mod) return <Shell me={me}>
    <QuizView key={mod.key} mod={mod} n={idx + 1} next={MODULES[idx + 1]} owner={me.who === "owner"} go={go} feedback={f => api({ action: "module_feedback", module: mod.key, ...f })} submit={async answers => {
      const j: Result = await api({ action: "submit", module: mod.key, answers });
      const cur = byKey[mod.key];
      upsert({ module_key: mod.key, best_score: j.best, last_score: j.score, attempts: j.attempts, read_at: cur?.read_at || new Date().toISOString(), passed_at: cur?.passed_at || (j.passed ? new Date().toISOString() : null) });
      return j;
    }} />
  </Shell>;
  if (kind === "argumentaire") return <Shell me={me}><Argumentaire go={go} /></Shell>;
  if (kind === "suivi" && me.who === "owner") return <Shell me={me}><TeamProgress api={api} /></Shell>;
  const T = TRACKS[track];

  const passed = MODULES.filter(m => byKey[m.key]?.passed_at).length;
  const first = me.name.split(/\s+/)[0];
  const nextMod = MODULES.find(m => !byKey[m.key]?.passed_at);
  return <Shell me={me}>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    <h1 style={{ fontSize: 28, margin: "14px 0 6px" }}>🎓 NeoDrive Academy</h1>
    <p style={{ fontSize: 17, lineHeight: 1.55, margin: "0 0 12px" }}>{me.who === "owner" ? "Aperçu fondateur : vous voyez la formation comme un membre de l’équipe. Vos réponses aux QCM ne sont pas enregistrées." : <>Bienvenue {first} ! {T.welcome} Lisez chaque module, puis passez son QCM : il faut <b>{PASS_MARK} %</b> de bonnes réponses pour le valider. Vous pouvez recommencer autant de fois que nécessaire.</>}</p>

    {me.who === "owner" ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", margin: "0 0 12px" }}>
      <span style={{ color: C.mute, fontSize: 14 }}>Parcours affiché :</span>
      {(Object.keys(TRACKS) as Track[]).map(t => <button key={t} onClick={() => { setOwnerTrack(t); trackRef.current = t; }} style={{ ...btn(track === t ? C.ink : "#fff", true), color: track === t ? "#fff" : C.ink, border: `1px solid ${track === t ? C.ink : "#d8d2c8"}` }}>{TRACKS[t].label}</button>)}
    </div> : null}

    <p style={{ ...card, margin: "0 0 12px", background: C.soft, borderColor: "#f8c8b0", fontSize: 17, lineHeight: 1.5 }}>🎯 {T.focus}</p>

    {track === "closer" ? <TenDayProgram who={me.name} modules={MODULES} byKey={byKey} open={i => open(i)} go={go} /> : null}

    {me.who === "owner" || due > 0 || passed > 0 ? <div style={{ ...card, marginBottom: 12, background: due ? "#fffbeb" : "#fff", borderColor: due ? "#fcd34d" : C.line }}>
      <b style={{ fontSize: 17 }}>🔁 Révisions du jour</b>
      <p style={{ margin: "4px 0 10px", color: C.mute, fontSize: 15 }}>{me.who === "owner" ? `Aperçu : 10 questions tirées des modules prioritaires du parcours ${T.label.toLowerCase()}.` : due ? <>Vous avez <b style={{ color: C.ink }}>{due} question{due > 1 ? "s" : ""}</b> à revoir aujourd’hui. Les questions ratées reviennent plus souvent ; les bonnes reviennent à J+3, J+7, J+14, puis J+30.</> : "Rien à revoir aujourd’hui : bravo ! Les prochaines révisions arrivent automatiquement."}</p>
      {me.who === "owner" || due ? <button onClick={() => go("revision")} style={{ ...btn(C.brand), width: "100%" }}>Commencer ma révision</button> : null}
    </div> : null}

    {me.who === "member" ? <div style={{ ...card, marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 700 }}><span>Votre progression</span><span>{passed} / {MODULES.length} modules validés</span></div>
      <div style={{ height: 10, background: "#eee8df", borderRadius: 99, marginTop: 8, overflow: "hidden" }}><div style={{ width: `${(passed / MODULES.length) * 100}%`, height: "100%", background: passed === MODULES.length ? C.green : C.brand, borderRadius: 99, transition: "width .4s" }} /></div>
      {passed === MODULES.length ? <p style={{ margin: "10px 0 0", color: C.green, fontWeight: 700 }}>🎉 Bravo, vous avez validé toute la formation !</p> : nextMod ? <button onClick={() => go(`module:${nextMod.key}`)} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{passed ? "Continuer" : "Commencer"} : module {MODULES.indexOf(nextMod) + 1}</button> : null}
    </div> : null}

    <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", marginBottom: 14 }}>
      <button onClick={() => go("argumentaire")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: C.soft, borderColor: "#f8c8b0" }}>
        <b style={{ fontSize: 17 }}>💡 Argumentaire</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Objection → réponse. À garder ouvert pendant les appels.</span>
      </button>
      {track === "closer" ? <button onClick={() => go("script")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink }}>
        <b style={{ fontSize: 17 }}>✍️ Écris ton script</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Écrivez ou dictez votre appel : l’IA le corrige et le note sur 20.</span>
      </button> : null}
      {track === "closer" ? <button onClick={() => go("monscript")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: "#fffdf5", borderColor: "#fcd34d" }}>
        <b style={{ fontSize: 17 }}>✍️ Mon script</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Écrivez VOS phrases (accroche, Leboncoin, « pourquoi moins cher », closing), gardez-les et améliorez-les. Correction par l’IA.</span>
      </button> : null}
      {track === "pros" ? <button onClick={() => go("monscript")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: "#fffdf5", borderColor: "#fcd34d" }}>
        <b style={{ fontSize: 17 }}>✍️ Mon script (semaine 1)</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Semaine 1, entraînement particuliers : écrivez VOS phrases (accroche, Leboncoin, « pourquoi moins cher », closing). Correction par l’IA.</span>
      </button> : null}
      {track === "support" || track === "logistique" ? <button onClick={() => go("monscript")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: "#fffdf5", borderColor: "#fcd34d" }}>
        <b style={{ fontSize: 17 }}>✍️ Mon script de vente</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Exercices écrits : écrivez VOS phrases pour rappeler un client (accroche, Leboncoin, « pourquoi moins cher », « je vais réfléchir », closing). Enregistrées, corrigées par l’IA.</span>
      </button> : null}
      {track === "pros" ? <button onClick={() => go("monscript:strategie-pros")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: "#fffdf5", borderColor: "#fcd34d" }}>
        <b style={{ fontSize: 17 }}>✍️ Ma stratégie pros</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Semaine 2 : écrivez VOTRE stratégie revendeurs (catégories, critères, régions, méthode de la semaine), gardez-la et améliorez-la. Correction par l’IA.</span>
      </button> : null}
      {practicesFor(track).length ? <button onClick={() => go("exos")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: "#eff6ff", borderColor: "#93c5fd" }}>
        <b style={{ fontSize: 17 }}>🎯 Exercices guidés dans l’outil</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Des extraits de votre espace, avec ses vrais boutons : vous cliquez, le système vous corrige. Rien n’est envoyé. À faire dès le premier jour.</span>
      </button> : null}
      <button onClick={() => go("question")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, background: "#f0fdf4", borderColor: "#86efac" }}>
        <b style={{ fontSize: 17 }}>❓ Poser une question</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Un doute sur quoi répondre ou quoi faire ? L’assistant répond avec les règles de NeoDrive. S’il ne sait pas, la question est transmise au fondateur.</span>
      </button>
      <button onClick={() => go("roleplay")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink }}>
        <b style={{ fontSize: 17 }}>🎭 Entraînement aux objections</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Un client joué par l’IA vous oppose ses objections. Bilan noté à la fin.</span>
      </button>
      {me.who === "owner" ? <button onClick={() => go("suivi")} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink }}>
        <b style={{ fontSize: 17 }}>📊 Suivi de l’équipe</b><br /><span style={{ color: C.mute, fontSize: 14 }}>Modules lus, validés, meilleurs scores.</span>
      </button> : null}
    </div>

    <h2 style={{ fontSize: 19, margin: "18px 0 8px" }}>🧭 Votre parcours {track === "support" ? "de chargée de support" : track === "logistique" ? "de coordinatrice logistique" : track === "pros" ? "de commercial pros" : "de commercial"}</h2>
    <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>{PARCOURS.map((step, si) => {
      const mods = step.modules.map(k => MODULES.find(m => m.key === k)!).filter(Boolean);
      const done = mods.filter(m => byKey[m.key]?.passed_at).length;
      const started = mods.some(m => byKey[m.key]?.read_at || byKey[m.key]?.attempts);
      const target = mods.find(m => !byKey[m.key]?.passed_at) || mods[0];
      const unlocked = open(MODULES.indexOf(target));
      const st = me.who !== "member" ? null : done === mods.length ? { t: "✅ Validé", fg: C.green, bg: C.greenBg } : !unlocked ? { t: "🔒 Verrouillé", fg: "#777", bg: "#f1f1f1" } : started || done ? { t: `En cours · ${done}/${mods.length}`, fg: "#075985", bg: "#e0f2fe" } : { t: "À faire", fg: "#555", bg: "#f1f1f1" };
      return <li key={si}><button onClick={() => go(`module:${target.key}`)} style={{ ...card, width: "100%", display: "flex", gap: 10, alignItems: "center", textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, padding: "10px 12px", opacity: unlocked ? 1 : .6 }}>
        <span style={{ width: 30, height: 30, flex: "none", borderRadius: 99, background: st?.t.startsWith("✅") ? C.green : C.brand, color: "#fff", display: "grid", placeItems: "center", fontWeight: 800 }}>{si + 1}</span>
        <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 16 }}>{step.title}</b><br /><span style={{ color: C.mute, fontSize: 13 }}>{mods.map(m => m.title).join(" · ")}</span></span>
        {st ? <span style={{ flex: "none", background: st.bg, color: st.fg, borderRadius: 99, padding: "3px 9px", fontSize: 12, fontWeight: 700 }}>{st.t}</span> : null}
      </button></li>;
    })}</ol>

    <h2 style={{ fontSize: 19, margin: "18px 0 8px" }}>Les {MODULES.length} modules</h2>
    <div style={{ display: "grid", gap: 8 }}>{MODULES.map((m, i) => {
      /* Le Démarrage express (jour 1) a son propre en-tête, avant la partie A. */
      const partOf = (x: Module): Part | "start" => x.key === "demarrage" ? "start" : x.part || "B";
      const part = partOf(m);
      const info = part === "start" ? { title: "Jour 1 · Démarrage express", summary: "Le module à lire en premier : opérationnel dès cet après-midi." } : PARTS[part];
      const head = (track === "closer" || track === "pros") && (i === 0 || partOf(MODULES[i - 1]) !== part) ? <div key={`part-${part}`} style={{ margin: i ? "14px 0 0" : 0 }}><b style={{ fontSize: 17, color: C.brand }}>{info.title}</b><br /><span style={{ color: C.mute, fontSize: 14 }}>{info.summary}</span></div> : null;
      const p = byKey[m.key];
      const st = p?.passed_at ? { t: `✅ Validé · ${p.best_score} %`, bg: C.greenBg, fg: C.green } : !open(i) ? { t: "🔒 Verrouillé : validez le module précédent", bg: "#f1f1f1", fg: "#777" } : p?.attempts ? { t: `À revoir · meilleur ${p.best_score} %`, bg: C.redBg, fg: C.red } : p?.read_at ? { t: "📖 Lu · QCM à passer", bg: "#e0f2fe", fg: "#075985" } : { t: "À lire", bg: "#f1f1f1", fg: "#555" };
      return [head, <button key={m.key} onClick={() => { setErr(""); go(`module:${m.key}`); }} style={{ ...card, display: "flex", gap: 12, alignItems: "flex-start", textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, width: "100%", opacity: open(i) ? 1 : .6 }}>
        <span style={{ fontSize: 28, lineHeight: 1 }} aria-hidden>{m.icon}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ color: C.brand, fontWeight: 800, fontSize: 12, letterSpacing: .5 }}>MODULE {i + 1}</span><br />
          <b style={{ fontSize: 17 }}>{m.title}</b><br />
          <span style={{ color: C.mute, fontSize: 14 }}>{m.summary}</span><br />
          {me.who === "member" ? <span style={{ display: "inline-block", marginTop: 6, background: st.bg, color: st.fg, borderRadius: 99, padding: "3px 10px", fontSize: 13, fontWeight: 700 }}>{st.t}</span> : <span style={{ display: "inline-block", marginTop: 6, color: "#888", fontSize: 13 }}>{m.lessons.length} leçons · QCM de {m.quiz.length} questions</span>}
        </span>
      </button>];
    })}</div>

    <h2 style={{ fontSize: 19, margin: "18px 0 8px" }}>✅ Le récapitulatif</h2>
    <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))" }}>{CHECKLISTS.filter(c => audienceIncludes(c.audience, track)).map(c => <section key={c.title} style={card}>
      <h3 style={{ fontSize: 17, margin: "0 0 6px" }}>{c.title}</h3>
      <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.5 }}>{c.items.map((t, j) => <li key={j} style={{ margin: "4px 0" }}>{t}</li>)}</ul>
    </section>)}</div>
  </Shell>;
}

function Shell({ children, me }: { children: React.ReactNode; me?: Me | null }) {
  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "16px 16px 80px", boxSizing: "border-box" }}>
      <div role="note" style={{ background: "#c0392b", color: "#fff", borderRadius: 12, padding: "10px 12px", marginBottom: 10, fontSize: 14, fontWeight: 700, lineHeight: 1.35 }}>⛔ Règle : un client qui a réservé n&apos;est plus appelé par l&apos;équipe. La direction s&apos;en occupe (confirmation ferme comprise), l&apos;équipe organise la logistique. Cette règle passe avant le texte des modules.</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
        <a href="/academy#" style={{ display: "flex", alignItems: "center", gap: 10, color: C.ink, textDecoration: "none", minWidth: 0 }}>
          <span style={{ width: 36, height: 36, flex: "none", borderRadius: 10, background: C.brand, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 18 }}>N</span>
          <b style={{ fontSize: 18, whiteSpace: "nowrap" }}>Academy</b>
          {me ? <span style={{ color: C.mute, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>· {me.name}</span> : null}
        </a>
        <a href="/organisation" style={{ color: C.mute, fontSize: 14, whiteSpace: "nowrap" }}>← Organisation</a>
      </div>
      {children}
    </div>
  </main>;
}

function Login({ onOwner, onMember }: { onOwner: (c: string) => Promise<boolean>; onMember: () => Promise<boolean> }) {
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const memberLogin = async (c: string) => {
    const r = await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", code: c }) });
    const j = await r.json().catch(() => ({ ok: false }));
    if (j.ok) { try { sessionStorage.removeItem("nd_pc"); } catch { /* privé */ } }
    return { ok: !!j.ok, error: j.error as string | undefined, status: r.status };
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    const c = code.trim();
    try {
      if (isMemberCode(c)) {
        const m = await memberLogin(c.toUpperCase());
        if (m.ok) { if (!(await onMember())) setMsg("La NeoDrive Academy n’est pas encore ouverte pour vous. Demandez à Mansour de cocher « NeoDrive Academy »."); return; }
        if (m.status === 403) { setMsg(m.error || "Accès désactivé."); return; }
      }
      if (await onOwner(c)) return;
      setMsg("Code incorrect. Vérifiez-le ou demandez un nouveau code à Mansour.");
    } finally { setBusy(false); }
  };
  return <>
    <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>🎓 NeoDrive Academy</h1>
    <p style={{ fontSize: 16, lineHeight: 1.55 }}>La formation de l’équipe NeoDrive. Connectez-vous avec votre code personnel.</p>
    <form onSubmit={submit} style={{ ...card, maxWidth: 420 }}>
      <label style={{ display: "block", fontWeight: 700, marginBottom: 8 }}>Votre code d’accès</label>
      <input value={code} onChange={e => setCode(e.target.value)} type="password" autoComplete="off" autoFocus placeholder="Ex. : ABCDE-FGH23" style={input} />
      <button disabled={busy || code.trim().length < 4} style={{ ...btn(C.brand), width: "100%", marginTop: 12 }}>{busy ? "Vérification…" : "Entrer"}</button>
      {msg ? <p style={{ color: C.red, fontWeight: 600 }}>{msg}</p> : null}
      <p style={{ color: C.mute, fontSize: 13, marginBottom: 0 }}>Le code est personnel : ne le partagez pas. Vous êtes déjà connecté(e) sur <a href="/organisation" style={{ color: C.brand, fontWeight: 700 }}>l’espace Organisation</a> ? Rechargez simplement cette page.</p>
    </form>
  </>;
}

function LessonView({ mod, n, total, p, onOpen, go }: { mod: Module; n: number; total: number; p?: Progress; onOpen: () => void; go: (v: string) => void }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onOpen(); }, [mod.key]);
  return <article style={{ fontSize: 17, lineHeight: 1.6 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <div style={{ color: C.brand, fontWeight: 800, fontSize: 13, marginTop: 14 }}>MODULE {n} / {total}</div>
    <h1 style={{ fontSize: 26, lineHeight: 1.25, margin: "4px 0 6px" }}>{mod.icon} {mod.title}</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 16 }}>{mod.summary}{p?.passed_at ? <b style={{ color: C.green }}> · ✅ Validé ({p.best_score} %)</b> : null}</p>
    <ListenModule key={mod.key} mod={mod} />

    {mod.lessons.map((l, i) => <section key={i} style={{ ...card, marginTop: 10 }}>
      <h2 style={{ fontSize: 19, margin: "0 0 6px" }}>{i + 1}. {l.title}</h2>
      {l.image ? <LessonImages images={Array.isArray(l.image) ? l.image : [l.image]} /> : null}
      {(l.text || []).map((t, j) => <p key={j} style={{ margin: "6px 0" }}>{t}</p>)}
      {l.list?.length ? <ul style={{ margin: "6px 0 0", paddingLeft: 20 }}>{l.list.map((t, j) => <li key={j} style={{ margin: "4px 0" }}>{t}</li>)}</ul> : null}
    </section>)}

    <section style={{ ...card, marginTop: 14, background: "#f0fdf4", borderColor: "#bbf7d0" }}>
      <h2 style={{ fontSize: 18, margin: "0 0 6px", color: C.green }}>🗣️ Les phrases clés</h2>
      <ul style={{ margin: 0, paddingLeft: 20 }}>{mod.say.map((t, j) => <li key={j} style={{ margin: "6px 0" }}>{t}</li>)}</ul>
    </section>
    <section style={{ ...card, marginTop: 10, background: "#fef2f2", borderColor: "#fecaca" }}>
      <h2 style={{ fontSize: 18, margin: "0 0 6px", color: C.red }}>🚫 Ce qu’on ne dit / ne promet jamais</h2>
      <ul style={{ margin: 0, paddingLeft: 20 }}>{mod.never.map((t, j) => <li key={j} style={{ margin: "6px 0" }}>{t}</li>)}</ul>
    </section>

    <div style={{ ...card, marginTop: 14, textAlign: "center" }}>
      <p style={{ margin: "0 0 10px" }}>Prêt(e) ? Le QCM compte <b>{mod.quiz.length} questions</b>. Il faut <b>{PASS_MARK} %</b> pour valider.</p>
      <button onClick={() => go(`qcm:${mod.key}`)} style={{ ...btn(C.brand), width: "100%", maxWidth: 360 }}>📝 Passer le QCM</button>
    </div>
  </article>;
}

/* ───────────── Mode écoute : lecture à voix haute du module (API du navigateur, voix française, sans service externe) ───────────── */

/** Texte à lire, paragraphe par paragraphe (une phrase longue par énoncé : certains navigateurs coupent les énoncés trop longs). */
function moduleSpeech(mod: Module): { lesson: number; text: string }[] {
  const clean = (t: string) => t.replace(/\p{Extended_Pictographic}/gu, "").replace(/[«»]/g, "").replace(/→/g, " : ").replace(/\s+/g, " ").trim();
  const out: { lesson: number; text: string }[] = [{ lesson: -1, text: clean(`${mod.title}. ${mod.summary}`) }];
  mod.lessons.forEach((l, i) => {
    out.push({ lesson: i, text: clean(`Leçon ${i + 1}. ${l.title}.`) });
    for (const t of [...(l.text || []), ...(l.list || [])]) if (clean(t)) out.push({ lesson: i, text: clean(t) });
  });
  if (mod.say.length) { out.push({ lesson: mod.lessons.length, text: "Les phrases clés." }); mod.say.forEach(t => out.push({ lesson: mod.lessons.length, text: clean(t) })); }
  if (mod.never.length) { out.push({ lesson: mod.lessons.length + 1, text: "Ce qu’on ne dit, ou ne promet, jamais." }); mod.never.forEach(t => out.push({ lesson: mod.lessons.length + 1, text: clean(t) })); }
  return out.filter(x => x.text);
}

/** Bouton « Écouter le module » : window.speechSynthesis, voix fr-FR si le navigateur en a une ; Pause / Reprendre / Arrêter. */
function ListenModule({ mod }: { mod: Module }) {
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [pos, setPos] = useState(0); const [rate, setRate] = useState(1); const [msg, setMsg] = useState("");
  const parts = useMemo(() => moduleSpeech(mod), [mod]);
  const run = useRef(0); const rateRef = useRef(1);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  // Arrêt de la lecture en quittant la page du module.
  useEffect(() => () => { run.current++; try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } }, []);
  const voice = () => {
    try {
      const vs = window.speechSynthesis.getVoices();
      return vs.find(v => v.lang === "fr-FR" && v.localService) || vs.find(v => v.lang === "fr-FR") || vs.find(v => v.lang?.toLowerCase().startsWith("fr")) || null;
    } catch { return null; }
  };
  const speakFrom = (i: number, id: number) => {
    if (id !== run.current) return;
    if (i >= parts.length) { setState("idle"); setPos(0); return; }
    setPos(i);
    const u = new SpeechSynthesisUtterance(parts[i].text);
    u.lang = "fr-FR"; u.rate = rateRef.current; const v = voice(); if (v) u.voice = v;
    u.onend = () => speakFrom(i + 1, id);
    u.onerror = e => { if (id === run.current && e.error !== "interrupted" && e.error !== "canceled") { setState("idle"); setMsg("La lecture s’est arrêtée. Réessayez, ou vérifiez le volume et la voix française de votre appareil."); } };
    window.speechSynthesis.speak(u);
  };
  const start = (from = 0) => {
    if (!supported) { setMsg("La lecture à voix haute n’est pas disponible dans ce navigateur. Essayez Chrome, Safari ou Edge."); return; }
    const id = ++run.current; setMsg("");
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    if (!voice()) setMsg("Aucune voix française trouvée sur cet appareil : la lecture utilise la voix par défaut.");
    setState("playing"); speakFrom(from, id);
  };
  const pause = () => { try { window.speechSynthesis.pause(); setState("paused"); } catch { /* ignore */ } };
  const resume = () => { try { window.speechSynthesis.resume(); setState("playing"); } catch { start(pos); } };
  const stop = () => { run.current++; try { window.speechSynthesis.cancel(); } catch { /* ignore */ } setState("idle"); setPos(0); };
  const changeRate = (r: number) => { rateRef.current = r; setRate(r); if (state !== "idle") start(pos); };
  const cur = parts[pos]; const where = state === "idle" || !cur ? "" : cur.lesson < 0 ? "Introduction" : cur.lesson < mod.lessons.length ? `Leçon ${cur.lesson + 1} / ${mod.lessons.length} : ${mod.lessons[cur.lesson].title}` : cur.lesson === mod.lessons.length ? "Les phrases clés" : "Ce qu’on ne dit jamais";
  return <div style={{ ...card, margin: "0 0 10px", background: "#f8fafc" }}>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      {state === "idle" ? <button type="button" onClick={() => start(0)} style={btn(C.ink, true)}>🔊 Écouter le module</button> : null}
      {state === "playing" ? <button type="button" onClick={pause} style={btn(C.ink, true)}>⏸ Pause</button> : null}
      {state === "paused" ? <button type="button" onClick={resume} style={btn(C.brand, true)}>▶️ Reprendre</button> : null}
      {state !== "idle" ? <button type="button" onClick={stop} style={ghost}>⏹ Arrêter</button> : null}
      <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 14, color: C.mute }}>Vitesse
        <select value={rate} onChange={e => changeRate(Number(e.target.value))} style={{ font: "inherit", fontSize: 14, padding: "6px 8px", borderRadius: 10, border: "1px solid #d8d2c8", background: "#fff" }}>
          <option value={0.85}>lente</option><option value={1}>normale</option><option value={1.15}>rapide</option>
        </select>
      </label>
    </div>
    {where ? <p style={{ margin: "8px 0 0", fontSize: 14, color: C.mute }}>{state === "paused" ? "En pause · " : "Lecture · "}{where}</p> : <p style={{ margin: "6px 0 0", fontSize: 14, color: C.mute }}>Écoutez le module (par exemple en marchant ou dans les transports), puis relisez-le avant le QCM.</p>}
    {msg ? <p style={{ margin: "6px 0 0", fontSize: 14, color: C.red }}>{msg}</p> : null}
  </div>;
}

/* ───────────── Parcours 10 jours (nouveaux commerciaux particuliers) ───────────── */

/* Les clés du parcours 10 jours doivent exister (scénarios, profils, modules du parcours commercial) : erreur visible dès le chargement. */
for (const d of PARCOURS_10_JOURS) {
  const keys = trackModules("closer").map(m => m.key);
  for (const k of [...d.modules, ...(d.reecouter || [])]) if (!keys.includes(k)) throw new Error(`Parcours 10 jours : module inconnu ${k}`);
  if (!SCRIPT_SCENARIOS.some(s => s.id === d.script)) throw new Error(`Parcours 10 jours : scénario inconnu ${d.script}`);
  if (!ROLEPLAY_PROFILES.some(p => p.id === d.roleplay)) throw new Error(`Parcours 10 jours : profil inconnu ${d.roleplay}`);
  for (const k of d.monScript || []) if (!MON_SCRIPT_EXERCISES.some(e => e.key === k)) throw new Error(`Parcours 10 jours : exercice « Mon script » inconnu ${k}`);
}

/** Jour 1 (Démarrage express + premiers appels), jours 2 à 10 le matin avant les appels, puis les semaines 3 et 4. Case « fait » par jour, gardée dans ce navigateur. */
function TenDayProgram({ who, modules, byKey, open, go }: { who: string; modules: Module[]; byKey: Record<string, Progress>; open: (i: number) => boolean; go: (v: string) => void }) {
  const storeKey = `nd_academy_10jours:${who}`;
  // Lecture directe : ce bloc n'est affiché qu'après la connexion, jamais au rendu serveur.
  const [done, setDone] = useState<number[]>(() => {
    try { const v = JSON.parse(localStorage.getItem(storeKey) || "[]"); return Array.isArray(v) ? v.filter(n => typeof n === "number") : []; } catch { return []; /* stockage indisponible */ }
  });
  const [show, setShow] = useState<boolean>(() => { try { return localStorage.getItem(`${storeKey}:replie`) !== "1"; } catch { return true; } });
  const toggle = (d: number) => setDone(l => {
    const n = l.includes(d) ? l.filter(x => x !== d) : [...l, d].sort((x, y) => x - y);
    try { localStorage.setItem(storeKey, JSON.stringify(n)); } catch { /* stockage indisponible */ }
    return n;
  });
  const fold = (v: boolean) => { setShow(v); try { localStorage.setItem(`${storeKey}:replie`, v ? "0" : "1"); } catch { /* ignore */ } };
  const title = (k: string) => modules.find(m => m.key === k);
  const sc = (id: string) => SCRIPT_SCENARIOS.find(s => s.id === id)?.title || id;
  const rp = (id: string) => ROLEPLAY_PROFILES.find(p => p.id === id)?.label || id;
  const nextDay = PARCOURS_10_JOURS.find(d => !done.includes(d.day))?.day;
  const link: React.CSSProperties = { background: "none", border: 0, padding: 0, font: "inherit", color: C.brand, textDecoration: "underline", cursor: "pointer" };
  return <section style={{ ...card, marginBottom: 12, borderColor: "#fcd34d", background: "#fffdf5" }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
      <b style={{ fontSize: 18 }}>📅 Parcours 10 jours</b>
      <button type="button" onClick={() => fold(!show)} style={ghost}>{show ? "Replier" : "Afficher"}</button>
    </div>
    <p style={{ margin: "4px 0 0", color: C.mute, fontSize: 15 }}>{done.length} / {PARCOURS_10_JOURS.length} jours faits. Jour 1 : le Démarrage express le matin, vos premiers appels l’après-midi. Jours 2 à 10 : 1 à 2 h chaque matin AVANT les appels, un thème par jour. Les techniques des jours précédents reviennent volontairement : c’est la répétition qui les ancre.</p>
    {!show ? null : <>
      <div style={{ ...card, marginTop: 10, background: "#fff" }}>
        <b>☀️ La routine du matin (jours 2 à 10)</b>
        <ol style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 15, lineHeight: 1.5 }}>{MORNING_ROUTINE.map((t, i) => <li key={i} style={{ margin: "3px 0" }}>{t}</li>)}</ol>
      </div>
      <ol style={{ listStyle: "none", padding: 0, margin: "10px 0 0", display: "grid", gap: 8 }}>{PARCOURS_10_JOURS.map(d => {
        const isDone = done.includes(d.day);
        return <li key={d.day} style={{ ...card, background: isDone ? C.greenBg : "#fff", borderColor: isDone ? "#86efac" : d.day === nextDay ? C.brand : C.line }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <label style={{ display: "inline-flex", gap: 6, alignItems: "center", flex: "none", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" checked={isDone} onChange={() => toggle(d.day)} style={{ width: 20, height: 20, accentColor: C.green }} /> Fait
            </label>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ fontSize: 16 }}>Jour {d.day} · {d.title}</b>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", margin: "4px 0 6px" }}>{d.focus.map(f => <span key={f} style={{ background: C.soft, color: C.brand, borderRadius: 99, padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>{f}</span>)}</div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: 1.5 }}>
                <li>📖 Lire ou écouter 🔊, puis valider le QCM : {d.modules.map((k, j) => { const m = title(k); const i = m ? modules.indexOf(m) : -1; const ok = !!byKey[k]?.passed_at; return <span key={k}>{j ? " · " : ""}{m ? <button type="button" onClick={() => go(`module:${k}`)} style={{ ...link, color: ok ? C.green : i >= 0 && open(i) ? C.brand : C.mute }}>{ok ? "✅ " : i >= 0 && !open(i) ? "🔒 " : ""}{m.title}</button> : k}</span>; })}</li>
                {d.reecouter?.length ? <li>🔊 Réécouter : {d.reecouter.map((k, j) => <span key={k}>{j ? " · " : ""}<button type="button" onClick={() => go(`module:${k}`)} style={link}>{title(k)?.title || k}</button></span>)}</li> : null}
                {d.revision.map((r, j) => <li key={j}>🔁 {r}</li>)}
                {d.monScript?.length ? <li>📝 Mon script, à écrire avec vos mots : {d.monScript.map((k, j) => <span key={k}>{j ? " · " : ""}<button type="button" onClick={() => go(`monscript:${k}`)} style={link}>{MON_SCRIPT_EXERCISES.find(e => e.key === k)?.title || k}</button></span>)}</li> : null}
                <li>✍️ Script corrigé par l’IA : <button type="button" onClick={() => go("script")} style={link}>{sc(d.script)}</button></li>
                <li>🎭 Jeu de rôle IA : <button type="button" onClick={() => go("roleplay")} style={link}>{rp(d.roleplay)}</button></li>
              </ul>
              <p style={{ margin: "6px 0 0", fontSize: 14, color: "#444" }}>💡 {d.tip}</p>
            </div>
          </div>
        </li>;
      })}</ol>
      <p style={{ margin: "8px 0 0", fontSize: 14, color: C.mute }}>Pas fini un jour ? Continuez le lendemain matin, sans sauter les appels : l’ordre compte plus que la vitesse (un module s’ouvre quand le précédent est validé).</p>
      <div style={{ ...card, marginTop: 10, background: "#fff" }}>
        <b>📆 Semaines 3 et 4</b>
        <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 15, lineHeight: 1.5 }}>{LATER_WEEKS.map((t, i) => <li key={i} style={{ margin: "3px 0" }}>{t}</li>)}</ul>
      </div>
    </>}
  </section>;
}

/** Photos d'une leçon : pleine largeur sur mobile, en grille dès que l'écran le permet. */
function LessonImages({ images }: { images: LessonImage[] }) {
  const many = images.length > 1;
  return <div style={{ display: "grid", gap: 8, gridTemplateColumns: many ? "repeat(auto-fit, minmax(min(100%, 160px), 1fr))" : "1fr", margin: "8px 0 10px" }}>
    {images.map(im => <figure key={im.src} style={{ margin: 0, background: "#f3efe8", borderRadius: 12, overflow: "hidden", maxWidth: many ? undefined : 560 }}>
      <Image src={im.src} alt={im.alt} width={im.width} height={im.height} unoptimized={im.src.endsWith(".svg")} sizes={many ? "(max-width: 600px) 100vw, 260px" : "(max-width: 600px) 100vw, 560px"} style={{ display: "block", width: "100%", height: "auto", maxHeight: many ? 220 : 420, objectFit: "cover" }} />
      {im.caption ? <figcaption style={{ fontSize: 13, color: C.mute, padding: "6px 10px", lineHeight: 1.35 }}>{im.caption}</figcaption> : null}
    </figure>)}
  </div>;
}

/* ───────────── Exercices guidés : un extrait de l'outil, ses boutons, un clic, une correction (rien n'est envoyé) ───────────── */
const doneKey = (k: string) => `nd_exo_${k}`;
const wasDone = (k: string) => { try { return localStorage.getItem(doneKey(k)) === "1"; } catch { return false; } };

function PracticeList({ track, go }: { track: Track; go: (v: string) => void }) {
  const list = practicesFor(track);
  return <div style={{ fontSize: 17, lineHeight: 1.5 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← La formation</button></p>
    <h1 style={{ fontSize: 24, margin: "12px 0 4px" }}>🎯 Exercices guidés dans l’outil</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>Chaque exercice vous montre un morceau de votre espace de travail. Vous cliquez sur le bon bouton, comme dans la vraie vie, et le système vous explique. Rien n’est envoyé, rien n’est enregistré dans les dossiers. Faites-les dans l’ordre, avant vos premiers appels.</p>
    {list.map((p, i) => <button key={p.key} onClick={() => go(`exo:${p.key}`)} style={{ ...card, display: "block", width: "100%", textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, marginTop: 8, background: wasDone(p.key) ? C.greenBg : "#fff", borderColor: wasDone(p.key) ? "#86efac" : C.line }}>
      <b style={{ fontSize: 17 }}>{i + 1}. {p.icon} {p.title}</b> <span style={{ color: C.mute, fontSize: 13 }}>· {p.minutes} min · {p.steps.length} étapes{wasDone(p.key) ? " · ✅ fait" : ""}</span><br />
      <span style={{ color: C.mute, fontSize: 14 }}>{p.intro}</span>
    </button>)}
  </div>;
}

function PracticeView({ ex, list, go, done }: { ex: Practice; list: Practice[]; go: (v: string) => void; done: (errors: number) => unknown }) {
  const [i, setI] = useState(0); const [pick, setPick] = useState<number | null>(null); const [errors, setErrors] = useState(0); const [end, setEnd] = useState(false);
  const st = ex.steps[i]; const right = pick === st.good; const next = list[list.findIndex(p => p.key === ex.key) + 1];
  const click = (b: number) => { if (right) return; setPick(b); if (b !== st.good) setErrors(e => e + 1); };
  const forward = () => {
    if (i + 1 < ex.steps.length) { setI(i + 1); setPick(null); return; }
    setEnd(true); try { localStorage.setItem(doneKey(ex.key), "1"); } catch { /* privé */ } done(errors); window.scrollTo(0, 0);
  };
  const restart = () => { setI(0); setPick(null); setErrors(0); setEnd(false); };
  return <div style={{ fontSize: 17, lineHeight: 1.5 }}>
    <p style={{ margin: "14px 0 0", display: "flex", gap: 8, flexWrap: "wrap" }}><button onClick={() => go("exos")} style={ghost}>← Les exercices</button><button onClick={() => go("")} style={ghost}>La formation</button></p>
    <div style={{ color: C.brand, fontWeight: 800, fontSize: 13, marginTop: 14 }}>EXERCICE GUIDÉ · RIEN N’EST ENVOYÉ</div>
    <h1 style={{ fontSize: 24, lineHeight: 1.25, margin: "4px 0 6px" }}>{ex.icon} {ex.title}</h1>
    {end ? <div style={{ ...card, background: C.greenBg, borderColor: "#86efac", textAlign: "center" }}>
      <div style={{ fontSize: 34, fontWeight: 900, color: C.green }}>🎉 Exercice terminé</div>
      <p style={{ margin: "6px 0" }}>{errors === 0 ? "Sans aucune erreur." : `${errors} erreur${errors > 1 ? "s" : ""} en chemin : c’est normal, c’est fait pour apprendre.`}</p>
      <p style={{ margin: "6px 0", fontWeight: 600 }}>{ex.after}</p>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 12 }}>
        {next ? <button onClick={() => go(`exo:${next.key}`)} style={btn(C.brand)}>Exercice suivant →</button> : <button onClick={() => go("")} style={btn(C.brand)}>Retour à la formation</button>}
        <button onClick={restart} style={btn("#555")}>🔁 Refaire</button>
      </div>
    </div> : <>
      <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>{ex.intro}</p>
      <div style={{ height: 8, background: "#eee8df", borderRadius: 99, overflow: "hidden", marginBottom: 10 }}><div style={{ width: `${(i / ex.steps.length) * 100}%`, height: "100%", background: C.brand }} /></div>
      <div style={{ fontWeight: 700, margin: "0 0 6px" }}>Étape {i + 1} sur {ex.steps.length} · {st.ask}</div>
      {/* L'extrait d'écran : même présentation que l'espace de travail (bandeau sombre, carte blanche, boutons). */}
      <div style={{ border: "2px solid #141414", borderRadius: 16, overflow: "hidden", background: "#fff" }}>
        <div style={{ background: "#141414", color: "#fff", padding: "8px 12px", fontSize: 13, fontWeight: 700, display: "flex", justifyContent: "space-between", gap: 8 }}><span>{st.screen}</span><span style={{ opacity: 0.7, fontWeight: 500 }}>extrait · exercice</span></div>
        <div style={{ padding: 12 }}>
          <div style={{ background: C.bg, borderRadius: 12, padding: 10, fontSize: 16 }}>{st.lines.map((l, j) => <p key={j} style={{ margin: j ? "6px 0 0" : 0 }}>{l}</p>)}</div>
          <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
            {st.buttons.map((b, j) => {
              const chosen = pick === j; const good = chosen && j === st.good; const bad = chosen && j !== st.good;
              return <button key={j} onClick={() => click(j)} disabled={right && !good} style={{ textAlign: "left", padding: "12px 14px", borderRadius: 12, font: "inherit", fontSize: 16, fontWeight: 700, cursor: right ? "default" : "pointer", border: `2px solid ${good ? C.green : bad ? C.red : "#d8d2c8"}`, background: good ? C.greenBg : bad ? C.redBg : "#fff", color: C.ink, opacity: right && !good ? 0.5 : 1 }}>{good ? "✅ " : bad ? "✗ " : ""}{b}</button>;
            })}
          </div>
        </div>
      </div>
      {pick != null ? <div style={{ ...card, marginTop: 10, background: right ? C.greenBg : C.redBg, borderColor: right ? "#86efac" : "#fca5a5" }}>
        <b>{right ? "Exact." : "Pas tout à fait."}</b> {right ? st.ok : `${st.hint} Essayez un autre bouton.`}
        {right ? <div style={{ marginTop: 10 }}><button onClick={forward} style={btn(C.brand)}>{i + 1 < ex.steps.length ? "Étape suivante →" : "Terminer l’exercice"}</button></div> : null}
      </div> : <p style={{ color: C.mute, fontSize: 14, margin: "8px 0 0" }}>Cliquez sur le bouton que vous utiliseriez.</p>}
    </>}
  </div>;
}

/** Fin de module : le membre dit ce qui n'est pas clair, signale un bug, propose une amélioration. Facultatif, mais demandé à chaque module validé. */
function ModuleFeedback({ send }: { send: (f: { unclear: string; bug: string; idea: string; learned?: string; kept?: string }) => Promise<unknown> }) {
  const [f, setF] = useState({ unclear: "", bug: "", idea: "", learned: "", kept: "" }); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [err, setErr] = useState("");
  const area: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", fontSize: 15, marginTop: 4 };
  if (done) return <div style={{ ...card, background: C.greenBg, borderColor: "#86efac" }}><b>✅ Merci, votre retour est enregistré.</b> Il est lu et sert à améliorer l’outil et la formation.</div>;
  const go = async () => { setBusy(true); setErr(""); try { await send(f); setDone(true); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <div style={{ ...card, textAlign: "left" }}>
    <b style={{ fontSize: 17 }}>💬 Avant le module suivant : votre avis (2 minutes)</b>
    <p style={{ color: C.mute, margin: "4px 0 10px", fontSize: 14 }}>La formation est nouvelle : votre avis sert à l’améliorer. Soyez franc, ce n’est pas noté.</p>
    <div style={{ fontSize: 14, fontWeight: 700 }}>Avez-vous appris quelque chose dans ce module ?</div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "6px 0 10px" }}>{["Oui, beaucoup", "Un peu", "Rien de nouveau"].map(x => <button key={x} type="button" onClick={() => setF({ ...f, learned: x })} style={{ padding: "9px 14px", borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer", border: `2px solid ${f.learned === x ? C.brand : C.line}`, background: f.learned === x ? C.brand : "#fff", color: f.learned === x ? "#fff" : "inherit" }}>{x}</button>)}</div>
    <label style={{ fontSize: 14, fontWeight: 700, display: "block", marginBottom: 8 }}>En une phrase, qu’en retenez-vous ?<textarea rows={2} value={f.kept} onChange={e => setF({ ...f, kept: e.target.value })} style={area} /></label>
    <label style={{ fontSize: 14, fontWeight: 700 }}>Qu’est-ce qui n’était pas clair ?<textarea rows={2} value={f.unclear} onChange={e => setF({ ...f, unclear: e.target.value })} style={area} /></label>
    <label style={{ fontSize: 14, fontWeight: 700, display: "block", marginTop: 8 }}>Un bug ou un blocage dans l’outil ? (où, et ce que vous faisiez)<textarea rows={2} value={f.bug} onChange={e => setF({ ...f, bug: e.target.value })} style={area} /></label>
    <label style={{ fontSize: 14, fontWeight: 700, display: "block", marginTop: 8 }}>Une idée pour que ce soit plus simple ou plus rapide ?<textarea rows={2} value={f.idea} onChange={e => setF({ ...f, idea: e.target.value })} style={area} /></label>
    {err ? <p style={{ color: C.red, fontWeight: 600, margin: "8px 0 0" }}>{err}</p> : null}
    <button onClick={go} disabled={busy || !f.learned || f.kept.trim().length < 3} style={{ ...btn(C.brand), marginTop: 10 }}>{busy ? "Envoi…" : "Envoyer mon retour"}</button>
  </div>;
}

function QuizView({ mod, n, next, owner, go, submit, feedback }: { mod: Module; n: number; next?: Module; owner: boolean; go: (v: string) => void; submit: (answers: number[]) => Promise<Result>; feedback: (f: { unclear: string; bug: string; idea: string; learned?: string; kept?: string }) => Promise<unknown> }) {
  const [round, setRound] = useState(0);
  const orders = useMemo(() => mod.quiz.map(q => shuffle(q.options.length)), [mod, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picks, setPicks] = useState<(number | null)[]>(() => mod.quiz.map(() => null));
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const missing = picks.filter(x => x == null).length;
  const retry = () => { setPicks(mod.quiz.map(() => null)); setRes(null); setErr(""); setRound(r => r + 1); window.scrollTo(0, 0); };
  const send = async () => {
    if (missing) return; setBusy(true); setErr("");
    try { setRes(await submit(picks as number[])); window.scrollTo(0, 0); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return <div style={{ fontSize: 17, lineHeight: 1.5 }}>
    <p style={{ margin: "14px 0 0", display: "flex", gap: 8, flexWrap: "wrap" }}><button onClick={() => go(`module:${mod.key}`)} style={ghost}>← Relire le module</button><button onClick={() => go("")} style={ghost}>Les modules</button></p>
    <div style={{ color: C.brand, fontWeight: 800, fontSize: 13, marginTop: 14 }}>QCM · MODULE {n}</div>
    <h1 style={{ fontSize: 24, lineHeight: 1.25, margin: "4px 0 10px" }}>{mod.title}</h1>

    {res ? <div style={{ ...card, background: res.passed ? C.greenBg : C.redBg, borderColor: res.passed ? "#86efac" : "#fca5a5", textAlign: "center" }}>
      <div style={{ fontSize: 40, fontWeight: 900, color: res.passed ? C.green : C.red }}>{res.score} %</div>
      <div style={{ fontWeight: 700 }}>{res.good} bonnes réponses sur {res.total}</div>
      <p style={{ margin: "8px 0 0" }}>{res.passed ? (res.firstPass ? "🎉 Bravo, module validé !" : "✅ Module validé.") : `Pas encore : il faut ${PASS_MARK} %. Relisez les explications ci-dessous et réessayez.`}{owner ? " (Aperçu fondateur : non enregistré.)" : ` Meilleur score : ${res.best} % · essai n° ${res.attempts}.`}</p>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 12 }}>
        {res.passed && next ? <button onClick={() => go(`module:${next.key}`)} style={btn(C.brand)}>Module suivant →</button> : null}
        {!res.passed ? <button onClick={retry} style={btn(C.brand)}>🔁 Recommencer</button> : <button onClick={retry} style={{ ...btn("#555") }}>Refaire le QCM</button>}
        <button onClick={() => go("")} style={btn("#777")}>Les modules</button>
      </div>
    </div> : <p style={{ color: C.mute, margin: "0 0 6px", fontSize: 15 }}>Choisissez une réponse par question. {PASS_MARK} % pour valider.</p>}
    {res?.passed ? <ModuleFeedback send={feedback} /> : null}

    <ol style={{ listStyle: "none", padding: 0, margin: "10px 0 0", display: "grid", gap: 10 }}>{mod.quiz.map((q, qi) => {
      const r = res?.results[qi];
      return <li key={qi} style={{ ...card, borderColor: r ? (r.ok ? "#86efac" : "#fca5a5") : C.line }}>
        <div style={{ fontWeight: 700, marginBottom: 8 }}><span style={{ color: C.brand }}>{qi + 1}.</span> {q.q}</div>
        <div style={{ display: "grid", gap: 6 }}>{orders[qi].map(oi => {
          const chosen = picks[qi] === oi; const isRight = oi === q.answer;
          const bg = r ? (isRight ? C.greenBg : chosen ? C.redBg : "#fff") : chosen ? C.soft : "#fff";
          const bd = r ? (isRight ? C.green : chosen ? C.red : "#e5e0d8") : chosen ? C.brand : "#d8d2c8";
          return <label key={oi} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", borderRadius: 12, border: `2px solid ${bd}`, background: bg, cursor: r ? "default" : "pointer", fontSize: 16 }}>
            <input type="radio" name={`q${qi}-${round}`} checked={chosen} disabled={!!r} onChange={() => setPicks(p => p.map((x, i) => i === qi ? oi : x))} style={{ marginTop: 4, accentColor: C.brand, flex: "none" }} />
            <span>{q.options[oi]}{r && isRight ? " ✅" : r && chosen ? " ❌" : ""}</span>
          </label>;
        })}</div>
        {r ? <p style={{ margin: "8px 0 0", fontSize: 15, color: r.ok ? C.green : C.red }}><b>{r.ok ? "Bonne réponse." : "Réponse attendue ci-dessus en vert."}</b> <span style={{ color: "#333" }}>{q.why}</span></p> : null}
      </li>;
    })}</ol>

    {!res ? <div style={{ position: "sticky", bottom: 0, background: C.bg, padding: "12px 0", marginTop: 6 }}>
      {err ? <p style={{ color: C.red, fontWeight: 600, margin: "0 0 8px" }}>{err}</p> : null}
      <button onClick={send} disabled={busy || missing > 0} style={{ ...btn(missing ? "#bbb" : C.brand), width: "100%" }}>{busy ? "Correction…" : missing ? `Encore ${missing} question${missing > 1 ? "s" : ""} sans réponse` : "Valider mes réponses"}</button>
    </div> : null}
  </div>;
}

function Argumentaire({ go }: { go: (v: string) => void }) {
  const themes = useMemo(() => Array.from(new Set(ARGUMENTAIRE.map(a => a.theme))), []);
  const [t, setT] = useState(""); const [q, setQ] = useState("");
  const shown = ARGUMENTAIRE.filter(a => (!t || a.theme === t) && (!q.trim() || fold(`${a.objection} ${a.reponse}`).includes(fold(q.trim()))));
  return <div>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <h1 style={{ fontSize: 26, margin: "12px 0 4px" }}>💡 Argumentaire</h1>
    <p style={{ color: C.mute, margin: "0 0 10px" }}>Le client dit… → vous répondez. Écoutez jusqu’au bout, reformulez, répondez avec un fait, puis posez une question.</p>
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher : prix, arnaque, Ami, plusieurs fois…" style={input} />
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
      {["", ...themes].map(x => <button key={x || "tous"} onClick={() => setT(x)} style={{ ...btn(t === x ? C.ink : "#fff", true), color: t === x ? "#fff" : C.ink, border: `1px solid ${t === x ? C.ink : "#d8d2c8"}` }}>{x || "Tous"}</button>)}
    </div>
    <div style={{ display: "grid", gap: 8 }}>{shown.map((a, i) => <div key={i} style={card}>
      <div style={{ fontSize: 12, fontWeight: 800, color: C.brand, letterSpacing: .5 }}>{a.theme.toUpperCase()}</div>
      <div style={{ fontWeight: 700, fontSize: 17, margin: "2px 0 6px" }}>{a.objection}</div>
      <div style={{ fontSize: 16, lineHeight: 1.55, background: "#f0fdf4", borderRadius: 10, padding: "8px 10px" }}>→ {a.reponse}</div>
    </div>)}{shown.length ? null : <p style={{ color: C.mute }}>Rien trouvé. Essayez un autre mot.</p>}</div>
    <div style={{ ...card, marginTop: 14, background: "#fef2f2", borderColor: "#fecaca", fontSize: 15, lineHeight: 1.55 }}>
      <b style={{ color: C.red }}>🚫 Toujours :</b> paiement uniquement par virement instantané à la livraison (ni espèces, ni chèque, ni carte, aucun acompte). « Marque toulousaine », sans pays ni importation. Aucun chiffre inventé. Pas de remise, pas de fausse urgence, pas de liste de concurrents ; jamais « pardon », « entrepôt », « comme convenu », « occasion », jamais « 50 km ». Aucune promesse de remboursement, de date ou de prise en charge sans l’accord écrit de Mansour. Appels en semaine, 10 h–13 h et 14 h–20 h (heure de France).
    </div>
  </div>;
}

function TeamProgress({ api }: { api: (b: Record<string, unknown>) => Promise<{ members: AdminMember[] }> }) {
  const [list, setList] = useState<AdminMember[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { api({ action: "admin" }).then(j => setList(j.members)).catch(e => setErr((e as Error).message)); }, [api]);
  return <div>
    <p style={{ margin: "14px 0 0" }}><a href="/academy#" style={ghost}>← Les modules</a></p>
    <h1 style={{ fontSize: 26, margin: "12px 0 4px" }}>📊 Suivi de l’équipe</h1>
    <p style={{ color: C.mute, margin: "0 0 10px" }}>Les membres qui ont la section « NeoDrive Academy ». ✅ validé (meilleur score) · 📖 lu · ✗ QCM tenté sans succès.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {!list ? <p style={{ color: C.mute }}>Chargement…</p> : !list.length ? <p style={{ color: C.mute }}>Aucun membre n’a encore la section Academy. Cochez-la dans « Équipe et accès ».</p> : <div style={{ display: "grid", gap: 10 }}>{list.map(m => {
      const by = Object.fromEntries(m.progress.map(p => [p.module_key, p]));
      const MODULES = trackModules(m.track || trackFor(m.role));
      const ok = MODULES.filter(x => by[x.key]?.passed_at).length;
      const last = m.progress.reduce((a, p) => (p.passed_at && (!a || p.passed_at > a) ? p.passed_at : a), "" as string);
      return <div key={m.id} style={{ ...card, opacity: m.active ? 1 : .6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b style={{ fontSize: 17 }}>{m.name}{m.active ? "" : " (accès coupé)"} <span style={{ color: C.mute, fontWeight: 600, fontSize: 13 }}>· parcours {TRACKS[m.track || trackFor(m.role)].label.toLowerCase()}</span></b><span style={{ fontWeight: 700, color: ok === MODULES.length ? C.green : C.ink }}>{ok} / {MODULES.length} validés{last ? ` · dernier le ${fmtDay(last)}` : ""}</span></div>
        {m.review?.total ? <p style={{ margin: "6px 0 0", fontSize: 14 }}>🔁 Révisions : {m.review.mastered}/{m.review.total} questions maîtrisées{m.review.rate != null ? ` · ${m.review.rate} % de bonnes réponses` : ""}{m.review.due ? ` · ${m.review.due} à revoir` : ""}</p> : null}
        {m.ai?.length ? <p style={{ margin: "4px 0 0", fontSize: 14 }}>🤖 Exercices IA : {m.ai.map(a => `${a.kind === "script" ? "✍️" : "🎭"} ${a.scenario || ""} ${a.score ?? "?"}/20 (${fmtDay(a.created_at)})`).join(" · ")}</p> : null}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 6, marginTop: 8 }}>{MODULES.map((x, i) => {
          const p = by[x.key];
          const s = p?.passed_at ? { t: `✅ ${p.best_score} %`, bg: C.greenBg, fg: C.green } : p?.attempts ? { t: `✗ ${p.best_score} % (${p.attempts} essai${p.attempts > 1 ? "s" : ""})`, bg: C.redBg, fg: C.red } : p?.read_at ? { t: "📖 lu", bg: "#e0f2fe", fg: "#075985" } : { t: "—", bg: "#f5f5f5", fg: "#777" };
          return <div key={x.key} title={x.title} style={{ background: s.bg, color: s.fg, borderRadius: 10, padding: "6px 8px", fontSize: 13 }}><b>{i + 1}. {x.title.length > 18 ? x.title.slice(0, 17) + "…" : x.title}</b><br />{s.t}</div>;
        })}</div>
      </div>;
    })}</div>}
  </div>;
}

function Locked({ mod, prev, go }: { mod: Module; prev?: Module; go: (v: string) => void }) {
  return <div style={{ ...card, marginTop: 14, textAlign: "center" }}>
    <div style={{ fontSize: 40 }}>🔒</div>
    <h1 style={{ fontSize: 22, margin: "6px 0" }}>{mod.title}</h1>
    <p style={{ color: C.mute }}>Ce module s’ouvrira quand vous aurez validé le module précédent{prev ? <> : <b style={{ color: C.ink }}>{prev.title}</b></> : null}. On avance pas à pas, comme dans un vrai parcours.</p>
    <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
      {prev ? <button onClick={() => go(`module:${prev.key}`)} style={btn(C.brand)}>Aller au module précédent</button> : null}
      <button onClick={() => go("")} style={btn("#777")}>Les modules</button>
    </div>
  </div>;
}

/** Séance de révision espacée : 10 questions dues, priorité au closing et aux objections. */
function RevisionView({ api, owner, go, onDone }: { api: (b: Record<string, unknown>) => Promise<{ ids?: string[]; score?: number; good?: number; total?: number; results?: { chosen: number; correct: number; ok: boolean }[] }>; owner: boolean; go: (v: string) => void; onDone: (left: number) => void }) {
  const [ids, setIds] = useState<string[] | null>(null); const [round, setRound] = useState(0);
  const [picks, setPicks] = useState<(number | null)[]>([]); const [res, setRes] = useState<{ score: number; good: number; total: number; results: { ok: boolean }[] } | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { setIds(null); setRes(null); api({ action: "reviews" }).then(j => { const l = (j.ids || []).filter(id => findQuestion(id)); setIds(l); setPicks(l.map(() => null)); }).catch(e => setErr((e as Error).message)); }, [api, round]);
  const items = useMemo(() => (ids || []).map(id => ({ id, ...findQuestion(id)!, order: Array.from({ length: findQuestion(id)!.q.options.length }, (_, i) => i).sort(() => Math.random() - .5) })), [ids]);
  const missing = picks.filter(x => x == null).length;
  const send = async () => {
    setBusy(true); setErr("");
    try {
      const j = await api({ action: "review_submit", ids, answers: picks });
      setRes({ score: j.score || 0, good: j.good || 0, total: j.total || 0, results: j.results || [] }); window.scrollTo(0, 0);
      if (!owner) { const n = await api({ action: "reviews" }); onDone((n.ids || []).length); }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return <div style={{ fontSize: 17, lineHeight: 1.5 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <h1 style={{ fontSize: 24, margin: "10px 0 4px" }}>🔁 Révisions du jour</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>Répétez jusqu’à la maîtrise : une bonne réponse revient plus tard (J+3, J+7, J+14, J+30), une erreur revient demain.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {!ids ? <p style={{ color: C.mute }}>Chargement…</p> : !ids.length ? <div style={{ ...card, textAlign: "center" }}><p>🎉 Rien à revoir pour le moment. Revenez demain !</p><button onClick={() => go("")} style={btn(C.brand)}>Les modules</button></div> : <>
      {res ? <div style={{ ...card, textAlign: "center", background: res.score >= 90 ? C.greenBg : res.score >= PASS_MARK ? "#fffbeb" : C.redBg }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>{res.score} %</div>
        <p style={{ margin: "4px 0 10px" }}>{res.good} / {res.total}. {res.score >= 90 ? "Excellent, c’est maîtrisé !" : "Les questions ratées reviendront demain : on répète jusqu’à la maîtrise."}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}><button onClick={() => setRound(r => r + 1)} style={btn(C.brand)}>Une autre séance</button><button onClick={() => go("")} style={btn("#777")}>Les modules</button></div>
      </div> : null}
      <ol style={{ listStyle: "none", padding: 0, margin: "10px 0 0", display: "grid", gap: 10 }}>{items.map((it, qi) => {
        const r = res?.results[qi];
        return <li key={it.id} style={{ ...card, borderColor: r ? (r.ok ? "#86efac" : "#fca5a5") : C.line }}>
          <div style={{ fontSize: 12, color: C.brand, fontWeight: 800 }}>{it.mod.icon} {it.mod.title.toUpperCase()}</div>
          <div style={{ fontWeight: 700, margin: "2px 0 8px" }}>{qi + 1}. {it.q.q}</div>
          <div style={{ display: "grid", gap: 6 }}>{it.order.map(oi => {
            const chosen = picks[qi] === oi; const right = oi === it.q.answer;
            return <label key={oi} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 12, border: `2px solid ${r ? (right ? C.green : chosen ? C.red : C.line) : chosen ? C.brand : "#d8d2c8"}`, background: r ? (right ? C.greenBg : chosen ? C.redBg : "#fff") : chosen ? C.soft : "#fff", cursor: r ? "default" : "pointer", fontSize: 16 }}>
              <input type="radio" name={`r${qi}-${round}`} checked={chosen} disabled={!!r} onChange={() => setPicks(p => p.map((x, i) => i === qi ? oi : x))} style={{ marginTop: 4, accentColor: C.brand, flex: "none" }} />
              <span>{it.q.options[oi]}</span>
            </label>;
          })}</div>
          {r ? <p style={{ margin: "8px 0 0", fontSize: 15, color: "#333" }}>{it.q.why}</p> : null}
        </li>;
      })}</ol>
      {!res ? <div style={{ position: "sticky", bottom: 0, background: C.bg, padding: "12px 0" }}><button onClick={send} disabled={busy || missing > 0} style={{ ...btn(missing ? "#bbb" : C.brand), width: "100%" }}>{busy ? "Correction…" : missing ? `Encore ${missing} question${missing > 1 ? "s" : ""}` : "Valider ma révision"}</button></div> : null}
    </>}
  </div>;
}

type SpeechRec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
/** Bouton micro (Web Speech API, fr-FR). Sans support : conseil d'utiliser la dictée du clavier du téléphone. */
function Mic({ onText }: { onText: (t: string) => void }) {
  const [on, setOn] = useState(false); const [msg, setMsg] = useState(""); const rec = useRef<SpeechRec | null>(null);
  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) { setMsg("La dictée n’est pas disponible dans ce navigateur : utilisez le micro du clavier de votre téléphone."); return; }
    const r = new Ctor(); r.lang = "fr-FR"; r.continuous = true; r.interimResults = false;
    r.onresult = e => { let t = ""; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript; if (t) onText(t.trim()); };
    r.onend = () => setOn(false); r.onerror = () => { setOn(false); setMsg("La dictée s’est arrêtée. Réessayez, ou utilisez le micro du clavier de votre téléphone."); };
    rec.current = r; setMsg(""); setOn(true); r.start();
  };
  return <span style={{ display: "inline-flex", flexDirection: "column", gap: 4 }}>
    <button type="button" onClick={toggle} style={{ ...btn(on ? C.red : "#fff", true), color: on ? "#fff" : C.ink, border: "1px solid #d8d2c8" }}>{on ? "⏹ Arrêter la dictée" : "🎤 Dicter"}</button>
    {msg ? <small style={{ color: C.mute }}>{msg}</small> : null}
  </span>;
}

async function aiApi(body: Record<string, unknown>, pc: string) {
  const r = await fetch("/api/academy/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j;
}
const Bullets = ({ title, items, color }: { title: string; items: string[]; color: string }) => items.length ? <div style={{ marginTop: 8 }}><b style={{ color }}>{title}</b><ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>{items.map((t, i) => <li key={i} style={{ margin: "4px 0" }}>{t}</li>)}</ul></div> : null;

function ScriptView({ go, pc }: { go: (v: string) => void; pc: string }) {
  const [sc, setSc] = useState(SCRIPT_SCENARIOS[0].id); const [text, setText] = useState("");
  const [res, setRes] = useState<{ score: number; forces: string[]; corrections: string[]; closing: string; version: string } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const scenario = SCRIPT_SCENARIOS.find(s => s.id === sc)!;
  const send = async () => { setBusy(true); setErr(""); setRes(null); try { setRes(await aiApi({ action: "script", scenario: sc, text }, pc)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <div style={{ fontSize: 17, lineHeight: 1.55 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <h1 style={{ fontSize: 24, margin: "10px 0 4px" }}>✍️ Écris ton script</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>Choisissez une situation, écrivez (ou dictez) tout votre appel. L’IA le corrige avec l’argumentaire NeoDrive et les techniques de closing, et vous propose une version améliorée.</p>
    <select value={sc} onChange={e => { setSc(e.target.value); setRes(null); }} style={input}>{SCRIPT_SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select>
    <div style={{ ...card, marginTop: 10, background: C.soft, borderColor: "#f8c8b0", fontSize: 16 }}>📋 {scenario.brief}</div>
    <textarea value={text} onChange={e => setText(e.target.value)} rows={10} placeholder="« Bonjour Madame Bernard, je suis … de NeoDrive… »" style={{ ...input, marginTop: 10, lineHeight: 1.5 }} />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start", marginTop: 8 }}>
      <Mic onText={t => setText(x => (x ? x + " " : "") + t)} />
      <button onClick={send} disabled={busy || text.trim().length < 80} style={{ ...btn(text.trim().length < 80 ? "#bbb" : C.brand), flex: 1, minWidth: 200 }}>{busy ? "Correction en cours…" : "Faire corriger mon script"}</button>
    </div>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {res ? <section style={{ ...card, marginTop: 12 }}>
      <div style={{ fontSize: 34, fontWeight: 900, color: res.score >= 16 ? C.green : res.score >= 12 ? C.brand : C.red }}>{res.score} / 20</div>
      {res.closing ? <p style={{ margin: "4px 0" }}><b>Closing :</b> {res.closing}</p> : null}
      <Bullets title="✅ Vos points forts" items={res.forces} color={C.green} />
      <Bullets title="✏️ À corriger" items={res.corrections} color={C.red} />
      {res.version ? <div style={{ marginTop: 10 }}><b>💡 Version améliorée</b><div style={{ whiteSpace: "pre-wrap", background: "#f0fdf4", borderRadius: 10, padding: 10, marginTop: 4 }}>{res.version}</div></div> : null}
    </section> : null}
  </div>;
}

function QuestionView({ go, pc }: { go: (v: string) => void; pc: string }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [log, setLog] = useState<{ q: string; sure: boolean; answer: string; forwarded: boolean }[]>([]);
  const send = async () => {
    const q = text.trim(); if (q.length < 8) return;
    setBusy(true); setErr("");
    try { const j = await aiApi({ action: "question", text: q }, pc); setLog(l => [{ q, sure: !!j.sure, answer: String(j.answer || ""), forwarded: !!j.forwarded }, ...l]); setText(""); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return <div style={{ fontSize: 17, lineHeight: 1.55 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <h1 style={{ fontSize: 24, margin: "10px 0 4px" }}>❓ Poser une question</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>Écrivez (ou dictez) votre question : quoi répondre à un client, quelle règle s’applique, quoi faire. L’assistant répond seulement avec les règles de NeoDrive. S’il ne sait pas, il le dit et transmet votre question au fondateur.</p>
    <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder="Exemple : un client demande s’il peut payer en deux fois, que répondre ?" style={{ ...input, lineHeight: 1.5 }} />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start", marginTop: 8 }}>
      <Mic onText={t => setText(x => (x ? x + " " : "") + t)} />
      <button onClick={send} disabled={busy || text.trim().length < 8} style={{ ...btn(text.trim().length < 8 ? "#bbb" : C.brand), flex: 1, minWidth: 200 }}>{busy ? "Recherche de la réponse…" : "Obtenir la réponse"}</button>
    </div>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {log.map((x, i) => <section key={log.length - i} style={{ ...card, marginTop: 12, background: x.sure ? "#f0fdf4" : "#fffbeb", borderColor: x.sure ? "#86efac" : "#fcd34d" }}>
      <div style={{ color: C.mute, fontSize: 15 }}>{x.q}</div>
      <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{x.answer}</div>
      {!x.sure ? <p style={{ margin: "8px 0 0", fontWeight: 700, fontSize: 15 }}>{x.forwarded ? "📨 Question transmise au fondateur. En attendant, au client : « Je vérifie et je vous rappelle. »" : "Réponse absente des règles NeoDrive : à ajouter."}</p> : null}
    </section>)}
  </div>;
}

function RoleplayView({ go, pc }: { go: (v: string) => void; pc: string }) {
  const [prof, setProf] = useState(() => ROLEPLAY_PROFILES[Math.floor(Math.random() * ROLEPLAY_PROFILES.length)].id);
  const [msgs, setMsgs] = useState<{ role: "client" | "commerciale"; text: string }[]>([]);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [end, setEnd] = useState<{ score: number; forces: string[]; ameliorations: string[]; closing: string } | null>(null);
  const profile = ROLEPLAY_PROFILES.find(p => p.id === prof)!;
  const mine = msgs.filter(m => m.role === "commerciale").length;
  const restart = (id = ROLEPLAY_PROFILES[Math.floor(Math.random() * ROLEPLAY_PROFILES.length)].id) => { setProf(id); setMsgs([]); setEnd(null); setErr(""); setText(""); };
  const turn = async (list: typeof msgs) => { setBusy(true); setErr(""); try { const j = await aiApi({ action: "roleplay_turn", profile: prof, messages: list }, pc); setMsgs([...list, { role: "client", text: j.reply }]); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const say = () => { const t = text.trim(); if (!t) return; const list = [...msgs, { role: "commerciale" as const, text: t }]; setMsgs(list); setText(""); turn(list); };
  const finish = async () => { setBusy(true); setErr(""); try { setEnd(await aiApi({ action: "roleplay_end", profile: prof, messages: msgs }, pc)); window.scrollTo(0, document.body.scrollHeight); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <div style={{ fontSize: 17, lineHeight: 1.5 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <h1 style={{ fontSize: 24, margin: "10px 0 4px" }}>🎭 Entraînement aux objections</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>L’IA joue un client. Vous l’appelez : présentez-vous, écoutez, rassurez, traitez ses objections et demandez la réservation. {ROLEPLAY_MAX_TURNS} répliques maximum, puis demandez votre bilan.</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <select value={prof} onChange={e => restart(e.target.value)} style={{ ...input, width: "auto", flex: 1 }}>{ROLEPLAY_PROFILES.map(p => <option key={p.id} value={p.id}>Client : {p.label}</option>)}</select>
      <button onClick={() => restart()} style={ghost}>🎲 Au hasard</button>
    </div>
    <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
      {!msgs.length ? <div style={{ ...card, color: C.mute }}>📞 Vous appelez un client ({profile.label.toLowerCase()}). Commencez par vous présenter.</div> : null}
      {msgs.map((m, i) => <div key={i} style={{ ...card, maxWidth: "88%", justifySelf: m.role === "client" ? "start" : "end", background: m.role === "client" ? "#fff" : C.soft, borderColor: m.role === "client" ? C.line : "#f8c8b0" }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: m.role === "client" ? C.mute : C.brand }}>{m.role === "client" ? `CLIENT · ${profile.label}` : "VOUS"}</div>{m.text}
      </div>)}
      {busy && !end ? <div style={{ color: C.mute }}>…</div> : null}
    </div>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {!end ? <div style={{ marginTop: 10 }}>
      {mine < ROLEPLAY_MAX_TURNS ? <>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder={msgs.length ? "Votre réponse…" : "« Bonjour, je suis … de NeoDrive, vous nous avez contactés… »"} style={{ ...input, lineHeight: 1.5 }} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start", marginTop: 8 }}>
          <Mic onText={t => setText(x => (x ? x + " " : "") + t)} />
          <button onClick={say} disabled={busy || !text.trim()} style={{ ...btn(text.trim() ? C.brand : "#bbb"), flex: 1, minWidth: 160 }}>Envoyer</button>
        </div>
      </> : <p style={{ color: C.mute }}>Vous avez utilisé vos {ROLEPLAY_MAX_TURNS} répliques.</p>}
      {mine >= 2 ? <button onClick={finish} disabled={busy} style={{ ...btn(C.ink), width: "100%", marginTop: 8 }}>🏁 Terminer et recevoir mon bilan</button> : null}
    </div> : <section style={{ ...card, marginTop: 12 }}>
      <div style={{ fontSize: 34, fontWeight: 900, color: end.score >= 16 ? C.green : end.score >= 12 ? C.brand : C.red }}>{end.score} / 20</div>
      <Bullets title="✅ Vos points forts" items={end.forces} color={C.green} />
      <Bullets title="🎯 À améliorer" items={end.ameliorations} color={C.red} />
      {end.closing ? <p style={{ marginTop: 8 }}><b>💡 Le closing idéal :</b> {end.closing}</p> : null}
      <button onClick={() => restart()} style={{ ...btn(C.brand), width: "100%", marginTop: 8 }}>Nouveau client</button>
    </section>}
  </div>;
}

/* ───────────── ✍️ Mon script : le commercial écrit SES phrases, les enregistre, les améliore, les fait corriger ───────────── */

type MsFeedback = { score: number | null; bien: string[]; ameliorer: string[]; interdits: string[]; version: string };
type MsScript = { id: number; exercise_key: string; body: string; ai_feedback: MsFeedback | null; ai_at: string | null; updated_at: string };
type MsVersion = { id: number; body: string; ai_feedback: MsFeedback | null; created_at: string };
const fmtWhen = (iso: string | null) => iso ? new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

async function scriptsApi(body: Record<string, unknown>, pc: string) {
  const r = await fetch("/api/academy/scripts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j;
}

function MonScriptView({ go, pc, exKey, track }: { go: (v: string) => void; pc: string; exKey?: string; track: Track }) {
  const [list, setList] = useState<MsScript[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { if (exKey) return; scriptsApi({ action: "list" }, pc).then(j => setList(j.scripts || [])).catch(e => { setErr((e as Error).message); setList([]); }); }, [pc, exKey]);
  const ex = MON_SCRIPT_EXERCISES.find(e => e.key === exKey && monScriptForTrack(e, track));
  if (ex) return <MonScriptEditor key={ex.key} ex={ex} go={go} pc={pc} />;
  const mine = (k: string) => list?.find(s => s.exercise_key === k);
  return <div style={{ fontSize: 17, lineHeight: 1.55 }}>
    <p style={{ margin: "14px 0 0" }}><button onClick={() => go("")} style={ghost}>← Les modules</button></p>
    <h1 style={{ fontSize: 24, margin: "10px 0 4px" }}>✍️ Mon script</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 15 }}>Ici, c’est vous qui écrivez. Pour chaque moment clé de l’appel, écrivez vos propres phrases, avec vos mots. Elles sont enregistrées : vous pouvez les rouvrir, les améliorer après vos appels, et les faire corriger par l’IA. Relisez-les à voix haute avant d’appeler.</p>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    <div style={{ display: "grid", gap: 8 }}>{MON_SCRIPT_EXERCISES.filter(e => monScriptForTrack(e, track)).map(e => {
      const s = mine(e.key); const sc = s?.ai_feedback?.score;
      return <button key={e.key} onClick={() => go(`monscript:${e.key}`)} style={{ ...card, textAlign: "left", cursor: "pointer", font: "inherit", color: C.ink, width: "100%" }}>
        <span style={{ color: C.brand, fontWeight: 800, fontSize: 12, letterSpacing: .5 }}>JOUR {e.day}</span><br />
        <b style={{ fontSize: 17 }}>{e.title}</b><br />
        <span style={{ color: C.mute, fontSize: 14 }}>{list == null ? "…" : s ? <>📝 Enregistré le {fmtWhen(s.updated_at)}{s.ai_at ? <> · 🤖 corrigé{sc != null ? ` (${sc}/20)` : ""}</> : null}<br /><i>« {s.body.slice(0, 110)}{s.body.length > 110 ? "…" : ""} »</i></> : "À écrire"}</span>
      </button>;
    })}</div>
  </div>;
}

function MonScriptEditor({ ex, go, pc }: { ex: MonScriptExercise; go: (v: string) => void; pc: string }) {
  const [text, setText] = useState(""); const [saved, setSaved] = useState<MsScript | null>(null); const [versions, setVersions] = useState<MsVersion[]>([]);
  const [loaded, setLoaded] = useState(false); const [busy, setBusy] = useState<"" | "save" | "ai">(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [fb, setFb] = useState<MsFeedback | null>(null); const [showHist, setShowHist] = useState(false);
  const load = useCallback(async () => {
    const j = await scriptsApi({ action: "get", exercise: ex.key }, pc);
    setSaved(j.script); setVersions(j.versions || []); return j.script as MsScript | null;
  }, [ex.key, pc]);
  useEffect(() => { load().then(s => { setText(s?.body || ""); setFb(s?.ai_feedback || null); }).catch(e => setErr((e as Error).message)).finally(() => setLoaded(true)); }, [load]);
  const dirty = text.trim() !== (saved?.body || "").trim();
  const warn = forbiddenWords(text);
  const save = async () => { setBusy("save"); setErr(""); setMsg(""); try { const j = await scriptsApi({ action: "save", exercise: ex.key, body: text }, pc); setSaved(j.script); await load(); setMsg(j.changed ? "✅ Enregistré." : "Déjà enregistré : rien n’a changé."); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } };
  const correct = async () => { setBusy("ai"); setErr(""); setMsg(""); try { const j = await scriptsApi({ action: "correct", exercise: ex.key, body: text }, pc); setFb(j.feedback); await load(); setMsg("✅ Enregistré et corrigé."); } catch (e) { setErr((e as Error).message); await load().catch(() => null); } finally { setBusy(""); } };
  return <div style={{ fontSize: 17, lineHeight: 1.55 }}>
    <p style={{ margin: "14px 0 0", display: "flex", gap: 6, flexWrap: "wrap" }}><button onClick={() => go("monscript")} style={ghost}>← Mes scripts</button><button onClick={() => go("")} style={ghost}>Les modules</button></p>
    <h1 style={{ fontSize: 22, margin: "10px 0 4px" }}>✍️ {ex.title}</h1>
    <div style={{ ...card, background: C.soft, borderColor: "#f8c8b0", fontSize: 16 }}>📋 {ex.consigne}
      <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 15 }}>{ex.reperes.map((r, i) => <li key={i}>{r}</li>)}</ul>
    </div>
    <p style={{ color: C.mute, fontSize: 14, margin: "8px 0 0" }}>Écrivez comme vous parlez au téléphone : des phrases courtes, le vouvoiement, et une question à la fin.</p>
    <textarea value={text} onChange={e => { setText(e.target.value); setMsg(""); }} rows={9} disabled={!loaded} placeholder={loaded ? ex.placeholder : "Chargement…"} style={{ ...input, marginTop: 6, lineHeight: 1.5 }} />
    <div style={{ fontSize: 13, color: C.mute, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
      <span>{saved ? <>Dernier enregistrement : {fmtWhen(saved.updated_at)}{dirty ? <b style={{ color: C.brand }}> · modifications non enregistrées</b> : null}</> : "Pas encore enregistré"}</span>
      <span>{text.length} / {MON_SCRIPT_MAX_CHARS}</span>
    </div>
    {warn.length ? <div style={{ ...card, marginTop: 8, background: "#fef2f2", borderColor: "#fecaca", fontSize: 15 }}><b style={{ color: C.red }}>🚫 À ne pas dire au client :</b><ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>{warn.map(w => <li key={w.label}>{w.label} : {w.fix}</li>)}</ul></div> : null}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start", marginTop: 8 }}>
      <Mic onText={t => setText(x => (x ? x + " " : "") + t)} />
      <button onClick={save} disabled={!!busy || !text.trim() || !dirty} style={{ ...btn(!text.trim() || !dirty ? "#bbb" : C.ink), flex: 1, minWidth: 150 }}>{busy === "save" ? "Enregistrement…" : "💾 Enregistrer"}</button>
      <button onClick={correct} disabled={!!busy || text.trim().length < MON_SCRIPT_MIN_CHARS} style={{ ...btn(text.trim().length < MON_SCRIPT_MIN_CHARS ? "#bbb" : C.brand), flex: 1, minWidth: 220 }}>{busy === "ai" ? "Correction en cours…" : "🤖 Faire corriger par l’IA"}</button>
    </div>
    {err ? <p style={{ color: C.red, fontWeight: 600 }}>{err}</p> : null}
    {msg ? <p style={{ color: C.green, fontWeight: 600, margin: "8px 0 0" }}>{msg}</p> : null}
    {fb ? <section style={{ ...card, marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
        <b style={{ fontSize: 18 }}>🤖 Correction de l’IA</b>
        {fb.score != null ? <span style={{ fontSize: 26, fontWeight: 900, color: fb.score >= 16 ? C.green : fb.score >= 12 ? C.brand : C.red }}>{fb.score} / 20</span> : null}
      </div>
      {saved?.ai_at ? <small style={{ color: C.mute }}>Corrigé le {fmtWhen(saved.ai_at)}{dirty ? " (sur une version précédente de votre texte)" : ""}</small> : null}
      <Bullets title="✅ Ce qui est bien" items={fb.bien} color={C.green} />
      <Bullets title="✏️ À améliorer" items={fb.ameliorer} color={C.brand} />
      <Bullets title="🚫 Mots ou promesses interdits" items={fb.interdits} color={C.red} />
      {!fb.interdits.length ? <p style={{ margin: "8px 0 0", color: C.green, fontSize: 15 }}>🚫 Aucun mot interdit trouvé.</p> : null}
      {fb.version ? <div style={{ marginTop: 10 }}><b>💡 Proposition de version, à dire au téléphone</b><div style={{ whiteSpace: "pre-wrap", background: "#f0fdf4", borderRadius: 10, padding: 10, marginTop: 4 }}>{fb.version}</div>
        <p style={{ fontSize: 14, color: C.mute, margin: "6px 0" }}>Le mieux : reprenez les bonnes idées avec vos propres mots. Vous pouvez aussi partir de cette version et la retoucher (pensez à enregistrer).</p>
        <button onClick={() => { setText(fb.version); setMsg(""); window.scrollTo(0, 0); }} style={ghost}>Partir de cette version</button></div> : null}
    </section> : null}
    {versions.length ? <section style={{ marginTop: 12 }}>
      <button onClick={() => setShowHist(!showHist)} style={ghost}>{showHist ? "Masquer" : "Voir"} l’historique ({versions.length} version{versions.length > 1 ? "s" : ""})</button>
      {showHist ? <div style={{ display: "grid", gap: 8, marginTop: 8 }}>{versions.map((v, i) => <div key={v.id} style={{ ...card, fontSize: 15 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{i === 0 ? "Dernière version" : `Version du ${fmtWhen(v.created_at)}`}</b><span style={{ color: C.mute, fontSize: 13 }}>{fmtWhen(v.created_at)}{v.ai_feedback?.score != null ? ` · 🤖 ${v.ai_feedback.score}/20` : ""}</span></div>
        <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{v.body}</div>
        {i > 0 ? <button onClick={() => { setText(v.body); setFb(v.ai_feedback); setMsg(""); window.scrollTo(0, 0); }} style={{ ...ghost, marginTop: 6 }}>Reprendre cette version</button> : null}
      </div>)}</div> : null}
    </section> : null}
  </div>;
}
