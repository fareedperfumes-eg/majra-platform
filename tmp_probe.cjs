const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const OUT = path.resolve('/downloads/majra-platform/out');
const PORT = 8783;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.startsWith('/majra-platform/')) p = p.slice('/majra-platform'.length);
  let file = path.join(OUT, p);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 900, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${PORT}/majra-platform/encyclopedia/v2/ch18/`, { waitUntil: 'networkidle0', timeout: 60000 });
  const info = await page.evaluate(() => {
    const h = document.querySelector('header');
    const firstCard = document.querySelectorAll('article, section, div')[0];
    const cardText = document.body.innerText.split('\n').slice(0, 14);
    const gap = document.querySelectorAll('[data-origin-note="needs_source"]').length;
    const comp = document.querySelectorAll('[data-origin-note="computed_value"]').length;
    const ambers = document.querySelectorAll('[data-derivation]').length;
    const srcLine = Array.from(document.querySelectorAll('p')).map((p) => p.innerText).filter((t) => t.includes('needs') || t.includes('يُعتمد') || t.includes('المصدر:'));
    return { header: h ? h.innerText : null, head: cardText, gap, comp, ambers, srcSamples: srcLine.slice(0, 4) };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
  server.close();
})();
