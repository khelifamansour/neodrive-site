"use client";
import {useMemo,useState,useEffect} from "react";
import { adsConversion } from "../../lib/ads";
import {VEHICLES,REGISTRATION_PRICE,REGISTRATION_LABEL,REGISTRATION_DETAIL,REGISTRATION_SHORT,REGISTRATION_PITCH,REGISTRATION_TAX_NOTE,calculateQuote,quoteDelivery,isFlatDelivery,DELIVERY_FLAT_PRICE,DELIVERY_FLAT_DETAIL,AVAILABILITY,type VehicleKey} from "../../lib/neodrive-pricing";
import s from "./reservation.module.css";
import GoogleReviews from "../_components/GoogleReviews";
import RegistrationIncludes from "../_components/RegistrationIncludes";
import SignaturePad from "../livreur/SignaturePad";
import {trimSignature,type Signature} from "../reservation-carte-grise/SignOnScreen";
import {savePdf} from "../../lib/save-pdf";

const euro=(n:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n);
const WHATSAPP="https://wa.me/33676192234?text="+encodeURIComponent("Bonjour, j'ai une question sur la réservation de ma NeoDrive.");
const RESERVE_PROPRIETE="Réserve de propriété : le véhicule reste la propriété de MK HOLDING SAS (NeoDrive) jusqu'au paiement intégral du prix. Le véhicule peut être livré verrouillé ; il est alors activé dès réception du paiement intégral. Les documents du véhicule (certificat de conformité, facture) sont remis après paiement intégral.";

const MODELS:Record<VehicleKey,{img:string;tagline:string;badge?:string}>={
 essentielle:{img:"/reservation/essentielle.svg",tagline:"L’essentiel au meilleur prix"},
 confort:{img:"/reservation/confort.svg",tagline:"Le meilleur équilibre",badge:"Le plus équilibré"},
 confortPlus:{img:"/reservation/confort-plus.svg",tagline:"Tout le confort"},
};

const Icon={
 truck:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>,
 shield:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M8.8 12.2l2.2 2.2 4.4-4.6"/></svg>,
 wallet:<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/></svg>,
 doc:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/></svg>,
 pin:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>,
 user:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6"/></svg>,
 pen:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>,
 check:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>,
 chat:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19l1.3-3.6A7.8 7.8 0 1112 20a8 8 0 01-3.9-1z"/></svg>,
 download:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>,
 lock:<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>,
};

