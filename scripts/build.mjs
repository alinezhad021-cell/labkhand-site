// Generated site pages are the source-of-truth outputs of data/products.json.
import { readFile,writeFile,mkdir,readdir,unlink,access } from "node:fs/promises";
import { dirname,join,resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>readFile(join(root,p),"utf8");

function esc(s){return String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");}

function persianNum(v){return Number(v).toLocaleString("en-US").replace(/[0-9]/g,x=>"۰۱۲۳۴۵۶۷۸۹"[Number(x)]);}

function productUrl(p){return "/"+p.category+"/"+p.slug;}

function pricePair(v){return `<div class="price-pair" aria-label="قیمت عمده و تکی"><div class="price-cell price-wholesale"><span class="price-type">عمده</span><span class="price-amount"><bdi>${persianNum(v.wholesale)}</bdi><small>تومان</small></span></div><div class="price-cell price-retail"><span class="price-type">تکی</span><span class="price-amount"><bdi>${persianNum(v.retail)}</bdi><small>تومان</small></span></div></div>`;}

function productCard(p){
  const image=p.image?`<img src="/${esc(p.image)}" alt="${esc(p.imageAlt||p.name)}" loading="lazy" decoding="async">`:`<span class="product-card__missing">تصویر محصول به‌زودی اضافه می‌شود</span>`;
  const prices=p.variants.length>1?`<div class="variant-stack">${p.variants.map(v=>`<div class="variant-row"><span class="variant-label">${esc(v.label)}</span>${pricePair(v)}</div>`).join("")}</div>`:pricePair(p.variants[0]);
  return `<a class="product-card" href="${productUrl(p)}" aria-label="${esc(p.name)}؛ نحوه سفارش و مواد اولیه"><div class="product-card__photo">${image}<h3 class="product-card__name">${esc(p.name)}</h3><span class="product-card__badge">${esc(p.badge||"عددی")}</span></div><div class="product-card__meta">${prices}<span class="product-card__cta">نحوه سفارش و مواد اولیه <span aria-hidden="true">←</span></span></div></a>`;
}

function categoryNav(d){return `<nav class="category-nav" aria-label="دسته‌بندی محصولات">${d.categories.filter(c=>c.active!==false).map(c=>`<a href="/${c.slug}">${esc(c.name)}</a>`).join("")}</nav>`;}

function renderIndex(t,d){
  const sections=d.categories.filter(c=>c.active!==false).map(c=>{const ps=d.products.filter(p=>p.category===c.slug&&p.available!==false);return `<section class="catalog-section" id="${c.slug}"><div class="section-heading"><h2>${esc(c.name)}</h2><a href="/${c.slug}" class="all-products-link">مشاهده همه محصولات</a></div>${c.note?`<p class="section-note">${esc(c.note)}</p>`:""}<div class="product-grid">${ps.map(productCard).join("")}</div></section>`;}).join("\n");
  return t.replaceAll("{{CATEGORY_NAV}}",categoryNav(d).replaceAll('href="/','href="#')).replaceAll("{{CATALOG}}",sections);
}

function renderCategory(t,c,d){
 const ps=d.products.filter(p=>p.category===c.slug&&p.available!==false);
 return t.replaceAll("{{TITLE}}",esc(`${c.name} | محصولات لبخند`)).replaceAll("{{META_DESCRIPTION}}",esc(c.description))
 .replaceAll("{{CANONICAL}}",`https://www.labkhandhandbake.ir/${c.slug}`)
 .replaceAll("{{CATEGORY_NAV}}",categoryNav(d)).replaceAll("{{CATEGORY_TITLE}}",esc(c.name))
 .replaceAll("{{CATEGORY_DESCRIPTION}}",esc(c.description))
 .replaceAll("{{CATEGORY_NOTE}}",c.note?`<p class="section-note">${esc(c.note)}</p>`:"")
 .replaceAll("{{CATEGORY_PRODUCTS}}",ps.map(productCard).join("\n"));
}

function renderItem(t,p,d){
  const category=d.categories.find(c=>c.slug===p.category);
  const title=p.seoTitle||`${p.name} | لبخند`;
  const meta=p.seoDescription||`${p.name}؛ قیمت عمده و تکی، نحوه سفارش و اطلاعات محصول در لبخند.`;
  const photo=p.image?`<img class="product-photo photo-img" src="/${esc(p.image)}" alt="${esc(p.imageAlt||p.name)}">`:`<div class="photo-ph">تصویر محصول به‌زودی اضافه می‌شود</div>`;
  const prices=p.variants.map(v=>`<div class="product-price-row">${v.label?`<p class="product-variant-label">${esc(v.label)}</p>`:""}${pricePair(v)}</div>`).join("");
  const ingredients=p.ingredients?.length?`<p>${p.ingredients.map(esc).join("، ")}</p>`:`<p>فهرست مواد اولیه این محصول هنوز ثبت نشده است. برای اطلاع از مواد اولیه، هنگام ثبت سفارش سؤال کنید.</p>`;
  const description=p.description?`<p>${esc(p.description)}</p>`:"";
  const crumbs=`<nav class="breadcrumbs" aria-label="مسیر صفحه"><a href="/">خانه</a><span> / </span><a href="/${category.slug}">${esc(category.name)}</a><span> / </span><span>${esc(p.name)}</span></nav>`;
  return t.replaceAll("{{TITLE}}",esc(title)).replaceAll("{{META_DESCRIPTION}}",esc(meta))
  .replaceAll("{{CANONICAL}}",`https://www.labkhandhandbake.ir${productUrl(p)}`)
  .replaceAll("{{CATEGORY_NAV}}",categoryNav(d)).replaceAll("{{BREADCRUMBS}}",crumbs)
  .replaceAll("{{PRODUCT_NAME}}",esc(p.name)).replaceAll("{{PRODUCT_BADGE}}",esc(p.badge))
  .replaceAll("{{PRODUCT_PHOTO}}",photo).replaceAll("{{PRODUCT_PRICES}}",prices)
  .replaceAll("{{INGREDIENTS}}",ingredients).replaceAll("{{DESCRIPTION}}",description);
}

function validateCatalog(d){
  if(!Array.isArray(d.categories)||!Array.isArray(d.products))throw Error("Missing catalog.");
  const categories=new Set(),routes=new Set(),legacy=new Set();
  for(const c of d.categories){if(!/^[a-z0-9-]+$/.test(c.slug)||categories.has(c.slug))throw Error("Duplicate category "+c.slug);categories.add(c.slug);}
  for(const p of d.products){
    const url=productUrl(p);
    if(!/^[a-z0-9-]+$/.test(p.slug)||routes.has(url)||!categories.has(p.category))throw Error("Bad route "+url);
    if(!p.legacySlug||legacy.has(p.legacySlug))throw Error("Bad legacy URL "+p.slug);
    routes.add(url);legacy.add(p.legacySlug);
    if(!p.name||!p.variants?.length)throw Error("Missing product fields "+url);
    for(const v of p.variants){if(!Number.isSafeInteger(v.wholesale)||v.wholesale<=0||!Number.isSafeInteger(v.retail)||v.retail<=0)throw Error("Invalid price "+url);}
    if(p.variants.length>1&&p.variants.some(v=>!v.label))throw Error("Missing variant labels "+url);
    if(p.image&&!/^img\/[a-zA-Z0-9/_-]+\.(?:jpe?g|png|webp|avif)$/.test(p.image))throw Error("Bad image "+url);
    if(p.ringSliceCount)for(const v of p.variants)if(v.ringWholesale!==v.wholesale*p.ringSliceCount)throw Error("Bad ring calculation "+url);
  }
}

function makePages(d,indexT,categoryT,itemT){
  validateCatalog(d);
  const pages=new Map([["index.html",renderIndex(indexT,d)]]);
  for(const c of d.categories)if(c.active!==false)pages.set(`${c.slug}.html`,renderCategory(categoryT,c,d));
  for(const p of d.products)pages.set(`${p.category}/${p.slug}.html`,renderItem(itemT,p,d));
  const links=["https://www.labkhandhandbake.ir/","https://www.labkhandhandbake.ir/how-to-order","https://www.labkhandhandbake.ir/about-us","https://www.labkhandhandbake.ir/contact-us",...d.categories.filter(c=>c.active!==false).map(c=>`https://www.labkhandhandbake.ir/${c.slug}`),...d.products.map(p=>`https://www.labkhandhandbake.ir${productUrl(p)}`)];
  pages.set("sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${links.map(s=>`<url><loc>${esc(s)}</loc></url>`).join("")}</urlset>\n`);
  pages.set("robots.txt","User-agent: *\nAllow: /\nSitemap: https://www.labkhandhandbake.ir/sitemap.xml\n");
  return pages;
}

const d=JSON.parse(await read("data/products.json"));
const pages=makePages(d,(await read("templates/index.html")).trimEnd(),(await read("templates/category.html")).trimEnd(),(await read("templates/item.html")).trimEnd());
const check=process.argv.includes("--check");
let issues=0;
for(const p of d.products)if(p.image)await access(join(root,p.image)).catch(()=>{console.error("Missing image:",p.image);issues++;});
for(const [path,html] of pages){
  const target=join(root,path);
  if(check){if((await readFile(target,"utf8").catch(()=>null))!==html){console.error("Out of date:",path);issues++;}}
  else{await mkdir(dirname(target),{recursive:true});await writeFile(target,html,"utf8");}
}
const oldFiles=await readdir(join(root,"items")).catch(()=>[]);
for(const f of oldFiles.filter(f=>f.endsWith(".html"))){
  if(check){console.error("Legacy page must redirect, not remain as HTML:",f);issues++;}
  else await unlink(join(root,"items",f));
}
if(issues)process.exitCode=1;else console.log(check?"Catalog pages up to date.":`Generated ${pages.size} files.`);
