"use client";
/**
 * Financement via la Macif (Macif Prêt Auto, prêteur Socram Banque).
 * Le client appelle lui-même la Macif : NeoDrive ne transmet plus de dossier.
 * Les mensualités affichées sont des EXEMPLES calés sur le simulateur public Macif
 * (08/12/2026 : 6 200 € sur 84 mois = 92,64 €/mois, TAEG fixe 6,49 %).
 */
import {useState} from "react";
import {VEHICLES,REGISTRATION_PRICE,calculateQuote,type VehicleKey} from "../../lib/neodrive-pricing";
import {makeFinanceDevis} from "../../lib/devis-financement-pdf";
import {savePdf} from "../../lib/save-pdf";
import {CREDIT_WARNING} from "../../lib/neodrive-finance";
import r from "../reservation-devis/reservation.module.css";
import s from "./financement.module.css";

export const MACIF_PHONE="09 69 39 49 49";
export const MACIF_CALLBACK="https://www.macif.fr/assurance/particuliers/banque-credit-epargne/credit-automoto";
const MACIF_TAEG=6.49;
const MONTHS=84;
const APPORT=1500;
/** Taux nominal équivalent qui redonne exactement l'exemple du simulateur Macif (6 200 € / 84 mois = 92,64 €). */
const RATE=6.691;

