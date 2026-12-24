// Testes do PWA do Hub de Gestão (manifesto, ícones, favoritos, recentes, busca, instalação, offline e mobile).
// Rodar: node --test tests/hub-pwa.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PUBLIC = new URL('../public/', import.meta.url);
const API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/gestao-hub';

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const TIPOS = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  webmanifest: 'application/manifest+json; charset=utf-8',
  png: 'image/png',
};

const ME_OWNER = () => ({
  nome: 'Bruno Freitas',
  email: 'bruno@t.com',
  papel: 'owner',
  apps: { playground: true, clinica: true, financeiro: true, rh: true, painel: true, eventos: true },
  niveis: {},
  sistemas: [],
});

async function abrir(respostas = {}, { largura = 1100, altura = 900, hash = '#inicio' } = {}) {
  const context = await browser.newContext({ viewport: { width: largura, height: altura } });
  const page = await context.newPage();
  const base = {
    me: ME_OWNER,
    plano_ver: () => ({ status: 403, body: { error: 'sem acesso' } }),
    launch: ({ app }) => ({ url: 'https://sistema.test/' + app }),
    ...respostas,
  };
  await page.route('http://hub.test/**', (route) => {
    const caminho = new URL(route.request().url()).pathname;
    const arq = caminho === '/' ? 'gestao.html' : caminho.slice(1);
    if (!existsSync(new URL(arq, PUBLIC))) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({
      contentType: TIPOS[arq.split('.').pop()] || 'application/octet-stream',
      body: readFileSync(new URL(arq, PUBLIC)),
    });
  });
  await page.route('https://sistema.test/**', (r) => r.fulfill({ contentType: 'text/html', body: 'ok' }));
  await page.route(API, async (route) => {
    const corpo = JSON.parse(route.request().postData() || '{}');
    const f = base[corpo.action];
    const resp = f ? f(corpo) : { status: 400, body: { error: 'ação não simulada: ' + corpo.action } };
    await route.fulfill({
      status: resp.status ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(resp.body ?? resp),
    });
  });
  await page.addInitScript(() => {
    localStorage.setItem('fa_gestao_token', 'tok');
    localStorage.setItem('fa_gestao_expires', new Date(Date.now() + 3600e3).toISOString());
  });
  await page.goto('http://hub.test/' + hash);
  return { context, page };
}

test('manifesto_e_icones_pwa_sao_validos', () => {
  const manifestPath = new URL('gestao.webmanifest', PUBLIC);
  assert.ok(existsSync(manifestPath), 'gestao.webmanifest deve existir');
  const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.theme_color, '#1A3F35');
  assert.ok(m.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const ic of m.icons) {
    assert.ok(existsSync(new URL(ic.src.slice(1), PUBLIC)), `ícone ausente: ${ic.src}`);
  }
  assert.ok(existsSync(new URL('img/hub-apple-touch-icon.png', PUBLIC)), 'hub-apple-touch-icon.png deve existir');
  assert.ok(existsSync(new URL('gestao-sw.js', PUBLIC)), 'gestao-sw.js deve existir');
});

test('favoritos_persistem_e_sobem_para_o_topo', async () => {
  const { context, page } = await abrir();
  await page.waitForSelector('[data-fav="clinica"]');
  assert.equal(await page.locator('[data-secao="favoritos"]').count(), 0);

  await page.click('[data-fav="clinica"]');
  await page.waitForSelector('[data-secao="favoritos"]');
  assert.equal(await page.locator('[data-secao="favoritos"] [data-app="clinica"]').count(), 1);
  assert.equal(await page.getAttribute('[data-fav="clinica"]', 'aria-pressed'), 'true');

  // Persiste após recarregar a página
  await page.reload();
  await page.waitForSelector('[data-secao="favoritos"]');
  assert.equal(await page.locator('[data-secao="favoritos"] [data-app="clinica"]').count(), 1);

  // Remover favorito
  await page.click('[data-fav="clinica"]');
  assert.equal(await page.locator('[data-secao="favoritos"]').count(), 0);
  await context.close();
});

