/**
 * Onglet « 📋 Suivi des réservations » de l'espace équipe : étapes d'une réservation, de la vente à l'avis Google.
 * Organisation (fondateur, 15/12) : Adam / Chakib vendent → Sandra suit le client de A à Z → Djina organise la livraison.
 * La carte grise ne se lance qu'après validation du paiement par Mansour (reservations.paiement_confirme_at).
 * Données pures : aucune lecture de base ici, rien n'est jamais envoyé au client.
 */

export type StepKey = "vente" | "appel" | "cg_lien" | "rib" | "transport" | "planif" | "paiement" | "livree" | "cg_lance" | "avis";
/** Rôle qui porte l'étape (filtre « À faire pour moi »). */
export type StepRole = "vendeur" | "support" | "logistique" | "fondateur";
export type SuiviEntry = { at: string; by: string; by_id: number; detail?: string };
export type Suivi = Partial<Record<StepKey, SuiviEntry>>;

export type StepDef = { key: StepKey; label: string; role: StepRole; manual: boolean; afterDelivery?: boolean; help: string };
export const STEPS: StepDef[] = [
  { key: "vente", label: "Vente conclue", role: "vendeur", manual: false, help: "La réservation existe : le vendeur passe le client au service client." },
  { key: "appel", label: "Appel de reprise : adresse confirmée + contrôle de sécurité expliqué", role: "support", manual: true, help: "Appeler le client juste après la vente : confirmer l'adresse de livraison et expliquer que la livraison comprend un contrôle de sécurité." },
  { key: "cg_lien", label: "Lien carte grise envoyé (pièce d'identité + justificatif de domicile)", role: "support", manual: true, help: "Copier le message ci-dessous et l'envoyer vous-même au client (WhatsApp ou SMS)." },
  { key: "rib", label: "RIB transmis au client (virement instantané le jour de la livraison)", role: "support", manual: true, help: "Le client doit avoir le RIB et savoir faire un virement instantané le jour J." },
  { key: "transport", label: "Transporteur trouvé / plan logistique", role: "logistique", manual: true, help: "Qui livre et à quel prix (onglet 🚚 Logistique)." },
  { key: "planif", label: "Livraison planifiée (date et créneau)", role: "logistique", manual: true, help: "Date et créneau fixés avec le client." },
  { key: "paiement", label: "Paiement validé par Mansour", role: "fondateur", manual: false, help: "Seul Mansour valide le paiement. L'équipe ne peut pas cocher cette étape." },
  { key: "livree", label: "Livrée : clés remises", role: "logistique", manual: false, help: "Se coche tout seul quand la livraison est enregistrée." },
  { key: "cg_lance", label: "Carte grise lancée", role: "support", manual: true, afterDelivery: false, help: "Seulement après la validation du paiement par Mansour." },
  { key: "avis", label: "Appel satisfaction + avis Google demandé", role: "support", manual: true, afterDelivery: true, help: "Une semaine après la carte grise : appeler le client. Content → « Beaucoup de gens pensent que c'est une arnaque parce que nos prix sont très bas. Votre avis nous aiderait énormément, si vous pouvez nous en mettre un. » Mécontent → ne pas demander d'avis : résoudre, rappeler une semaine puis deux semaines après." },
];
export const STEP_KEYS = STEPS.map(s => s.key);
export const isStepKey = (k: unknown): k is StepKey => typeof k === "string" && (STEP_KEYS as string[]).includes(k);
/** Étapes que l'équipe ne peut jamais cocher (lues dans la réservation). */
export const READ_ONLY: StepKey[] = ["vente", "paiement", "livree"];
/** Étapes impossibles avant la validation du paiement par Mansour. */
export const NEED_PAYMENT: StepKey[] = ["paiement", "cg_lance"];

/** Nombre de jours d'attente sur une même étape au-delà duquel la carte passe en rouge. */
export const BLOCKED_DAYS = 3;

export type ResaForSuivi = {
  created_at: string; statut: string; date_promise: string | null; creneau: string | null; livre_at: string | null;
  cg_prep_token: string | null; pack_sent_at: string | null; livraison_partner_id: number | null; livraison_cout_ht: number | null;
  paiement_confirme_at: string | null; avis_demande_at: string | null; avis_google: string | null; avis_at: string | null; suivi: Suivi | null;
};
export type Dossier = { status: string; created_at: string; sent_to_provider_at: string | null } | null;
export type StepState = { key: StepKey; done: boolean; at: string | null; by: string | null; by_id: number | null; auto: boolean; detail: string; skipped: boolean };

/** Une date « AAAA-MM-JJ » est lue à midi (évite les décalages de fuseau). */
const iso = (s: string | null | undefined) => !s ? null : s.length === 10 ? `${s}T12:00:00Z` : s;
const dfr = (s: string | null) => s ? new Date(iso(s)!).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "";

