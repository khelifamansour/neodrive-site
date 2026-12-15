/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Import et présélection des CV (job_invitations) : note IA d'un CV pour les 3 postes, ZIP par lots,
 * analyse des CV importés sans note. Partagé par /api/candidatures/import-zip (page web),
 * /api/candidatures/upload (appli Android) et la tâche automatique /api/candidatures/auto.
 */
import { unzipSync, strFromU8 } from "fflate";
import { crmDatabase } from "./crm-agent";
import { POSTES, POSTE_KEYS, type PosteKey } from "./hiring";

export const CV_BUCKET = "job-applications";
const BATCH = 10;
const clean = (v: unknown, max = 600) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);
const normName = (n: unknown) => String(n ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim().split(" ").sort().join(" ");
export const t9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);
const GRIDS: Record<PosteKey, string> = {
  closer: "vente par téléphone à des clients français (30) · niveau de français visible dans le CV (20) · administratif / back-office / CRM (10) · STABILITÉ (25 : durée moyenne par poste ≥ 18 mois = 25 ; 12-18 mois = 12 ; < 12 mois = 0) · habite Alger (10) · bonus pertinent : automobile, centre d'appels (5). RÈGLE ÉLIMINATOIRE : si la plupart des postes (hors stages) ont duré moins d'un an, la note de ce poste ne dépasse pas 40",
  coordinateur: "poste administratif et relation client (suivi des clients, rappels, messages ; l'import n'est PAS demandé) : expérience service client / relation client / centre d'appels / secrétariat / assistanat (30) · français écrit et oral (20) · rigueur administrative, Excel, CRM (10) · STABILITÉ (25 : durée moyenne par poste ≥ 18 mois = 25 ; 12-18 mois = 12 ; < 12 mois = 0) · habite Alger (10). RÈGLE ÉLIMINATOIRE : si la plupart des postes (hors stages) ont duré moins d'un an, la note de ce poste ne dépasse pas 40",
  social: "résultats prouvés en vidéo courte / réseaux sociaux, avec chiffres ou liens (30) · montage vidéo et outils (15) · esprit marketing et acquisition (10) · français écrit (10) · STABILITÉ (25 : durée moyenne par poste ≥ 18 mois = 25 ; 12-18 mois = 12 ; < 12 mois = 0) · habite Alger (10). RÈGLE ÉLIMINATOIRE : si la plupart des postes (hors stages) ont duré moins d'un an, la note de ce poste ne dépasse pas 40",
  marketing: "publicité payante gérée soi-même (Meta Ads / Facebook-Instagram, TikTok Ads, Google Ads) avec résultats chiffrés : budgets, coût par contact, ventes (30) · français écrit excellent visible dans le CV (20) · mesure et outils (GA4, pixel, tableaux de suivi, Canva / CapCut) (10) · STABILITÉ (25 : durée moyenne par poste ≥ 18 mois = 25 ; 12-18 mois = 12 ; < 12 mois = 0) · habite Alger (10) · bonus pertinent : e-commerce, automobile, vente aux particuliers français (5). RÈGLE ÉLIMINATOIRE : si la plupart des postes (hors stages) ont duré moins d'un an, la note de ce poste ne dépasse pas 40",
};

/** Texte d'un .docx (word/document.xml), pour que l'IA puisse lire les CV Word. null si illisible. */
export function docxText(buf: Uint8Array): string | null {
  try {
    const z = unzipSync(buf, { filter: f => f.name === "word/document.xml" });
    const xml = z["word/document.xml"]; if (!xml) return null;
    const txt = strFromU8(xml).replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/\n{3,}/g, "\n\n").trim();
    return txt.length > 40 ? txt.slice(0, 30000) : null;
  } catch { return null; }
}

/** Pièce jointe lisible par l'IA (PDF, image, ou texte d'un .docx), ou null. */
export function cvInput(name: string, buf: Uint8Array): Record<string, string> | null {
  const ext = name.toLowerCase().split(".").pop() || "";
  const b64 = () => Buffer.from(buf).toString("base64");
  if (ext === "pdf") return { type: "input_file", filename: name, file_data: `data:application/pdf;base64,${b64()}` };
  if (/^(jpe?g|png|webp)$/.test(ext)) return { type: "input_image", image_url: `data:image/${ext === "jpg" ? "jpeg" : ext};base64,${b64()}` };
  if (ext === "docx") { const t = docxText(buf); if (t) return { type: "input_text", text: `Contenu du CV (fichier Word) :\n${t}` }; }
  return null;
}