export default function ReservationDevis(){
 const [model,setModel]=useState<VehicleKey>("confort");
 const [postal,setPostal]=useState("");
 const registration=true;
 const [customer,setCustomer]=useState({nom:"",prenom:"",email:"",telephone:"",adresse:"",ville:"",societe:"",parrain:""});
 const [accepted,setAccepted]=useState(false);
 const [signed,setSigned]=useState("");
 const [sigPng,setSigPng]=useState<string|null>(null);
 const [signedSig,setSignedSig]=useState<{sig:Signature;at:Date}|null>(null);
 const [sending,setSending]=useState(false);
 const [sent,setSent]=useState(false);
 const [sendError,setSendError]=useState("");
 const [postalVerified,setPostalVerified]=useState(false);
 const [postalCities,setPostalCities]=useState<string[]>([]);
 const [postalLoading,setPostalLoading]=useState(false);
 const [postalUnchecked,setPostalUnchecked]=useState(false);
 const [promoInput,setPromoInput]=useState("");
 const [promo,setPromo]=useState<{code:string;discount:number}|null>(null);
 const [promoMsg,setPromoMsg]=useState("");
 type Doc={blob:Blob;b64:string;name:string;type:string};
 const [docs,setDocs]=useState<{cni?:Doc;domicile?:Doc}>({});
 const [docMsg,setDocMsg]=useState("");
 const [mandat,setMandat]=useState(false);
 // Pièces facultatives (identité, domicile) : photo réduite dans le navigateur (JPEG ~1600 px) ; un PDF est gardé tel quel (3 Mo max).
 const pickDoc=async(key:"cni"|"domicile",f:File|undefined)=>{
  setDocMsg("");if(!f){setDocs(d=>({...d,[key]:undefined}));return;}
  try{
   if(f.type==="application/pdf"){
    if(f.size>3*1024*1024){setDocMsg("PDF trop lourd (3 Mo maximum) : envoyez plutôt une photo.");return;}
    const b64=await new Promise<string>((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=()=>ko(new Error("pdf"));r.readAsDataURL(f);});
    setDocs(d=>({...d,[key]:{blob:f,b64,name:`${key}.pdf`,type:"application/pdf"}}));return;
   }
   if(!/^image\//.test(f.type)){setDocMsg("Envoyez une photo (JPG, PNG) ou un PDF.");return;}
   const url=URL.createObjectURL(f);const img=new Image();
   await new Promise<void>((ok,ko)=>{img.onload=()=>ok();img.onerror=()=>ko(new Error("image"));img.src=url;});
   const k=Math.min(1,1600/Math.max(img.width,img.height));const c=document.createElement("canvas");
   c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext("2d")!.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
   const b64=c.toDataURL("image/jpeg",0.82);const blob=await (await fetch(b64)).blob();
   setDocs(d=>({...d,[key]:{blob,b64,name:`${key}.jpg`,type:"image/jpeg"}}));
  }catch{setDocMsg("Fichier illisible, réessayez avec une autre photo.");}
 };
 const checkPromo=async(raw:string)=>{
  const c=raw.toUpperCase().replace(/[^A-Z0-9]/g,"");setPromoMsg("");
  if(c.length<4){setPromo(null);return;}
  const j=await fetch("/api/ambassadeurs?code="+encodeURIComponent(c)).then(r=>r.json()).catch(()=>null);
  if(j?.valid){setPromo({code:j.code,discount:Number(j.discount)||0});setPromoMsg("Code appliqué ✅");try{localStorage.setItem("neodrive_code",j.code)}catch{}}
  else{setPromo(null);setPromoMsg("Ce code n’est pas valide.");}
 };
 useEffect(()=>{let c="";try{c=new URLSearchParams(window.location.search).get("code")||localStorage.getItem("neodrive_code")||"";}catch{}if(c){setPromoInput(c.toUpperCase());checkPromo(c);}},[]);
 useEffect(()=>{
  setPostalVerified(false);setPostalCities([]);setPostalUnchecked(false);
  if(!/^[0-9]{5}$/.test(postal))return;
  const controller=new AbortController();setPostalLoading(true);
  // Si le service de vérification ne répond pas chez le client (bloqueur, réseau, vieux navigateur), on ne bloque pas la réservation : vérification manuelle ensuite.
  const timer=setTimeout(()=>{controller.abort();setPostalUnchecked(true);setPostalLoading(false);},6000);
  fetch("https://geo.api.gouv.fr/communes?codePostal="+postal+"&fields=nom&format=json",{signal:controller.signal})
   .then(r=>{if(!r.ok)throw new Error("geo "+r.status);return r.json();})
   .then(d=>{if(controller.signal.aborted)return;const cities=Array.isArray(d)?d.map((c:{nom:string})=>c.nom):[];setPostalVerified(cities.length>0);setPostalCities(cities);if(cities.length===1)setCustomer(p=>p.ville?p:{...p,ville:cities[0]});})
   .catch(()=>{if(!controller.signal.aborted)setPostalUnchecked(true);})
   .finally(()=>{clearTimeout(timer);if(!controller.signal.aborted)setPostalLoading(false)});
  return ()=>{clearTimeout(timer);controller.abort();};
 },[postal]);
 useEffect(()=>{try{const m=new URLSearchParams(window.location.search).get("modele");if(m&&m in VEHICLES)setModel(m as VehicleKey);}catch{}},[]);
 const quote=useMemo(()=>calculateQuote(model,postal,registration),[model,postal,registration]);
 const flat=isFlatDelivery(model);
 // Remise livraison (Confort, Confort Plus) : le tarif de la zone du client est affiché barré à côté du tarif unique.
 const zoneQuote=quoteDelivery(postal,new Date(),"essentielle");
 const zoneRef=flat&&quote.delivery.status==="estimated"&&zoneQuote.status==="estimated"&&zoneQuote.price>quote.delivery.price?zoneQuote.price:null;
 const discount=promo?.discount||0;
 const total=quote.total===null?null:quote.total-discount;
 const normalizeCity=(v:string)=>v.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
 const cityMatches=postalCities.some(city=>normalizeCity(city)===normalizeCity(customer.ville));
 const contactDone=!!(customer.nom&&customer.prenom&&customer.email&&customer.adresse&&customer.ville);
 const postalOk=postalVerified||postalUnchecked;
 const valid=postalOk&&total!==null&&accepted&&signed.trim().length>=3&&!!sigPng&&customer.nom&&customer.prenom&&customer.email&&customer.adresse&&customer.ville;

 const missing:string[]=[];
 if(!postalOk)missing.push("un code postal de livraison valide");
 else if(total===null)missing.push("un tarif de livraison (zone sur devis : contactez-nous)");
 if(!contactDone)missing.push("vos coordonnées complètes");
 if(signed.trim().length<3)missing.push("votre nom de signataire");
 if(!sigPng)missing.push("votre signature au doigt dans le cadre");
 if(!accepted)missing.push("la case de confirmation");

 const deliveryLabel=quote.delivery.status==="estimated"?euro(quote.delivery.price):postal.length===5?"Sur devis":"—";
 const stepState=[true,postalOk&&contactDone,!!valid];

 const makePdf=async(signature?:{sig:Signature;at:Date}|null)=>{
  const {jsPDF}=await import("jspdf");
  const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
  const W=210, margin=17, right=193;
  const text=(value:string,x:number,y:number,max=176)=>pdf.text(value,x,y,{maxWidth:max});
  pdf.setFillColor(248,250,253);pdf.rect(0,0,W,297,"F");
  pdf.setFillColor(255,255,255);pdf.roundedRect(11,12,188,272,5,5,"F");
  pdf.setFillColor(232,89,42);pdf.roundedRect(17,18,17,17,4,4,"F");
  pdf.setTextColor(255,255,255);pdf.setFont("helvetica","bold");pdf.setFontSize(19);text("N",22,30);
  pdf.setTextColor(30,40,59);pdf.setFontSize(20);text("NeoDrive",40,29);
  pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.setTextColor(100,112,128);text("Mobilité électrique accessible",40,35);
  pdf.setDrawColor(234,236,242);pdf.line(margin,43,right,43);
  pdf.setFont("helvetica","bold");pdf.setFontSize(17);pdf.setTextColor(25,36,53);text("DEVIS DE RÉSERVATION",margin,55);
  pdf.setFont("helvetica","normal");pdf.setFontSize(10);pdf.setTextColor(92,102,115);text("Date : "+new Date().toLocaleDateString("fr-FR"),margin,64);
  pdf.setFont("helvetica","bold");pdf.setFontSize(10);pdf.setTextColor(38,48,64);text("VENDEUR",margin,78);text("CLIENT",111,78);
  pdf.setFont("helvetica","normal");pdf.setFontSize(10);
  text("MK HOLDING SAS - NeoDrive",margin,85,87);text("SIREN 908 645 393",margin,91,87);
  text(customer.prenom+" "+customer.nom,111,85,78);
  const addressLines=pdf.splitTextToSize(customer.adresse+", "+postal+" "+customer.ville,78);
  pdf.text(addressLines,111,91);
  pdf.text([customer.email,customer.telephone].filter(Boolean).join(" · "),111,91+addressLines.length*5,{maxWidth:78});
  pdf.setFillColor(246,248,252);pdf.roundedRect(margin,114,176,61,3,3,"F");
  pdf.setFont("helvetica","bold");pdf.setTextColor(33,45,62);pdf.setFontSize(11);text("DÉTAIL DE VOTRE RÉSERVATION",22,123);
  const row=(label:string,amount:string,y:number)=>{pdf.setFont("helvetica","normal");pdf.setFontSize(10);pdf.setTextColor(58,68,82);text(label,22,y,115);pdf.setFont("helvetica","bold");pdf.setTextColor(28,40,58);pdf.text(amount,187,y,{align:"right"});};
  const amount=(n:number)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(n).replace(/[\u202f\u00a0]/g," ")+" €";
  row(VEHICLES[model].label,amount(quote.vehiclePrice),131);
  row((flat?"Livraison et préparation":"Livraison à votre porte")+" ("+postal+")",quote.delivery.status==="estimated"?amount(quote.delivery.price):"Sur devis",139);
  row(REGISTRATION_LABEL,amount(quote.registrationPrice),147);
  // Détail de la ligne carte grise et mise à la route (contenu de la prestation + part reversée à l'État).
  pdf.setFont("helvetica","normal");pdf.setFontSize(7);pdf.setTextColor(100,112,128);
  pdf.text(pdf.splitTextToSize(REGISTRATION_DETAIL.charAt(0).toUpperCase()+REGISTRATION_DETAIL.slice(1)+" "+REGISTRATION_TAX_NOTE,160),22,151.5);
  // Caractéristiques du véhicule (utile au dossier de crédit) : le n° de série figure sur le certificat de conformité remis à la livraison.
  pdf.setFont("helvetica","normal");pdf.setFontSize(7.5);pdf.setTextColor(58,68,82);
  pdf.text(pdf.splitTextToSize("Véhicule neuf : marque DOUYA · type HB15W01A · CNIT L6EXFL4M000P002 · réception e13*168/2013*02123*01 · quadricycle léger L6e électrique · N° de série communiqué à la livraison (certificat de conformité).",160),22,161.8);
  // La mise à la route est comprise dans la ligne « Carte grise et mise à la route » : pas de ligne séparée.
  if(promo)row("Remise code "+promo.code,"- "+amount(promo.discount),170);
  pdf.setFillColor(22,32,46);pdf.roundedRect(margin,183,176,22,3,3,"F");
  pdf.setFont("helvetica","bold");pdf.setFontSize(13);pdf.setTextColor(255,255,255);text("TOTAL TTC",22,197);
  pdf.setFontSize(18);pdf.text(total===null?"Sur devis":amount(total),187,197,{align:"right"});
  pdf.setFont("helvetica","bold");pdf.setFontSize(10);pdf.setTextColor(45,55,72);text("MODALITÉS",margin,216);
  pdf.setFont("helvetica","normal");pdf.setFontSize(8.5);pdf.setTextColor(88,97,109);
  pdf.text(pdf.splitTextToSize("Paiement à la livraison, sans acompte. Livraison à domicile par transport sécurisé. Date de livraison selon les tournées et la disponibilité du véhicule. Toute modification du prix exige l'accord du client.",170),margin,222);
  // Réserve de propriété : 3 lignes à 8,5 pt, au-dessus du trait de l'accord du client (y = 247).
  pdf.text(pdf.splitTextToSize(RESERVE_PROPRIETE,170),margin,230.5);
  pdf.setDrawColor(226,229,234);pdf.line(margin,247,right,247);
  pdf.setFont("helvetica","bold");pdf.setTextColor(35,45,60);pdf.setFontSize(10);text("ACCORD DU CLIENT",margin,256);
  if(signature){
   const when=signature.at.toLocaleDateString("fr-FR")+" à "+signature.at.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
   const who=(signed.trim()||customer.prenom+" "+customer.nom).trim();
   pdf.setFont("helvetica","bold");pdf.setFontSize(10);pdf.setTextColor(35,45,60);text("Bon pour accord - lu et approuvé",margin,263,95);
   pdf.setFont("helvetica","normal");pdf.setFontSize(9.5);pdf.setTextColor(58,68,82);
   pdf.text(pdf.splitTextToSize("Signé électroniquement par "+who+" le "+when,95),margin,269);
   pdf.setFontSize(7.5);pdf.setTextColor(112,119,128);text("CGV acceptées · signature électronique simple (tracé au doigt)",margin,281,95);
   // Signature tracée : cadre à droite, image ajustée sans déformation.
   const bx=118,by=249,bw=69,bh=32;
   pdf.setDrawColor(226,229,234);pdf.roundedRect(bx,by,bw,bh,2,2,"S");
   const k=Math.min((bw-4)/signature.sig.w,(bh-4)/signature.sig.h);const iw=signature.sig.w*k,ih=signature.sig.h*k;
   try{pdf.addImage(signature.sig.png,"PNG",bx+(bw-iw)/2,by+(bh-ih)/2,iw,ih,undefined,"FAST");}catch{}
  }else{
   pdf.setFont("helvetica","normal");pdf.setFontSize(11);text(signed||"Signature non renseignée",margin,264);
   pdf.setFontSize(8);pdf.setTextColor(112,119,128);text("Non signé - "+new Date().toLocaleString("fr-FR"),margin,271);
  }
  return pdf;
 };
 const downloadPdf=async()=>{await savePdf(await makePdf(signedSig),signedSig?"bon-de-commande-neodrive-signe.pdf":"devis-neodrive.pdf")};
 const sendReservation=async(event:React.FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(!valid||sending)return;setSending(true);setSendError("");
  try{
   if(!sigPng)throw new Error("Signez dans le cadre avant d’envoyer.");
   const signature={sig:await trimSignature(sigPng),at:new Date()};
   const pdf=await makePdf(signature);const data=new FormData();
   const pdfBlob=pdf.output("blob");
   Object.entries(customer).forEach(([k,v])=>data.append(k,v));
   data.append("_subject","Reservation NeoDrive "+customer.nom+" "+postal);
   data.append("modele",VEHICLES[model].label);
   data.append("code_postal",postal);
   data.append("prix_vehicule",String(quote.vehiclePrice));
   data.append("livraison",quote.delivery.status==="estimated"?String(quote.delivery.price):"sur devis");
   data.append("carte_grise",String(quote.registrationPrice));
   data.append("total_ttc",String(total));
   data.append("code_promo",promo?promo.code:"");
   data.append("remise",String(discount));
   data.append("signature",signed);
   data.append("signature_date",signature.at.toISOString());
   data.append("signature_type","tracé au doigt sur écran + case « lu et approuvé »");
   data.append("acceptation","oui");
   data.append("devis_pdf",new File([pdfBlob],"bon-de-commande-neodrive-signe.pdf",{type:"application/pdf"}));
   if(docs.cni)data.append("piece_identite",new File([docs.cni.blob],docs.cni.name,{type:docs.cni.type}));
   if(docs.domicile)data.append("justificatif_domicile",new File([docs.domicile.blob],docs.domicile.name,{type:docs.domicile.type}));
   data.append("mandat_carte_grise",mandat?"oui, accepté par le client sur le site":"non");
   const response=await fetch("https://formspree.io/f/xjgjrqqg",{method:"POST",body:data,headers:{Accept:"application/json"}});
   if(!response.ok)throw new Error("La transmission a échoué. Réessayez ou contactez NeoDrive.");
   // Ajout automatique au planificateur de livraisons (sans bloquer le client en cas d'échec)
   fetch("/api/planificateur",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reservation",...customer,code_postal:postal,modele:VEHICLES[model].label,total,carte_grise:quote.registrationPrice,delivery_price:quote.delivery.status==="estimated"?quote.delivery.price:null,code_promo:promo?.code||"",remise:discount,signature:signed,signature_at:signature.at.toISOString(),cni_b64:docs.cni?.b64||"",domicile_b64:docs.domicile?.b64||"",mandat_cg:mandat,devis_pdf_b64:pdf.output("datauristring").split(",")[1]||""})}).catch(()=>null);
   adsConversion("reservation",typeof total==="number"?total:null);
   setSignedSig(signature);setSent(true);
   if(typeof window!=="undefined")window.scrollTo({top:0,behavior:"smooth"});
  }catch(e){setSendError(e instanceof Error?e.message:"Erreur d'envoi");}
  finally{setSending(false)}
 };

 type FieldName=keyof typeof customer;
 const field=(name:FieldName,label:string,opts:{required?:boolean;type?:string;autoComplete?:string;wide?:boolean;placeholder?:string;list?:string;inputMode?:"text"|"tel"|"email"}={})=>{
  const {required=true,type="text",autoComplete,wide,placeholder,list,inputMode}=opts;
  const filled=!!customer[name].trim();
  return <label className={`${s.field} ${wide?s.wide:""}`}>
   <span>{label}{!required?<em> · facultatif</em>:null}</span>
   <span className={s.inputWrap}>
    <input required={required} type={type} autoComplete={autoComplete} placeholder={placeholder} list={list} inputMode={inputMode} value={customer[name]} onChange={e=>setCustomer(p=>({...p,[name]:e.target.value}))}/>
    {filled&&required?<i className={s.ok}>{Icon.check}</i>:null}
   </span>
  </label>;
 };

 const summary=<div className={s.summary}>
  <div className={s.summaryHead}><img src={MODELS[model].img} alt=""/><div><small>Votre sélection</small><strong>{VEHICLES[model].label}</strong></div></div>
  <dl>
   <div><dt>Véhicule</dt><dd>{euro(quote.vehiclePrice)}</dd></div>
   <div><dt>{flat?"Livraison et préparation":"Livraison à domicile"}{quote.delivery.status==="estimated"?<small> · {postal}</small>:null}</dt><dd className={quote.delivery.status==="estimated"?"":s.muted}>{zoneRef!==null?<><s style={{opacity:.55,fontWeight:400,marginRight:6}}>{euro(zoneRef)}</s></>:null}{deliveryLabel}</dd></div>
   <div><dt>{REGISTRATION_LABEL}<small> · {REGISTRATION_SHORT}</small></dt><dd>{euro(quote.registrationPrice)}</dd></div>
   {promo?<div><dt>Remise code {promo.code}</dt><dd>- {euro(promo.discount)}</dd></div>:null}
  </dl>
  <div className={s.summaryTotal}><span>Total TTC</span>{total===null?<em>{postal.length===5?"Sur devis":"Saisissez votre code postal pour voir le prix livré"}</em>:<strong>{euro(total)}</strong>}</div>
  <ul className={s.summaryPerks}>
   <li>{Icon.check} 0 € à payer aujourd’hui</li>
   <li>{Icon.check} Paiement à la livraison</li>
   <li>{Icon.check} Garantie 2 ans selon conditions</li>
  </ul>
 </div>;

 if(sent){
  return <main className={s.page}><section className={s.successCard}>
   <div className={s.successIcon}>{Icon.check}</div>
   <h1>Merci {customer.prenom}, votre demande est bien envoyée&nbsp;!</h1>
   <p>Nous avons reçu votre devis signé pour une <b>{VEHICLES[model].label}</b> livrée à <b>{customer.ville} ({postal})</b>. Un conseiller NeoDrive vous recontacte pour confirmer la disponibilité et la date de livraison.</p>
   <div className={s.successTotal}><span>Total TTC de votre devis</span><strong>{total===null?"Sur devis":euro(total)}</strong><small>Aucun acompte · paiement à la livraison</small></div>
   <div className={s.successActions}>
    <button type="button" className={s.btnGhost} onClick={downloadPdf}>{Icon.download} Télécharger mon bon de commande signé</button>
    <a className={s.btnWhatsapp} href={WHATSAPP} target="_blank" rel="noreferrer">{Icon.chat} Une question ? WhatsApp</a>
   </div>
   {customer.email?<p>Une copie de votre bon de commande signé vous est aussi envoyée par e-mail à <b>{customer.email}</b>.</p>:null}
  </section></main>;
 }

 return <main className={s.page}>
  {/* HERO */}
  <section className={s.hero}>
   <div className={s.heroCopy}>
    <span className={s.kicker}><i/> Réservation en ligne · 100 % électrique</span>
    <h1>Votre NeoDrive,<br/><span>livrée devant chez vous.</span></h1>
    <p>Choisissez votre version, obtenez votre prix livré en direct et réservez en 3 minutes. <b>Aucun acompte&nbsp;:</b> vous payez tout le jour de la livraison.</p>
    <div className={s.heroPrice}><small>À partir de</small><strong>{euro(VEHICLES.essentielle.price)}</strong><span>TTC</span></div>
    <div className={s.heroCtas}>
     <a href="#configurer" className={s.btnPrimary}>Calculer mon prix livré</a>
     <a href={WHATSAPP} target="_blank" rel="noreferrer" className={s.btnLink}>{Icon.chat} Parler à un conseiller</a>
    </div>
   </div>
   <figure className={s.heroMedia}>
    <picture>
     <img src="/reservation/neodrive-jardin-mobile.webp" alt="NeoDrive Confort grise garée dans un jardin ensoleillé" fetchPriority="high"/>
    </picture>
    <figcaption><i/> NeoDrive Confort · véhicule réel</figcaption>
    <div className={s.heroFloat}><span className={s.heroFloatIcon}>{Icon.wallet}</span><div><strong>0 € aujourd’hui</strong><small>Paiement à la livraison</small></div></div>
   </figure>
  </section>

  <ul className={s.trust}>
   <li><span>{Icon.truck}</span><div><b>Livraison à domicile</b><small>Transport sécurisé en France</small></div></li>
   <li><span>{Icon.wallet}</span><div><b>Sans acompte</b><small>Vous payez à la livraison</small></div></li>
   <li><span>{Icon.shield}</span><div><b>Garantie 2 ans</b><small>Selon conditions de garantie</small></div></li>
   <li><span>{Icon.doc}</span><div><b>{REGISTRATION_LABEL}</b><small>{euro(REGISTRATION_PRICE)} : {REGISTRATION_PITCH}</small></div></li>
  </ul>

  <div className={s.layout} id="configurer">
   <form onSubmit={sendReservation} className={s.form}>
    <ol className={s.progress} aria-label="Étapes de réservation">
     {["Votre NeoDrive","Livraison & coordonnées","Devis & signature"].map((t,i)=><li key={t} className={stepState[i]?s.done:""}><b>{stepState[i]&&i<2?Icon.check:i+1}</b><span>{t}</span></li>)}
    </ol>

    {/* STEP 1 */}
    <section className={s.card}>
     <header className={s.cardHead}><span className={s.stepNum}>1</span><div><h2>Choisissez votre version</h2><p>Même carrosserie, trois niveaux d’équipement.</p></div></header>
     <div className={s.models} role="radiogroup" aria-label="Version du véhicule">
      {(Object.keys(VEHICLES) as VehicleKey[]).map(key=>{const v=VEHICLES[key];const m=MODELS[key];const on=model===key;return <button type="button" role="radio" aria-checked={on} key={key} onClick={()=>setModel(key)} className={`${s.model} ${on?s.modelOn:""}`}>
       {m.badge?<span className={s.badge}>{m.badge}</span>:null}
       <span className={s.radio}>{on?Icon.check:null}</span>
       <img src={m.img} alt=""/>
       <strong>{v.label.replace("NeoDrive ","")}</strong>
       <small>{m.tagline}</small>
       <b>{euro(v.price)}<em> TTC</em></b>
       <small style={{display:"block",marginTop:4,fontWeight:800,color:AVAILABILITY[key].inStock?"#15803d":"#b45309"}}>{AVAILABILITY[key].inStock?"✅ ":"⏳ "}{AVAILABILITY[key].short}</small>
      </button>})}
      {!AVAILABILITY[model].inStock?<p className={s.note} style={{gridColumn:"1/-1"}}>⏳ {AVAILABILITY[model].long} La <b>Confort</b> est en stock et livrée en 1 à 4 semaines. <button type="button" onClick={()=>setModel("confort")} style={{border:0,background:"none",color:"#c2410c",fontWeight:800,textDecoration:"underline",cursor:"pointer",padding:0}}>Choisir la Confort</button></p>:null}
     </div>
     <a className={s.seeCar} href="/produit">Voir les photos et équipements du véhicule →</a>
    </section>

    {/* STEP 2 */}
    <section className={s.card}>
     <header className={s.cardHead}><span className={s.stepNum}>2</span><div><h2>Où livrons-nous votre NeoDrive&nbsp;?</h2><p>Le prix de livraison s’affiche instantanément.</p></div></header>
     <div className={s.postalRow}>
      <label className={s.field}><span>Code postal de livraison</span>
       <span className={s.inputWrap}><i className={s.inputIcon}>{Icon.pin}</i><input className={s.withIcon} inputMode="numeric" autoComplete="postal-code" maxLength={5} pattern="[0-9]{5}" required value={postal} onChange={e=>setPostal(e.target.value.replace(/[^0-9]/g,"").slice(0,5))} placeholder="Ex. 31600"/>{postalVerified?<i className={s.ok}>{Icon.check}</i>:null}</span>
      </label>
      <div className={`${s.deliveryBox} ${quote.delivery.status==="estimated"?s.deliveryOk:""}`} aria-live="polite">
       <small>Livraison à votre porte</small>
       <strong>{postal.length<5?"—":postalLoading?"Calcul…":quote.delivery.status==="estimated"?euro(quote.delivery.price):"Sur devis"}</strong>
       <span>{postal.length<5?"Saisissez vos 5 chiffres":quote.delivery.status==="estimated"?(postalVerified?postalCities.slice(0,2).join(", ")+(postalCities.length>2?"…":""):(flat?"Remise livraison : tarif unique partout en France métropolitaine":"Tarif forfaitaire de la zone")):"Tarif personnalisé avant confirmation"}</span>
      </div>
     </div>
     {quote.delivery.status==="manual"&&postal.length===5?<p className={s.note}>{quote.delivery.reason}. Nous vous communiquerons un tarif personnalisé avant toute confirmation — ou <a href={WHATSAPP} target="_blank" rel="noreferrer">demandez-le sur WhatsApp</a>.</p>:null}
     {postal.length===5&&!postalLoading&&!postalVerified&&!postalUnchecked&&quote.delivery.status==="estimated"?<p className={s.note}>Nous ne trouvons pas ce code postal. Vérifiez-le pour continuer.</p>:null}

     <div className={s.subHead}><i>{Icon.user}</i><div><h3>Vos coordonnées</h3><p>Pour établir votre devis nominatif.</p></div></div>
     <div className={s.fields}>
      {field("prenom","Prénom",{autoComplete:"given-name"})}
      {field("nom","Nom",{autoComplete:"family-name"})}
      {field("email","E-mail",{type:"email",autoComplete:"email",inputMode:"email",placeholder:"vous@exemple.fr"})}
      {field("telephone","Téléphone",{type:"tel",autoComplete:"tel",inputMode:"tel",placeholder:"06 12 34 56 78"})}
      {field("adresse","Adresse de livraison",{autoComplete:"street-address",wide:true,placeholder:"N° et rue"})}
      {field("ville","Ville",{autoComplete:"address-level2",list:"rd-cities"})}
      {field("societe","Entreprise",{required:false,autoComplete:"organization"})}
      {field("parrain","Recommandé par un client NeoDrive ?",{required:false,wide:true,placeholder:"Nom de la personne qui vous a recommandé"})}
      <div className={`${s.field} ${s.wide}`} style={{display:"grid",gap:10}}>
       <span><b>Documents pour la carte grise</b><em> · facultatif, vous pourrez aussi les envoyer plus tard</em></span>
       <label style={{display:"grid",gap:4}}><span>Pièce d’identité (recto) {docs.cni?"✅":""}</span><input type="file" accept="image/*,application/pdf" onChange={e=>pickDoc("cni",e.target.files?.[0])}/></label>
       <label style={{display:"grid",gap:4}}><span>Justificatif de domicile de moins de 6 mois {docs.domicile?"✅":""}</span><input type="file" accept="image/*,application/pdf" onChange={e=>pickDoc("domicile",e.target.files?.[0])}/></label>
       <label style={{display:"flex",gap:8,alignItems:"flex-start"}}><input type="checkbox" checked={mandat} onChange={e=>setMandat(e.target.checked)} style={{width:20,height:20,flex:"0 0 20px",marginTop:2}}/><span>Je donne mandat à NeoDrive (MK HOLDING SAS) pour effectuer en mon nom les démarches d’immatriculation (carte grise) de ce véhicule.</span></label>
       <small style={{color:"#666",lineHeight:1.4}}>Ces documents accélèrent la validation de votre commande et nous protègent des fausses réservations. Ils restent confidentiels. Il ne restera que le certificat de conformité (COC), fourni par NeoDrive.</small>
       {docMsg?<small style={{color:"#b42318"}}>{docMsg}</small>:null}
      </div>
     </div>
     <datalist id="rd-cities">{postalCities.map(c=><option key={c} value={c}/>)}</datalist>
     {postalVerified&&customer.ville&&!cityMatches?<p className={s.note}>Vérifiez la ville : elle ne correspond pas au code postal {postal} (communes possibles&nbsp;: {postalCities.slice(0,6).join(", ")}). Vous pouvez quand même continuer, nous vérifierons l’adresse avec vous.</p>:null}
    </section>

    {/* STEP 3 */}
    <section className={s.card} id="devis">
     <header className={s.cardHead}><span className={s.stepNum}>3</span><div><h2>Votre devis de réservation</h2><p>Vérifiez, signez, c’est réservé.</p></div></header>
     <article className={s.quote}>
      <div className={s.quoteHeader}>
       <div className={s.quoteBrand}><span>N</span><div><strong>NeoDrive</strong><small>MK HOLDING SAS · SIREN 908 645 393</small></div></div>
       <div className={s.quoteTitle}>Devis de réservation<small>Établi le {new Date().toLocaleDateString("fr-FR")}</small></div>
      </div>
      <div className={s.quoteClient}><small>Client</small><strong>{(customer.prenom||customer.nom)?`${customer.prenom} ${customer.nom}`:"Prénom Nom"}</strong>{customer.societe?<span>{customer.societe}</span>:null}<span>{customer.adresse||"Adresse de livraison"}</span><span>{postal||"Code postal"} {customer.ville||"Ville"}</span></div>
      <div className={s.quoteRows}>
       <div><span>{VEHICLES[model].label}</span><strong>{euro(quote.vehiclePrice)}</strong></div>
       <div><span>{flat?"Livraison et préparation":"Livraison à domicile"}{postal?` · ${postal}`:""}{flat?<small style={{display:"block",opacity:.75,fontSize:"0.85em"}}>{DELIVERY_FLAT_DETAIL.charAt(0).toUpperCase()+DELIVERY_FLAT_DETAIL.slice(1)}</small>:null}</span><strong>{zoneRef!==null?<s style={{opacity:.55,fontWeight:400,marginRight:6}}>{euro(zoneRef)}</s>:null}{quote.delivery.status==="estimated"?euro(quote.delivery.price):"À confirmer"}</strong></div>
       <div><span>{REGISTRATION_LABEL}{registration?"":" non demandée"}<small style={{display:"block",opacity:.75,fontSize:"0.85em"}}>{REGISTRATION_DETAIL.charAt(0).toUpperCase()+REGISTRATION_DETAIL.slice(1)} {REGISTRATION_TAX_NOTE}</small></span><strong>{euro(quote.registrationPrice)}</strong></div>
       {promo?<div><span>Remise code {promo.code}</span><strong>- {euro(promo.discount)}</strong></div>:null}
      </div>
      <div className={s.quoteTotal}><span>Total TTC{total===null?" à confirmer":""}<small>Aucun acompte · payable à la livraison</small></span><strong>{total===null?"Sur devis":euro(total)}</strong></div>
      <details className={s.terms}><summary>Conditions essentielles</summary><p>Aucun acompte demandé. Paiement à la livraison selon les modalités convenues. Délai et disponibilité à confirmer par NeoDrive. Le tarif de livraison est celui de notre barème pour le code postal renseigné ; tout changement du montant nécessitera votre accord. Droit de rétractation de 14 jours après réception du véhicule. {RESERVE_PROPRIETE} Consultez nos <a href="/cgv" target="_blank" rel="noreferrer">conditions générales de vente</a> complètes.</p></details>
      <div className={s.quoteSign}><small>Accord du client</small><strong className={signed?s.signature:""}>{signed||"Votre signature apparaîtra ici"}</strong>{sigPng?<img src={sigPng} alt="Votre signature" style={{maxWidth:220,maxHeight:80,objectFit:"contain",alignSelf:"flex-start"}}/>:null}</div>
     </article>

     <label className={s.field}><span>Code promo<em> · facultatif</em></span><span className={s.inputWrap}><input value={promoInput} onChange={e=>{setPromoInput(e.target.value.toUpperCase());setPromoMsg("");}} onBlur={e=>checkPromo(e.target.value)} placeholder="Ex. NEOJULIE27" autoComplete="off"/>{promo?<i className={s.ok}>{Icon.check}</i>:null}</span>{promoMsg?<small style={{color:promo?"#15803d":"#b91c1c",fontWeight:700}}>{promoMsg}</small>:null}</label>
     <label className={`${s.field} ${s.signField}`}><span>{Icon.pen} Signez en tapant votre nom et prénom</span><span className={s.inputWrap}><input value={signed} onChange={e=>setSigned(e.target.value)} placeholder="Ex. Marie Dupont" autoComplete="name" required/></span></label>
     <div className={s.signField} style={{display:"grid",gap:8}}>
      <span style={{fontWeight:700}}>{Icon.pen} Signez avec le doigt (ou la souris) dans le cadre blanc</span>
      <SignaturePad onChange={setSigPng} btnClass={s.btnGhost} height={170}/>
     </div>
     <label className={s.check}><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>Lu et approuvé : j’ai vérifié les informations du devis, j’ai lu et j’accepte les <a href="/cgv" target="_blank" rel="noreferrer">conditions générales de vente</a>, et je souhaite réserver ce véhicule. Je ne paie rien aujourd’hui.</span></label>

     <div className={s.actions}>
      <button type="submit" disabled={!valid||sending} className={s.btnPrimary}>{sending?"Envoi en cours…":<>{Icon.lock} Réserver ma NeoDrive</>}</button>
      <button type="button" onClick={downloadPdf} className={s.btnGhost}>{Icon.download} Télécharger le devis PDF</button>
     </div>
     {!valid&&missing.length?<p className={s.missing}>Pour réserver, il manque&nbsp;: {missing.join(", ")}.</p>:null}
     {sendError?<p role="alert" className={s.error}>{sendError}</p>:null}
     <p className={s.legal}>Signature électronique simple : votre nom, votre signature tracée et la case cochée. Vous recevez le bon de commande signé par e-mail. NeoDrive vous recontacte ensuite pour confirmer la disponibilité et la date de livraison.</p>
    </section>
   </form>

   <aside className={s.aside}>
    {summary}
    <a className={s.help} href={WHATSAPP} target="_blank" rel="noreferrer"><span>{Icon.chat}</span><div><b>Une question avant de réserver&nbsp;?</b><small>Un conseiller vous répond sur WhatsApp</small></div></a>
   </aside>
  </div>

  {/* PREUVE LOGISTIQUE */}
  <section className={s.story}>
   <div className={s.storyPhotos}>
    <img src="/neodrive-switch/photos/confort-transport-dechargement.jpg" alt="Véhicules NeoDrive sur le camion de transport" loading="lazy"/>
    <img src="/neodrive-switch/photos/confort-interieur-large.jpg" alt="Intérieur réel de la NeoDrive Confort" loading="lazy"/>
   </div>
   <div className={s.storyCopy}>
    <span className={s.eyebrow}>Comment se passe la livraison</span>
    <h2>De notre stock jusqu’à votre porte</h2>
    <ol>
     <li><b>Vous réservez en ligne</b><span>Devis signé en quelques minutes, sans rien payer.</span></li>
     <li><b>Nous vous appelons</b><span>Confirmation de la disponibilité et de la date de livraison.</span></li>
     <li><b>Livraison par transporteur</b><span>Votre NeoDrive arrive chez vous sur camion sécurisé.</span></li>
     <li><b>Vous payez à la livraison</b><span>Le règlement se fait le jour de la livraison, selon le montant convenu.</span></li>
    </ol>
   </div>
  </section>

  <GoogleReviews compact />

  <section className={s.faq}>
   <h2>Questions fréquentes</h2>
   <details><summary>Dois-je payer quelque chose pour réserver&nbsp;?</summary><p>Non. Aucun acompte n’est demandé. Vous réglez le montant convenu au moment de la livraison.</p></details>
   <details><summary>Comment est calculé le prix de livraison&nbsp;?</summary><p>Pour la Confort et la Confort Plus, la ligne «&nbsp;Livraison et préparation&nbsp;» est au même prix partout en France métropolitaine&nbsp;: {euro(DELIVERY_FLAT_PRICE)}. Pour l’Essentielle, la livraison dépend de votre code postal, selon notre barème par zone. Le montant s’ajoute automatiquement à votre devis ; pour certaines destinations (Corse, outre-mer…), un tarif personnalisé vous est communiqué avant toute confirmation.</p></details>
   <details><summary>Que comprend la ligne «&nbsp;{REGISTRATION_LABEL}&nbsp;» ({euro(REGISTRATION_PRICE)})&nbsp;?</summary><RegistrationIncludes/><p>{euro(REGISTRATION_PRICE)}, inclus dans votre devis.</p></details>
   <details><summary>Ma réservation m’engage-t-elle immédiatement&nbsp;?</summary><p>NeoDrive vous recontacte d’abord pour confirmer la disponibilité et le délai. Tout changement de montant nécessite votre accord.</p></details>
  </section>

  {/* BARRE MOBILE */}
  <div className={s.mobileBar}>
   <div><small>{VEHICLES[model].label.replace("NeoDrive ","")} · total TTC</small><strong>{total===null?(postal.length===5?"Sur devis":euro(quote.vehiclePrice+REGISTRATION_PRICE-discount)+" + livr."):euro(total)}</strong></div>
   <a href={valid?"#devis":postalOk&&contactDone?"#devis":"#configurer"} className={s.btnPrimary}>{valid?"Réserver":"Continuer"}</a>
  </div>
 </main>;
}
