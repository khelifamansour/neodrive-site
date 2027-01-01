import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { activeReservation, alertDueAt, BOT_STREAK_MAX, CLIENT_ESCALADE_TEXT, FAILURE_TEXT, HANDOVER_SILENCE_MS, HANDOVER_TEXT, isClosing, isHot, isRefusal, isRepeat, mergeQualif, missing, NEVER_SEND, parseModelOut, qualifLine, quiet, REPLY_SCHEMA, sanitize, SESSION_GAP_MS, t9, type ModelOut, type Qualif } from "./logic.ts";
import { logiPrompt, P_CLIENT, P_FORMAT, P_MEDIA, P_METHODE, P_QUALIF, P_RULES, P_SALES, P_SAV } from "./prompts.ts";

// Hana, l'assistante WhatsApp de NeoDrive (numéro 1468000813053875).
// Le webhook Meta est acquitté tout de suite ; chaque message est traité en arrière-plan (EdgeRuntime.waitUntil).
// Ordre : liste noire → doublon → regroupement des messages envoyés en rafale → candidat (mode recruteur) →
// client ayant commandé (après-vente bref, sinon l'équipe) → clôture (« ok », « merci », 👍 : pas de réponse) →
// plafond d'échanges sans information nouvelle / répétition (« je transmets à l'équipe ») → réponse + qualification →
// alertes au fondateur (rappel demandé, client chaud, escalade, panne) via la file hana_alerts (22 h – 8 h : envoi à 8 h).

const PHONE_ID = "1468000813053875";
const GRAPH = `https://graph.facebook.com/v23.0/${PHONE_ID}/messages`;
const SITE = "https://www.easydrive-auto.fr";
const MODEL = "gpt-4.1-mini";
const OWNER_WA = "33628261446";
const DEBOUNCE_MS = Number(Deno.env.get("HANA_DEBOUNCE_MS") || 6000);

const e = new TextEncoder();
const reply = (s: string, n = 200) => new Response(s, { status: n });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function authenticated(body: string, h: string, secret: string) {
  if (!/^sha256=[0-9a-f]{64}$/i.test(h)) return false;
  const k = await crypto.subtle.importKey("raw", e.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode(body)));
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return hex === h.slice(7).toLowerCase();
}

// Vocaux WhatsApp : téléchargement du média Meta puis transcription OpenAI ; "" si impossible.
async function transcribe(id: string): Promise<string> {
  try {
    const t = Deno.env.get("META_ACCESS_TOKEN"), k = Deno.env.get("OPENAI_API_KEY"); if (!t || !k) return "";
    const meta = await fetch("https://graph.facebook.com/v23.0/" + id, { headers: { authorization: "Bearer " + t } }); if (!meta.ok) { console.error("Audio meta", meta.status); return ""; }
    const mj = await meta.json();
    const bin = await fetch(mj.url, { headers: { authorization: "Bearer " + t } }); if (!bin.ok) { console.error("Audio download", bin.status); return ""; }
    const blob = await bin.blob(); if (!blob.size || blob.size > 20e6) return "";
    const fd = new FormData(); fd.append("file", new File([blob], "vocal.ogg", { type: mj.mime_type || "audio/ogg" })); fd.append("model", "gpt-4o-mini-transcribe"); fd.append("language", "fr");
    const r = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { authorization: "Bearer " + k }, body: fd });
    if (!r.ok) { console.error("Transcription", r.status, (await r.text()).slice(0, 200)); return ""; }
    const j = await r.json(); return String(j.text || "").trim().slice(0, 2000);
  } catch (err) { console.error("Transcription error", err); return ""; }
}
/** Photo du client : téléchargée depuis WhatsApp puis décrite en texte (chiffres affichés compris : voltage, compteur, voyants), pour que Hana puisse y répondre. */
async function describeImage(id: string, caption: string): Promise<string> {
  try {
    const t = Deno.env.get("META_ACCESS_TOKEN"), k = Deno.env.get("OPENAI_API_KEY"); if (!t || !k) return "";
    const meta = await fetch("https://graph.facebook.com/v23.0/" + id, { headers: { authorization: "Bearer " + t } }); if (!meta.ok) { console.error("Image meta", meta.status); return ""; }
    const mj = await meta.json();
    const bin = await fetch(mj.url, { headers: { authorization: "Bearer " + t } }); if (!bin.ok) { console.error("Image download", bin.status); return ""; }
    const buf = new Uint8Array(await bin.arrayBuffer()); if (!buf.length || buf.length > 8e6) return "";
    let b64 = ""; for (let i = 0; i < buf.length; i += 0x8000) b64 += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const url = "data:" + (mj.mime_type || "image/jpeg") + ";base64," + btoa(b64);
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", signal: AbortSignal.timeout(40000), headers: { authorization: "Bearer " + k, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_output_tokens: 400, store: false, input: [{ role: "user", content: [
        { type: "input_text", text: "Décris en français, objectivement et en 2 à 5 phrases, cette photo envoyée par un client d'une voiture sans permis électrique. Recopie exactement les chiffres et unités lisibles (voltage en V, pourcentage ou barres de batterie, kilométrage, vitesse, voyants allumés, messages d'erreur). N'invente rien : si un chiffre est illisible, dis-le. Pas de diagnostic." + (caption ? " Légende du client : " + caption : "") },
        { type: "input_image", image_url: url },
      ] }] }),
    });
    if (!r.ok) { console.error("Image description", r.status, (await r.text()).slice(0, 200)); return ""; }
    const j = await r.json();
    return (j.output || []).flatMap((x: Row) => x.content || []).filter((x: Row) => x.type === "output_text").map((x: Row) => x.text).join(" ").trim().slice(0, 1500);
  } catch (err) { console.error("Image error", err); return ""; }
}
const PHOTO_KO = "Merci pour votre photo 🙏 Nous n'arrivons pas à l'afficher. Pouvez-vous nous décrire en quelques mots ce que vous voyez (par exemple le voltage affiché) ? Nous vous répondons tout de suite.";
const VOCAL_KO = "Merci pour votre message vocal 🙏 Malheureusement, nous n'arrivons pas à l'écouter. Pouvez-vous nous écrire votre question en quelques mots ? Nous vous répondons tout de suite.";