/** Note un CV avec l'IA pour chaque poste, garde le meilleur, et extrait les coordonnées. */
export async function scoreCv(_poste: PosteKey, name: string, buf: Uint8Array) {
  const key = process.env.OPENAI_API_KEY; if (!key) return null;
  const file = cvInput(name, buf);
  if (!file) return null;
  const postes = (Object.keys(POSTES) as PosteKey[]).map(k => `- "${k}" : ${POSTES[k].title}. Mission : ${POSTES[k].summary}. Grille sur 100 : ${GRIDS[k]}.`).join("\n");
  const instructions = `Tu présélectionnes des CV (candidats algériens) pour NeoDrive, marque française de voitures sans permis électriques. ${POSTE_KEYS.length} postes freelance à distance depuis l'Algérie (télétravail), aux horaires français :\n${postes}\nNote le CV sur 100 pour CHACUN des ${POSTE_KEYS.length} postes avec sa grille, puis choisis le poste le plus adapté. Sois exigeant et discriminant ; un CV vague sans détail obtient une note basse ; note uniquement sur ce qui est écrit. Réponds uniquement en json : {"full_name": "Prénom Nom" avec majuscules et accents, "city": ville ou commune (ajoute « (Alger) » pour une commune d'Alger), "phone": chiffres uniquement au format international commençant par 213 (0555123456 → 213555123456) ou null, "email": ou null, "scores": {${POSTE_KEYS.map(k => `"${k}": entier`).join(", ")}}, "best": ${POSTE_KEYS.map(k => `"${k}"`).join(" | ")}, "cv_summary": une ligne en français, "cv_strengths": 2 à 3 phrases pour le meilleur poste, "cv_risks": 1 à 2 phrases, "cv_questions": 1 à 2 questions d'entretien entre « »}.`;
  const r = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ model: process.env.OPENAI_HIRING_MODEL || "gpt-4.1-mini", instructions, input: [{ role: "user", content: [{ type: "input_text", text: `CV : ${name}. Réponds en json.` }, file] }], text: { format: { type: "json_object" } }, max_output_tokens: 700 }) });
  const j = await r.json().catch(() => null); if (!r.ok) { console.error("[import-cv] IA", r.status, JSON.stringify(j).slice(0, 200)); return null; }
  const txt = (j?.output || []).flatMap((x: any) => x.content || []).filter((x: any) => x.type === "output_text").map((x: any) => x.text).join("");
  try { const o = JSON.parse(txt); const sc = o.scores || {}; const best = POSTE_KEYS.includes(o.best) ? o.best as PosteKey : (Object.keys(sc) as PosteKey[]).sort((a, c) => (sc[c] || 0) - (sc[a] || 0))[0] || _poste; return { ...o, best, cv_score: Number(sc[best]) || 0, scores: sc }; } catch { return null; }
}
export const cvVerdict = (sc: number) => sc >= 60 ? "À appeler" : sc >= 45 ? "À revoir" : "Écarter";
const scoresLine = (sc: Record<string, number>) => `Notes : ${POSTE_KEYS.map(k => `${k} ${sc[k] ?? "?"}`).join(" · ")}`;
export const mimeOf = (name: string) => { const e = name.toLowerCase().split(".").pop() || ""; return e === "pdf" ? "application/pdf" : e === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : e === "doc" ? "application/msword" : /^(jpe?g)$/.test(e) ? "image/jpeg" : e === "png" ? "image/png" : e === "webp" ? "image/webp" : "application/octet-stream"; };