const pay=(a:number)=>{const t=RATE/1200;return a*t*Math.pow(1+t,MONTHS)/(Math.pow(1+t,MONTHS)-1)};
const eur0=(n:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n);
const eur2=(n:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
const rows=(Object.keys(VEHICLES) as VehicleKey[]).map(k=>{const total=VEHICLES[k].price+REGISTRATION_PRICE;return {k,label:VEHICLES[k].label,total,sans:pay(total),avec:pay(total-APPORT)}});
const lowest=Math.ceil(rows[0].sans);

const card:React.CSSProperties={background:"#fff",border:"1px solid #ece6dd",borderRadius:22,padding:"22px 20px",marginTop:18};

export default function MacifFinancement(){
 return <main className={`${r.page} ${s.page}`}>
  <section style={{...card,marginTop:0,background:"#f6efe4",textAlign:"center",padding:"30px 18px"}}>
   <span className={r.kicker}><i/> Financement avec la Macif</span>
   <h1 style={{fontSize:"clamp(28px,6vw,44px)",lineHeight:1.1,margin:"16px 0 8px"}}>Votre NeoDrive<br/><span style={{color:"#e8592a"}}>dès {lowest} €/mois<sup>*</sup></span></h1>
   <p style={{maxWidth:560,margin:"0 auto",fontSize:16,lineHeight:1.5}}>Vous contactez la Macif, et tout se fait en ligne avec eux. La Macif vous verse le prêt, puis vous réglez votre NeoDrive.</p>

   <a href={"tel:+33"+MACIF_PHONE.replace(/\s/g,"").slice(1)} style={{display:"block",margin:"22px auto 6px",maxWidth:460,background:"#0f2f7a",color:"#fff",borderRadius:20,padding:"18px 14px",textDecoration:"none",boxShadow:"0 10px 26px rgba(15,47,122,.28)"}}>
    <small style={{display:"block",fontSize:14,opacity:.85,fontWeight:700}}>📞 Appelez la Macif</small>
    <strong style={{display:"block",fontSize:"clamp(30px,8vw,42px)",letterSpacing:1,fontWeight:900}}>{MACIF_PHONE}</strong>
    <small style={{display:"block",fontSize:13.5,opacity:.9}}>Au menu vocal, demandez : <b>« demande de crédit »</b></small>
   </a>
   <a href={MACIF_CALLBACK} target="_blank" rel="noreferrer" className={r.btnGhost} style={{marginTop:10}}>Ou se faire rappeler par la Macif →</a>
  </section>

  <section style={{...card,border:"2px solid #0f2f7a",background:"#f3f6fd"}}>
   <h2 style={{margin:"0 0 8px",fontSize:21,color:"#0f2f7a"}}>À savoir avant d’appeler</h2>
   <p style={{margin:0,fontSize:16.5,lineHeight:1.55}}><b>La Macif est une entreprise indépendante de NeoDrive.</b> C’est elle qui accorde le crédit : la demande se fait <b>directement entre vous et la Macif</b>. Une fois votre crédit accepté, <b>notre travail, c’est de vous livrer votre NeoDrive.</b></p>
  </section>

  <ol className={s.howto}>
   <li><b>1</b><div><strong>Téléchargez votre devis NeoDrive</strong><small><a href="#devis" style={{color:"inherit"}}>Juste en dessous, en 1 minute</a></small></div></li>
   <li><b>2</b><div><strong>Contactez la Macif</strong><small>{MACIF_PHONE} · « demande de crédit » · tout se fait en ligne avec eux</small></div></li>
   <li><b>3</b><div><strong>La Macif vous verse le prêt</strong><small>Vous réglez ensuite votre NeoDrive</small></div></li>
  </ol>

  <DevisForm/>

  <section style={card}>
   <h2 style={{margin:"0 0 4px",fontSize:22}}>Exemples de mensualités sur {MONTHS} mois</h2>
   <p style={{margin:"0 0 12px",color:"#7a8594",fontSize:14}}>Carte grise incluse, hors livraison, hors assurance facultative.</p>
   <div style={{overflowX:"auto"}}>
    <table style={{width:"100%",borderCollapse:"collapse",fontSize:15,minWidth:300}}>
     <thead><tr style={{textAlign:"left",color:"#435063",fontSize:13}}><th style={{padding:"8px 6px"}}>Modèle</th><th style={{padding:"8px 6px",textAlign:"right"}}>Sans apport</th><th style={{padding:"8px 6px",textAlign:"right"}}>Avec {eur0(APPORT)} d’apport</th></tr></thead>
     <tbody>{rows.map(x=><tr key={x.k} style={{borderTop:"1px solid #f0ebe4"}}>
      <td style={{padding:"10px 6px"}}><b>{x.label.replace("NeoDrive ","")}</b><small style={{display:"block",color:"#7a8594"}}>{eur0(x.total)}</small></td>
      <td style={{padding:"10px 6px",textAlign:"right",fontWeight:800}}>{eur2(x.sans)}<small style={{fontWeight:400}}>/mois</small></td>
      <td style={{padding:"10px 6px",textAlign:"right",fontWeight:800}}>{eur2(x.avec)}<small style={{fontWeight:400}}>/mois</small></td>
     </tr>)}</tbody>
    </table>
   </div>
   <p className={s.legal}><b>{CREDIT_WARNING}</b> * Exemples donnés à titre indicatif, calculés à partir du simulateur Macif Prêt Auto (TAEG fixe {MACIF_TAEG.toLocaleString("fr-FR")} % sur {MONTHS} mois, constaté le 08/12/2026). Les taux peuvent varier : seule l’offre de la Macif fait foi. Prêt personnel sous réserve d’acceptation par l’organisme prêteur Socram Banque, réservé aux sociétaires Macif titulaires d’un contrat d’assurance Macif ; le conseiller Macif vous indique les conditions. Délai de rétractation de 14 jours. NeoDrive n’est pas intermédiaire en crédit.</p>
  </section>

  <section style={card}>
   <h2 style={{margin:"0 0 8px",fontSize:20}}>Bon à savoir</h2>
   <ul style={{margin:0,paddingLeft:20,lineHeight:1.7,fontSize:15}}>
    <li>Votre NeoDrive doit être assurée : en l’assurant à la Macif, vous pouvez aussi demander le prêt.</li>
    <li>Gardez votre devis NeoDrive sous la main pendant l’appel : la Macif vous le demandera.</li>
    <li>Une question sur votre commande ? Écrivez-nous sur WhatsApp, nous vous répondons.</li>
   </ul>
  </section>
 </main>;
}

const field:React.CSSProperties={display:"block",width:"100%",boxSizing:"border-box",padding:"13px 12px",border:"1.5px solid #ddd5ca",borderRadius:12,font:"inherit",fontSize:16,background:"#fff"};
const lab:React.CSSProperties={display:"block",fontSize:13,fontWeight:700,color:"#435063",margin:"10px 0 4px"};

function DevisForm(){
 const [model,setModel]=useState<VehicleKey>("confort");
 const [f,setF]=useState({prenom:"",nom:"",email:"",telephone:"",adresse:"",code_postal:"",ville:""});
 const [busy,setBusy]=useState(false);const [err,setErr]=useState("");const [done,setDone]=useState("");const [token,setToken]=useState("");
 const set=(k:keyof typeof f)=>(e:React.ChangeEvent<HTMLInputElement>)=>setF(v=>({...v,[k]:k==="code_postal"?e.target.value.replace(/\D/g,"").slice(0,5):e.target.value}));
 const ok=f.prenom.trim()&&f.nom.trim()&&f.telephone.trim()&&f.adresse.trim()&&f.ville.trim()&&/^\d{5}$/.test(f.code_postal)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email);
 const q=/^\d{5}$/.test(f.code_postal)?calculateQuote(model,f.code_postal,true):null;
 const go=async(e:React.FormEvent)=>{
  e.preventDefault();if(!ok||busy)return;setBusy(true);setErr("");
  try{
   const res=await fetch("/api/financement/etude",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model,...f})}).then(x=>x.json()).catch(()=>null);
   const ref=res?.ref||("DEV-"+Date.now().toString().slice(-7));
   const qq=calculateQuote(model,f.code_postal,true);
   const pdf=await makeFinanceDevis({ref,modele:VEHICLES[model].label,prixVehicule:qq.vehiclePrice,carteGrise:qq.registrationPrice,livraison:qq.delivery.status==="estimated"?qq.delivery.price:null,total:qq.total,prenom:f.prenom,nom:f.nom,email:f.email,telephone:f.telephone,adresse:f.adresse,codePostal:f.code_postal,ville:f.ville});
   await savePdf(pdf,"devis-neodrive-"+ref+".pdf");
   setDone(ref);setToken(res?.token||"");
  }catch{setErr("Le devis n’a pas pu être créé. Réessayez, ou écrivez-nous sur WhatsApp.");}
  finally{setBusy(false);}
 };
 return <form id="devis" onSubmit={go} style={card}>
  <h2 style={{margin:"0 0 4px",fontSize:22}}>1. Téléchargez votre devis</h2>
  <p style={{margin:"0 0 6px",color:"#7a8594",fontSize:14}}>La Macif vous le demandera. Ce devis n’est pas une commande et ne vous engage à rien.</p>
  <span style={lab}>Modèle</span>
  <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
   {(Object.keys(VEHICLES) as VehicleKey[]).map(k=><button type="button" key={k} onClick={()=>setModel(k)} aria-pressed={model===k} style={{padding:"10px 6px",borderRadius:12,border:model===k?"2px solid #e8592a":"1.5px solid #ddd5ca",background:model===k?"#fff1e8":"#fff",font:"inherit",fontSize:14,fontWeight:800,cursor:"pointer"}}>{VEHICLES[k].label.replace("NeoDrive ","")}<small style={{display:"block",fontWeight:500}}>{eur0(VEHICLES[k].price)}</small></button>)}
  </div>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:"0 12px"}}>
   <label><span style={lab}>Prénom</span><input style={field} value={f.prenom} onChange={set("prenom")} autoComplete="given-name" required/></label>
   <label><span style={lab}>Nom</span><input style={field} value={f.nom} onChange={set("nom")} autoComplete="family-name" required/></label>
   <label><span style={lab}>Téléphone</span><input style={field} type="tel" value={f.telephone} onChange={set("telephone")} autoComplete="tel" required/></label>
   <label><span style={lab}>E-mail</span><input style={field} type="email" value={f.email} onChange={set("email")} autoComplete="email" required/></label>
   <label style={{gridColumn:"1/-1"}}><span style={lab}>Adresse</span><input style={field} value={f.adresse} onChange={set("adresse")} autoComplete="street-address" required/></label>
   <label><span style={lab}>Code postal</span><input style={field} inputMode="numeric" value={f.code_postal} onChange={set("code_postal")} autoComplete="postal-code" required/></label>
   <label><span style={lab}>Ville</span><input style={field} value={f.ville} onChange={set("ville")} autoComplete="address-level2" required/></label>
  </div>
  {q?<p style={{margin:"14px 0 0",fontSize:15}}>Total TTC livré : <b>{q.total===null?"livraison sur devis":eur0(q.total)}</b> <small style={{color:"#7a8594"}}>(livraison et carte grise incluses)</small></p>:null}
  <button type="submit" className={r.btnPrimary} disabled={!ok||busy} style={{width:"100%",marginTop:16}}>{busy?"Création du devis…":"Télécharger mon devis PDF"}</button>
  {err?<p role="alert" style={{color:"#c0392b",marginTop:10}}>{err}</p>:null}
  {done?<p style={{marginTop:12,padding:12,borderRadius:12,background:"#eaf7ef",fontSize:15}}>✅ Votre devis <b>{done}</b> est prêt. Étape suivante : appelez la Macif au <b>{MACIF_PHONE}</b> et dites « demande de crédit ».</p>:null}
  {done&&token?<div style={{marginTop:12,padding:16,borderRadius:14,border:"2px solid #e8592a",background:"#fff8f3"}}><b style={{fontSize:17}}>Vous voulez être accompagné ?</b><p style={{margin:"6px 0 12px",fontSize:15,lineHeight:1.5}}>Indiquez votre situation et déposez vos pièces dans votre dossier personnel. Nous vérifions qu’il ne manque rien et nous vous guidons. Vous validez et signez vous-même votre demande.</p><a href={"/financement/dossier/"+token} className={r.btnPrimary} style={{display:"block",textAlign:"center"}}>Ouvrir mon dossier →</a></div>:null}
 </form>;
}
