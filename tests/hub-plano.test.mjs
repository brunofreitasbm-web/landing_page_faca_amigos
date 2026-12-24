// Tela "Plano 2027" do Hub (public/assets/hub-plano.js) com as duas APIs simuladas. Números fictícios.
// Rodar: node --test tests/hub-plano.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const PUBLIC = new URL('../public/', import.meta.url);
const BASE_API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/';
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css' };

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const comp = { hasBase: true, tone: 'positive', text: '▲ 12% vs. mês anterior', srText: 'alta de 12% em relação ao mês anterior' };
const semBase = { hasBase: false, tone: 'neutral', text: 'sem base de comparação', srText: 'sem base de comparação' };
const linha = (key, extra) => ({ key, name: key, owner: 'Dono', value: null, comparison: semBase, target: 'R$ 100', status: 'ok', reason: null, action: null, details: [], ...extra });
function painel(extra = {}) {
  return {
    mes: '2026-11', ate: null, pode_editar: true,
    meses: [{ valor: '2026-12', rotulo: 'Dezembro de 2026' }, { valor: '2026-11', rotulo: 'Novembro de 2026' }],
    automaticos: [
      linha('lojas', { name: 'Faturamento das lojas', value: 'R$ 1.000', comparison: comp, status: 'agir', reason: 'Loja A: 4 dias seguidos abaixo', action: 'Rever a escala.', details: ['Loja A: R$ 400', 'Loja B: R$ 600'] }),
      linha('nps', { name: 'Satisfação nas lojas (NPS)', value: '80', comparison: comp }),
    ],
    digitados: [
      linha('faturado', { name: 'Faturado da Clínica', status: 'informar', entry: { key: 'faturado_clinica', label: 'Total faturado no mês', unit: 'R$', value: null } }),
      linha('glosa', { name: 'Glosa', status: 'informar', entry: { key: 'glosa', label: 'Valor glosado no mês', unit: 'R$', value: null } }),
    ],
    ...extra,
  };
}

async function abrir({ papel = 'owner', plano = {}, hash = '', largura = 1100 } = {}) {
  const page = await browser.newPage({ viewport: { width: largura, height: 900 } });
  const chamadas = [];
  await page.route('http://hub.test/**', (route) => {
    const caminho = new URL(route.request().url()).pathname;
    const arq = caminho === '/' ? 'gestao.html' : caminho.slice(1);
    if (!existsSync(new URL(arq, PUBLIC))) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: TIPOS[arq.split('.').pop()] || 'text/plain', body: readFileSync(new URL(arq, PUBLIC)) });
  });
  await page.route(BASE_API + 'gestao-hub', (route) =>
    route.fulfill({ json: { nome: 'Ana Souza', email: 'ana@t.com', papel, apps: { clinica: true }, niveis: {}, sistemas: [] } }));
  await page.route(BASE_API + 'plano-indicadores', (route) => {
    const corpo = JSON.parse(route.request().postData());
    chamadas.push(corpo);
    const r = plano[corpo.action]?.(corpo) ?? { json: { error: 'não simulado' }, status: 400 };
    return route.fulfill(r);
  });
  await page.addInitScript(() => {
    localStorage.setItem('fa_gestao_token', 'a'.repeat(64));
    localStorage.setItem('fa_gestao_expires', new Date(Date.now() + 3600e3).toISOString());
  });
  await page.goto('http://hub.test/' + hash);
  return { page, chamadas };
}

test('owner_abre_o_plano_pelo_inicio_em_um_clique', async () => {
  const { page, chamadas } = await abrir({ plano: { painel: () => ({ json: painel() }) } });
  await page.locator('.grade').getByRole('button', { name: 'PE 2029' }).waitFor();
  const botoes = await page.locator('.grade .sis-btn').allTextContents();
  assert.equal(botoes.at(-1), 'PE 2029', 'PE 2029 deve ficar entre os últimos ícones');
  await page.locator('.grade').getByRole('button', { name: 'PE 2029' }).click();
  await page.waitForSelector('[data-indicador="lojas"]');
  assert.equal(await page.textContent('.plano-resumo'), '1 indicador pede ação · 2 números a informar');
  assert.match(await page.textContent('[data-indicador="lojas"]'), /Precisa de ação.*O que fazer: Rever a escala/s);
  // O selo aparece de fato (a classe .aviso do Hub é invisível até o balão abrir).
  for (const selo of await page.locator('.plano-situacao .estado').all()) assert.equal(await selo.evaluate((n) => getComputedStyle(n).opacity), '1');
  assert.equal(await page.locator('.plano-situacao .estado', { hasText: 'Falta informar' }).count(), 2);
  assert.equal(await page.locator('nav a[aria-current=page]').textContent(), 'PE 2029');
  assert.deepEqual(chamadas.map((c) => c.action), ['painel']);
  await page.close();
});

