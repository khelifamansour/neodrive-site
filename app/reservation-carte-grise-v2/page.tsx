"use client";
import {useMemo,useRef,useState} from "react";
import Script from "next/script";
import { REGISTRATION_PRICE, REGISTRATION_LABEL, REGISTRATION_DETAIL, REGISTRATION_SHORT, VEHICLES, DELIVERY_FLAT_LABEL, isFlatDelivery, quoteDelivery, type VehicleKey } from "../../lib/neodrive-pricing";

const versions:any={essentiel:{label:'Essentiel',price:VEHICLES.essentielle.price},confort:{label:'Confort',price:VEHICLES.confort.price},confortPlus:{label:'Confort Plus',price:VEHICLES.confortPlus.price}};
// Tarif de livraison en vigueur (lib/neodrive-pricing) : tarif unique « Livraison et préparation » pour la Confort et la Confort Plus, grille par zone pour l'Essentielle. null = code postal incomplet ou sur devis (Corse, outre-mer).
const vehicleKey=(v:string):VehicleKey=>v==='essentiel'?'essentielle':v==='confortPlus'?'confortPlus':'confort';
function delivery(cp:string,ret:boolean,version:string):number|null{if(ret)return 0;const q=quoteDelivery(cp.trim(),new Date(),vehicleKey(version));return q.status==='estimated'?q.price:null}