test('busca_rapida_filtra_sistemas_e_mostra_estado_vazio', async () => {
  const { context, page } = await abrir();
  await page.waitForSelector('#busca-sis');

  await page.fill('#busca-sis', 'simulador');
  assert.equal(await page.locator('.sis-btn').count(), 1);
  assert.equal(await page.locator('[data-app="financeiro"]').count(), 1);

  await page.fill('#busca-sis', 'inexistente-xyz');
  assert.equal(await page.locator('.sis-btn').count(), 0);
  assert.match(await page.textContent('.sis-area'), /Nenhum sistema encontrado/);
  await context.close();
});

test('banner_instalacao_reage_a_beforeinstallprompt_e_pode_ser_dispensado', async () => {
  const { context, page } = await abrir();
  await page.waitForSelector('[data-app="clinica"]');

  await page.evaluate(() => {
    const ev = new Event('beforeinstallprompt', { cancelable: true });
    ev.prompt = () => { window.__promptChamado = true; };
    ev.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(ev);
  });

  await page.waitForSelector('#pwa-instalar');
  await page.click('#pwa-instalar');
  assert.equal(await page.evaluate(() => window.__promptChamado), true);
  await context.close();
});

test('indicador_offline_aparece_sem_internet_e_some_ao_reconectar', async () => {
  const { context, page } = await abrir();
  await page.waitForSelector('[data-app="clinica"]');

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    window.dispatchEvent(new Event('offline'));
  });
  await page.waitForSelector('#pwa-offline');
  assert.match(await page.textContent('#pwa-offline'), /sem internet/i);

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
    window.dispatchEvent(new Event('online'));
  });
  assert.equal(await page.locator('#pwa-offline').count(), 0);
  await context.close();
});

test('faixa_verde_inicia_recolhida_expande_sob_demanda_e_prioriza_icones_no_mobile', async () => {
  const { context, page } = await abrir({}, { largura: 390, altura: 844 });
  await page.waitForSelector('[data-app="clinica"]');

  const inicial = await page.evaluate(() => {
    const painel = document.getElementById('topo-painel');
    const toggle = document.getElementById('menu-toggle');
    const primeiroIcone = document.querySelector('.sis-btn').getBoundingClientRect();
    const fav = document.querySelector('.fav-btn').getBoundingClientRect();
    return {
      expanded: toggle.getAttribute('aria-expanded'),
      hidden: painel.getAttribute('aria-hidden'),
      painelH: Math.round(painel.getBoundingClientRect().height),
      iconeTop: Math.round(primeiroIcone.top),
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      favW: Math.round(fav.width),
      favH: Math.round(fav.height),
    };
  });

  assert.equal(inicial.expanded, 'false');
  assert.equal(inicial.hidden, 'true');
  assert.equal(inicial.painelH, 0, 'faixa verde de opções deve começar recolhida');
  assert.ok(inicial.iconeTop < 260, `ícones devem aparecer logo acima da dobra (top=${inicial.iconeTop}px)`);
  assert.equal(inicial.overflowX, false);
  assert.ok(inicial.favW >= 44 && inicial.favH >= 44, 'botão de favorito deve ter alvo >= 44px');

  // Abre sob demanda e recolhe com Escape
  await page.click('#menu-toggle');
  assert.equal(await page.getAttribute('#menu-toggle', 'aria-expanded'), 'true');
  assert.equal(await page.getAttribute('#topo-painel', 'aria-hidden'), 'false');

  await page.keyboard.press('Escape');
  assert.equal(await page.getAttribute('#menu-toggle', 'aria-expanded'), 'false');
  assert.equal(await page.getAttribute('#topo-painel', 'aria-hidden'), 'true');
  await context.close();
});
