// Static pages are generated from data/products.json. Run: npm run generate
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFile(join(root, path), 'utf8');
const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function money(n){return Number(n).toLocaleString("en-US").replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)])+" تومان";}
const persianNum = n=>Number(n).toLocaleString("en-US").replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
function priceCells(v,p){
  const ring=p.retailUnit==="هر اسلایس";
  const labels=[{kind:"wholesale",name:"عمده",unit:ring?"کیک کامل":""},{kind:"retail",name:"تکی",unit:ring?"هر اسلایس":""}];
  return `<div class="price-pair" aria-label="قیمت عمده و تکی">${labels.map(l=>`<div class="price-cell price-${l.kind}"><span class="price-type">${l.name}${l.unit?` <small>(${l.unit})</small>`:""}</span><span class="price-amount"><bdi>${persianNum(v[l.kind])}</bdi><small> تومان</small></span></div>`).join("")}</div>`;
}
function renderMenuProduct(p){
  const title=`<h3 class="name${p.menuHighlight?" autumn":""}">${esc(p.name)}</h3>`;
  const href=`<a class="view-btn" href="items/${p.slug}.html">مشاهده مواد اولیه و تصویر</a>`;
  if(p.variants.length>1){
    const rows=p.variants.map(v=>`<div class="vrow"><span class="vlabel">${esc(v.label)}</span>${priceCells(v,p)}</div>`).join("");
    return `<article class="item multi"><div class="info">${title}${href}</div><div class="variant-list">${rows}</div></article>`;
  }
  const detail=p.menuDetail?`<span class="detail">${esc(p.menuDetail)}</span>`:"";
  return `<article class="item"><div class="info">${title}${detail}${href}</div>${priceCells(p.variants[0],p)}</article>`;
}
function renderCatalog(d){
  return d.categories.filter(c=>c.active!==false).map(c=>{
    const ps=d.products.filter(p=>p.category===c.slug&&p.available!==false);
    return `  <!-- ${esc(c.name)} -->\n  <section class="catalog-section">\n    <h2>${esc(c.name)}</h2>\n${c.note?`    <p class="section-note">${esc(c.note)}</p>\n`:""}    <div class="product-grid">\n${ps.map(p=>"      "+renderMenuProduct(p)).join("\n")}\n    </div>\n  </section>`;
  }).join("\n\n");
}
function renderIndex(t,d){return t.replace("{{CATALOG}}",renderCatalog(d));}
function renderItem(t,p){
  const head=`  <div class="item-head">\n    <h1>${esc(p.name)}</h1>\n${p.pageDetail?`    <p class="item-detail">${esc(p.pageDetail)}</p>\n`:""}    <div class="product-price-list">${p.variants.map(v=>`<div class="product-price-row">${v.label?`<p class="product-variant-label">${esc(v.label)}</p>`:""}${priceCells(v,p)}</div>`).join("")}</div>\n  </div>`;
  const photo=p.image?`<img class="product-photo photo-img" src="../${esc(p.image)}" alt="${esc(p.imageAlt||p.name)}" loading="lazy">`:`<div class="photo-ph">عکس محصول به‌زودی اضافه می‌شود</div>`;
  const content=p.ingredients?.length?`<p>${p.ingredients.map(x=>esc(x)).join("، ")}</p>${p.description?`\n    <p>${esc(p.description)}</p>`:""}`:`<p>${p.description?esc(p.description):"توضیحات و مواد تشکیل‌دهندهٔ این محصول به‌زودی اضافه می‌شود."}</p>`;
  return t.replace("{{TITLE}}",esc(p.seoTitle||`${p.name} | لبخند`))
          .replace("{{META_DESCRIPTION}}",esc(p.seoDescription||`${p.name} — منوی محصولات لبخند (Labkhand Handbake)`))
          .replace("{{HEAD}}",head).replace("{{PHOTO}}",photo).replace("{{DESCRIPTION}}",content);
}
function validateCatalog(d){
  if(!Array.isArray(d.categories)||!Array.isArray(d.products))throw Error("Catalog needs categories and products.");
  const ids=new Set(),slugs=new Set();
  for(const c of d.categories){if(!/^[a-z0-9-]+$/.test(c.slug)||ids.has(c.slug))throw Error("Invalid or duplicated category "+c.slug);ids.add(c.slug);}
  for(const p of d.products){
    if(!/^[a-z0-9-]+$/.test(p.slug)||slugs.has(p.slug))throw Error("Invalid or duplicated product slug "+p.slug);
    slugs.add(p.slug);
    if(!ids.has(p.category)||!p.name||!Array.isArray(p.variants)||!p.variants.length)throw Error("Invalid product "+p.slug);
    for(const v of p.variants){if(!Number.isSafeInteger(v.wholesale)||v.wholesale<=0||!Number.isSafeInteger(v.retail)||v.retail<=0)throw Error("Invalid price in "+p.slug);}
    if(p.variants.length>1&&p.variants.some(v=>!v.label))throw Error("Multi-variant product requires variant labels: "+p.slug);
    if(p.image&&!/^img\/[a-zA-Z0-9/_-]+\.(?:jpe?g|png|webp|avif)$/.test(p.image))throw Error("Invalid image path for "+p.slug);
  }
}
const data=JSON.parse(await read('data/products.json'));
validateCatalog(data);
const indexTemplate=await read('templates/index.html');
const itemTemplate=await read('templates/item.html');
const expected=[['index.html',renderIndex(indexTemplate,data)],...data.products.map(p=>[`items/${p.slug}.html`,renderItem(itemTemplate,p)])];
const check=process.argv.includes('--check');
let errors=0;
for(const [path,html] of expected){
  const target=join(root,path);
  if(check){
    const current=await readFile(target,'utf8').catch(()=>null);
    if(current!==html){console.error('Out of date:',path);errors++;}
  }else{
    await mkdir(dirname(target),{recursive:true});
    await writeFile(target,html,'utf8');
  }
}
const listed=(await readdir(join(root,'items'))).filter(x=>x.endsWith('.html'));
const expectedSlugs=new Set(data.products.map(p=>p.slug+'.html'));
for(const file of listed){if(!expectedSlugs.has(file)){console.error('Unexpected old product page:',file);errors++;}}
if(errors){process.exitCode=1;}else console.log(check?'Generated pages match the catalog.':`Generated ${expected.length} HTML pages.`);
