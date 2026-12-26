// Tela "Leads do mapeamento" do Hub (public/assets/hub-leads.js) com a API simulada. Pessoas fictícias.
// Rodar: node --test tests/hub-leads.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const PUBLIC = new URL('../public/', import.meta.url);
const BASE_API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/';
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const horas = (h) => new Date(Date.now() - h * 3600e3).toISOString();

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const lead = (id, nome, extra = {}) => ({
  id, guardian_name: nome, child_first_name: 'Teo', child_age_range: '4-6', guardian_phone: '(91) 90000-0000', guardian_email: `${id}@exemplo.com`,
  status: 'completed', etapa: 'novo', admin_notes: null, retorno_em: null, completed_at: horas(100), utm_source: 'instagram',
  results: [{ key: 'sono', name: 'Sono', tier: 'tier3' }, { key: 'fala', name: 'Fala', tier: 'tier2' }],
  abordagem: { resumo: 'Família preocupada com o sono.', avisos: ['Ainda não veio ao Playground.'], mensagens: [`Olá, ${nome}! Vi o mapeamento do Teo.`, 'Podemos conversar hoje?'] },
  cruzamento: {}, ...extra,
});
const familias = () => [
  lead('l1', 'Rita Antiga'),
  lead('l2', 'Bia Recente', { completed_at: horas(1), results: [] }),
  lead('l3', 'Caio Retorno', { etapa: 'em_conversa', status: 'contacted', retorno_em: '2026-01-02' }),
  lead('l4', 'Duda Paciente', { etapa: 'convertido', status: 'contacted' }),
];

async function abrir({ papel = 'owner', leads = familias(), hash = '#leads', largura = 1100, falha, liberada = false } = {}) {
  const page = await browser.newPage({ viewport: { width: largura, height: 900 } });
  const chamadas = [], estado = { leads, versao: 1, falha };
  await page.route('http://hub.test/**', (route) => {
    const caminho = new URL(route.request().url()).pathname;
    const arq = caminho === '/' ? 'gestao.html' : caminho.slice(1);
    if (!existsSync(new URL(arq, PUBLIC))) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: TIPOS[arq.split('.').pop()] || 'text/plain', body: readFileSync(new URL(arq, PUBLIC)) });
  });
  await page.route(BASE_API + 'gestao-hub', (route) =>
    route.fulfill({ json: { nome: 'Ana Souza', email: 'ana@t.com', papel, apps: { clinica: true }, niveis: {}, sistemas: [] } }));
  await page.route(BASE_API + 'plano-indicadores', (route) => route.fulfill({ json: { nivel: 'nenhum' } }));
  await page.route(BASE_API + 'behavior-test-admin', (route) => {
    const c = JSON.parse(route.request().postData());
    chamadas.push(c);
    if (papel !== 'owner' && !liberada) return route.fulfill({ status: 403, json: { error: 'sem permissão para esta ação' } });
    if (estado.falha) return route.fulfill({ status: estado.falha, json: { error: 'Falhou agora.' } });
    if (c.action === 'leads_resumo') return route.fulfill({ json: { novos: estado.leads.filter((l) => l.etapa === 'novo').length, retornos: 1, marca: 'v' + estado.versao } });
    if (c.action === 'list_leads_enriquecido') return route.fulfill({ json: { leads: estado.leads } });
    const l = estado.leads.find((x) => x.id === c.lead_id);
    if (c.etapa) l.etapa = c.etapa;
    if ('notas' in c) l.admin_notes = c.notas;
    if ('retorno_em' in c) l.retorno_em = c.retorno_em || null;
    estado.versao++;
    return route.fulfill({ json: { lead: { id: l.id, etapa: l.etapa, admin_notes: l.admin_notes, retorno_em: l.retorno_em } } });
  });
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ body: 'ok' }));
  await page.addInitScript(() => {
    localStorage.setItem('fa_gestao_token', 'a'.repeat(64));
    localStorage.setItem('fa_gestao_expires', new Date(Date.now() + 3600e3).toISOString());
  });
  await page.clock.install();
  await page.goto('http://hub.test/' + hash);
  return { page, chamadas, estado };
}
const nomes = (page) => page.locator('.leads-cartao h2').allTextContents();

test('inicio_do_dono_traz_leads_primeiro_com_contador', async () => {
  const { page } = await abrir({ hash: '' });
  const primeiro = page.locator('.grade .sis-btn').first();
  await primeiro.locator('.sis-conta').waitFor();
  assert.match(await primeiro.textContent(), /Leads/);
  assert.match(await primeiro.locator('.sis-conta').textContent(), /3/);
  await primeiro.click();
  await page.waitForSelector('[data-lead="l1"]');
  await page.close();
});

