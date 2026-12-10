import puppeteer from 'puppeteer';
const [, , file, out, sel] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 1200, deviceScaleFactor: 2 });
await page.goto('file://' + file, { waitUntil: 'networkidle0' });
if (sel) {
  const el = await page.$(sel);
  if (el) { await el.screenshot({ path: out }); console.log('element shot', sel); }
  else { await page.screenshot({ path: out, fullPage: false }); console.log('element not found, page shot'); }
} else {
  await page.screenshot({ path: out, fullPage: false });
}
await browser.close();
console.log('saved', out);
