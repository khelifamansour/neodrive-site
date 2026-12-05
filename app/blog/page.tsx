import type { Metadata } from "next";
import styles from "./blog.module.css";
import { pageMeta, graph, breadcrumbLd, ldJson, SITE } from "../../lib/seo-meta";
import { STATIC_GUIDES } from "../../lib/seo-blog-static";
import { isConsolidatedArticle } from "../../lib/seo-canonicals";

export const metadata:Metadata=pageMeta("/blog","Guides voiture sans permis : prix, permis AM, assurance | NeoDrive","Guides pratiques sur la voiture sans permis électrique : prix livré, permis AM dès 14 ans, assurance, carte grise, recharge, neuf ou occasion, livraison et SAV.");
const FEATURED=STATIC_GUIDES.map(g=>({href:g.path,tag:g.tag,title:g.title,text:g.text}));
/** Pages de référence : le blog renvoie vers elles en premier (maillage interne vers les pages qui convertissent). */
const ESSENTIALS:[string,string][]=[["Prix d'une voiture sans permis en 2026","/prix-voiture-sans-permis"],["Voiture sans permis électrique","/voiture-sans-permis-electrique"],["Quelle voiture sans permis choisir ?","/quelle-voiture-sans-permis-choisir"],["Neuve ou d'occasion ?","/voiture-sans-permis-occasion"],["Comparatifs NeoDrive face aux autres marques","/comparatif"],["Citroën Ami ou NeoDrive","/citroen-ami-ou-neodrive"],["Aides 2026","/aides-voiture-sans-permis-electrique-2026"],["Livraison partout en France","/livraison"]];
const U="https://tzlsdjzcxdjaatcpwqwn.supabase.co";const K=process.env.SUPABASE_SERVICE_ROLE_KEY!;
async function articles(){
  try{
    if(!K)return [];
    const r=await fetch(`${U}/rest/v1/seo_articles?status=eq.published&select=slug,title,meta_description,excerpt,published_at,target_keyword&order=published_at.desc&limit=500`,{headers:{apikey:K,Authorization:`Bearer ${K}`},next:{revalidate:1800}});
    return r.ok?await r.json():[];
  }catch(error){
    console.error("Blog articles unavailable during render",error);
    return [];
  }
}
export default async function Blog(){const rows=(await articles()).filter((a:any)=>!isConsolidatedArticle(a.slug));
const ld=graph({"@type":"CollectionPage","@id":`${SITE}/blog#page`,name:"Guides voiture sans permis NeoDrive",url:`${SITE}/blog`,inLanguage:"fr-FR",publisher:{"@id":`${SITE}/#organization`},mainEntity:{"@type":"ItemList",itemListElement:[...FEATURED.map(a=>a.href),...rows.map((a:any)=>`/blog/${a.slug}`)].slice(0,100).map((u,i)=>({"@type":"ListItem",position:i+1,url:`${SITE}${u}`}))}},breadcrumbLd([["Accueil","/"],["Guides","/blog"]]));
return <main className={styles.blog}><script type="application/ld+json" dangerouslySetInnerHTML={{__html:ldJson(ld)}}/><section className={styles.hero}><span>GUIDES NEODRIVE</span><h1>Mieux comprendre la voiture sans permis.</h1><p>Prix, recharge, achat neuf ou occasion, livraison, entretien et mobilité : des réponses concrètes avant de choisir votre véhicule.</p><div className={styles.actions}><a href="/produit">Voir la NeoDrive</a><a className={styles.ghost} href="/contact">Poser une question</a></div></section><nav aria-label="Pages essentielles" style={{maxWidth:1100,margin:"0 auto 24px",padding:"0 20px",display:"flex",flexWrap:"wrap",gap:10}}>{ESSENTIALS.map(([label,href])=><a key={href} href={href} style={{padding:"8px 12px",border:"1px solid #ddd",borderRadius:999,textDecoration:"none",color:"#111",fontWeight:700}}>{label}</a>)}</nav><section className={styles.grid}>{FEATURED.map(a=><article key={a.href}><small>{a.tag}</small><h2><a href={a.href}>{a.title}</a></h2><p>{a.text}</p><a className={styles.read} href={a.href}>Lire le guide →</a></article>)}{rows.map((a:any)=><article key={a.slug}><small>{a.target_keyword||"Guide voiture sans permis"}</small><h2><a href={`/blog/${a.slug}`}>{a.title}</a></h2><p>{a.excerpt||a.meta_description||""}</p><a className={styles.read} href={`/blog/${a.slug}`}>Lire le guide →</a></article>)}</section><section className={styles.cta}><h2>Vous comparez encore les options ?</h2><p>Demandez les photos, vidéos et disponibilités NeoDrive. Gamme électrique à partir de 3 990 € TTC.</p><a href="https://wa.me/33676192234">Écrire sur WhatsApp</a></section></main>}