const MEDIA: Record<string, Row> = {
  CATALOGUE: { type: "document", document: { link: SITE + "/catalogue-neodrive-2026.pdf", filename: "Catalogue NeoDrive 2026.pdf" } },
  VIDEO_INTERIEUR: { type: "video", video: { link: SITE + "/interieur.mp4" } },
  VIDEO_ROUTE: { type: "video", video: { link: SITE + "/essai-route.mp4" } },
  VIDEO_LIVRAISON: { type: "video", video: { link: SITE + "/client1.mp4" } },
  VIDEO_PRESENTATION: { type: "video", video: { link: SITE + "/presentation.mp4" } },
};

// ───────── outils réseau ─────────
const env = (k: string) => Deno.env.get(k) || "";

function rest(path: string, init: RequestInit = {}) {
  const service = env("SUPABASE_SERVICE_ROLE_KEY");
  return fetch(env("SUPABASE_URL") + "/rest/v1/" + path, { ...init, headers: { apikey: service, authorization: "Bearer " + service, "content-type": "application/json", ...(init.headers || {}) } });
}
async function restJson(path: string): Promise<Row[]> {
  try { const r = await rest(path); return r.ok ? await r.json() : []; } catch { return []; }
}
const patchProcessed = (id: string, body: Row) => rest("whatsapp_ai_processed?message_id=eq." + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify(body) }).catch(() => null);

