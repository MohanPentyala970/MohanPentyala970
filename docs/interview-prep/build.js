// Converts every src/*.html into pdf/*.pdf with headless Chromium.
// Usage: node docs/interview-prep/build.js   (needs the "playwright" npm package)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const src = path.join(__dirname, 'src');
  const out = path.join(__dirname, 'pdf');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const f of fs.readdirSync(src).filter((n) => n.endsWith('.html')).sort()) {
    await page.goto('file://' + path.join(src, f));
    const target = path.join(out, f.replace(/\.html$/, '.pdf'));
    await page.pdf({
      path: target,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate:
        '<div style="font-size:8px;color:#6b7280;width:100%;text-align:center">' +
        'Interview Prep – Mohan Pentyala · page <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    });
    console.log('wrote', path.relative(process.cwd(), target));
  }
  await browser.close();
})();
