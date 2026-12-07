// Kit do conectivo (conectivo/) contra um Hub simulado: redireciona quando o disjuntor está desligado e troca o ticket.
// Rodar: node --test tests/conectivo.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { trocarTicket, diretoLiberado } from '../conectivo/hub-conectivo-servidor.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const KIT = readFileSync(new URL('../conectivo/hub-conectivo.js', import.meta.url), 'utf8');
const API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/gestao-hub';
const TICKET = 'a'.repeat(64);

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function pagina(estado, { lento = false } = {}) {
  const page = await browser.newPage();
  await page.route('http://sistema.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<html><body>login do sistema</body></html>' }));
  await page.route('https://gestao.institutofacaamigos.com.br/**', (r) => r.fulfill({ contentType: 'text/html', body: 'hub' }));
  await page.route(API, async (r) => {
    const corpo = JSON.parse(r.request().postData());
    assert.equal(corpo.action, 'disjuntor_estado');
    assert.equal(r.request().headers()['content-type'], 'text/plain'); // sem preflight
    if (estado === 'queda') return r.abort();
    if (lento) await new Promise((ok) => setTimeout(ok, 4000));
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, estado }) });
  });
  await page.goto('http://sistema.test/entrar');
  await page.addScriptTag({ content: KIT });
  return page;
}

test('disjuntor_desligado_leva_ao_hub_com_o_destino', async () => {
  const page = await pagina({ almox: false });
  const foi = page.waitForURL(/gestao\.institutofacaamigos\.com\.br\/#entrar/);
  assert.equal(await page.evaluate(() => HubConectivo.exigirHub({ sistema: 'almox' })), true);
  await foi;
  assert.match(page.url(), /gestao\.institutofacaamigos\.com\.br\/#entrar\?destino=almox$/);
  await page.close();
});

test('disjuntor_ligado_nao_redireciona', async () => {
  const page = await pagina({ almox: true });
  assert.equal(await page.evaluate(() => HubConectivo.exigirHub({ sistema: 'almox' })), false);
  assert.match(page.url(), /sistema\.test/);
  await page.close();
});

test('hub_fora_do_ar_ou_lento_libera_o_acesso_direto', async () => {
  const queda = await pagina('queda');
  assert.equal(await queda.evaluate(() => HubConectivo.exigirHub({ sistema: 'almox' })), false);
  await queda.close();
  const lento = await pagina({ almox: false }, { lento: true });
  assert.equal(await lento.evaluate(() => HubConectivo.exigirHub({ sistema: 'almox', limiteMs: 300 })), false);
  await lento.close();
});

test('ticket_e_lido_da_volta_do_hub_e_some_do_endereco', async () => {
  const page = await pagina({});
  await page.goto('http://sistema.test/entrar?ticket=' + TICKET);
  await page.addScriptTag({ content: KIT });
  assert.equal(await page.evaluate(() => HubConectivo.ticket()), TICKET);
  assert.equal(new URL(page.url()).search, '');
  assert.equal(await page.evaluate(() => HubConectivo.ticket()), null);
  await page.close();
});

test('servidor_troca_o_ticket_e_devolve_a_pessoa', async () => {
  let enviado;
  const fetchImpl = async (url, init) => {
    enviado = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: true, email: 'a@t.com', nome: 'Ana', unidade: 'U', cargo: 'C', funcao: 'chefe', dono: false, permissao: 'operar', extra: 'x' }), { status: 200 });
  };
  const p = await trocarTicket(TICKET, { hub: API, sistema: 'almox', chave: 'hubk_x', fetchImpl });
  assert.deepEqual(enviado, { action: 'sso_trocar', sistema: 'almox', chave: 'hubk_x', ticket: TICKET });
  assert.deepEqual(p, { email: 'a@t.com', nome: 'Ana', unidade: 'U', cargo: 'C', funcao: 'chefe', dono: false });
});

test('servidor_recusa_ticket_invalido_e_exige_configuracao', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ error: 'ticket inválido ou expirado' }), { status: 401 });
  await assert.rejects(trocarTicket(TICKET, { hub: API, sistema: 'almox', chave: 'x', fetchImpl }), /ticket inválido/);
  await assert.rejects(trocarTicket(TICKET, { hub: API }), /obrigatórios/);
});

test('servidor_diretoLiberado_falha_aberta', async () => {
  const fecha = async () => new Response(JSON.stringify({ estado: { almox: false } }));
  assert.equal(await diretoLiberado('almox', { hub: API, fetchImpl: fecha }), false);
  assert.equal(await diretoLiberado('outro', { hub: API, fetchImpl: fecha }), true);
  assert.equal(await diretoLiberado('almox', { hub: API, fetchImpl: async () => { throw new Error('queda'); } }), true);
});
