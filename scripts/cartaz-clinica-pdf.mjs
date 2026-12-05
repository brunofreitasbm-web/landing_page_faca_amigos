#!/usr/bin/env node
// Gera os flyers A5 da campanha "prioridade na clínica" (arte A e arte B) em PDF (impressão) e PNG (prévia)
// a partir de public/cartaz-clinica/{a,b}.html.
// Uso: node scripts/cartaz-clinica-pdf.mjs   (PW_MODULE: caminho do playwright; padrão: require('playwright') ou /opt/node-tools)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium;
try {
  ({ chromium } = process.env.PW_MODULE
    ? await import(pathToFileURL(process.env.PW_MODULE).href)
    : createRequire(import.meta.url)('playwright'));
} catch {
  ({ chromium } = await import(pathToFileURL('/opt/node-tools/node_modules/playwright/index.mjs').href));
}
const PORT = 8794;
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(ROOT, 'public'), stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
try {
  const browser = await chromium.launch();
  for (const arte of ['a', 'b']) {
    const page = await browser.newPage({ viewport: { width: 560, height: 794 }, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${PORT}/cartaz-clinica/${arte}.html`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const dir = path.join(ROOT, 'public', 'cartaz-clinica');
    await page.pdf({ path: path.join(dir, `cartaz-clinica-${arte}-a5.pdf`), format: 'A5', printBackground: true, preferCSSPageSize: true });
    await page.locator('.page').screenshot({ path: path.join(dir, `cartaz-clinica-${arte}-previa.png`) });
    console.log('Gerado:', `public/cartaz-clinica/cartaz-clinica-${arte}-a5.pdf (+ prévia PNG)`);
  }
  await browser.close();
} finally {
  srv.kill();
}
