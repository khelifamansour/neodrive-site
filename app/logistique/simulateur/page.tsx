"use client";
import { useEffect, useMemo, useState } from "react";
import s from "../../planificateur/planif.module.css";
import { coutRemorque, groupage, rabouinVoiture, REMORQUE_DEFAUT, TOURNEES, type Stop } from "../../../lib/transport-sim";

type Tarif = { id: number; service: string; unit: string; price: string; ht: boolean; conditions: string | null; valid_from: string | null };
const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
const num = (v: string) => { const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : 0; };

export default function SimulateurPage() {
  const [code, setCode] = useState(""); const [authed, setAuthed] = useState(false); const [msg, setMsg] = useState("");
  const [tarifs, setTarifs] = useState<Tarif[]>([]);
  const [ti, setTi] = useState(0);
  const [stops, setStops] = useState<Stop[]>(TOURNEES[0].stops);
  const [km, setKm] = useState(TOURNEES[0].km); const [nuits, setNuits] = useState(TOURNEES[0].nuits); const [jours, setJours] = useState(TOURNEES[0].jours);
  const [p, setP] = useState(REMORQUE_DEFAUT);
  const [lot, setLot] = useState(1);

  const load = async (pc = code) => {
    setMsg("");
    try {
      const r = await fetch("/api/logistique", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, action: "tarifs", partner_id: 235 }) });
      const j = await r.json(); if (!r.ok || !j.ok) throw new Error(j.error || "Erreur");
      setTarifs(j.tarifs || []); setAuthed(true); try { sessionStorage.setItem("nd_pc", pc) } catch { }
    } catch (e) { if (pc) setMsg((e as Error).message) }
  };
  useEffect(() => { let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || "" } catch { } setCode(pc); if (pc) load(pc); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (i: number) => { const t = TOURNEES[i]; setTi(i); setStops(t.stops); setKm(t.km); setNuits(t.nuits); setJours(t.jours); };
  const rem = useMemo(() => coutRemorque({ km, nuits, jours, ...p }), [km, nuits, jours, p]);
  const rab = useMemo(() => stops.map(st => rabouinVoiture(st, lot)), [stops, lot]);
  const rabTotal = rab.reduce((a, b) => a + b, 0);
  const n = stops.length || 1;
  const diff = rabTotal - rem.total;
  const setStop = (i: number, patch: Partial<Stop>) => setStops(l => l.map((x, k) => k === i ? { ...x, ...patch } : x));

  if (!authed) return <main className={s.page}><form className={s.login} onSubmit={e => { e.preventDefault(); load(); }}><span className={s.logo}>N</span><h1>Simulateur livraison</h1><p>Code d’accès NeoDrive.</p><input type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code" autoFocus /><button>Entrer</button>{msg && <p style={{ color: "#b00" }}>{msg}</p>}</form></main>;

  const row: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 };
  return (
    <main className={s.page}>
      <h1>Simulateur : Rabouin ou remorque ?</h1>
      <p style={{ color: "#666", margin: "6px 0 0" }}>Prix Rabouin estimés à partir des devis reçus (HT, TGO comprise). Un devis réel remplace l’estimation.</p>

      <section className={s.card}>
        <h2>Tournée</h2>
        <select value={ti} onChange={e => pick(Number(e.target.value))}>{TOURNEES.map((t, i) => <option key={i} value={i}>{t.nom}</option>)}</select>
        <p style={{ margin: 0, color: "#555", fontSize: 14 }}>{TOURNEES[ti].note}</p>
        {stops.map((st, i) => (
          <div key={i} style={{ display: "grid", gap: 6, borderTop: "1px solid #eee", paddingTop: 8 }}>
            <input value={st.label} onChange={e => setStop(i, { label: e.target.value })} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ fontSize: 13 }}>Km depuis le dépôt<input inputMode="numeric" value={st.km} onChange={e => setStop(i, { km: num(e.target.value) })} /></label>
              <label style={{ fontSize: 13 }}>Devis réel € HT (vide = estimation)<input inputMode="decimal" value={st.devis ?? ""} onChange={e => setStop(i, { devis: e.target.value ? num(e.target.value) : null })} /></label>
            </div>
            <div style={{ display: "flex", gap: 16, fontSize: 14, alignItems: "center", flexWrap: "wrap" }}>
              <label><input type="checkbox" style={{ width: "auto" }} checked={!!st.isole} onChange={e => setStop(i, { isole: e.target.checked })} /> Zone isolée</label>
              <label><input type="checkbox" style={{ width: "auto" }} checked={!!st.urgent} onChange={e => setStop(i, { urgent: e.target.checked })} /> Urgent / fêtes</label>
              <b style={{ marginLeft: "auto" }}>Rabouin : {eur(rab[i])}</b>
              <button type="button" onClick={() => setStops(l => l.filter((_, k) => k !== i))} style={{ border: 0, background: "none", color: "#b00" }}>Retirer</button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setStops(l => [...l, { label: "Nouveau client", km: 400 }])} style={{ padding: 10, borderRadius: 12, border: "1px solid #ccc", background: "#fff" }}>+ Ajouter un client</button>
        <label style={{ fontSize: 13 }}>Voitures groupées par trajet chez Rabouin (1 = chacune seule ; 5 = lot ; 13 = camion complet)
          <input inputMode="numeric" value={lot} onChange={e => setLot(Math.max(1, num(e.target.value)))} /></label>
        <p style={{ margin: 0, fontSize: 13, color: "#666" }}>Coefficient de groupage : × {groupage(lot)}</p>
      </section>

      <section className={s.card}>
        <h2>Ma tournée en remorque</h2>
        <div style={row}>
          <label style={{ fontSize: 13 }}>Km total<input inputMode="numeric" value={km} onChange={e => setKm(num(e.target.value))} /></label>
          <label style={{ fontSize: 13 }}>Jours de route<input inputMode="numeric" value={jours} onChange={e => setJours(num(e.target.value))} /></label>
          <label style={{ fontSize: 13 }}>Nuits d’hôtel<input inputMode="numeric" value={nuits} onChange={e => setNuits(num(e.target.value))} /></label>
          <label style={{ fontSize: 13 }}>Conso L/100 km<input inputMode="decimal" value={p.conso} onChange={e => setP({ ...p, conso: num(e.target.value) })} /></label>
          <label style={{ fontSize: 13 }}>Gasoil €/L<input inputMode="decimal" value={p.gasoil} onChange={e => setP({ ...p, gasoil: num(e.target.value) })} /></label>
          <label style={{ fontSize: 13 }}>Péage €/km<input inputMode="decimal" value={p.peageKm} onChange={e => setP({ ...p, peageKm: num(e.target.value) })} /></label>
          <label style={{ fontSize: 13 }}>Hôtel €/nuit<input inputMode="decimal" value={p.hotel} onChange={e => setP({ ...p, hotel: num(e.target.value) })} /></label>
          <label style={{ fontSize: 13 }}>Valeur de ma journée €<input inputMode="decimal" value={p.valeurJour} onChange={e => setP({ ...p, valeurJour: num(e.target.value) })} /></label>
        </div>
        <p style={{ margin: 0, fontSize: 14 }}>Gasoil {eur(rem.carburant)} · Péages {eur(rem.peages)} · Hôtels {eur(rem.hotels)} · Repas {eur(rem.repas)}{rem.temps ? ` · Mon temps ${eur(rem.temps)}` : ""}</p>
      </section>

      <section className={s.card}>
        <h2>Résultat pour {stops.length} voiture{stops.length > 1 ? "s" : ""}</h2>
        <p style={{ margin: 0, fontSize: 17 }}>Remorque : <b>{eur(rem.total)}</b> ({eur(rem.total / n)} par voiture)</p>
        <p style={{ margin: 0, fontSize: 17 }}>Rabouin : <b>{eur(rabTotal)}</b> ({eur(rabTotal / n)} par voiture)</p>
        <p style={{ margin: 0, fontSize: 17, fontWeight: 800, color: diff > 0 ? "#0a7" : "#c50" }}>
          {diff > 0 ? `La remorque fait économiser ${eur(diff)}` : `Rabouin fait économiser ${eur(-diff)}`}
        </p>
        <p style={{ margin: 0, fontSize: 13, color: "#666" }}>Rabouin a des délais de 10 à 15 jours (plus en décembre). La remorque livre en 1 à 3 jours mais prend tes journées.</p>
      </section>

      <section className={s.card}>
        <h2>Devis Rabouin enregistrés</h2>
        {tarifs.map(t => <div key={t.id} style={{ fontSize: 14, borderTop: "1px solid #eee", paddingTop: 6 }}><b>{t.service}</b> : {Number(t.price).toLocaleString("fr-FR")} € {t.ht ? "HT" : "TTC"} / {t.unit}<br /><span style={{ color: "#666" }}>{t.conditions}</span></div>)}
      </section>
    </main>
  );
}
