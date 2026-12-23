import { chromium } from "playwright";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root=resolve(import.meta.dirname,"..");
const d=JSON.parse(await readFile(resolve(root,"data/products.json"),"utf8"));
const paths=["index.html",...d.categories.map(c=>"categories/"+c.slug+".html"),...d.products.filter((_,i)=>i%5===0).map(p=>p.category+"/"+p.slug+".html")];
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const failures=[];
await mkdir(resolve(root,"qa-screenshots"),{recursive:true});
try{for(const width of [320,390,768,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  for(const file of paths){
    await page.goto(pathToFileURL(resolve(root,file)).href);
    const result=await page.evaluate(()=>{
      const cards=[...document.querySelectorAll(".product-card")];
      return {scroll:document.documentElement.scrollWidth,viewport:innerWidth,cards:cards.length,
       bad:cards.flatMap((c,i)=>!c.querySelector(".product-card__photo")||!c.querySelector(".product-card__cta")||!c.querySelector(".price-pair")?["incomplete card "+i]:[]),
       links:cards.map(c=>c.getAttribute("href"))};
    });
    if(result.scroll>width+2)failures.push(file+" @ "+width+" horizontal overflow "+result.scroll);
    failures.push(...result.bad.map(x=>file+" @ "+width+" "+x));
    if(file==="index.html"&&result.cards!==d.categories.reduce((n,c)=>n+Math.min(4,d.products.filter(p=>p.category===c.slug&&p.available!==false).length),0))failures.push("Home card count mismatch");
    if(file.startsWith("categories/")){const slug=file.split("/")[1].replace(".html","");if(result.cards!==d.products.filter(p=>p.category===slug&&p.available!==false).length)failures.push("Category count mismatch "+slug);}
    if(width===390&&result.cards)await page.screenshot({path:resolve(root,"qa-screenshots",file.replaceAll("/","-")+"-390.png"),fullPage:true});
  }
  await page.close();
}}finally{await browser.close();}
if(failures.length){console.error(failures.join("\n"));process.exitCode=1;}else console.log("Responsive and catalog checks passed.");

