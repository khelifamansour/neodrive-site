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
const label = (rank: number) => rank === 5 ? "Revendeurs" : "Particuliers";

/** « Les vidéos du jour » : chaque jour, 5 vidéos montées avec voix off (son d'origine coupé) — 4 Particuliers (déposées dans la
 * boîte de réception TikTok) + 1 Revendeurs (Facebook / Instagram). Seules les vidéos fabriquées apparaissent ; les jours précédents
 * sont repliés, rien n'est mélangé. Pensé pour le téléphone : lecture sur place, gros boutons, pas de défilement horizontal. */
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
  const fileName = (it: Item) => `neodrive-${it.date}-${it.rank}-${it.dealer ? "revendeurs" : "particuliers"}.mp4`;

  // Téléchargement SANS quitter la page : la vidéo est récupérée en mémoire (blob), puis enregistrée par un lien caché « download »
  // de la même origine (Chrome Android ne change pas de page). Plusieurs vidéos à la suite, avec une courte pause entre deux.
  const [dl, setDl] = useState<Record<string, string>>({}); const [sel, setSel] = useState<Record<string, boolean>>({}); const [bulk, setBulk] = useState("");
  const saveBlob = (blob: Blob, name: string) => {
    const href = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = href; a.download = name; a.rel = "noopener"; a.style.display = "none"; document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(href); }, 60000);
  };
  const download = async (it: Item) => {
    const src = it.url || it.downloadUrl; if (!src) return false;
    setDl(d => ({ ...d, [it.id]: "0" }));
    try {
      const r = await fetch(src, { cache: "no-store" });
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
      const total = Number(r.headers.get("content-length")) || 0; const reader = r.body.getReader(); const parts: BlobPart[] = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (total) setDl(d => ({ ...d, [it.id]: String(Math.round(got / total * 100)) })); }
      saveBlob(new Blob(parts, { type: "video/mp4" }), fileName(it));
      setDl(d => ({ ...d, [it.id]: "ok" })); return true;
    } catch {
      // Secours (réseau ou stockage qui refuse la lecture directe) : lien caché vers le fichier « en pièce jointe », même onglet.
      if (it.downloadUrl) { const a = document.createElement("a"); a.href = it.downloadUrl; a.download = fileName(it); a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove(); setDl(d => ({ ...d, [it.id]: "ok" })); return true; }
      setDl(d => ({ ...d, [it.id]: "err" })); return false;
    }
  };
  const downloadMany = async (list: Item[]) => {
    let ok = 0;
    for (const [i, it] of list.entries()) {
      setBulk(`Téléchargement ${i + 1} sur ${list.length}…`);
      if (await download(it)) ok++;
      await new Promise(res => setTimeout(res, 1200));
    }
    setBulk(""); setInfo(`✅ ${ok} vidéo(s) téléchargée(s) sur ${list.length}${ok < list.length ? " : réessayez celles en erreur" : ""}.`);
  };
  const ready = [...todays].filter(i => i.url || i.downloadUrl).sort((a, b) => a.rank - b.rank);
  const picked = ready.filter(i => sel[i.id]);
  const dlLabel = (it: Item) => { const s = dl[it.id]; return !s ? "⬇️ Télécharger la vidéo" : s === "ok" ? "Téléchargée ✅ (retélécharger)" : s === "err" ? "⚠️ Échec : réessayer" : `Téléchargement… ${s} %`; };

  const card = (it: Item, isToday: boolean) => <article key={it.id} className={`dv-card${it.dealer ? " pro" : ""}`}>
    <div className="dv-head">
      <span className="dv-num">{it.rank}</span>
      <span className="dv-n"><b>{label(it.rank)}</b>{it.duration ? ` · ${Math.round(it.duration)} s` : ""} · voix off, son d’origine coupé</span>
    </div>
    <div className="dv-badges">
      {it.dealer ? null : it.tiktok_inbox_at ? <span className="b ok">📥 Dans votre boîte TikTok ({time(it.tiktok_inbox_at)})</span>
        : it.published ? <span className="b ok">✅ Publiée sur TikTok</span>
        : isToday ? <span className="b wait">⏳ Boîte TikTok vers {slotLabel(it.rank)}</span> : <span className="b no">Pas déposée dans TikTok</span>}
      {it.facebook_posted || it.instagram_posted ? <span className="b ok">✅ {[it.facebook_posted && "Facebook", it.instagram_posted && "Instagram"].filter(Boolean).join(" + ")}</span> : <span className="b no">Facebook / Instagram : pas encore</span>}
    </div>
    <h3 className="dv-hook">{it.hook}</h3>
    {it.url ? <video className="dv-vid" src={it.url} controls playsInline preload="metadata" disablePictureInPicture controlsList="nofullscreen nodownload noremoteplayback" {...{ "webkit-playsinline": "true" }} /> : null}
    {it.url || it.downloadUrl ? <button type="button" className={`dv-dl${dl[it.id] === "ok" ? " done" : ""}`} disabled={!!dl[it.id] && !["ok", "err"].includes(dl[it.id]) || !!bulk} onClick={() => download(it)}>{dlLabel(it)}</button> : null}
    {isToday && (it.url || it.downloadUrl) ? <label className="dv-pub"><input type="checkbox" checked={!!sel[it.id]} onChange={e => setSel(x => ({ ...x, [it.id]: e.target.checked }))} /> Sélectionner pour « Télécharger la sélection »</label> : null}
    <button type="button" className="dv-copy" onClick={() => copy(it.caption)}>📋 Copier la légende</button>
    <details className="dv-more"><summary>Voir la légende{it.dealer ? " et les textes Facebook / Instagram" : ""}</summary><p>{it.caption}</p>
      {it.dealer && it.facebook ? <><p>{it.facebook}</p><button type="button" className="dv-mini" onClick={() => copy(it.facebook || "", "Texte Facebook copié")}>📋 Copier le texte Facebook</button></> : null}
      {it.dealer && it.instagram ? <><p>{it.instagram}</p><button type="button" className="dv-mini" onClick={() => copy(it.instagram || "", "Texte Instagram copié")}>📋 Copier le texte Instagram</button></> : null}
    </details>
    <details className="dv-more"><summary>Texte de la voix off</summary><p>{it.script}</p></details>
    {it.tiktok_inbox_error && !it.tiktok_inbox_at ? <p className="dv-warn">Dépôt TikTok pas encore réussi : téléchargez la vidéo et publiez-la à la main si besoin.</p> : null}
    {!it.dealer ? <label className="dv-pub"><input type="checkbox" checked={it.published} onChange={e => markPublished(it, e.target.checked)} /> Publiée sur TikTok</label> : null}
  </article>;
  const waiting = (rank: number) => <article key={`w${rank}`} className={`dv-card wait${rank === 5 ? " pro" : ""}`}>
    <div className="dv-head"><span className="dv-num">{rank}</span><span className="dv-n"><b>{label(rank)}</b></span></div>
    <p className="dv-muted">⏳ En fabrication (voix off, son d’origine coupé). Elle apparaît ici toute seule dès qu’elle est prête{inProgress ? ", environ une vidéo toutes les 10 minutes" : ""}.</p>
  </article>;

  return <section className="dv">
    <h2 className="dv-title">Les vidéos du jour – {today ? fmtDay(today) : "…"}</h2>
    <p className="dv-sub">4 Particuliers + 1 Revendeurs. Téléchargez, copiez la légende, publiez.</p>
    {ready.length ? <div className="dv-bulk">
      <button type="button" className="dv-dl" disabled={!!bulk} onClick={() => downloadMany(ready)}>{bulk || `⬇️ Tout télécharger (${ready.length})`}</button>
      {picked.length ? <button type="button" className="dv-copy" disabled={!!bulk} onClick={() => downloadMany(picked)}>⬇️ Télécharger la sélection ({picked.length})</button> : null}
    </div> : null}
    {err ? <p className="dv-err">{err}</p> : null}
    {info ? <p className="dv-ok">{info}</p> : null}
    {!loaded ? <p className="dv-muted">Chargement des vidéos du jour…</p> : [1, 2, 3, 4, 5].map(r => { const it = todays.find(i => i.rank === r); return it ? card(it, true) : waiting(r); })}
    <p className="dv-muted">📥 Les 4 vidéos Particuliers arrivent aussi seules dans votre boîte de réception TikTok vers {SLOTS_UTC.map((_, i) => slotLabel(i + 1)).join(", ")} : ouvrez TikTok, touchez « Publier », collez la légende. La vidéo Revendeurs part sur Facebook et Instagram.</p>
    {olderDays.length ? <details className="dv-arch"><summary>Jours précédents ({olderDays.length})</summary>
      {olderDays.map(d => <details key={d} className="dv-day"><summary>{d === yesterday ? "Hier" : fmtDay(d)} · {items.filter(i => i.date === d).length} vidéo(s)</summary>
        {items.filter(i => i.date === d).map(it => card(it, false))}
      </details>)}
    </details> : null}
    <style jsx global>{`
.dv{margin:0 0 18px;display:grid;gap:12px;max-width:100%;box-sizing:border-box}
.dv *{box-sizing:border-box}
.dv-title{font-size:24px;line-height:1.15;margin:4px 0 0;letter-spacing:-.5px}.dv-sub{margin:-6px 0 0;color:#555;font-size:15px}
.dv-card{background:#fff;border:2px solid #f05a28;border-radius:18px;padding:12px;display:grid;gap:10px;min-width:0}.dv-card.pro{border-color:#7a5af8;background:#faf8ff}
.dv-card.wait{border-style:dashed;border-color:#d0d5dd;background:#fcfcfd}.dv-card.wait.pro{border-color:#c4b5fd}
.dv-head{display:flex;align-items:center;gap:10px}.dv-num{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#f05a28;color:#fff;font-weight:900;font-size:18px}
.pro .dv-num{background:#7a5af8}.wait .dv-num{background:#98a2b3}.dv-n{font-size:14px;color:#444}.dv-n b{font-size:16px;color:#111}
.dv-badges{display:flex;flex-wrap:wrap;gap:6px}.b{font-size:13px;font-weight:800;padding:5px 10px;border-radius:999px}.b.ok{background:#ecfdf3;color:#067647}.b.wait{background:#fff7ed;color:#b54708}.b.no{background:#f2f4f7;color:#475467}
.dv-hook{font-size:20px;line-height:1.25;margin:0;overflow-wrap:anywhere}
.dv-vid{display:block;width:100%;max-height:70vh;border-radius:12px;background:#000;aspect-ratio:9/16;object-fit:contain}
.dv-dl,.dv-copy{display:flex;align-items:center;justify-content:center;min-height:54px;width:100%;text-align:center;text-decoration:none;border-radius:14px;font-weight:900;font-size:17px;cursor:pointer;font-family:inherit}
.dv-dl{background:linear-gradient(135deg,#ff8a00,#f05a28);color:#fff;border:0}.dv-dl.done{background:#067647}.dv-dl:disabled,.dv-copy:disabled{opacity:.7}.dv-bulk{display:grid;gap:8px}.dv-copy{background:#fff;color:#111;border:2px solid #111}
.dv-more p{margin:6px 0;white-space:pre-line;font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.dv-mini{min-height:44px;padding:8px 14px;border:1px solid #ccc;background:#fff;border-radius:12px;font-weight:800;font-size:15px;color:#111;cursor:pointer}
.dv-more summary,.dv-arch>summary,.dv-day summary{font-weight:800;cursor:pointer;padding:10px 0;min-height:44px}.dv-day{border-top:1px solid #eee}.dv-day summary{text-transform:capitalize}
.dv-arch{border-top:2px solid #eee}.dv-pub{display:flex;gap:10px;align-items:center;font-weight:800;min-height:44px}.dv-pub input{width:26px;height:26px;margin:0}
.dv-err{color:#b42318;font-weight:700;background:#fef3f2;padding:10px 12px;border-radius:12px;margin:0}.dv-ok{color:#067647;font-weight:700;background:#ecfdf3;padding:10px 12px;border-radius:12px;margin:0}
.dv-warn{color:#93370d;background:#fffaeb;padding:10px 12px;border-radius:12px;font-size:14px;margin:0}.dv-muted{color:#667085;font-size:14px;margin:0;line-height:1.4}`}</style>
  </section>;
}
