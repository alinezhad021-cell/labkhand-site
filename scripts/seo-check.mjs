import {readFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFile(join(root,f),'utf8');
const site='https://labkhandhandbake.ir';
const data=JSON.parse(await read('data/products.json'));
const errors=[];
function check(value,msg){if(!value)errors.push(msg);}
function extract(html,regex,path,label){const found=[...html.matchAll(regex)];check(found.length===1,path+': expected one '+label);return found[0]?.[1];}
function schema(html,path){try{return JSON.parse(extract(html,/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,path,'JSON-LD')||'null');}catch(e){errors.push(path+': malformed JSON-LD');return null;}}
function meta(html,path){
 const title=extract(html,/<title>([^<]+)<\/title>/g,path,'title');
 const desc=extract(html,/<meta name="description" content="([^"]+)">/g,path,'description');
 const canonical=extract(html,/<link rel="canonical" href="([^"]+)">/g,path,'canonical');
 const ogUrl=extract(html,/<meta property="og:url" content="([^"]+)">/g,path,'OG URL');
 const ogTitle=extract(html,/<meta property="og:title" content="([^"]+)">/g,path,'OG title');
 const ogDesc=extract(html,/<meta property="og:description" content="([^"]+)">/g,path,'OG description');
 check(ogUrl===canonical && ogTitle===title && ogDesc===desc,path+': OG mismatch');
 check(title?.length>5 && desc?.length>=50,path+': empty/short metadata');
 check(!html.includes('{{'),path+': template syntax leaked');
 return {title,desc,canonical};
}
const home=await read('index.html');
const h=meta(home,'index.html');
check(h.canonical===site+'/','Invalid homepage canonical');
check(home.includes('<h1 class="sr-only">منوی محصولات لبخند</h1>'),'Missing homepage h1');
check(schema(home,'index.html')?.['@graph']?.some(x=>x['@type']==='Organization'),'Missing Organization schema');
const titles=new Set(),descs=new Set(),canons=new Set([site+'/']);
for(const product of data.products){
 const path='items/'+product.slug+'.html';
 const html=await read(path),x=meta(html,path);
 check(x.canonical===site+'/items/'+product.slug,path+': wrong clean canonical');
 check(!titles.has(x.title) && !descs.has(x.desc) && !canons.has(x.canonical),path+': duplicate metadata');
 titles.add(x.title);descs.add(x.desc);canons.add(x.canonical);
 const graph=schema(html,path)?.['@graph']||[];
 const obj=graph.find(x=>x['@type']==='Product'),bc=graph.find(x=>x['@type']==='BreadcrumbList');
 check(obj?.name===product.name && obj?.url===x.canonical,path+': incorrect Product data');
 check(bc?.itemListElement?.[1]?.item===x.canonical,path+': incorrect breadcrumb');
 check(!obj?.offers && !obj?.aggregateRating,path+': unverifiable offers/reviews');
 check(!obj?.image || product.image,path+': unsupported image');
}
const xml=await read('sitemap.xml');
const found=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
const expect=[site+'/',...data.products.filter(p=>p.available!==false && data.categories.some(c=>c.slug===p.category&&c.active!==false)).map(p=>site+'/items/'+p.slug)];
check(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'),'Sitemap XML declaration');
check(found.length===expect.length && found.every((x,i)=>x===expect[i]),'Sitemap must match indexable canonical URLs');
check(new Set(found).size===found.length,'Duplicate sitemap URLs');
const robots=await read('robots.txt');
check(robots.includes('Sitemap: '+site+'/sitemap.xml'),'Missing robots sitemap');
check(!/Disallow:\s*\//.test(robots),'Unexpected robots crawl block');
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
else console.log('SEO validated: '+(data.products.length+1)+' pages, canonical URLs, metadata and JSON-LD.');
