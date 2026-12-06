"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Pick = {
  id: string; day: string; angle: string; hook: string; hook_family?: string | null; duration: number | null; published: boolean;
  tiktok_rank?: number | null; tiktok: string; url: string | null; downloadUrl: string | null; tiktok_inbox_at?: string | null;
};

const API = "/api/studio/fabrique";
const fmtDay = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

/** « À publier sur TikTok » : 3 à 4 vidéos montées chaque jour (accroche à l'écran, adresse du site à la fin),
 * à télécharger depuis le téléphone avec la légende et les hashtags. Les mêmes vidéos partent aussi sur Facebook et Instagram. */
export default function TikTokPage() {
  const [code, setCode] = useState("");
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [err, setErr] = useState(""); const [info, setInfo] = useState("");
  const [today, setToday] = useState(""); const [picks, setPicks] = useState<Pick[]>([]); const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState("");
  const codeRef = useRef("");

  const api = useCallback(async (body: Record<string, unknown>, pc = codeRef.current) => {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Réponse illisible du serveur" }));
    if (r.status === 401) { setAuthed(false); throw new Error("Code incorrect"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  }, []);
  const load = useCallback(async (pc = codeRef.current) => {
    const j = await api({ action: "tiktok_list" }, pc);
    setToday(j.today); setPicks(j.picks); setWaiting(j.waiting); setAuthed(true);
  }, [api]);

  useEffect(() => {
    let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ }
    setCode(pc); codeRef.current = pc;
    load(pc).catch(() => setAuthed(false));
  }, [load]);

  const enter = async (e: React.FormEvent) => { e.preventDefault(); setErr(""); codeRef.current = code; try { await load(code); try { sessionStorage.setItem("nd_pc", code); } catch { /* privé */ } } catch (x) { setErr((x as Error).message); } };
  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => setInfo("📋 Légende et hashtags copiés : collez-les dans TikTok."), () => setInfo("Copie impossible : sélectionnez le texte.")); };
  const done = async (p: Pick, v: boolean) => {
    setPicks(xs => xs.map(x => x.id === p.id ? { ...x, published: v } : x));
    try { await api({ action: "update", id: p.id, day: p.day, published: v }); } catch (e) { setErr((e as Error).message); setPicks(xs => xs.map(x => x.id === p.id ? p : x)); }
  };

  // « Générer plus » depuis le téléphone : nouvelles propositions, puis fabrication une par une (1 à 3 min chacune).
  const more = async () => {
    setErr(""); setInfo(""); setBusy("L’IA prépare de nouvelles vidéos… (30 s à 1 min)");
    try {
      const j = await api({ action: "more", count: 3 });
      let left = Number(j.created) || 0;
      for (let i = 0; i < 8 && left > 0; i++) {
        setBusy(`Fabrication des vidéos… encore ${left} (1 à 3 min chacune, gardez la page ouverte — sinon le serveur les termine seul)`);
        const r = await api({ action: "render_next", day: j.day });
        if (!r.proposal) break; left = Math.min(left - 1, Number(r.remaining) || 0);
      }
      setInfo(`✅ ${j.created} nouvelle(s) vidéo(s). Elles sont dans la Fabrique ; les meilleures arrivent ici et dans votre boîte TikTok.`);
      await load();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };

  if (authed === null) return <main className="s"><p className="muted">Chargement…</p><style jsx>{css}</style></main>;
  if (!authed) return <main className="s"><form className="login" onSubmit={enter}><span className="logo">N</span><h1>À publier sur TikTok</h1><p>Code d’accès NeoDrive.</p><input type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code" autoFocus /><button>Entrer</button>{err ? <p className="err">{err}</p> : null}</form><style jsx>{css}</style></main>;

  const days = Array.from(new Set(picks.map(p => p.day)));
  return <main className="s">
    <p className="nav"><a href="/studio/fabrique">← Fabrique TikTok</a></p>
    <h1>À publier sur TikTok</h1>
    <p className="sub">Chaque jour, 3 à 4 vidéos montées avec vos vrais rushes : accroche en gros au début, adresse du site à la fin. Téléchargez, copiez la légende, publiez. Les mêmes vidéos partent aussi automatiquement sur Facebook et Instagram.</p>
    <p className="muted">📥 Jusqu’à 3 vidéos par jour arrivent aussi toutes seules dans votre boîte de réception TikTok (vers 9 h, 13 h et 18 h) : ouvrez TikTok et appuyez sur Publier.</p>
    {busy ? <p className="warn">{busy}</p> : <button className="go" onClick={more}>✨ Générer plus de vidéos</button>}
    {err ? <p className="err">{err}</p> : null}
    {info ? <p className="ok">{info}</p> : null}
    {waiting ? <p className="warn">Les vidéos du jour se fabriquent tôt le matin (avant 8 h). Si la liste d’aujourd’hui est vide, revenez un peu plus tard.</p> : null}
    {!picks.length ? <p className="muted">Aucune vidéo pour l’instant.</p> : null}
    {days.map(d => <section key={d}>
      <h3>{d === today ? "Aujourd’hui" : fmtDay(d)}</h3>
      {picks.filter(p => p.day === d).map((p, i) => <article key={p.id} className={`card${p.published ? " done" : ""}`}>
        <small className="muted">Vidéo {i + 1}{p.duration ? ` · ${Math.round(p.duration)} s` : ""}{p.tiktok_inbox_at ? ` · 📥 dans votre boîte TikTok depuis ${new Date(p.tiktok_inbox_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""}</small>
        <h2>{p.hook}</h2>
        {p.url ? <video className="vid" src={p.url} controls playsInline preload="metadata" /> : null}
        {p.downloadUrl ? <a className="go" href={p.downloadUrl}>⬇️ Télécharger la vidéo</a> : null}
        <div className="cap"><p>{p.tiktok}</p><button className="mini" onClick={() => copy(p.tiktok)}>📋 Copier la légende + hashtags</button></div>
        <label className="pub"><input type="checkbox" checked={p.published} onChange={e => done(p, e.target.checked)} /> Publiée sur TikTok</label>
      </article>)}
    </section>)}
    <style jsx>{css}</style>
  </main>;
}

const css = `.s{max-width:640px;margin:0 auto;padding:18px 16px 90px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;background:#fff;box-sizing:border-box}
.nav{margin:0 0 6px}.nav a{color:#f05a28;font-weight:800;text-decoration:none}
h1{font-size:30px;letter-spacing:-1px;margin:0}h2{font-size:21px;line-height:1.2;margin:2px 0 6px}h3{font-size:18px;margin:22px 0 4px;text-transform:capitalize}.sub{color:#555;margin:4px 0 10px}
.login{display:grid;gap:12px;text-align:center;margin-top:40px}.login p{color:#666;margin:0}.logo{justify-self:center;display:grid;place-items:center;width:56px;height:56px;border-radius:17px;background:linear-gradient(135deg,#ff7a00,#ff006e);color:#fff;font-weight:950;font-size:30px}
input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #d4d7db;border-radius:12px;font:inherit;font-size:16px;background:#fff;color:#111}
button{font:inherit;cursor:pointer}.login button{padding:15px;border:0;border-radius:14px;background:#111;color:#fff;font-weight:900;font-size:16px}
.go{display:block;box-sizing:border-box;text-align:center;text-decoration:none;padding:15px;border:0;border-radius:14px;background:linear-gradient(135deg,#ff8a00,#f05a28);color:#fff;font-weight:900;font-size:16px;width:100%;margin:6px 0}
.err{color:#b42318;font-weight:700;background:#fef3f2;padding:10px 12px;border-radius:12px}.ok{color:#067647;font-weight:700;background:#ecfdf3;padding:10px 12px;border-radius:12px}.warn{color:#93370d;background:#fffaeb;padding:10px 12px;border-radius:12px;font-size:14px}
.muted{color:#777;font-size:13px}
.card{border:1px solid #e5e7eb;border-radius:18px;padding:14px;margin:12px 0;display:grid;gap:6px}.card.done{border-color:#abefc6;opacity:.75}
.vid{width:100%;max-height:72vh;border-radius:12px;background:#000;aspect-ratio:9/16}
.cap{background:#f9fafb;border-radius:12px;padding:10px;display:grid;gap:6px}.cap p{margin:0;white-space:pre-line;font-size:14px;line-height:1.45}
.mini{justify-self:start;padding:9px 12px;border:1px solid #ddd;background:#fff;border-radius:10px;font-weight:800;font-size:14px;color:#111}
.pub{display:flex;gap:8px;align-items:center;font-weight:800}.pub input{width:22px;height:22px;margin:0}`;