test('quem_nao_e_owner_so_ve_o_botao_com_acesso_liberado', async () => {
  for (const [nivel, esperado] of [['ver', 1], ['nenhum', 0]]) {
    const { page } = await abrir({ papel: 'gerente', plano: { acesso: () => ({ json: { nivel } }) } });
    await page.waitForLoadState('networkidle');
    assert.equal(await page.getByRole('button', { name: 'PE 2029' }).count(), esperado, nivel);
    assert.equal(await page.locator('nav a', { hasText: 'PE 2029' }).count(), esperado, nivel);
    await page.close();
  }
});

test('servico_do_plano_fora_do_ar_nao_atrapalha_o_inicio', async () => {
  const { page } = await abrir({ papel: 'gerente', plano: { acesso: () => ({ status: 401, json: { error: 'x' } }) } });
  await page.waitForLoadState('networkidle');
  assert.equal(await page.getByRole('button', { name: 'Clínica' }).count(), 1);
  assert.equal(await page.evaluate(() => !!localStorage.getItem('fa_gestao_token')), true);
  await page.close();
});

test('so_leitura_nao_mostra_campos', async () => {
  const { page } = await abrir({ papel: 'gerente', hash: '#plano', plano: { painel: () => ({ json: painel({ pode_editar: false }) }) } });
  await page.waitForSelector('[data-indicador="glosa"]');
  assert.equal(await page.locator('.plano-campo').count(), 0);
  await page.close();
});

test('salvar_atualiza_a_linha_sem_perder_o_que_esta_sendo_digitado', async () => {
  let salvo = false;
  const { page, chamadas } = await abrir({ hash: '#plano', plano: {
    salvar: (c) => (c.valor === 'dez' ? { status: 400, json: { error: 'Digite só o número, como 80.000 ou 2,5.' } } : ((salvo = true), { json: { ok: true } })),
    painel: () => {
      const p = painel();
      if (salvo) Object.assign(p.digitados[0], { value: 'R$ 80.000', status: 'ok' });
      return { json: p };
    },
  } });
  await page.fill('#plano-faturado_clinica', 'dez');
  await page.press('#plano-faturado_clinica', 'Enter');
  await page.waitForSelector('.plano-erro');
  assert.equal(await page.getAttribute('#plano-faturado_clinica', 'aria-invalid'), 'true');
  await page.fill('#plano-faturado_clinica', '80.000');
  await page.press('#plano-faturado_clinica', 'Tab');
  await page.fill('#plano-glosa', '1');
  await page.waitForFunction(() => document.querySelector('[data-indicador="faturado"] .plano-valor')?.textContent === 'R$ 80.000');
  assert.equal(await page.inputValue('#plano-glosa'), '1');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'plano-glosa');
  assert.equal(await page.textContent('.plano-resumo'), '1 indicador pede ação · 1 número a informar');
  assert.deepEqual(chamadas.filter((c) => c.action === 'salvar').at(-1), { action: 'salvar', chave: 'faturado_clinica', mes: '2026-11', valor: '80.000' });
  await page.close();
});

test('trocar_o_mes_busca_o_mes_escolhido', async () => {
  const { page, chamadas } = await abrir({ hash: '#plano', plano: { painel: (c) => ({ json: painel({ mes: c.mes || '2026-11' }) }) } });
  await page.selectOption('#plano-mes', '2026-12');
  await page.waitForFunction(() => location.hash === '#plano?mes=2026-12' && document.getElementById('plano-mes')?.value === '2026-12');
  assert.equal(chamadas.at(-1).mes, '2026-12');
  await page.close();
});

test('erro_oferece_tentar_de_novo_e_403_volta_ao_inicio', async () => {
  let vezes = 0;
  const { page } = await abrir({ hash: '#plano', plano: { painel: () => (++vezes === 1 ? { status: 502, json: { error: 'O painel não respondeu agora.' } } : { json: painel() }) } });
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await page.waitForSelector('[data-indicador="lojas"]');
  await page.close();
  const b = await abrir({ papel: 'gerente', hash: '#plano', plano: { painel: () => ({ status: 403, json: { error: 'Você não tem acesso a este painel.' } }) } });
  await b.page.waitForSelector('text=Voltar ao Início');
  await b.page.close();
});

test('celular_sem_rolagem_lateral_e_alvos_de_toque', async () => {
  const { page } = await abrir({ hash: '#plano', largura: 360, plano: { painel: () => ({ json: painel() }) } });
  await page.waitForSelector('[data-indicador="lojas"]');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  for (const [sel, min] of [['#plano-mes', 48], ['#plano-glosa', 48], ['.plano-situacao summary', 44]]) {
    assert.ok((await page.locator(sel).first().boundingBox()).height >= min, sel);
  }
  await page.close();
});
