import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { graph, articleLd, breadcrumbLd, videoLd, ldJson, OG_IMAGE } from "../../../lib/seo-meta";
import { articleCanonical, isConsolidatedArticle } from "../../../lib/seo-canonicals";
import { topicSimilarity, pillarFor } from "../../../lib/seo-topic-plan";

const SITE = "https://www.easydrive-auto.fr";
const U = "https://tzlsdjzcxdjaatcpwqwn.supabase.co";
const K = process.env.SUPABASE_SERVICE_ROLE_KEY;

type Article = { slug:string; title:string; content:string; excerpt?:string; meta_description?:string; description?:string; published_at?:string; updated_at?:string; target_keyword?:string };
type Media = { id:string; public_url:string; media_type:string; title?:string; context?:string; ai_summary?:string; ai_tags?:string[] };
async function supabaseGet(path:string) {
  if (!K) return [];
  const r = await fetch(`${U}/rest/v1/${path}`, { headers:{ apikey:K, Authorization:`Bearer ${K}` }, next:{revalidate:3600} });
  if (!r.ok) return [];
  return r.json();
}
async function article(slug:string):Promise<Article|null> {
  const a = await supabaseGet(`seo_articles?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=*`);
  return a?.[0] || null;
}
function stableIndex(slug:string, length:number) {
  let hash=0; for(const ch of slug) hash=(Math.imul(hash,31)+ch.charCodeAt(0))|0;
  return length ? (hash>>>0)%length : 0;
}
async function gallery(slug:string, html:string):Promise<Media[]> {
  const assets:Media[]=await supabaseGet("social_media_assets?status=eq.ready&media_type=eq.image&select=id,public_url,media_type,title,context,ai_summary,ai_tags&order=created_at.desc&limit=300");
  const terms=slug.toLowerCase().split("-").filter(t=>t.length>4 && !["voiture","permis","neodrive","electrique"].includes(t) && !/^20[0-9]{2}$/.test(t));
  const filtered=assets.filter(a=>a.public_url?.startsWith(U+"/storage/v1/object/public/") && !html.includes(a.public_url))
  .filter(a=>{const words=[a.context,a.ai_summary,...(a.ai_tags||[])].filter(Boolean).join(" ").toLowerCase();return words.length>15 && terms.some(t=>words.includes(t));});
  if(filtered.length<2) return filtered;
  const start=stableIndex(slug,filtered.length);
  return [filtered[start],filtered[(start+1+Math.floor(filtered.length/2))%filtered.length]].filter((x,i,arr)=>arr.findIndex(y=>y.id===x.id)===i);
}
/** Articles proches par sujet (hors doublons consolidés), puis les plus récents pour compléter. */
async function relatedArticles(slug:string):Promise<Article[]> {
  const rows:Article[]=await supabaseGet("seo_articles?status=eq.published&select=slug,title,target_keyword&order=published_at.desc&limit=300");
  const current=rows.find(r=>r.slug===slug);
  const subject=`${current?.title||""} ${current?.target_keyword||""}`;
  return rows.filter(r=>r.slug!==slug && !isConsolidatedArticle(r.slug))
    .map((r,i)=>({row:r, score:topicSimilarity(subject, `${r.title} ${r.target_keyword||""}`) - i/10000}))
    .sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.row);
}
const textLength=(html:string)=>html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().length;
const firstImage=(html:string)=>html.match(/<img[^>]+src="(https:\/\/[^"]+)"/)?.[1]||null;
/** Vidéos intégrées par le générateur (<video><source src>) : déclarées en VideoObject. */
const embeddedVideos=(html:string)=>[...html.matchAll(/<source src="([^"]+\.mp4)"/g)].map(m=>m[1].replace(/&amp;/g,"&"));
/** Sous ce volume de texte, l'article est jugé trop mince pour l'index. */
const THIN_TEXT=3000;
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
  const {slug}=await params;const a=await article(slug);
  if(!a) return {};
  const description=a.meta_description||a.excerpt||a.description||undefined;
  const url=`${SITE}${articleCanonical(slug)||`/blog/${slug}`}`;
  const image=firstImage(a.content||"")||OG_IMAGE;
  const thin=textLength(a.content||"")<THIN_TEXT;
  return {
    title:`${a.title} | NeoDrive`, description,
    alternates:{canonical:url},
    ...(thin?{robots:{index:false,follow:true}}:{}),
    openGraph:{title:a.title,description,url,type:"article",siteName:"NeoDrive",locale:"fr_FR",images:[{url:image}],publishedTime:a.published_at,modifiedTime:a.updated_at||a.published_at},
    twitter:{card:"summary_large_image",title:a.title,description,images:[image]},
  };
}
export default async function Page({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;const a=await article(slug);if(!a)notFound();
  const [photos, related]=await Promise.all([gallery(slug,a.content||""),relatedArticles(slug)]);
  const path=`/blog/${slug}`;
  const description=a.meta_description||a.excerpt||a.description||null;
  const ld=graph(
    articleLd({path,title:a.title,description,published:a.published_at,modified:a.updated_at||a.published_at,image:firstImage(a.content||"")}),
    breadcrumbLd([["Accueil","/"],["Guides","/blog"],[a.title,path]]),
    ...embeddedVideos(a.content||"").map(src=>videoLd({name:`Vidéo réelle NeoDrive : ${a.title}`.slice(0,100),description:description||a.title,contentUrl:src,uploadDate:a.published_at,pageUrl:`${SITE}${path}`})),
  );
  const pillar=pillarFor(`${a.title} ${a.target_keyword||""}`);
  return <main style={{maxWidth:900,margin:"50px auto",padding:"0 22px",fontFamily:"Arial",lineHeight:1.7}}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:ldJson(ld)}}/>
    <a href="/blog">← Tous les guides NeoDrive</a>
    <article><h1>{a.title}</h1><p style={{color:"#555"}}>{a.excerpt||a.meta_description||a.description||""}</p><div dangerouslySetInnerHTML={{__html:a.content}} /></article>
    {photos.length>0 && <section style={{marginTop:32}}><h2>Découvrez les véhicules NeoDrive en images</h2><p>Photos issues de la médiathèque NeoDrive. Les couleurs et équipements peuvent varier selon la version.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16}}>
        {photos.map((photo,i)=><figure key={photo.id} style={{margin:0}}><img src={photo.public_url} alt={`Photo NeoDrive — voiture sans permis électrique, vue ${i+1}`} loading="lazy" style={{width:"100%",height:230,objectFit:"contain",borderRadius:12,background:"#f5f5f5"}}/></figure>)}
      </div></section>}
    {related.length>0 && <section style={{marginTop:36}}><h2>À lire aussi</h2><ul>{related.map(r=><li key={r.slug}><a href={`/blog/${r.slug}`}>{r.title}</a></li>)}</ul></section>}
    <section style={{marginTop:32,padding:22,borderRadius:16,background:"#f5f5f5"}}><h2>Découvrez NeoDrive</h2><p>Voiture sans permis électrique neuve deux places, dès 3 990 € TTC, livrée partout en France métropolitaine. Réservation sans acompte, paiement à la livraison.</p>
      <ul style={{columns:"2 220px",paddingLeft:18}}>
        <li><a href="/produit">Voir la NeoDrive Confort en stock</a></li>
        <li><a href="/catalogue">Catalogue des versions et prix</a></li>
        <li><a href="/comparatif">Comparatifs avec les autres marques</a></li>
        <li><a href="/livraison">Livraison à domicile : tarifs et délais</a></li>
        <li><a href="/prix-voiture-sans-permis">Prix d&apos;une voiture sans permis en 2026</a></li>
        <li><a href="/voiture-sans-permis">Prix livré dans votre ville</a></li>
        <li><a href={pillar.pillar}>{pillar.pillarLabel.charAt(0).toUpperCase()+pillar.pillarLabel.slice(1)}</a></li>
        <li><a href="/reservation-devis">Réserver sans acompte</a></li>
      </ul>
      <p style={{marginBottom:0}}><a href="https://wa.me/33676192234">Demander photos et vidéos sur WhatsApp</a></p></section>
  </main>;
}