async function waSend(to: string, payload: Row) {
  if (t9(to) === NEVER_SEND) throw Error("Numéro interdit");
  const r = await fetch(GRAPH, { method: "POST", headers: { authorization: "Bearer " + env("META_ACCESS_TOKEN"), "content-type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to, ...payload }) });
  if (!r.ok) throw Error("Meta " + r.status + " " + (await r.text()).slice(0, 200));
  return r;
}
const sendText = (to: string, body: string) => waSend(to, { type: "text", text: { body } });

async function ownerWhatsApp(alert: string) {
  const when = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  await waSend(OWNER_WA, { type: "template", template: { name: "neodrive_rapport_envois", language: { code: "fr" }, components: [{ type: "body", parameters: [{ type: "text", text: when }, { type: "text", text: alert.replace(/\s+/g, " ").slice(0, 900) }] }] } }).catch(err => console.error("Owner alert failed", String(err)));
}

/** Met une alerte au fondateur dans la file (8 h si 22 h – 8 h), puis demande l'envoi immédiat au site. */
async function queueAlert(phone: string, kind: string, payload: Row) {
  const now = new Date();
  const ins = await rest("hana_alerts", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify({ phone, kind, payload, due_at: alertDueAt(now) }) }).catch(() => null);
  if (!ins || !ins.ok) console.error("Alert queue", ins?.status, ins ? (await ins.text()).slice(0, 200) : "");
  if (!quiet(now)) await fetch(SITE + "/api/crm/hana-alerts", { method: "POST", headers: { authorization: "Bearer " + env("SUPABASE_SERVICE_ROLE_KEY"), "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(20000) }).catch(err => console.error("Alert flush", String(err)));
}

/** Appel au modèle, avec une nouvelle tentative (délai, 429, 5xx). */
async function callModel(instructions: string, input: Row[], json: boolean): Promise<string> {
  let last = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch("https://api.openai.com/v1/responses", {
        method: "POST", signal: AbortSignal.timeout(45000),
        headers: { authorization: "Bearer " + env("OPENAI_API_KEY"), "content-type": "application/json" },
        body: JSON.stringify({ model: MODEL, instructions, input, max_output_tokens: 1100, store: false, ...(json ? { text: { format: { type: "json_schema", name: "hana", strict: true, schema: REPLY_SCHEMA } } } : {}) }),
      });
      if (!r.ok) {
        last = "OpenAI " + r.status + " " + (await r.text()).slice(0, 300);
        if (r.status === 429 || r.status >= 500) { await sleep(2500); continue; }
        // Format structuré refusé : on retombe sur une réponse en texte libre plutôt que de laisser le client sans réponse.
        if (r.status === 400 && json) { console.error("Structured output refused", last); json = false; continue; }
        throw Error(last);
      }
      const a = await r.json();
      const out = (a.output || []).flatMap((x: Row) => x.content || []).filter((x: Row) => x.type === "output_text").map((x: Row) => x.text).join("\n").trim();
      if (!out) { last = "Réponse vide (" + (a.status || "?") + ")"; continue; }
      return out;
    } catch (err) { last = String(err); if (/OpenAI 4(0[0-9]|1[0-9])/.test(last) && !/429/.test(last)) break; }
  }
  throw Error(last || "Modèle injoignable");
}

// ───────── prix livré (code postal) ─────────
async function deliveredPrice(allText: string): Promise<string> {
  const cps = [...allText.matchAll(/\b(\d{5})\b/g)].map(x => x[1]).filter(c => +c >= 1000 && +c <= 98999); const cp = cps[cps.length - 1];
  if (!cp) return "";
  const d = cp.startsWith("97") ? cp.slice(0, 3) : cp.slice(0, 2);
  if (d === "20" || d.startsWith("97")) return `Code postal ${cp} : Corse ou outre-mer, la livraison est sur devis (un conseiller rappelle).`;
  const Z450 = ["31", "81", "82", "32", "09"], Z590 = ["11", "12", "46", "47", "33", "65", "66", "34", "30", "40", "24", "19", "87", "15"], Z690 = ["75", "77", "78", "91", "92", "93", "94", "95", "13", "69", "63", "16", "17", "86"];
  // Grille par zone de lib/neodrive-pricing.ts (450 / 690 / 790 / 890 €) : ne sert plus que pour l'Essentielle depuis le 24/12/2026.
  const fee = Z450.includes(d) ? 450 : Z590.includes(d) ? 690 : Z690.includes(d) ? 790 : 890;
  const f = (n: number) => n.toLocaleString("fr-FR").replace(/ | /g, " ");
  let dist = "";
  try {
    const g = await fetch("https://api-adresse.data.gouv.fr/search/?q=" + cp + "&type=municipality&limit=1", { signal: AbortSignal.timeout(5000) }); const gj = g.ok ? await g.json() : null; const c = gj?.features?.[0];
    if (c) {
      const [lon, lat] = c.geometry.coordinates; const R = 6371, rad = (x: number) => x * Math.PI / 180; const dl = rad(lat - 43.6045), dn = rad(lon - 1.444);
      const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(43.6045)) * Math.cos(rad(lat)) * Math.sin(dn / 2) ** 2; const km = Math.round(2 * R * Math.asin(Math.sqrt(h)) * 1.25 / 10) * 10; const hrs = Math.max(1, Math.round(km / 80 * 2) / 2);
      dist = ` Ville : ${c.properties.city}. Distance par la route depuis Toulouse : environ ${km} km (environ ${String(hrs).replace(".", ",")} h) dans chaque sens, soit environ ${km * 2} km aller-retour.`;
    }
  } catch (_) { /* sans distance */ }
  // Tarif du 24/12/2026 : Confort et Confort Plus+ = livraison et préparation 350 € partout en métropole ; Essentielle = grille par zone ; carte grise 150 €.
  return `Code postal ${cp}, département ${d}. TOTAUX TOUT COMPRIS POUR UNE NOUVELLE COMMANDE (tarif depuis le 24/12/2026) : Confort ${f(5990 + 350 + 150)} € (voiture 5 990 € + livraison et préparation 350 € + carte grise 150 €, même total partout en France métropolitaine) ; Confort Plus+ ${f(6990 + 350 + 150)} € (6 990 € + 350 € + 150 €) ; Essentielle ${f(3990 + fee + 150)} € (3 990 € + livraison ${fee} € pour ce département + carte grise 150 €, sur commande 6 à 8 mois, batterie plus petite : jusqu'à 15 km).${dist}`;
}

// ───────── traitement d'un message ─────────
async function handle(m: Row, v: Row) {
  const token = env("META_ACCESS_TOKEN"), key = env("OPENAI_API_KEY"), db = env("SUPABASE_URL"), service = env("SUPABASE_SERVICE_ROLE_KEY");
  if (m.type === "button" && m.button?.text) m.text = { body: m.button.text };
  else if (m.type === "interactive") { const bt = m.interactive?.button_reply?.title || m.interactive?.list_reply?.title; if (bt) m.text = { body: bt }; }
  else if (m.type === "audio" && m.audio?.id && m.from) {
    const tx = await transcribe(m.audio.id);
    if (tx) m.text = { body: "(Message vocal du client, transcrit automatiquement) " + tx };
    else { if (token) await sendText(m.from, VOCAL_KO).catch(() => null); return; }
  }
  else if (m.type === "image" && m.image?.id && m.from) {
    const caption = String(m.image.caption || "").slice(0, 500);
    const desc = await describeImage(m.image.id, caption);
    if (desc) m.text = { body: "(Photo envoyée par le client, décrite automatiquement) " + desc + (caption ? " — Légende : " + caption : "") };
    else { if (token) await sendText(m.from, PHOTO_KO).catch(() => null); return; }
  }
  if (!m.text?.body || !m.id || !m.from) return;
  if (!token || !key || !db || !service) { console.error("Missing credentials"); return; }
  const from = String(m.from).replace(/\D/g, "");
  if (t9(from) === NEVER_SEND) return;
  const text = String(m.text.body).slice(0, 2000);

  if ((await restJson("whatsapp_blacklist?phone=eq." + encodeURIComponent(from) + "&select=phone")).length) { console.log("Blacklisted number, no reply"); return; }
  const logi = (await restJson("logistics_wa?phone=eq." + encodeURIComponent(from) + "&select=partner_id,name,replied_at"))[0] || null;

  const inserted = await rest("whatsapp_ai_processed", { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify({ message_id: m.id, phone: m.from, user_text: text }) });
  if (inserted.status === 409) return;
  if (!inserted.ok) { console.error("Database insert", inserted.status); return; }
  const mine = (await inserted.json())[0] || {};
  const profileName = String((v.contacts || []).find((c: Row) => c.wa_id === m.from)?.profile?.name || "").slice(0, 80);

  if (!logi) await fetch(SITE + "/api/crm/wa-inbound", { method: "POST", signal: AbortSignal.timeout(15000), headers: { authorization: "Bearer " + service, "content-type": "application/json" }, body: JSON.stringify({ phone: m.from, name: profileName, text: text.slice(0, 500), fromAd: !!m.referral }) }).catch(err => console.error("CRM sync", String(err)));

  // Messages envoyés en rafale : on attend un peu ; seul le dernier reçoit une réponse (qui tient compte des précédents).
  await sleep(DEBOUNCE_MS);
  const newer = await restJson("whatsapp_ai_processed?phone=eq." + encodeURIComponent(m.from) + "&created_at=gt." + encodeURIComponent(mine.created_at || new Date().toISOString()) + "&message_id=neq." + encodeURIComponent(m.id) + "&select=message_id&limit=1");
  if (newer.length) { await patchProcessed(m.id, { status: "skipped", skip_reason: "regroupé avec le message suivant" }); return; }

  const now = new Date(); const nowIso = now.toISOString();
  const hist = (await restJson("whatsapp_ai_processed?phone=eq." + encodeURIComponent(m.from) + "&message_id=neq." + encodeURIComponent(m.id) + "&select=user_text,assistant_text,status,created_at&order=created_at.desc&limit=14")).reverse();
  const recentHist = hist.filter(x => now.getTime() - new Date(x.created_at).getTime() < SESSION_GAP_MS);
  const context = hist.flatMap((x: Row) => [{ role: "user", content: String(x.user_text || "") }, ...(x.assistant_text ? [{ role: "assistant", content: String(x.assistant_text) }] : [])]).filter(x => x.content);
  const prevBots = hist.map(x => String(x.assistant_text || "")).filter(Boolean);
  const lastBot = prevBots[prevBots.length - 1] || "";
  const firstContact = !hist.some(x => x.assistant_text);

  let conv: Row = (await restJson("hana_conversations?phone=eq." + encodeURIComponent(from) + "&select=*"))[0] || null;
  const isNewConv = !conv;
  if (!conv) conv = { phone: from, mode: logi ? "logistique" : "prospect", qualif: {}, bot_streak: 0, created_at: nowIso };
  // Conversation reprise après une longue pause : compteurs remis à zéro.
  if (conv.last_user_at && now.getTime() - new Date(conv.last_user_at).getTime() > SESSION_GAP_MS) { conv.bot_streak = 0; conv.handed_over_at = null; }
  const saveConv = async (patch: Row) => {
    Object.assign(conv, patch, { updated_at: new Date().toISOString() });
    const body = { ...conv }; delete body.created_at;
    const r = await rest("hana_conversations" + (isNewConv ? "" : "?phone=eq." + encodeURIComponent(from)), { method: isNewConv ? "POST" : "PATCH", headers: isNewConv ? { prefer: "resolution=merge-duplicates,return=minimal" } : {}, body: JSON.stringify(isNewConv ? { ...body, created_at: conv.created_at } : body) }).catch(() => null);
    if (r && !r.ok) console.error("Conversation save", r.status, (await r.text()).slice(0, 200));
  };
  const skip = async (reason: string) => { await patchProcessed(m.id, { status: "skipped", skip_reason: reason }); await saveConv({ last_user_at: nowIso }); };
  const name = () => String(conv.qualif?.prenom || conv.name || profileName || "").trim();

  // ── 1. Candidat (mode recruteur de Hana) ──
  if (!logi) {
    const k8 = t9(from).slice(-8);
    const [apps, invs] = await Promise.all([restJson("job_applications?select=phone&limit=5000"), restJson("job_invitations?phone=ilike.*" + k8 + "&select=phone&limit=5")]);
    if ([...apps, ...invs].some(x => t9(x.phone) === t9(from))) {
      let rec: Row | null = null;
      try {
        const r = await fetch(SITE + "/api/candidatures/agent", { method: "POST", signal: AbortSignal.timeout(40000), headers: { authorization: "Bearer " + service, "content-type": "application/json" }, body: JSON.stringify({ phone: from, text, history: context.slice(-10) }) });
        rec = r.ok ? await r.json() : null;
      } catch (err) { console.error("Recruiter", String(err)); }
      if (rec?.handled && rec.reply) {
        if (isClosing(text, lastBot) && !firstContact) { await skip("message de clôture (candidat)"); return; }
        const out = sanitize(String(rec.reply));
        await sendText(m.from, out);
        await patchProcessed(m.id, { status: "sent", assistant_text: out });
        await saveConv({ mode: "candidat", name: conv.name || profileName || null, last_user_at: nowIso, last_bot_at: new Date().toISOString(), ...(rec.escalate ? { escalade_at: nowIso } : {}) });
        if (rec.escalate) await queueAlert(from, "recrutement", { name: name(), phone: from, text: text.slice(0, 300), reply: out.slice(0, 300) });
        return;
      }
      if (rec?.escalate) {
        await sendText(m.from, FAILURE_TEXT).catch(() => null);
        await patchProcessed(m.id, { status: "sent", assistant_text: FAILURE_TEXT, skip_reason: "candidat : transmis à l'équipe" });
        await saveConv({ mode: "candidat", last_user_at: nowIso, handed_over_at: nowIso, handover_reason: "candidat sans réponse automatique" });
        await queueAlert(from, "recrutement", { name: name(), phone: from, text: text.slice(0, 300) });
        return;
      }
      // Mode recruteur désactivé : réponse commerciale habituelle (« nous ne recrutons pas par WhatsApp »).
    }
  }

  // ── 2. Client ayant commandé ou déjà livré ──
  let cli: Row | null = null, resa: Row | null = null;
  if (!logi) {
    const [cf, rs] = await Promise.all([
      // Tables courtes et numéros parfois saisis avec des espaces : on compare les 9 derniers chiffres ici.
      restJson("customers_followup?select=id,first_name,last_name,phone,status,delivered_at,last_sent_at,sav_ticket_ref,history&limit=5000"),
      restJson("reservations?or=(statut.is.null,statut.neq.Annul%C3%A9e)&select=id,nom,prenom,telephone,statut,modele,ville,code_postal,date_promise,livre_at,created_at&order=created_at.desc&limit=5000"),
    ]);
    cli = cf.find(c => t9(c.phone) === t9(from)) || null;
    resa = activeReservation(rs, from);
  }
  const isClient = !!(resa || cli);
  // Client déjà livré : Hana fait le SAV de premier niveau (diagnostic, tests batterie, fiches, ticket) et le fondateur est prévenu.
  const delivered = !!(resa && (resa.livre_at || /livr/i.test(String(resa.statut || ""))));

  // ── 2 bis. Client ayant réservé ou acheté (réservation non annulée) : Hana ne répond JAMAIS (règle du fondateur).
  // Le fondateur reçoit un SMS (nom, message, lien wa.me) pour répondre lui-même ; une alerte au plus par client et par 2 h,
  // les messages suivants sont regroupés dans l'alerte encore en attente ; de 22 h à 8 h, envoi à 8 h.
  if (resa && !delivered) {
    await patchProcessed(m.id, { status: "skipped", skip_reason: "client ayant commandé : pas de réponse, fondateur prévenu" });
    const resaName = [resa.prenom, resa.nom].filter(Boolean).join(" ").trim() || String(cli?.first_name || "") || profileName;
    await saveConv({ mode: "client", name: conv.name || resaName || null, last_user_at: nowIso });
    const since = new Date(now.getTime() - 2 * 3600_000).toISOString();
    const prev = (await restJson("hana_alerts?phone=eq." + encodeURIComponent(from) + "&kind=eq.client_commande&created_at=gt." + encodeURIComponent(since) + "&select=id,status,payload&order=id.desc&limit=1"))[0];
    if (prev) {
      if (prev.status === "pending") {
        const texts = [...(Array.isArray(prev.payload?.texts) ? prev.payload.texts : []), text.slice(0, 200)].slice(-5);
        await rest("hana_alerts?id=eq." + prev.id + "&status=eq.pending", { method: "PATCH", body: JSON.stringify({ payload: { ...prev.payload, texts } }) }).catch(() => null);
      }
      return;
    }
    await queueAlert(from, "client_commande", { name: resaName, phone: from, texts: [text.slice(0, 200)], resa: { id: resa.id, statut: resa.statut, modele: resa.modele } });
    return;
  }

  // ── 3. Silence après transfert à l'équipe, et messages de clôture ──
  if (conv.handed_over_at && now.getTime() - new Date(conv.handed_over_at).getTime() < HANDOVER_SILENCE_MS) { await skip("transféré à l'équipe : Hana se tait 24 h"); return; }
  if (!firstContact && isClosing(text, lastBot)) { await skip("message de clôture"); return; }

  const handover = async (reason: string) => {
    await sendText(m.from, HANDOVER_TEXT).catch(err => console.error("Handover send", String(err)));
    await patchProcessed(m.id, { status: "sent", assistant_text: HANDOVER_TEXT, skip_reason: "transfert : " + reason });
    await saveConv({ handed_over_at: nowIso, handover_reason: reason, bot_streak: 0, last_user_at: nowIso, last_bot_at: new Date().toISOString() });
    await queueAlert(from, isClient || isHot(conv.qualif || {}) ? "transfert" : "transfert_info", { name: name(), phone: from, mode: isClient ? "client" : "prospect", reason, qualif: conv.qualif || {}, resume: conv.resume || "", text: text.slice(0, 300) });
  };

  // ── 4. Trop d'échanges sans information nouvelle ──
  const streak = Number(conv.bot_streak || 0);
  if (!logi && streak >= BOT_STREAK_MAX) { await handover(`${streak} réponses de suite sans information nouvelle`); return; }

  try {
    // ── 5. Consignes selon le contact ──
    let instructions: string, json = true;
    const q: Qualif = conv.qualif || {};
    if (logi) { instructions = logiPrompt(logi); json = false; }
    else if (isClient) {
      const fiche = [
        cli ? `fiche suivi : prénom ${cli.first_name || "?"}${cli.delivered_at ? ", livré le " + cli.delivered_at : ""}${cli.last_sent_at ? ", message « comment ça se passe ? » envoyé le " + String(cli.last_sent_at).slice(0, 10) : ""}, statut ${cli.status}${cli.sav_ticket_ref ? ", ticket SAV " + cli.sav_ticket_ref : ""}${cli.delivered_at ? " (CLIENT DÉJÀ LIVRÉ)" : ""}` : "",
      ].filter(Boolean).join(" ; ");
      instructions = P_CLIENT + P_SAV + P_MEDIA + P_RULES + P_FORMAT + "\n\nFICHE (à ne jamais montrer) : " + fiche + ".";
    } else {
      const known = qualifLine(q); const miss = missing(q);
      const fiche = [
        firstContact ? "C'est le PREMIER message de ce contact : fais le premier message décrit plus haut." : "Ce n'est PAS le premier message : ne refais PAS la présentation et n'écris pas « Merci d'avoir contacté NeoDrive ».",
        profileName ? `nom WhatsApp : ${profileName}` : "",
        known ? `déjà connu : ${known}` : "rien n'est encore connu",
        miss.length ? `encore inconnu : ${miss.join(", ")}` : "qualification complète",
        conv.rappel_propose_at ? "la question « Souhaitez-vous être rappelé ? » a DÉJÀ été posée : ne la repose pas" : "la question du rappel n'a pas encore été posée",
        conv.rappel_demande_at ? `rappel demandé${conv.rappel_creneau ? " (" + conv.rappel_creneau + ")" : " : demande-lui le moment (matin, après-midi ou soir)"}` : "",
      ].filter(Boolean).join(" ; ");
      instructions = P_SALES + P_QUALIF + P_SAV + P_MEDIA + P_RULES + P_METHODE + P_FORMAT + "\n\nFICHE (à ne jamais montrer) : " + fiche + ".";
    }
    // Consignes apprises du fondateur (table hana_knowledge) : prioritaires sur tout le reste.
    if (!logi) {
      const kn = await restJson("hana_knowledge?active=eq.true&select=topic,fact&order=id.asc&limit=200").catch(() => []);
      if (Array.isArray(kn) && kn.length) instructions += "\n\nCONSIGNES DU FONDATEUR (prioritaires sur toutes les autres en cas de contradiction) :\n" + kn.map((k: Row) => `- ${k.topic} : ${k.fact}`).join("\n");
    }
    const allText = [...recentHist.map((x: Row) => String(x.user_text || "")), text].join(" ");
    const calc = logi || isClient ? "" : await deliveredPrice(allText);
    const input = [...context, { role: "user", content: text + (calc ? "\n\n[DONNÉES CALCULÉES PAR LE SYSTÈME, exactes, à utiliser telles quelles sans jamais montrer ce crochet ni recalculer : " + calc + "]" : "") }];

    // ── 6. Réponse (et nouvelle tentative si Hana se répète) ──
    let out: ModelOut = parseModelOut(await callModel(instructions, input, json));
    if (!out.reponse.trim()) throw Error("Réponse vide");
    if (isRepeat(out.reponse, prevBots)) {
      out = parseModelOut(await callModel(instructions + "\n\nATTENTION : ta réponse précédente répétait un message déjà envoyé. Réponds autrement, en une ou deux phrases, uniquement à son dernier message, sans présentation.", input, json));
      if (isRepeat(out.reponse, prevBots)) { await handover("Hana se répétait"); return; }
    }
    const answer = out.reponse;
    const codes = [...answer.matchAll(/\[(CATALOGUE|VIDEO_INTERIEUR|VIDEO_ROUTE|VIDEO_LIVRAISON|VIDEO_PRESENTATION)\]/g)].map(x => x[1]).filter((c, i, a) => a.indexOf(c) === i).slice(0, 2);
    const flagAvis = /\[AVIS_ENVOYE\]/.test(answer), flagSav = /\[SAV_SIGNALE\]/.test(answer);
    let clean = sanitize(answer.replace(/\[(CATALOGUE|VIDEO_[A-Z]+|AVIS_ENVOYE|SAV_SIGNALE)\]/g, "")) || "Voici 👇";
    // Filet de sécurité « closing » (demande du fondateur, 17/12) : le modèle oublie souvent le lien de réservation.
    // Pour un prospect particulier, on l'ajoute nous-mêmes dès qu'il montre un intérêt, puis au moins une fois toutes les 4 réponses ;
    // et s'il veut appeler ou parler à quelqu'un, on donne la ligne directe.
    if (!logi && !isClient) {
      const RES = "https://www.easydrive-auto.fr/reservation-devis";
      const hasRes = (t: string) => t.includes("reservation-devis");
      const interested = /(int[ée]ress|r[ée]serv|command|achet|je la veux|je (la |le )?prends|comment (faire|[çc]a se passe|proc[ée]der)|je veux|je souhaite)/i.test(text);
      const lastBots = prevBots.slice(-3);
      const overdue = lastBots.length >= 3 && !lastBots.some(hasRes);
      // Jamais de lien ajouté quand il dit non ou s'agace ; après un refus récent, pas de rappel automatique du lien (01/01).
      const refusNow = isRefusal(text);
      const refusRecent = refusNow || recentHist.slice(-3).some((x: Row) => isRefusal(String(x.user_text || "")));
      if (!hasRes(clean) && !refusNow && (interested || (overdue && !refusRecent))) clean += "\n\nPour réserver la vôtre, c'est ici, en 2 minutes : " + RES + " . Pour la Confort, aucun acompte : vous réglez à la livraison.";
      if (/(appel|t[ée]l[ée]phone|num[ée]ro|parler [àa] quelqu|joindre|conseiller)/i.test(text) && !clean.includes("06 89 78 17 10")) clean += "\n\nVous pouvez aussi appeler directement Mansour, le responsable, au 06 89 78 17 10.";
    }
    await sendText(m.from, clean);
    for (const c of codes) await waSend(m.from, MEDIA[c]).catch(err => console.error("Media failed", c, String(err)));
    await patchProcessed(m.id, { status: "sent", assistant_text: clean + (codes.length ? " [" + codes.join(",") + "]" : "") });

    // ── 7. Fiche de qualification, rappel, client chaud, escalade ──
    if (!logi) {
      const merged = mergeQualif(q, out.infos);
      const progress = merged.changed.length > 0 || (out.rappel === "oui" && !conv.rappel_demande_at) || (!!out.creneau_rappel && !conv.rappel_creneau);
      const patch: Row = { mode: isClient ? "client" : "prospect", qualif: merged.q, bot_streak: progress ? 0 : streak + 1, last_user_at: nowIso, last_bot_at: new Date().toISOString(), name: conv.name || profileName || null };
      if (out.resume) patch.resume = out.resume.slice(0, 300);
      const alertBase = () => ({ name: String(merged.q.prenom || profileName || "").trim(), phone: from, qualif: merged.q, resume: patch.resume || conv.resume || "", text: text.slice(0, 300), mode: isClient ? "client" : "prospect" });
      const leadPatch: Row = {}; const leadEvents: Row[] = [];
      if (!isClient) {
        if (/[eê]tre rappel[ée]/i.test(clean) && !conv.rappel_propose_at) patch.rappel_propose_at = nowIso;
        const slot = out.creneau_rappel ? [out.creneau_rappel, out.jour_rappel].filter(Boolean).join(", ") : "";
        if (out.rappel === "oui" || slot) {
          const askedBefore = !!conv.rappel_demande_at;
          if (!conv.rappel_demande_at) patch.rappel_demande_at = nowIso;
          if (slot) patch.rappel_creneau = slot;
          // Alerte dès que le moment est connu (ou au 2e message sans moment précisé).
          if (!conv.rappel_alert_at && (slot || askedBefore)) {
            const hot = isHot(merged.q);
            patch.rappel_alert_at = nowIso; if (hot && !conv.chaud_alert_at) patch.chaud_alert_at = nowIso;
            // Budget insuffisant : pas de SMS au fondateur, la demande figure seulement dans le résumé du soir (règle du 19/12).
            await queueAlert(from, merged.q.budget_ok === false ? "transfert_info" : "rappel", { ...alertBase(), creneau: slot || "non précisé", chaud: hot, reason: merged.q.budget_ok === false ? "rappel demandé, budget insuffisant" : undefined });
            leadPatch.phase = "Rappel demandé"; leadPatch.statut = "Chaud"; leadPatch.rappel = "rappel demandé : " + (slot || "moment non précisé");
            leadEvents.push({ type: "callback_requested", at: nowIso, via: "Hana WhatsApp", moment: slot || "non précisé", pending: false, alerted_by: "hana_alerts" });
          }
        }
        if (isHot(merged.q) && !conv.chaud_alert_at && !patch.chaud_alert_at) {
          patch.chaud_alert_at = nowIso;
          await queueAlert(from, "chaud", alertBase());
          if (!leadPatch.statut) leadPatch.statut = "Chaud";
        }
        // Prospect : intention d'achat ou question sans réponse → SMS au fondateur (au plus une fois par 12 h).
        if ((out.besoin_humain || /je transmets/i.test(clean)) && !patch.chaud_alert_at && !patch.rappel_alert_at
          && (!conv.escalade_at || now.getTime() - new Date(conv.escalade_at).getTime() > 12 * 3600_000)) {
          patch.escalade_at = nowIso;
          await queueAlert(from, "transfert", { ...alertBase(), reason: "intention d'achat ou question à reprendre" });
        }
      } else if (delivered || out.besoin_humain || /je transmets/i.test(clean)) {
        if (!conv.escalade_at || now.getTime() - new Date(conv.escalade_at).getTime() > 12 * 3600_000) {
          patch.escalade_at = nowIso;
          await queueAlert(from, "escalade_client", alertBase());
        }
      }
      await saveConv(patch);
      // Fiche CRM (leads) : ville, département, modèle, qualification dans l'historique.
      if (merged.changed.length || Object.keys(leadPatch).length) {
        const lead = (await restJson("leads?telephone=eq." + encodeURIComponent(from) + "&select=id,ville,departement,modele_interesse,history,statut&order=id.desc&limit=1"))[0];
        if (lead) {
          const cp = String(merged.q.code_postal || "").replace(/\D/g, "");
          if (merged.q.ville && !lead.ville) leadPatch.ville = String(merged.q.ville).slice(0, 80);
          if (/^\d{5}$/.test(cp) && !lead.departement) leadPatch.departement = cp.startsWith("97") ? cp.slice(0, 3) : cp.slice(0, 2);
          if (merged.q.modele) leadPatch.modele_interesse = String(merged.q.modele).slice(0, 60);
          if (merged.q.temperature && !isClient) { leadPatch.temperature = merged.q.temperature; if (merged.q.temperature === "chaud") leadPatch.statut = "Chaud"; }
          if (lead.statut === "Client") delete leadPatch.statut;
          if (merged.changed.length) leadEvents.push({ type: "hana_qualif", at: nowIso, qualif: merged.q, resume: patch.resume || null });
          const h = Array.isArray(lead.history) ? lead.history : [];
          await rest("leads?id=eq." + lead.id, { method: "PATCH", body: JSON.stringify({ ...leadPatch, history: [...h, ...leadEvents].slice(-60), updated_at: nowIso }) }).catch(() => null);
          if (!conv.lead_id) await saveConv({ lead_id: lead.id });
        }
      }
    }

    // ── 8. Client livré : avis Google ou problème SAV (fiche suivi + alerte WhatsApp au fondateur) ──
    if (cli && (flagAvis || flagSav)) {
      const st = flagSav ? "problème en cours" : (cli.status === "avis laissé" ? cli.status : "avis demandé");
      const histC = [...(cli.history || []), { at: nowIso, action: flagSav ? "Problème signalé sur WhatsApp (Hana)" : "Lien d'avis Google envoyé par Hana (client satisfait)", channel: "whatsapp", kind: flagSav ? "sav" : "avis", text: "Client : « " + text.slice(0, 400) + " » — Hana : « " + clean.slice(0, 400) + " »", by: "Hana" }];
      await rest("customers_followup?id=eq." + cli.id, { method: "PATCH", body: JSON.stringify({ status: st, last_contact_at: nowIso, updated_at: nowIso, history: histC }) }).catch(() => null);
      if (flagSav) await ownerWhatsApp("🔧 SAV : " + (cli.first_name || "client") + " " + (cli.last_name || "") + " (0" + from.slice(2) + ") signale un problème à Hana : « " + text.slice(0, 300) + " » — orienté vers /sav. Fiche : " + SITE + "/clients — WhatsApp : https://wa.me/" + from);
    }
    // ── 9. Prestataire de stockage ──
    if (logi) {
      await rest("logistics_wa?phone=eq." + from, { method: "PATCH", body: JSON.stringify({ replied_at: nowIso }) }).catch(() => null);
      if (logi.partner_id) await rest("logistics_partners?id=eq." + logi.partner_id, { method: "PATCH", body: JSON.stringify({ status: "a répondu", next_action_at: nowIso }) }).catch(() => null);
      await ownerWhatsApp("🏭 Stockage : " + (logi.name || "prestataire") + " (0" + from.slice(2) + ") a répondu à Hana : « " + text.slice(0, 300) + " » — Hana : « " + clean.slice(0, 300) + " » — Rappelez-le : https://wa.me/" + from);
    }
  } catch (err) {
    // Panne (modèle, Meta…) : le client n'est jamais laissé sans réponse, le fondateur est prévenu.
    const msg = String(err).slice(0, 500);
    console.error("Processing failed", msg);
    let told = false;
    if (!/^Error: Meta /.test(msg)) told = !!(await sendText(m.from, FAILURE_TEXT).catch(() => null));
    await patchProcessed(m.id, { status: "failed", error: msg, ...(told ? { assistant_text: FAILURE_TEXT } : {}) });
    await saveConv({ last_user_at: nowIso, ...(told ? { last_bot_at: new Date().toISOString() } : {}) });
    const recent = await restJson("hana_alerts?kind=eq.panne&created_at=gt." + encodeURIComponent(new Date(Date.now() - 3600_000).toISOString()) + "&select=id&limit=1");
    if (!logi) await queueAlert(from, recent.length ? "panne_silencieuse" : "panne", { name: name(), phone: from, text: text.slice(0, 300), error: msg.slice(0, 200), mode: isClient ? "client" : "prospect" });
  }
}

Deno.serve(async req => {
  const url = new URL(req.url);
  if (req.method === "GET") { const t = Deno.env.get("META_VERIFY_TOKEN"); return t && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === t ? reply(url.searchParams.get("hub.challenge") || "") : reply("Forbidden", 403); }
  if (req.method !== "POST") return reply("Method not allowed", 405);
  const secret = Deno.env.get("META_APP_SECRET"); if (!secret) return reply("Missing app secret", 503);
  const raw = await req.text(); if (!await authenticated(raw, req.headers.get("x-hub-signature-256") || "", secret)) return reply("Forbidden", 403);
  let data: Row; try { data = JSON.parse(raw); } catch { return reply("Invalid JSON", 400); }
  const jobs: Promise<unknown>[] = [];
  for (const entry of data.entry || []) for (const change of entry.changes || []) {
    const v = change.value || {}; if (change.field !== "messages" || String(v.metadata?.phone_number_id) !== PHONE_ID) continue;
    for (const m of v.messages || []) jobs.push(handle(m, v).catch(err => console.error("Handle failed", String(err))));
  }
  // Réponse immédiate à Meta (pas de renvoi en double) ; le traitement continue en arrière-plan.
  const all = Promise.all(jobs);
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(all); else await all;
  return reply("EVENT_ACCEPTED");
});