export default function Page(){
  const[version,setVersion]=useState('confort');
  const[cp,setCp]=useState('');
  const[ret,setRet]=useState(false);
  const[loading,setLoading]=useState(false);
  const[msg,setMsg]=useState('');
  const[done,setDone]=useState<any>(null);
  const formRef=useRef<HTMLFormElement>(null);
  const transport=useMemo(()=>delivery(cp,ret,version),[cp,ret,version]);
  const deliveryName=isFlatDelivery(vehicleKey(version))?DELIVERY_FLAT_LABEL:'Livraison';
  const total=transport==null?null:versions[version].price+REGISTRATION_PRICE+transport;

  function getClientData(){
    const fd=formRef.current?new FormData(formRef.current):new FormData();
    return {
      prenom:String(fd.get('prenom')||'').trim(),nom:String(fd.get('nom')||'').trim(),telephone:String(fd.get('telephone')||'').trim(),email:String(fd.get('email')||'').trim(),adresse:String(fd.get('adresse')||'').trim(),code_postal:String(fd.get('code_postal')||'').trim(),ville:String(fd.get('ville')||'').trim()
    };
  }

  function ensurePdf(){
    const jsPDF=(window as any).jspdf?.jsPDF;
    if(!jsPDF){alert('Le générateur PDF est encore en cours de chargement. Réessayez dans quelques secondes.');return null}
    return jsPDF;
  }

  function validateClient(){
    const c=getClientData();
    const missing=[!c.prenom&&'prénom',!c.nom&&'nom',!c.adresse&&'adresse',!c.code_postal&&'code postal',!c.ville&&'ville'].filter(Boolean);
    if(missing.length){alert(`Merci de compléter : ${missing.join(', ')}.`);return null}
    return c;
  }

  function downloadMandat(){
    const jsPDF=ensurePdf(); if(!jsPDF)return;
    const c=validateClient(); if(!c)return;
    const pdf=new jsPDF();
    pdf.setFontSize(18);pdf.text('MANDAT D’IMMATRICULATION',20,22);
    pdf.setFontSize(11);
    pdf.text(`Nom : ${c.nom}`,20,43);pdf.text(`Prénom : ${c.prenom}`,20,53);pdf.text(`Adresse : ${c.adresse}`,20,63);pdf.text(`${c.code_postal} ${c.ville}`,20,73);pdf.text(`Téléphone : ${c.telephone}`,20,83);pdf.text(`Email : ${c.email}`,20,93);
    pdf.text(`Date : ${new Date().toLocaleDateString('fr-FR')}`,20,108);
    pdf.text('Je soussigné(e), donne mandat à la société MK HOLDING, exploitant la marque NeoDrive, afin d’effectuer en mon nom les démarches nécessaires à l’immatriculation de mon véhicule.',20,126,{maxWidth:170});
    pdf.text('Je certifie l’exactitude des informations communiquées et m’engage à fournir les justificatifs nécessaires au traitement du dossier.',20,157,{maxWidth:170});
    pdf.text('Mention manuscrite : Lu et approuvé',20,195);pdf.text('Signature :',20,215);pdf.line(20,240,120,240);
    pdf.save(`mandat-carte-grise-${c.nom||'client'}.pdf`);
  }

  function downloadContract(){
    const jsPDF=ensurePdf(); if(!jsPDF)return;
    const c=validateClient(); if(!c)return;
    const pdf=new jsPDF();
    pdf.setFontSize(20);pdf.text('NEODRIVE',20,20);pdf.setFontSize(15);pdf.text('CONTRAT / BON DE COMMANDE',120,20);
    pdf.setFontSize(10);pdf.text('MK HOLDING SAS — SIREN 908 645 393',20,31);pdf.text('31 rue Jean Nougaro, 31600 Muret',20,37);pdf.text(`Date : ${new Date().toLocaleDateString('fr-FR')}`,150,31);
    pdf.line(20,45,190,45);
    pdf.setFontSize(13);pdf.text('Acheteur',20,58);pdf.setFontSize(10);pdf.text(`${c.prenom} ${c.nom}`,20,68);pdf.text(c.adresse,20,74);pdf.text(`${c.code_postal} ${c.ville}`,20,80);pdf.text(c.telephone,20,86);pdf.text(c.email,20,92);
    pdf.setFontSize(13);pdf.text('Commande',20,108);pdf.setFontSize(10);
    pdf.text(`NeoDrive ${versions[version].label}`,20,119);pdf.text(`${versions[version].price} € TTC`,160,119);
    pdf.text(REGISTRATION_LABEL,20,129);pdf.text(`${REGISTRATION_PRICE} € TTC`,160,129);pdf.setFontSize(7.5);pdf.text(pdf.splitTextToSize(REGISTRATION_SHORT.charAt(0).toUpperCase()+REGISTRATION_SHORT.slice(1)+".",135),20,133);pdf.setFontSize(10);
    pdf.text(ret?'Retrait sur place':deliveryName,20,139);pdf.text(transport==null?'Sur devis':`${transport} € TTC`,160,139);
    pdf.line(20,148,190,148);pdf.setFontSize(13);pdf.text('TOTAL TTC',20,160);pdf.text(total==null?'À confirmer':`${total} €`,160,160);
    pdf.setFontSize(9);pdf.text('La commande est soumise aux Conditions Générales de Vente NeoDrive. Le véhicule reste la propriété de MK HOLDING jusqu’au paiement intégral du prix. La livraison ou remise du véhicule intervient selon les modalités convenues entre les parties.',20,178,{maxWidth:170});
    pdf.setFontSize(10);pdf.text('Signature précédée de la mention « Lu et approuvé » :',20,220);pdf.line(20,255,110,255);
    pdf.save(`contrat-neodrive-${c.nom||'client'}.pdf`);
  }

  async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setLoading(true);setMsg('Analyse du COC et création de votre dossier…');try{const fd=new FormData(e.currentTarget);fd.set('version',version);fd.set('quantity','1');fd.set('registration_fee',String(REGISTRATION_PRICE));fd.set('delivery_fee',transport==null?'':String(transport));fd.set('service_carte_grise','oui');const r=await fetch('/api/erp/sale-from-coc',{method:'POST',body:fd});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||'Envoi impossible');setDone(j);setMsg('✅ Vente enregistrée et dossier carte grise ouvert.');}catch(e){setMsg(`❌ ${e instanceof Error?e.message:'Erreur'}`)}finally{setLoading(false)}}

  if(done)return <main style={main}><div style={success}><h1>Merci, votre commande est enregistrée.</h1><p>Votre COC a été reçu et le dossier d’immatriculation est maintenant ouvert chez NeoDrive.</p><p><b>Commande : {done.orderNumber}</b></p>{done.vin&&<p>VIN identifié : <b>{done.vin}</b></p>}<p>Nous poursuivons maintenant les démarches de carte grise. Conservez votre numéro de commande.</p></div></main>;

  return <main style={main}>
    <Script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js" />
    <div style={{maxWidth:850,margin:'0 auto'}}><h1>Réservation NeoDrive + Carte grise</h1><p style={lead}>Un seul dossier : vos coordonnées, votre COC et les justificatifs nécessaires. <b>Le contrat et le mandat sont générés automatiquement à partir de vos informations.</b></p>
    <form ref={formRef} onSubmit={submit} style={{display:'grid',gap:18}}>
      <section style={box}><h2>1. Votre véhicule</h2><label>Version<select name="version" value={version} onChange={e=>setVersion(e.target.value)} style={input}><option value="essentiel">Essentiel — 3 990 € TTC</option><option value="confort">Confort — 5 990 € TTC</option><option value="confortPlus">Confort Plus — 6 990 € TTC</option></select></label><div style={price}><span>Véhicule</span><b>{versions[version].price} €</b><span>{REGISTRATION_LABEL}<small style={{display:'block',opacity:.7}}>{REGISTRATION_DETAIL}</small></span><b>{REGISTRATION_PRICE} €</b><span>{ret?'Livraison':deliveryName}</span><b>{transport==null?'Sur devis':`${transport} €`}</b><span>Total indicatif</span><strong>{total==null?'À confirmer':`${total} € TTC`}</strong></div></section>
      <section style={box}><h2>2. Coordonnées du titulaire</h2><div style={two}><Field n="prenom" p="Prénom"/><Field n="nom" p="Nom"/><Field n="telephone" p="Téléphone"/><Field n="email" p="E-mail" type="email"/><Field n="adresse" p="Adresse" wide/><label>Code postal<input name="code_postal" required value={cp} onChange={e=>setCp(e.target.value)} style={input}/></label><Field n="ville" p="Ville"/></div><label style={{display:'flex',gap:8,marginTop:14}}><input type="checkbox" checked={ret} onChange={e=>setRet(e.target.checked)}/> Retrait sur place</label></section>
      <section style={box}><h2>3. Documents générés automatiquement</h2><p style={{lineHeight:1.55,color:'#555'}}>Complétez d’abord vos coordonnées, puis téléchargez les deux documents pré-remplis. Signez-les avant de les réimporter dans le dossier.</p><div style={docActions}><button type="button" onClick={downloadContract} style={secondaryBtn}>Télécharger le contrat pré-rempli</button><button type="button" onClick={downloadMandat} style={secondaryBtn}>Télécharger le mandat pré-rempli</button></div></section>
      <section style={box}><h2>4. COC — document qui rattache la vente au véhicule</h2><p>Le système lit automatiquement le certificat, identifie le VIN et rattache votre dossier au véhicule correspondant.</p><label style={upload}>Certificat de conformité européen (COC) — obligatoire<input type="file" name="coc" accept=".pdf,image/*" required/></label></section>
      <section style={box}><h2>5. Documents carte grise</h2><label style={upload}>Pièce d’identité<input type="file" name="cni" accept=".pdf,image/*" required/></label><label style={upload}>Justificatif de domicile<input type="file" name="justificatif_domicile" accept=".pdf,image/*" required/></label><label style={upload}>Mandat carte grise signé<input type="file" name="mandat_carte_grise_signe" accept=".pdf,image/*" required/></label><label style={upload}>Contrat / bon de commande signé<input type="file" name="devis_signe" accept=".pdf,image/*" required/></label><label style={upload}>CNIT / homologation si disponible<input type="file" name="cnit" accept=".pdf,image/*"/></label></section>
      <button disabled={loading} style={submitBtn}>{loading?'Traitement en cours…':'Confirmer la commande et lancer la carte grise'}</button>{msg&&<p style={{fontWeight:800}}>{msg}</p>}<p style={{fontSize:13,color:'#666'}}>Les documents sont enregistrés dans le dossier interne NeoDrive. Le COC est utilisé pour identifier le véhicule et créer le suivi administratif.</p>
    </form></div></main>
}
function Field({n,p,type='text',wide=false}:any){return <label style={wide?{gridColumn:'1/-1'}:{}}>{p}<input name={n} type={type} required style={input}/></label>}
const main:React.CSSProperties={minHeight:'100vh',padding:'38px 18px 70px',fontFamily:'Arial,sans-serif',background:'#f7f7f5',color:'#151515'};const lead:React.CSSProperties={fontSize:18,lineHeight:1.55,color:'#444'};const box:React.CSSProperties={background:'#fff',padding:22,borderRadius:16,border:'1px solid #e2e2df'};const two:React.CSSProperties={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:14};const input:React.CSSProperties={display:'block',width:'100%',boxSizing:'border-box',marginTop:7,padding:12,border:'1px solid #ccc',borderRadius:9,fontSize:16};const upload:React.CSSProperties={display:'grid',gap:8,padding:14,marginTop:10,border:'1px dashed #aaa',borderRadius:10,fontWeight:700};const price:React.CSSProperties={display:'grid',gridTemplateColumns:'1fr auto',gap:10,marginTop:18,padding:15,background:'#f5f5f3',borderRadius:12};const submitBtn:React.CSSProperties={padding:'17px 20px',border:0,borderRadius:12,background:'#111',color:'#fff',fontSize:18,fontWeight:900,cursor:'pointer'};const secondaryBtn:React.CSSProperties={padding:'14px 18px',border:'1px solid #222',borderRadius:10,background:'#fff',color:'#111',fontWeight:900,cursor:'pointer'};const docActions:React.CSSProperties={display:'flex',gap:12,flexWrap:'wrap',marginTop:16};const success:React.CSSProperties={maxWidth:700,margin:'80px auto',padding:30,background:'#fff',borderRadius:18,border:'1px solid #ddd'};