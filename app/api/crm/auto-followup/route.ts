import { NextResponse } from "next/server";
import { crmDatabase, firstMessage, generateCommercialReply, sendWhatsApp, whatsappConfigured } from "@/lib/crm-agent";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, isEmailQuotaError, sendEmail as brevoSendEmail } from "../../../../lib/brevo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SUPABASE_URL = "https://tzlsdjzcxdjaatcpwqwn.supabase.co";
const SITE = "https://www.easydrive-auto.fr";

type Lead = {
  id:number; nom:string|null; email:string|null; telephone:string|null; statut:string|null; phase:string|null;
  history:any; created_at:string|null; last_contact_at:string|null; next_followup_at:string|null; documentation_sent_at:string|null;
  modele_interesse:string|null; ville:string|null; annonce:string|null;
  whatsapp_opt_in?:boolean; opted_out_at?:string|null; followup_step?:number; last_inbound_at?:string|null; ai_enabled?:boolean;
};

function dbHeaders(key:string){return {Authorization:`Bearer ${key}`,apikey:key};}
function firstName(name:string|null){const s=String(name||"").trim(); return s ? s.split(/\s+/)[0] : "";}
function historyOf(v:any){return Array.isArray(v)?v:[];}
function lastStep(lead:Lead){const h=historyOf(lead.history).filter((x:any)=>x?.type==="auto_followup");return h.length?Number(h[h.length-1]?.step||0):0;}
function addDays(days:number){return new Date(Date.now()+days*86400000).toISOString();}

function content(step:number, lead:Lead){
  const prenom=firstName(lead.nom); const hello=prenom?`Bonjour ${prenom},`:"Bonjour,";
  if(step===1) return {subject:"NeoDrive — présentation et informations",html:`<p>${hello}</p><p>Merci pour votre intérêt pour NeoDrive.</p><p>Voici les informations principales pour découvrir tranquillement nos voitures sans permis électriques :</p><ul><li><a href="${SITE}/produit">Voir les modèles NeoDrive</a></li><li><a href="${SITE}/presentation.mp4">Voir une vidéo de présentation</a></li><li><a href="${SITE}">Site NeoDrive</a></li></ul><p>Si vous me précisez votre ville et votre usage, je peux aussi vous orienter vers la version la plus adaptée.</p><p>Cordialement,<br/>L’équipe NeoDrive</p><p style="font-size:12px;color:#666">Si vous ne souhaitez plus recevoir de relance à propos de votre demande, répondez simplement STOP.</p>`,next:addDays(1),phase:"Attente réponse"};
  if(step===2) return {subject:"NeoDrive — documentation, prix et livraison",html:`<p>${hello}</p><p>Je vous envoie quelques informations complémentaires suite à votre demande :</p><ul><li><a href="${SITE}/prix-voiture-sans-permis">Prix et gamme</a></li><li><a href="${SITE}/financement">Solutions de financement</a></li><li><a href="${SITE}/livraison">Livraison</a></li><li><a href="${SITE}/manuel-utilisateur-neodrive.pdf">Documentation utilisateur PDF</a></li></ul><p>La gamme NeoDrive est électrique, 2 places, rechargeable sur prise 220 V, neuve et garantie 2 ans : 5 990 € en stock, livraison et préparation 350 €, carte grise 150 €.</p><p>Je reste disponible si vous souhaitez vérifier la disponibilité d'un modèle ou obtenir un tarif de livraison.</p><p>Cordialement,<br/>L’équipe NeoDrive</p><p style="font-size:12px;color:#666">Si vous ne souhaitez plus recevoir de relance à propos de votre demande, répondez simplement STOP.</p>`,next:addDays(2),phase:"Réfléchit"};
  if(step===3) return {subject:"Toujours intéressé par une voiture sans permis NeoDrive ?",html:`<p>${hello}</p><p>Je reviens simplement vers vous pour savoir si votre projet de voiture sans permis est toujours d'actualité.</p><p>Si vous hésitez entre une NeoDrive, une Citroën Ami ou une voiture sans permis d'occasion, dites-moi surtout votre budget et vos trajets habituels : cela permet de voir rapidement ce qui est cohérent.</p><p><a href="${SITE}/voiture-sans-permis-occasion">Neuf ou occasion : points à comparer</a></p><p>Cordialement,<br/>L’équipe NeoDrive</p><p style="font-size:12px;color:#666">Si vous ne souhaitez plus recevoir de relance à propos de votre demande, répondez simplement STOP.</p>`,next:addDays(4),phase:"Réfléchit"};
  return {subject:"NeoDrive — dernière relance concernant votre demande",html:`<p>${hello}</p><p>Dernier message concernant votre demande NeoDrive.</p><p>Si votre projet est toujours en cours, vous pouvez simplement répondre à cet email ou nous contacter avec votre ville, votre budget et le modèle qui vous intéresse.</p><p><a href="${SITE}">Voir NeoDrive</a></p><p>Cordialement,<br/>L’équipe NeoDrive</p><p style="font-size:12px;color:#666">Sans retour de votre part, nous arrêterons les relances automatiques.</p>`,next:null,phase:"Attente réponse"};
}