/** État de chaque étape d'une réservation (automatique quand la donnée existe, sinon coche manuelle de l'équipe). */
export function stepStates(r: ResaForSuivi, ctx: { dossier: Dossier; partnerName: string | null }): StepState[] {
  const s = r.suivi || {};
  const delivered = r.statut === "Livrée" || !!r.livre_at;
  const man = (k: StepKey, detail = ""): StepState => { const e = s[k]; return { key: k, done: !!e, at: e?.at || null, by: e?.by || null, by_id: e?.by_id ?? null, auto: false, detail: e?.detail ? e.detail : detail, skipped: false }; };
  const auto = (k: StepKey, at: string | null, detail = ""): StepState => ({ key: k, done: true, at, by: null, by_id: null, auto: true, detail, skipped: false });
  const d = ctx.dossier;
  const cgSent = !!d && (!!d.sent_to_provider_at || ["envoyé", "traité"].includes(d.status));
  const out: StepState[] = STEPS.map(def => {
    switch (def.key) {
      case "vente": return auto("vente", r.created_at);
      case "cg_lien": {
        const docs = d ? `Documents reçus le ${dfr(d.created_at)} (dossier : ${d.status})` : r.cg_prep_token ? "Documents pas encore reçus" : "";
        if (s.cg_lien) return man("cg_lien", docs);
        if (d) return auto("cg_lien", d.created_at, docs);
        if (r.cg_prep_token) return auto("cg_lien", null, `Lien créé · ${docs}`);
        return man("cg_lien");
      }
      case "rib": return s.rib ? man("rib") : r.pack_sent_at ? auto("rib", r.pack_sent_at, "Pack avant livraison envoyé (devis + coordonnées bancaires)") : man("rib");
      case "transport": {
        if (r.livraison_partner_id) return auto("transport", null, `${ctx.partnerName || `Prestataire n° ${r.livraison_partner_id}`}${r.livraison_cout_ht != null ? ` · ${Number(r.livraison_cout_ht).toLocaleString("fr-FR")} € HT` : " · coût non renseigné"}`);
        return man("transport");
      }
      case "planif": {
        if (r.date_promise || r.creneau || r.statut === "Planifiée") return auto("planif", s.planif?.at || null, [r.date_promise ? `Le ${dfr(r.date_promise)}` : "", r.creneau || "", !r.date_promise && !r.creneau ? "Statut « Planifiée »" : ""].filter(Boolean).join(" · "));
        return man("planif");
      }
      case "paiement": return r.paiement_confirme_at ? auto("paiement", r.paiement_confirme_at) : { key: "paiement", done: false, at: null, by: null, by_id: null, auto: true, detail: "En attente de Mansour", skipped: false };
      case "livree": return delivered ? auto("livree", r.livre_at || (r.date_promise ? iso(r.date_promise) : null)) : { key: "livree", done: false, at: null, by: null, by_id: null, auto: true, detail: "", skipped: false };
      case "cg_lance": return s.cg_lance ? man("cg_lance") : cgSent ? auto("cg_lance", d!.sent_to_provider_at, `Dossier ${d!.status}`) : man("cg_lance", r.paiement_confirme_at ? "" : "Attendre la validation du paiement par Mansour");
      case "avis": return s.avis ? man("avis") : r.avis_demande_at || r.avis_google || r.avis_at ? auto("avis", r.avis_demande_at || iso(r.avis_at), r.avis_google ? `Avis : ${r.avis_google}` : "") : man("avis");
      default: return man(def.key);
    }
  });
  // Réservation déjà livrée : les étapes d'avant la livraison non notées ne sont plus à faire (sauf la validation du paiement par Mansour).
  if (delivered) { const li = STEP_KEYS.indexOf("livree"); out.forEach((st, i) => { if (i < li && !st.done && st.key !== "paiement") st.skipped = true; }); }
  return out;
}

/** Prochaine étape à faire, et depuis quand on l'attend (fin de l'étape précédente, ou date de la réservation). */
export function nextStep(states: StepState[], createdAt: string, now = Date.now()) {
  const i = states.findIndex(s => !s.done && !s.skipped);
  if (i < 0) return { key: null as StepKey | null, since: null as string | null, days: 0 };
  let since = createdAt;
  for (let j = 0; j < i; j++) { const at = states[j].at; if (at && Date.parse(iso(at)!) > Date.parse(iso(since)!)) since = at; }
  return { key: states[i].key, since, days: Math.max(0, Math.floor((now - Date.parse(iso(since)!)) / 86400e3)) };
}

/** Rôles de suivi d'un membre (pour « À faire pour moi » et le droit de cocher). */
export function memberSuiviRoles(m: { role: string; sections?: string[] | null }): StepRole[] {
  const secs = m.sections || []; const out = new Set<StepRole>();
  if (m.role === "support" || secs.includes("sav")) out.add("support");
  if (m.role === "logistique" || (secs.includes("logistique") && m.role !== "support")) out.add("logistique");
  if (m.role === "closer" || m.role === "pros") out.add("vendeur");
  return [...out];
}
/** Qui peut cocher : Sandra (support / sav) toutes les étapes manuelles ; la logistique ses propres étapes. */
export function canTick(m: { role: string; sections?: string[] | null }, key: StepKey) {
  if (READ_ONLY.includes(key)) return false;
  const def = STEPS.find(s => s.key === key)!; const roles = memberSuiviRoles(m);
  if (roles.includes("support")) return true;
  return roles.includes(def.role);
}

/** Accès à l'onglet : même règle que l'onglet Logistique, élargie au SAV et aux rôles support / logistique (et au compte de test du fondateur). */
export function suiviAllowed(m: { role?: string; sections?: string[] | null; view_as?: number | null }) {
  const secs = m.sections || [];
  return secs.includes("sav") || secs.includes("logistique") || m.role === "support" || m.role === "logistique" || Boolean(m.view_as);
}
