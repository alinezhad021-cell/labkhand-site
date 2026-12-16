// Static pages are generated from data/products.json. Run: npm run build
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFile(join(root, path), 'utf8');
s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")
function money(n){return Number(n).toLocaleString("en-US").replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)])+" تومان";}
function renderMenuProduct(p) {
  const title=`<span class="name${p.menuHighlight?" autumn":""}">${esc(p.name)}</span>`;
  const href=`<a class="view-btn" href="items/${p.slug}.html">مشاهده مواد اولیه و تصویر</a>`;
  if(p.variants.length>1){
    const rows=p.variants.map(v=>`<div class="vrow"><span class="vlabel">${esc(v.label)}</span><span class="dots"></span><span class="price" data-taki="${money(v.retail)}">${money(v.wholesale)}</span></div>`).join("");
    return `<div class="item multi"><div class="info">${title}${href}</div>${rows}</div>`;
  }
  const detail=p.menuDetail?`<span class="detail"${p.menuRetailDetail?` data-taki="${esc(p.menuRetailDetail)}"`:""}>${esc(p.menuDetail)}</span>`:"";
  const v=p.variants[0];
  return `<div class="item"><div class="info">${title}${detail}${href}</div><span class="dots"></span><span class="price" data-taki="${money(v.retail)}">${money(v.wholesale)}</span></div>`;
}
function renderCatalog(d) {
  return d.categories.filter(c=>c.active!==false).map(c=>{
    const ps=d.products.filter(p=>p.category===c.slug&&p.available!==false);
    return `  <!-- ${esc(c.name)} -->\n  <section>\n    <h2>${esc(c.name)}</h2>\n${c.note?`    <p class="section-note">${esc(c.note)}</p>\n`:""}${ps.map(p=>"    "+renderMenuProduct(p)).join("\n")}\n  </section>`;
  }).join("\n\n");
}
function renderIndex(t,d){return t.replace("{{CATALOG}}",renderCatalog(d));}
function renderItem(t,p){
  const pricing=p.legacyPagePricing?p.legacyPagePricing:p.variants[0];
  const label=(key,v)=>`${esc(v.label)}: ${money(v[key])}`;
  const wholesale=p.variants.length>1?p.variants.map(v=>label("wholesale",v)).join(" · "):money(pricing.wholesale);
  const retail=p.variants.length>1?p.variants.map(v=>label("retail",v)).join(" · "):money(pricing.retail);
  const retailHeading=`قیمت تکی${p.retailUnit?` (${esc(p.retailUnit)})`:""}:`;
  const head=`  <div class="item-head">\n    <h1>${esc(p.name)}</h1>\n${p.pageDetail?`    <p class="item-detail">${esc(p.pageDetail)}</p>\n`:""}    <p class="item-price">قیمت عمده: ${wholesale}</p>\n    <p class="item-price">${retailHeading} ${retail}</p>\n  </div>`;
  const photo=p.image?`<img class="product-photo" src="../${esc(p.image)}" alt="${esc(p.imageAlt||p.name)}" loading="lazy">`:`<div class="photo-ph">عکس محصول به‌زودی اضافه می‌شود</div>`;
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
    if(p.legacyPagePricing&&p.variants.length!==1)throw Error("Legacy price exception only supports single variant: "+p.slug);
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
for(const p of data.products.filter(p=>p.legacyPagePricing))console.warn('Price conflict retained for manual review:',p.slug);
if(errors){process.exitCode=1;}else console.log(check?'Generated pages match the catalog.':`Generated ${expected.length} HTML pages.`);
