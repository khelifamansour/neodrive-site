"use client";
import { useCallback, useEffect, useState } from "react";

type Item = {
  id: string; date: string; rank: number; dealer: boolean; hook: string; script: string; caption: string;
  facebook: string | null; instagram: string | null; duration: number | null; url: string | null; downloadUrl: string | null;
  published: boolean; tiktok_inbox_at: string | null; tiktok_inbox_error: string | null; facebook_posted: boolean; instagram_posted: boolean;
};

/** Passages de dépôt dans la boîte de réception TikTok (heures UTC, mêmes valeurs que la tâche planifiée) : rang 1 au 1er passage, etc. */
const SLOTS_UTC = [8, 12, 15, 18];
const slotLabel = (rank: number) => {
  const d = new Date(); d.setUTCHours(SLOTS_UTC[rank - 1] ?? 18, 5, 0, 0);
  return d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", " h ");
};
const fmtDay = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });

/** « Les vidéos du jour » : chaque jour, 5 vidéos montées avec voix off (son d'origine coupé) — 4 grand public (déposées dans la
 * boîte de réception TikTok) + 1 « Revendeurs » (Facebook / Instagram). Les jours précédents sont repliés, rien n'est mélangé. */
export default function DailyVideos({ code }: { code: string }) {
  const [items, setItems] = useState<Item[]>([]); const [today, setToday] = useState(""); const [inProgress, setInProgress] = useState(0);
  const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [loaded, setLoaded] = useState(false);

  const api = useCallback(async (body: Record<string, unknown>) => {
    const r = await fetch("/api/studio/fabrique", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: code, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Réponse illisible du serveur" }));
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  }, [code]);
  const load = useCallback(async () => {
    try { const j = await api({ action: "daily_list" }); setItems(j.items); setToday(j.today); setInProgress(j.inProgress || 0); setErr(""); }
    catch (e) { setErr((e as Error).message); } finally { setLoaded(true); }
  }, [api]);
  useEffect(() => { if (!code) return; load(); const t = setInterval(load, 5 * 60000); return () => clearInterval(t); }, [code, load]);

  const copy = (t: string, what = "Légende copiée") => { navigator.clipboard?.writeText(t).then(() => setInfo(`📋 ${what} : collez-la dans l’application.`), () => setInfo("Copie impossible : sélectionnez le texte.")); };
  const markPublished = async (it: Item, v: boolean) => {
    setItems(xs => xs.map(x => x.id === it.id ? { ...x, published: v } : x));
    try { await api({ action: "update", id: it.id, published: v }); } catch (e) { setErr((e as Error).message); setItems(xs => xs.map(x => x.id === it.id ? it : x)); }
  };

  const todays = items.filter(i => i.date === today);
  const olderDays = Array.from(new Set(items.filter(i => i.date !== today).map(i => i.date)));
  const yesterday = today ? new Date(new Date(today + "T12:00:00Z").getTime() - 86400000).toISOString().slice(0, 10) : "";

  const card = (it: Item, isToday: boolean) => <article key={it.id} className={`dv-card${it.dealer ? " pro" : ""}`}>
    <div className="dv-head">
      <span className="dv-n">{it.dealer ? "🏢 Revendeurs" : `Vidéo ${it.rank}`}{it.duration ? ` · ${Math.round(it.duration)} s` : ""} · voix off</span>
      <span className="dv-badges">
        {it.dealer ? null : it.tiktok_inbox_at ? <span className="b ok">📥 Déposée dans TikTok à {time(it.tiktok_inbox_at)}</span>
          : it.published ? <span className="b ok">✅ Publiée sur TikTok</span>
          : isToday ? <span className="b wait">⏳ Dépôt TikTok vers {slotLabel(it.rank)}</span> : <span className="b no">Pas déposée dans TikTok</span>}
        {it.facebook_posted || it.instagram_posted ? <span className="b ok">✅ Publiée {[it.facebook_posted && "Facebook", it.instagram_posted && "Instagram"].filter(Boolean).join(" + ")}</span> : <span className="b no">Facebook / Instagram : pas encore</span>}
      </span>
    </div>
    <h3 className="dv-hook">{it.hook}</h3>
    {it.url ? <video className="dv-vid" src={it.url} controls playsInline preload="metadata" /> : null}
    {it.downloadUrl ? <a className="dv-dl" href={it.downloadUrl}>⬇️ Télécharger</a> : null}
    <div className="dv-cap"><small>{it.dealer ? "Légende (professionnels)" : "Légende TikTok + hashtags"}</small><p>{it.caption}</p>
      <button type="button" className="dv-mini" onClick={() => copy(it.caption)}>📋 Copier la légende</button></div>
    {it.dealer && it.facebook ? <details className="dv-more"><summary>Texte Facebook / Instagram</summary><p>{it.facebook}</p><button type="button" className="dv-mini" onClick={() => copy(it.facebook || "", "Texte Facebook copié")}>📋 Copier</button>{it.instagram ? <><p>{it.instagram}</p><button type="button" className="dv-mini" onClick={() => copy(it.instagram || "", "Texte Instagram copié")}>📋 Copier</button></> : null}</details> : null}
    <details className="dv-more"><summary>Texte de la voix off</summary><p>{it.script}</p></details>
    {it.tiktok_inbox_error && !it.tiktok_inbox_at ? <p className="dv-warn">Dépôt TikTok pas encore réussi : téléchargez la vidéo et publiez-la à la main si besoin.</p> : null}
    {!it.dealer ? <label className="dv-pub"><input type="checkbox" checked={it.published} onChange={e => markPublished(it, e.target.checked)} /> Publiée sur TikTok</label> : null}
  </article>;

  const missing = 5 - todays.length;
  return <section className="dv">
    <h2 className="dv-title">Les vidéos du jour – {today ? fmtDay(today) : "…"}</h2>
    <p className="dv-sub">5 vidéos neuves chaque jour, montées avec une voix off (votre son d’origine est coupé) : 4 pour le grand public (déposées une par une dans votre boîte de réception TikTok vers {SLOTS_UTC.map((_, i) => slotLabel(i + 1)).join(", ")}) et 1 pour les revendeurs (Facebook / Instagram). Ouvrez TikTok, touchez « Publier », collez la légende.</p>
    {err ? <p className="dv-err">{err}</p> : null}
    {info ? <p className="dv-ok">{info}</p> : null}
    {!loaded ? <p className="dv-muted">Chargement des vidéos du jour…</p> : null}
    {loaded && missing > 0 ? <p className="dv-warn">{todays.length ? `${todays.length} vidéo(s) prête(s) sur 5.` : "Les vidéos du jour sont en fabrication."} {inProgress ? `${inProgress} en cours de fabrication (environ une toutes les 10 minutes) : elles s’ajoutent ici toutes seules.` : "La fabrique en prépare de nouvelles automatiquement (passage toutes les 10 minutes)."}</p> : null}
    {[...todays.filter(i => !i.dealer), ...todays.filter(i => i.dealer)].map(it => card(it, true))}
    {olderDays.length ? <h3 className="dv-older">Jours précédents</h3> : null}
    {olderDays.map(d => <details key={d} className="dv-day"><summary>{d === yesterday ? "Hier" : fmtDay(d)} · {items.filter(i => i.date === d).length} vidéo(s)</summary>
      {items.filter(i => i.date === d).map(it => card(it, false))}
    </details>)}
    <style jsx global>{`
.dv{margin:10px 0 22px;padding:14px;border:2px solid #f05a28;border-radius:20px;background:#fffaf6;display:grid;gap:8px}
.dv-title{font-size:23px;line-height:1.15;margin:0;letter-spacing:-.5px;text-transform:none}.dv-sub{margin:0;color:#555;font-size:14px;line-height:1.4}
.dv-card{background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:12px;display:grid;gap:7px}.dv-card.pro{border-color:#7a5af8;background:#faf8ff}
.dv-head{display:grid;gap:5px}.dv-n{font-weight:800;color:#444;font-size:13px}.dv-badges{display:flex;flex-wrap:wrap;gap:5px}
.b{font-size:12px;font-weight:800;padding:3px 8px;border-radius:999px}.b.ok{background:#ecfdf3;color:#067647}.b.wait{background:#fff7ed;color:#b54708}.b.no{background:#f2f4f7;color:#475467}
.dv-hook{font-size:20px;line-height:1.2;margin:2px 0}.dv-vid{width:100%;max-height:72vh;border-radius:12px;background:#000;aspect-ratio:9/16}
.dv-dl{display:block;text-align:center;text-decoration:none;padding:14px;border-radius:14px;background:linear-gradient(135deg,#ff8a00,#f05a28);color:#fff;font-weight:900;font-size:16px}
.dv-cap{background:#f9fafb;border-radius:12px;padding:10px;display:grid;gap:6px}.dv-cap small{color:#666;font-weight:700}.dv-cap p,.dv-more p{margin:0;white-space:pre-line;font-size:14px;line-height:1.45}
.dv-mini{justify-self:start;padding:9px 12px;border:1px solid #ddd;background:#fff;border-radius:10px;font-weight:800;font-size:14px;color:#111;cursor:pointer}
.dv-more summary,.dv-day summary{font-weight:800;cursor:pointer;padding:4px 0}.dv-day{border-top:1px solid #f1d9cc;padding-top:6px}.dv-day summary{text-transform:capitalize}
.dv-older{margin:8px 0 0;font-size:16px}.dv-pub{display:flex;gap:8px;align-items:center;font-weight:800}.dv-pub input{width:22px;height:22px;margin:0}
.dv-err{color:#b42318;font-weight:700;background:#fef3f2;padding:10px 12px;border-radius:12px;margin:0}.dv-ok{color:#067647;font-weight:700;background:#ecfdf3;padding:10px 12px;border-radius:12px;margin:0}
.dv-warn{color:#93370d;background:#fffaeb;padding:10px 12px;border-radius:12px;font-size:14px;margin:0}.dv-muted{color:#777;font-size:13px;margin:0}`}</style>
  </section>;
}