let brevoSentThisRun=0;
async function sendEmail(to:string,subject:string,html:string){
  const key=process.env.RESEND_API_KEY; const from=process.env.CRM_FROM_EMAIL;
  // Sans Resend, on passe par Brevo (même compte que le reste du site, réserve de crédits respectée).
  if(!key||!from){
    if(!brevoReady()) return {sent:false,reason:"Email provider not configured"};
    // Plafond par passage : on garde les crédits Brevo pour les campagnes (300/jour en offre gratuite).
    if(brevoSentThisRun>=5) return {sent:false,reason:"Brevo per-run cap"};
    brevoSentThisRun++;
    try{ const id=await brevoSendEmail(to,"",subject,html,undefined,{label:"relance-auto"}); return {sent:true,id}; }
    catch(e){ if(isEmailQuotaError(e)) return {sent:false,reason:"Brevo quota reached"}; throw e; }
  }
  const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject,html})});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j?.message||"Email send failed"); return {sent:true,id:j.id||null};
}

async function patchLead(key:string,id:number,patch:Record<string,unknown>){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/leads?id=eq.${id}`,{method:"PATCH",headers:{...dbHeaders(key),"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({...patch,updated_at:new Date().toISOString()})});
  if(!r.ok){const detail=await r.text();console.error("[AUTO-FOLLOWUP] lead PATCH failed",{id,status:r.status,detail});throw new Error(detail);}
}

export async function GET(req:Request){
  await applyStoredSecrets();
  console.log("[AUTO-FOLLOWUP] cron started",{at:new Date().toISOString()});
  try {
    const secret=process.env.CRON_SECRET; const auth=req.headers.get("authorization");
    if(!secret){console.error("[AUTO-FOLLOWUP] CRON_SECRET missing");return NextResponse.json({ok:false,error:"CRON_SECRET missing"},{status:503});}
    if(auth!==`Bearer ${secret}`){console.error("[AUTO-FOLLOWUP] unauthorized cron request",{hasAuth:Boolean(auth)});return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});}
    const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
    if(!key){console.error("[AUTO-FOLLOWUP] SUPABASE_SERVICE_ROLE_KEY missing");return NextResponse.json({ok:false,error:"SUPABASE_SERVICE_ROLE_KEY missing"},{status:503});}

    const now=new Date().toISOString();
    const url=new URL(`${SUPABASE_URL}/rest/v1/leads`);
    url.searchParams.set("select","id,nom,email,telephone,statut,phase,history,created_at,last_contact_at,next_followup_at,documentation_sent_at,modele_interesse,ville,annonce,whatsapp_opt_in,opted_out_at,followup_step,last_inbound_at,ai_enabled");
    // PostgREST requires the complete OR expression to be wrapped. Without
    // the outer parentheses it parses the first token as a column named
    // `ornext_followup_at` and the hourly automation fails before loading any
    // leads.
    url.searchParams.set("or",`(next_followup_at.lte.${now},and(next_followup_at.is.null,statut.eq.Nouveau))`);
    // Les clients qu'un opérateur suit (compte rendu ou rappel noté) et les clients sans budget ne reçoivent pas la séquence automatique.
    url.searchParams.set("and",`(or(phase.is.null,phase.not.in.("À rappeler","Rappel demandé","Intéressé","Devis envoyé","Réservation","Injoignable","Messagerie")),or(qualif->>non_solvable.is.null,qualif->>non_solvable.neq.true))`);
    url.searchParams.set("limit","25");
    console.log("[AUTO-FOLLOWUP] loading due leads",{now});
    const rr=await fetch(url,{headers:dbHeaders(key),cache:"no-store"});
    const raw=await rr.text();
    let rows:any; try{rows=raw?JSON.parse(raw):[];}catch{rows=raw;}
    if(!rr.ok){console.error("[AUTO-FOLLOWUP] Supabase SELECT failed",{status:rr.status,statusText:rr.statusText,response:rows});return NextResponse.json({ok:false,error:rows},{status:500});}
    if(!Array.isArray(rows)){console.error("[AUTO-FOLLOWUP] unexpected Supabase response",{rows});return NextResponse.json({ok:false,error:"Unexpected Supabase response"},{status:500});}
    console.log("[AUTO-FOLLOWUP] due leads loaded",{count:rows.length,whatsappConfigured:whatsappConfigured(),emailConfigured:Boolean(process.env.RESEND_API_KEY&&process.env.CRM_FROM_EMAIL)||brevoReady(),templateConfigured:Boolean(process.env.WHATSAPP_TEMPLATE_NAME)});

    brevoSentThisRun=0;
    const results:any[]=[];
    for(const lead of rows as Lead[]){
      if(["Client","Perdu"].includes(String(lead.statut||""))) continue;
      if(lead.opted_out_at){results.push({id:lead.id,skipped:true,reason:"prospect opted out"});continue;}
      // WhatsApp direct coupé (numéro non enregistré côté Meta, erreur 133010) : les relances WhatsApp passent par Hana (lib/hana-relance.ts).
      if(lead.telephone&&lead.whatsapp_opt_in&&whatsappConfigured()&&process.env.AUTO_FOLLOWUP_WHATSAPP==="on"){
        const step=Number(lead.followup_step||0)+1;
        if(step>2){results.push({id:lead.id,skipped:true,reason:"WhatsApp sequence complete"});continue;}
        const withinWindow=Boolean(lead.last_inbound_at&&Date.now()-new Date(lead.last_inbound_at).getTime()<24*60*60*1000);
        const template=withinWindow?undefined:process.env.WHATSAPP_TEMPLATE_NAME;
        // Sans modèle WhatsApp approuvé ou en cas d'échec d'envoi, on ne s'arrête plus :
        // le prospect passe à la relance par email juste en dessous.
        if(!withinWindow&&!template){console.warn("[AUTO-FOLLOWUP] WhatsApp skipped: template missing, email fallback",{id:lead.id,step});results.push({id:lead.id,skipped:true,channel:"whatsapp",reason:"approved WhatsApp template missing, email fallback"});}
        else try{
          const prompt="Une seule relance douce, courte et naturelle, 48 heures après le premier message. Demande si le prospect souhaite recevoir le catalogue et la vidéo NeoDrive. Indique que nous ne relancerons pas sans réponse.";
          const message=step===1?firstMessage(lead):lead.ai_enabled?await generateCommercialReply(lead,prompt):firstMessage(lead);
          const providerId=await sendWhatsApp(lead.telephone,message,template);
          const db=crmDatabase(); const insert=await db.from("crm_messages").insert({lead_id:lead.id,direction:"outbound",channel:"whatsapp",body:message,provider_message_id:providerId,status:"sent",ai_generated:Boolean(lead.ai_enabled)});
          if(insert.error) console.error("[AUTO-FOLLOWUP] crm_messages insert failed",{id:lead.id,error:insert.error});
          const next=step===1?addDays(2):null;
          await patchLead(key,lead.id,{followup_step:step,statut:lead.statut==="Nouveau"?"Contacté":lead.statut,phase:"Attente réponse",last_contact_at:new Date().toISOString(),derniere_relance:new Date().toISOString(),next_followup_at:next});
          console.log("[AUTO-FOLLOWUP] WhatsApp sent",{id:lead.id,step,providerId});
          results.push({id:lead.id,step,channel:"whatsapp",sent:true,next});continue;
        }catch(error){const message=error instanceof Error?error.message:"WhatsApp send failed";console.error("[AUTO-FOLLOWUP] WhatsApp failed, email fallback",{id:lead.id,step,error:message});results.push({id:lead.id,step,channel:"whatsapp",error:message,fallback:"email"});}
      }
      // Sans email (et WhatsApp en échec), on repousse de 3 jours : sinon les mêmes 25 prospects
      // bloquent la file à chaque passage horaire et les autres ne sont jamais relancés.
      if(!lead.email){try{await patchLead(key,lead.id,{next_followup_at:addDays(3)});}catch{} results.push({id:lead.id,skipped:true,reason:"no email, postponed 3 days"});continue;}
      const previous=lastStep(lead); if(previous>=4){results.push({id:lead.id,skipped:true,reason:"sequence complete"});continue;}
      const step=previous+1; const msg=content(step,lead);
      try{
        const sent=await sendEmail(lead.email,msg.subject,msg.html);
        if(!sent.sent){if(sent.reason==="Email provider not configured"){try{await patchLead(key,lead.id,{next_followup_at:addDays(3)});}catch{}} results.push({id:lead.id,step,skipped:true,reason:sent.reason});continue;}
        const history=[...historyOf(lead.history),{type:"auto_followup",step,channel:"email",sent_at:new Date().toISOString(),provider_id:sent.id}].slice(-50);
        await patchLead(key,lead.id,{history,statut:lead.statut==="Nouveau"?"Contacté":lead.statut,phase:msg.phase,last_contact_at:new Date().toISOString(),derniere_relance:new Date().toISOString(),next_followup_at:msg.next,documentation_sent_at:step>=2?(lead.documentation_sent_at||new Date().toISOString()):lead.documentation_sent_at});
        console.log("[AUTO-FOLLOWUP] email sent",{id:lead.id,step});
        results.push({id:lead.id,step,sent:true,next:msg.next});
      }catch(e){const message=e instanceof Error?e.message:"unknown";console.error("[AUTO-FOLLOWUP] email failed",{id:lead.id,step,error:message});results.push({id:lead.id,step,error:message});}
    }
    console.log("[AUTO-FOLLOWUP] cron completed",{processed:results.length});
    return NextResponse.json({ok:true,processed:results.length,results,emailConfigured:Boolean(process.env.RESEND_API_KEY&&process.env.CRM_FROM_EMAIL),whatsappConfigured:whatsappConfigured()});
  } catch(error) {
    console.error("[AUTO-FOLLOWUP] UNHANDLED ERROR",error);
    return NextResponse.json({ok:false,error:error instanceof Error?error.message:"Unknown auto-followup error"},{status:500});
  }
}