/** Analyse les CV importés sans note (lot) : poste le plus adapté, note, coordonnées ; supprime les doublons d'une personne déjà connue. */
export async function rescoreCvs(limit = 8) {
  const db = crmDatabase();
  const { data: rows } = await db.from("job_invitations").select("*").is("cv_score", null).not("cv_path", "is", null).order("id").limit(limit);
  const out: Record<string, unknown>[] = [];
  await Promise.all((rows || []).map(async r => {
    if (r.cv_file) { const { data: same } = await db.from("job_invitations").select("id,poste").neq("id", r.id).eq("cv_file", r.cv_file).not("cv_score", "is", null).limit(1); if (same?.length) { await db.from("job_invitations").delete().eq("id", r.id); out.push({ id: r.id, name: r.full_name, status: `doublon supprimé (déjà connu en ${same[0].poste})` }); return; } }
    const { data: blob } = await db.storage.from(CV_BUCKET).download(r.cv_path);
    const ai = blob ? await scoreCv(r.poste, r.cv_file || "cv.pdf", new Uint8Array(await blob.arrayBuffer())).catch(() => null) : null;
    if (!ai) { await db.from("job_invitations").update({ cv_score: -1, cv_verdict: "À revoir (CV à lire)" }).eq("id", r.id); out.push({ id: r.id, name: r.full_name, status: "non lisible" }); return; }
    const phone = String(ai.phone || "").replace(/\D/g, "") || r.phone;
    if (phone) {
      const { data: dup } = await db.from("job_invitations").select("id,poste").neq("id", r.id).not("cv_score", "is", null).ilike("phone", `%${t9(phone)}`).limit(1);
      if (dup?.length) { await db.from("job_invitations").delete().eq("id", r.id); out.push({ id: r.id, name: ai.full_name || r.full_name, status: `doublon supprimé (déjà connu en ${dup[0].poste})` }); return; }
    }
    const sc = Math.max(0, Math.min(100, Math.round(ai.cv_score)));
    await db.from("job_invitations").update({ poste: ai.best, full_name: clean(ai.full_name || r.full_name, 120), city: clean(ai.city, 80) || null, phone: phone || null, email: clean(ai.email, 160) || null, cv_score: sc, cv_verdict: cvVerdict(sc), cv_summary: clean(`${ai.cv_summary || ""} (${scoresLine(ai.scores)})`, 400), cv_strengths: clean(ai.cv_strengths), cv_risks: clean(ai.cv_risks), cv_questions: clean(ai.cv_questions) }).eq("id", r.id);
    out.push({ id: r.id, name: ai.full_name, status: "noté", poste: ai.best, score: sc });
  }));
  const { count } = await db.from("job_invitations").select("id", { count: "exact", head: true }).is("cv_score", null).not("cv_path", "is", null);
  return { results: out, remaining: count || 0 };
}

const CV_EXT = /\.(pdf|docx?|jpe?g|png|webp)$/i;