test('quem_nao_tem_acesso_nao_ve_leads_e_continua_no_hub', async () => {
  const a = await abrir({ papel: 'gerente', hash: '' });
  await a.page.locator('.grade').waitFor();
  await a.page.waitForLoadState('networkidle');
  assert.equal(await a.page.getByRole('button', { name: /Leads/ }).count(), 0);
  assert.equal(await a.page.locator('nav a', { hasText: 'Leads' }).count(), 0);
  await a.page.close();
  const b = await abrir({ papel: 'gerente', hash: '#leads' });
  await b.page.waitForFunction(() => location.hash.startsWith('#inicio') || document.body.textContent.includes('Seu acesso não inclui os leads.'));
  assert.equal(await b.page.locator('.leads-cartao').count(), 0);
  assert.ok(await b.page.evaluate(() => localStorage.getItem('fa_gestao_token')), 'a sessão do Hub continua');
  await b.page.close();
});

test('gerente_liberada_ve_o_cartao_e_o_link_do_telegram_funciona', async () => {
  const a = await abrir({ papel: 'gerente', liberada: true, hash: '' });
  const cartao = a.page.locator('.grade .sis-btn').first();
  await cartao.locator('.sis-conta').waitFor();
  assert.match(await cartao.textContent(), /Leads/);
  await cartao.click();
  await a.page.waitForSelector('[data-lead="l1"]');
  await a.page.close();
  const b = await abrir({ papel: 'gerente', liberada: true, hash: '#leads?id=l4' });
  await b.page.waitForSelector('[data-lead="l4"].destaque details[open]');
  await b.page.close();
});

test('fila_poe_retorno_e_recentes_na_frente_e_etapa_certa_no_seletor', async () => {
  const { page } = await abrir();
  await page.waitForSelector('[data-lead="l1"]');
  assert.deepEqual(await nomes(page), ['Caio Retorno', 'Bia Recente', 'Rita Antiga']);
  assert.equal(await page.inputValue('#etapa-l3'), 'em_conversa');
  assert.equal(await page.inputValue('#etapa-l1'), 'novo');
  await page.locator('[data-fila=convertido]').click();
  assert.deepEqual(await nomes(page), ['Duda Paciente']);
  await page.fill('#leads-busca', 'rita');
  assert.deepEqual(await nomes(page), ['Rita Antiga']);
  await page.close();
});

test('whatsapp_abre_com_a_mensagem_e_move_para_em_conversa', async () => {
  const { page, chamadas } = await abrir();
  const botao = page.locator('[data-lead="l1"]').getByRole('link', { name: 'Chamar no WhatsApp' });
  const href = new URL(await botao.getAttribute('href'));
  assert.equal(href.pathname, '/5591900000000');
  assert.equal(href.searchParams.get('text'), 'Olá, Rita Antiga! Vi o mapeamento do Teo.');
  await botao.click();
  await page.waitForFunction(() => !document.querySelector('[data-lead="l1"]'));
  assert.deepEqual(chamadas.find((c) => c.action === 'atualizar_lead'), { action: 'atualizar_lead', lead_id: 'l1', etapa: 'em_conversa' });
  await page.close();
});

test('lead_novo_aparece_sozinho_e_nao_atropela_quem_escreve', async () => {
  const { page, estado } = await abrir();
  await page.waitForSelector('[data-lead="l1"]');
  estado.leads.push(lead('l5', 'Eva Nova', { completed_at: horas(0) })); estado.versao++;
  await page.clock.runFor(31000);
  await page.waitForSelector('[data-lead="l5"]');
  await page.locator('[data-lead="l1"] summary').click();
  await page.fill('#notas-l1', 'ligar à tarde');
  estado.leads.push(lead('l6', 'Gil Novo')); estado.versao++;
  await page.clock.runFor(31000);
  await page.locator('.leads-novidade').waitFor();
  assert.equal(await page.locator('[data-lead="l6"]').count(), 0);
  assert.equal(await page.inputValue('#notas-l1'), 'ligar à tarde');
  await page.fill('#retorno-l1', '2026-12-30');
  await page.locator('[data-lead="l1"]').getByRole('button', { name: 'Salvar anotação' }).click();
  await page.waitForFunction(() => document.body.textContent.includes('Anotação salva.'));
  const l1 = estado.leads.find((l) => l.id === 'l1');
  assert.deepEqual([l1.admin_notes, l1.retorno_em], ['ligar à tarde', '2026-12-30']);
  await page.locator('.leads-novidade button').click();
  await page.waitForSelector('[data-lead="l6"]');
  await page.close();
});

test('link_do_telegram_abre_a_ficha_certa', async () => {
  const { page } = await abrir({ hash: '#leads?id=l4' });
  await page.waitForSelector('[data-lead="l4"].destaque details[open]');
  await page.close();
});

test('erro_deixa_tentar_de_novo_e_sessao_vencida_volta_ao_login', async () => {
  const { page, estado } = await abrir({ falha: 500 });
  await page.getByRole('alert').filter({ hasText: 'Falhou agora.' }).waitFor();
  estado.falha = null;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await page.waitForSelector('[data-lead="l1"]');
  await page.close();
  const b = await abrir({ falha: 401 });
  await b.page.waitForFunction(() => location.hash.startsWith('#entrar'));
  await b.page.close();
});

test('cabe_no_celular_sem_rolagem_lateral', async () => {
  const { page } = await abrir({ largura: 360 });
  await page.locator('[data-lead="l1"] summary').click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.close();
});
