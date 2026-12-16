// Visual regression smoke test for generated static pages.
// Requires Playwright and Chromium on CI; the public site stays dependency-free.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const widths = [320, 360, 390, 768, 1280];
const pages = ['index.html', 'items/khis-ganash.html', 'items/cookie-chocolate.html'];
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
await mkdir(resolve(root, 'qa-screenshots'), { recursive: true });
const failures = [];
try {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, deviceScaleFactor: 1 });
    for (const path of pages) {
      const url = pathToFileURL(resolve(root, path)).href;
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.screenshot({
        path: resolve(root, 'qa-screenshots', path.replaceAll('/', '-') + '-' + width + '.png'),
        fullPage: true,
        animations: 'disabled'
      });
      const measured = await page.evaluate(() => {
        const docWidth = document.documentElement.scrollWidth;
        const viewport = window.innerWidth;
        const cells = [...document.querySelectorAll('.price-cell')];
        const prices = [...document.querySelectorAll('.price-amount')];
        const catalogGrid = document.querySelector('.product-grid');
        const columnCount = catalogGrid ? getComputedStyle(catalogGrid).gridTemplateColumns.trim().split(/\s+/).length : 0;
        const cards = [...document.querySelectorAll('.product-grid .item')];
        const categoryErrors = [...document.querySelectorAll('.catalog-section')].flatMap((section, index) => {
          const heading = section.querySelector('h2');
          const note = section.querySelector('.section-note');
          if (!heading || getComputedStyle(heading).textAlign !== 'center') return ['category ' + index + ': heading is not centered'];
          if (note && getComputedStyle(note).textAlign !== 'center') return ['category ' + index + ': note is not centered'];
          return [];
        });
        const cardErrors = cards.flatMap((card, index) => {
          const info = card.querySelector('.info');
          const price = card.querySelector('.price-pair');
          const name = card.querySelector('h3.name');
          const link = card.querySelector('a.view-btn');
          if (!info || !price || !name || !link) return ['card ' + index + ' missing required region'];
          const body = card.getBoundingClientRect();
          const head = info.getBoundingClientRect();
          const cost = price.getBoundingClientRect();
          const priceRegion = card.querySelector('.variant-list') || price;
          const priceRegionTop = priceRegion.getBoundingClientRect().top;
          const linkRect = link.getBoundingClientRect();
          const nameRect = name.getBoundingClientRect();
          const center = head.left + head.width / 2;
          const errors = [];
          if (getComputedStyle(info).textAlign !== 'center') errors.push('card ' + index + ': text is not centered');
          if (Math.abs(nameRect.left + nameRect.width / 2 - center) > 2) errors.push('card ' + index + ': title not centered');
          if (Math.abs(linkRect.left + linkRect.width / 2 - center) > 2) errors.push('card ' + index + ': link not centered');
          if (head.bottom > cost.top + 2) errors.push('card ' + index + ': pricing overlaps identity');
          if (priceRegionTop - head.bottom > 28) errors.push('card ' + index + ': excessive empty space between details and pricing');
          if (linkRect.bottom > cost.top + 2) errors.push('card ' + index + ': link overlaps pricing');
          if (cost.left < body.left - 2 || cost.right > body.right + 2) errors.push('card ' + index + ': price panel outside card');
          if (card.scrollWidth > card.clientWidth + 2) errors.push('card ' + index + ': card content overflows');
          return errors;
        });
        const cookieCards = [...(document.querySelectorAll('.catalog-section')[1]?.querySelectorAll('.product-grid .item') || [])];
        const cookieHeightCheck = viewport >= 760 && cookieCards.length >= 4 ? (
          cookieCards[2].getBoundingClientRect().height - cookieCards[3].getBoundingClientRect().height > 25
        ) : true;
        const badPrices = prices.flatMap((el, index) => {
          const rect = el.getBoundingClientRect();
          const parent = el.closest('.price-cell')?.getBoundingClientRect();
          if (!parent) return ['price ' + index + ' missing cell'];
          if (rect.left < parent.left - 2 || rect.right > parent.right + 2 || el.scrollWidth > el.clientWidth + 2)
            return ['price ' + index + ' overflows its cell'];
          return [];
        });
        return {
          docWidth, viewport, cells: cells.length,
          wholesale: document.querySelectorAll('.price-wholesale').length,
          retail: document.querySelectorAll('.price-retail').length,
          toggleCount: document.querySelectorAll('.mode-switch, .mode-btn').length,
          badPrices, cardErrors, categoryErrors, cookieHeightCheck, columnCount, cards: cards.length,
          links: [...document.querySelectorAll('a[href^="items/"]')].map(a => a.getAttribute('href'))
        };
      });
      if (measured.docWidth > measured.viewport + 2) failures.push(path + ' @' + width + ': horizontal scroll ' + measured.docWidth);
      if (path === 'index.html') {
        const expectedColumns = width >= 760 ? 2 : 1;
        if (measured.columnCount !== expectedColumns) failures.push(path + ' @' + width + ': expected ' + expectedColumns + ' columns, got ' + measured.columnCount);
        if (measured.cards !== 26) failures.push(path + ' @' + width + ': expected 26 product cards, got ' + measured.cards);
      }
      failures.push(...measured.cardErrors.map(x => path + ' @' + width + ': ' + x));
      failures.push(...measured.categoryErrors.map(x => path + ' @' + width + ': ' + x));
      if (path === 'index.html' && !measured.cookieHeightCheck) failures.push('Cookie cards must have content-driven heights at ' + width + 'px');
      if (!measured.cells || measured.wholesale !== measured.retail) failures.push(path + ' @' + width + ': unpaired price cells');
      if (measured.toggleCount) failures.push(path + ' @' + width + ': old toggle still visible');
      failures.push(...measured.badPrices.map(x => path + ' @' + width + ': ' + x));
      if (path === 'index.html') {
        if (measured.links.length !== 26) failures.push('Menu must link to 26 product pages, found ' + measured.links.length);
        for (const href of measured.links) {
          if (!(await page.locator('a[href="' + href + '"]').count())) failures.push('Missing menu anchor: ' + href);
        }
      }
      console.log(path + ' ' + width + 'px:', JSON.stringify({ width: measured.docWidth, prices: measured.cells, badPrices: measured.badPrices.length }));
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error('Visual QA failures:\n' + failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Visual QA passed at all widths and representative pages.');
}