/** Lit un ZIP de CV déposé dans le stockage, note et enregistre un lot à partir de `offset`. Supprime le ZIP à la fin. */
export async function processZipBatch(path: string, poste: PosteKey, offset: number, source = "zip") {
  const db = crmDatabase();
  const { data: blob, error } = await db.storage.from(CV_BUCKET).download(path);
  if (error || !blob) return { ok: false as const, error: "ZIP introuvable", status: 404 };
  let files: [string, Uint8Array][];
  try { files = Object.entries(unzipSync(new Uint8Array(await blob.arrayBuffer()))).filter(([n, d]) => !n.endsWith("/") && d.length > 0 && !/(^|\/)(__MACOSX|\.)/.test(n) && CV_EXT.test(n)).sort(([a], [c]) => a.localeCompare(c)); }
  catch { return { ok: false as const, error: "Fichier ZIP illisible", status: 400 }; }
  const [{ data: existing }, { data: apps }] = await Promise.all([db.from("job_invitations").select("cv_file,phone,email,full_name"), db.from("job_applications").select("phone,email")]);
  const known = new Set((existing || []).map(e => e.cv_file));
  const phones = new Set([...(existing || []), ...(apps || [])].map(e => t9(e.phone)).filter(Boolean));
  const emails = new Set([...(existing || []), ...(apps || [])].map(e => String(e.email || "").trim().toLowerCase()).filter(Boolean));
  const names = new Set((existing || []).map(e => normName(e.full_name)).filter(n => n.length > 6));
  const slice = files.slice(offset, offset + BATCH);
  const results = await Promise.all(slice.map(async ([full, data]) => {
    const name = full.split("/").pop()!.slice(0, 120);
    if (known.has(name)) return { name, status: "déjà importé" };
    const ai = await scoreCv(poste, name, data).catch(() => null);
    if (ai?.phone && phones.has(t9(ai.phone))) return { name, status: "déjà importé (même téléphone)" };
    if (ai?.email && emails.has(String(ai.email).trim().toLowerCase())) return { name, status: "déjà importé (même e-mail)" };
    // Même nom ET même fichier d'origine sans coordonnées : doublon probable d'un ancien import.
    if (!ai?.phone && !ai?.email && ai?.full_name && names.has(normName(ai.full_name))) return { name, status: "déjà importé (même nom)" };
    const target: PosteKey = ai?.best || poste;
    const p = `cvs/${target}/${name.replace(/[^\w.-]+/g, "_")}`;
    await db.storage.from(CV_BUCKET).upload(p, data, { contentType: mimeOf(name), upsert: true });
    const sc = Math.max(0, Math.min(100, Math.round(Number(ai?.cv_score) || 0)));
    const row = { poste: target, cv_file: name, cv_path: p, source, full_name: clean(ai?.full_name || name.replace(/_cv\.\w+$/i, "").replace(/\.\w+$/, "").replace(/_/g, " "), 120), city: clean(ai?.city, 80) || null, phone: (String(ai?.phone || "").replace(/\D/g, "") || null), email: clean(ai?.email, 160) || null, cv_score: ai ? sc : null, cv_verdict: ai ? cvVerdict(sc) : "À revoir (CV à lire)", cv_summary: ai ? clean(`${ai.cv_summary || ""} (${scoresLine(ai.scores)})`, 400) : "CV non lisible automatiquement : à ouvrir", cv_strengths: clean(ai?.cv_strengths), cv_risks: clean(ai?.cv_risks), cv_questions: clean(ai?.cv_questions) };
    const { data: ins } = await db.from("job_invitations").insert(row).select("id").single();
    return { name, status: "importé", id: ins?.id, full_name: row.full_name, score: ai ? row.cv_score : null, verdict: row.cv_verdict, poste: target };
  }));
  const next = offset + slice.length;
  if (next >= files.length) await db.storage.from(CV_BUCKET).remove([path]);
  return { ok: true as const, total: files.length, next, done: next >= files.length, results };
}

/** File des ZIP envoyés depuis l'appli Android (table recruit_import_jobs) : traités par lots jusqu'à `budgetMs`. */
export async function runImportJobs(budgetMs = 120_000) {
  const t0 = Date.now(); const db = crmDatabase(); const done: Record<string, unknown>[] = [];
  const { data: jobs } = await db.from("recruit_import_jobs").select("*").in("status", ["en attente", "en cours"]).order("id").limit(5);
  for (const j of jobs || []) {
    // Verrou par ZIP (4 min) : la tâche planifiée et l'envoi depuis l'appli ne traitent jamais le même ZIP en même temps.
    const nowIso = new Date().toISOString();
    const { data: got } = await db.from("recruit_import_jobs").update({ locked_until: new Date(Date.now() + 240_000).toISOString() }).eq("id", j.id).or(`locked_until.is.null,locked_until.lt.${nowIso}`).select("id,next,imported");
    if (!got?.length) continue;
    Object.assign(j, got[0]);
    let offset = Number(j.next) || 0;
    while (Date.now() - t0 < budgetMs) {
      const r = await processZipBatch(j.path, (POSTES[j.poste as PosteKey] ? j.poste : "closer") as PosteKey, offset, "appli");
      if (!r.ok) { await db.from("recruit_import_jobs").update({ status: "erreur", error: r.error, updated_at: new Date().toISOString() }).eq("id", j.id); done.push({ id: j.id, error: r.error }); break; }
      offset = r.next;
      const imported = r.results.filter(x => x.status === "importé").length;
      await db.from("recruit_import_jobs").update({ next: offset, total: r.total, imported: (Number(j.imported) || 0) + imported, status: r.done ? "terminé" : "en cours", updated_at: new Date().toISOString() }).eq("id", j.id);
      j.imported = (Number(j.imported) || 0) + imported;
      done.push({ id: j.id, next: offset, total: r.total, imported });
      if (r.done) break;
    }
    await db.from("recruit_import_jobs").update({ locked_until: null }).eq("id", j.id);
    if (Date.now() - t0 >= budgetMs) break;
  }
  return done;
}
