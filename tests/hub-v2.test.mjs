// Hub de Gestão (public/gestao.html + assets/hub-*.js) com a API simulada: nada sai da máquina.
// Rodar: node --test tests/hub-v2.test.mjs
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

const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png' };
async function abrir(respostas, { logado = true, hash = '', largura = 1100 } = {}) {
  const page = await browser.newPage({ viewport: { width: largura, height: 900 } });
  const chamadas = [];
  await page.route('http://hub.test/**', (route) => {
    const caminho = new URL(route.request().url()).pathname;
    const arq = caminho === '/' ? 'gestao.html' : caminho.slice(1);
    if (!existsSync(new URL(arq, PUBLIC))) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: TIPOS[arq.split('.').pop()] || 'text/plain', body: readFileSync(new URL(arq, PUBLIC)) });
  });
  await page.route('https://sistema.test/**', (r) => r.fulfill({ contentType: 'text/html', body: 'sistema aberto' }));
  await page.route('https://viacep.com.br/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ logradouro: 'Av. Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' }) }));
  await page.route(API, async (route) => {
    const corpo = JSON.parse(route.request().postData() || '{}');
    chamadas.push(corpo);
    const f = respostas[corpo.action];
    const resp = f ? f(corpo) : { status: 400, body: { error: 'ação não simulada: ' + corpo.action } };
    await route.fulfill({ status: resp.status ?? 200, contentType: 'application/json', body: JSON.stringify(resp.body ?? resp) });
  });
  if (logado) {
    await page.addInitScript(() => {
      if (!localStorage.getItem('fa_gestao_token')) {
        localStorage.setItem('fa_gestao_token', 'tok');
        localStorage.setItem('fa_gestao_expires', new Date(Date.now() + 3600e3).toISOString());
      }
    });
  }
  await page.goto('http://hub.test/' + hash);
  return { page, chamadas };
}

const ME_OWNER = () => ({ nome: 'Bruno Freitas', email: 'bruno@t.com', papel: 'owner', apps: { playground: true, clinica: true, rh: true, painel: true, eventos: true }, niveis: {}, sistemas: [] });
const MODULOS = [
  { id: 'clinica', rotulo: 'Clínica', papeis: [{ id: 'supervisor', rotulo: 'Supervisão' }, { id: 'recepcao', rotulo: 'Recepção' }, { id: 'faturamento', rotulo: 'Faturamento' }], escopos: [] },
  { id: 'playground', rotulo: 'Playground', papeis: [{ id: 'GERENTE', rotulo: 'Gerente' }, { id: 'OPERADOR', rotulo: 'Operador' }, { id: 'AVALIADOR', rotulo: 'Avaliador' }], escopos: [] },
  { id: 'rh', rotulo: 'Gestão de Pessoas', papeis: [{ id: 'supervisor', rotulo: 'Supervisor' }], escopos: [{ id: 'grupoib', rotulo: 'Grupo IB' }, { id: 'porto-terapia', rotulo: 'Porto Terapia' }] },
  { id: 'porto', rotulo: 'Porto Terapia', papeis: [], escopos: [] },
  { id: 'painel', rotulo: 'Mapeamento Comportamental', papeis: [], escopos: [] },
  { id: 'eventos', rotulo: 'Eventos', papeis: [], escopos: [] },
];
const CONTAS = [
  { email: 'ana@t.com', email_codigo: 'ana@t.com', nome: 'Ana Souza', papel: 'gerente', ativo: true, auth_modo: 'hub', criado_por: 'bruno@t.com', ficha: false,
    permissoes: { clinica: 'ver' }, papeis: { clinica: 'recepcao' }, escopos: {} },
];
const BASE = { me: ME_OWNER, contas_listar: () => ({ contas: CONTAS, modulos: MODULOS, niveis: [] }) };

test('nova_pessoa_icones_permissoes_resumo_e_ok', async () => {
  const { page, chamadas } = await abrir({
    ...BASE,
    convite_link_gerar: () => ({ ok: true, email_enviado: true, link: 'https://hub/#cadastro?token=t', token: 't' }),
  }, { hash: '#nova-pessoa' });
  await page.waitForSelector('[data-sistema="clinica"]');
  // Porto e Eventos não aparecem como ícones próprios; RH e Painel são um ícone cada.
  assert.equal(await page.locator('[data-sistema="porto"]').count(), 0);
  assert.equal(await page.locator('[data-sistema="eventos"]').count(), 0);
  await page.fill('#np-nome', 'Maria Lima');
  await page.fill('#np-email', 'Maria@T.com');
  await page.click('[data-sistema="clinica"]');
  assert.equal(await page.getAttribute('[data-sistema="clinica"]', 'aria-pressed'), 'true');
  await page.click('[data-sistema="painel"]');
  await page.click('[data-sistema="rh"]');
  // O RH só tem uma função: já vem escolhida. A Clínica mostra as funções dela, não níveis genéricos.
  assert.equal(await page.locator('.sis', { has: page.locator('[data-sistema="rh"]') }).locator('[data-papel="supervisor"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.sis', { has: page.locator('[data-sistema="clinica"]') }).locator('[data-nivel]').count(), 0);
  await page.locator('.sis', { has: page.locator('[data-sistema="rh"]') }).locator('[data-escopo="grupoib"]').click();
  await page.click('#np-ok');
  assert.match(await page.textContent('.erro'), /Escolha a função em Clínica/);
  await page.locator('.sis', { has: page.locator('[data-sistema="clinica"]') }).locator('[data-papel="supervisor"]').click();
  const resumo = await page.textContent('.resumo');
  assert.match(resumo, /Maria vai receber/);
  assert.match(resumo, /Clínica \(Supervisão\)/);
  assert.match(resumo, /Gestão de Pessoas — Grupo IB \(Supervisor\)/);
  assert.match(resumo, /Painel do site \(Operar\)/);
  await page.click('#np-ok');
  await page.waitForSelector('#np-link');
  const env = chamadas.find((c) => c.action === 'convite_link_gerar');
  assert.equal(env.destinatario_email, 'maria@t.com');
  assert.deepEqual(env.itens, [
    { sistema: 'clinica', permissao: 'admin', papel: 'supervisor' },
    { sistema: 'rh', permissao: 'admin', escopo: 'grupoib', papel: 'supervisor' },
    { sistema: 'painel', permissao: 'operar' },
    { sistema: 'eventos', permissao: 'operar' },
  ].sort((a, b) => env.itens.findIndex((i) => i.sistema === a.sistema) - env.itens.findIndex((i) => i.sistema === b.sistema)));
  assert.match(await page.textContent('h1'), /Convite enviado para Maria/);
  await page.close();
});

test('playground_mostra_as_funcoes_do_proprio_sistema_inclusive_avaliador', async () => {
  const { page, chamadas } = await abrir({
    ...BASE,
    convite_link_gerar: () => ({ ok: true, email_enviado: true, link: 'https://hub/#cadastro?token=t', token: 't' }),
  }, { hash: '#nova-pessoa' });
  await page.waitForSelector('[data-sistema="playground"]');
  await page.fill('#np-nome', 'Tereza Souza');
  await page.fill('#np-email', 'tereza@t.com');
  await page.click('[data-sistema="playground"]');
  const card = page.locator('.sis', { has: page.locator('[data-sistema="playground"]') });
  assert.deepEqual(await card.locator('[data-papel]').allTextContents(), ['Gerente', 'Operador', 'Avaliador']);
  await card.locator('[data-papel="AVALIADOR"]').click();
  assert.equal(await card.locator('[data-papel="AVALIADOR"]').getAttribute('aria-pressed'), 'true');
  assert.match(await page.textContent('.resumo'), /Playground \(Avaliador\)/);
  await page.click('#np-ok');
  await page.waitForSelector('#np-link');
  assert.deepEqual(chamadas.find((c) => c.action === 'convite_link_gerar').itens, [{ sistema: 'playground', permissao: 'operar', papel: 'AVALIADOR' }]);
  await page.close();
});

test('nova_pessoa_sem_sistema_ou_sem_empresa_nao_envia', async () => {
  const { page, chamadas } = await abrir(BASE, { hash: '#nova-pessoa' });
  await page.waitForSelector('#np-nome');
  await page.fill('#np-nome', 'Maria Lima');
  await page.fill('#np-email', 'maria@t.com');
  await page.click('#np-ok');
  assert.match(await page.textContent('.erro'), /pelo menos um sistema/);
  await page.click('[data-sistema="rh"]');
  await page.click('#np-ok');
  assert.match(await page.textContent('.erro'), /Escolha a empresa/);
  assert.equal(chamadas.filter((c) => c.action === 'convite_link_gerar').length, 0);
  await page.close();
});

test('pessoas_abre_a_tela_de_icones_preenchida_e_salva', async () => {
  const { page, chamadas } = await abrir({ ...BASE, conta_salvar: () => ({ ok: true, falhas: 0 }) }, { hash: '#pessoas' });
  await page.getByRole('button', { name: 'Ana Souza' }).click();
  assert.equal(await page.getAttribute('[data-sistema="clinica"]', 'aria-pressed'), 'true');
  assert.equal(await page.locator('.sis', { has: page.locator('[data-sistema="clinica"]') }).locator('[data-papel="recepcao"]').getAttribute('aria-pressed'), 'true');
  // Sem mexer, a função guardada (e o nível do Hub) continuam como estavam.
  await page.click('#salvar-perm');
  await page.waitForFunction(() => document.getElementById('aviso').textContent.includes('salvas'));
  let env = chamadas.filter((c) => c.action === 'conta_salvar').at(-1);
  assert.deepEqual(env.permissoes, { clinica: 'ver' });
  assert.deepEqual(env.papeis, { clinica: 'recepcao' });
  assert.equal(env.derivar_papeis, true);
  await page.locator('.sis', { has: page.locator('[data-sistema="clinica"]') }).locator('[data-papel="supervisor"]').click();
  await page.click('#salvar-perm');
  await page.waitForFunction(() => document.getElementById('aviso').textContent.includes('salvas'));
  env = chamadas.filter((c) => c.action === 'conta_salvar').at(-1);
  assert.deepEqual(env.permissoes, { clinica: 'admin' });
  assert.deepEqual(env.papeis, { clinica: 'supervisor' });
  await page.close();
});

test('pessoas_edita_so_o_que_mudou_e_exclui_pedindo_o_email', async () => {
  const { page, chamadas } = await abrir({
    ...BASE,
    conta_editar: (c) => ({ ok: true, conta: { email: c.email, nome: c.nome } }),
    conta_excluir: () => ({ ok: true, falhas: 0 }),
  }, { hash: '#pessoas' });
  await page.getByRole('button', { name: 'Ana Souza' }).click();
  await page.click('#abrir-dados');
  await page.click('#salvar-dados');
  assert.match(await page.textContent('.erro:not([hidden])'), /não mudou nada/);
  await page.fill('#ed-nome', 'Ana Souza Lima');
  await page.fill('#ed-funcao', 'Recepcionista');
  await page.click('#salvar-dados');
  await page.waitForFunction(() => document.getElementById('aviso').textContent.includes('Dados salvos'));
  const ed = chamadas.find((c) => c.action === 'conta_editar');
  assert.deepEqual(ed, { action: 'conta_editar', email: 'ana@t.com', nome: 'Ana Souza Lima', funcao: 'Recepcionista' });
  // Excluir: o botão só age com o e-mail certo digitado (o servidor confere de novo).
  await page.click('#abrir-excluir');
  await page.fill('#conf-email', 'ana@t.com');
  await page.click('#confirmar-excluir');
  await page.waitForFunction(() => document.getElementById('aviso').textContent.includes('excluída'));
  const ex = chamadas.find((c) => c.action === 'conta_excluir');
  assert.equal(ex.email, 'ana@t.com');
  assert.equal(ex.confirmar, 'ana@t.com');
  assert.equal(await page.getByRole('button', { name: 'Ana Souza Lima' }).count(), 0);
  await page.close();
});

test('disjuntor_pede_confirmacao_para_cortar_e_chama_a_acao', async () => {
  let liberado = true;
  const { page, chamadas } = await abrir({
    ...BASE,
    disjuntores_listar: () => ({ sistemas: [{ id: 'playground', rotulo: 'Playground', direto_liberado: liberado, alterado_por: null, alterado_em: null }, { id: 'eventos', rotulo: 'Eventos', direto_liberado: true }] }),
    disjuntor_definir: (c) => { liberado = c.direto_liberado; return { ok: true }; },
  }, { hash: '#acessos' });
  const chave = page.locator('[data-sistema="playground"]');
  await chave.waitFor();
  assert.equal(await page.locator('[data-sistema="eventos"]').count(), 0);
  await chave.click();
  assert.equal(chamadas.filter((c) => c.action === 'disjuntor_definir').length, 0);
  await page.click('[data-confirmar="sim"]');
  await page.waitForFunction(() => document.querySelector('[data-sistema="playground"]')?.textContent === 'Só pelo Hub');
  assert.deepEqual(chamadas.find((c) => c.action === 'disjuntor_definir'), { action: 'disjuntor_definir', sistema: 'playground', direto_liberado: false });
  await page.click('[data-sistema="playground"]'); // liberar não pede confirmação
  await page.waitForFunction(() => document.querySelector('[data-sistema="playground"]')?.textContent === 'Direto liberado');
  await page.close();
});

function loginMock(extra = {}) {
  return {
    login: () => ({ challenge_id: 'c1', email_mascarado: 'b***@t.com' }),
    verificar: () => ({ token: 'novo', expires_at: new Date(Date.now() + 3600e3).toISOString() }),
    me: ME_OWNER,
    ...extra,
  };
}
async function entrar(page) {
  await page.fill('#ident', 'bruno@t.com');
  await page.fill('#senha', 'segredo123');
  await page.click('button[type=submit]');
  await page.fill('#codigo', '123456');
  await page.click('button[type=submit]');
}

test('destino_do_disjuntor_abre_direto_o_sistema_depois_do_login', async () => {
  const { page, chamadas } = await abrir(loginMock({ launch: () => ({ url: 'https://sistema.test/sso?t=1' }) }), { logado: false, hash: '#entrar?destino=playground' });
  await entrar(page);
  await page.waitForURL('https://sistema.test/**');
  assert.deepEqual(chamadas.find((c) => c.action === 'launch'), { action: 'launch', app: 'playground' });
  await page.close();
});

test('destino_desconhecido_ou_url_e_ignorado_e_abre_o_inicio', async () => {
  for (const destino of ['https://evil.example.com', 'naoexiste']) {
    const { page, chamadas } = await abrir(loginMock({ launch: () => ({ url: 'https://sistema.test/' }) }), { logado: false, hash: '#entrar?destino=' + encodeURIComponent(destino) });
    await entrar(page);
    await page.waitForSelector('.grade');
    assert.equal(chamadas.filter((c) => c.action === 'launch').length, 0);
    await page.close();
  }
});

test('destino_sem_acesso_avisa_e_mostra_a_grade', async () => {
  const me = () => ({ nome: 'Ana', papel: 'gerente', apps: { clinica: true, playground: false }, sistemas: [] });
  const { page, chamadas } = await abrir(loginMock({ me }), { logado: false, hash: '#entrar?destino=playground' });
  await entrar(page);
  await page.waitForSelector('.grade');
  assert.match(await page.textContent('#aviso'), /ainda não tem acesso/);
  assert.equal(chamadas.filter((c) => c.action === 'launch').length, 0);
  await page.close();
});

const CONVITE = { ok: true, convite: { destinatario_nome: 'Carla Dias', destinatario_email: 'carla@t.com', precisa_cpf: true, lgpd_versao: '2026-12-1', itens: [{ sistema: 'clinica', sistema_nome: 'Clínica' }] } };

async function passo1e2(page) {
  await page.fill('#f-cpf', '52998224725');
  assert.equal(await page.inputValue('#f-cpf'), '529.982.247-25');
  await page.fill('#f-nascimento', '01011990');
  await page.click('#seguir');
  await page.fill('#f-celular', '11912345678');
  await page.fill('#f-cep', '01310100');
  await page.waitForFunction(() => document.getElementById('f-logradouro').value === 'Av. Paulista');
  assert.equal(await page.inputValue('#f-uf'), 'SP');
  await page.fill('#f-numero', '1000');
  await page.fill('#f-emergencia_nome', 'Maria');
  await page.fill('#f-emergencia_telefone', '11987654321');
  await page.click('#seguir');
}

test('cadastro_cinco_passos_voltar_nao_perde_dados_e_so_envia_com_lgpd', async () => {
  const { page, chamadas } = await abrir({ convite_consultar: () => CONVITE, convite_cadastrar: () => ({ ok: true, sistema: 'clinica' }) }, { logado: false, hash: '#cadastro?token=abc' });
  await page.waitForSelector('#f-cpf');
  assert.equal(await page.inputValue('#f-nome'), 'Carla Dias');
  await page.click('#seguir');
  assert.match(await page.textContent('.erro'), /CPF/);
  await passo1e2(page);
  await page.click('[data-valor="clt"]');
  await page.fill('#f-funcao', 'Recepcionista');
  await page.click('#seguir');
  await page.fill('#f-senha', 'SenhaForte@1');
  await page.click('#seguir');
  assert.match(await page.textContent('.erro'), /aceite o aviso/);
  await page.check('#f-lgpd');
  await page.click('#seguir');
  // Conferir: voltar ao passo 2 mantém o que foi digitado.
  await page.getByRole('button', { name: 'Editar contato' }).click();
  assert.equal(await page.inputValue('#f-celular'), '(11) 91234-5678');
  await page.click('#seguir'); await page.click('#seguir'); await page.fill('#f-senha', 'SenhaForte@1'); await page.check('#f-lgpd'); await page.click('#seguir');
  await page.click('#seguir');
  await page.waitForSelector('text=Pronto, Carla');
  const env = chamadas.find((c) => c.action === 'convite_cadastrar');
  assert.equal(env.token, 'abc');
  assert.equal(env.data_nascimento, '1990-01-01');
  assert.equal(env.email, 'carla@t.com');
  assert.equal(env.ficha.lgpd_aceite, true);
  assert.equal(env.ficha.vinculo, 'clt');
  assert.equal(env.ficha.cep, '01310-100');
  assert.equal(env.password, 'SenhaForte@1');
  await page.close();
});

test('cadastro_rascunho_sobrevive_a_recarregar_sem_guardar_a_senha', async () => {
  const { page } = await abrir({ convite_consultar: () => CONVITE }, { logado: false, hash: '#cadastro?token=abc' });
  await page.waitForSelector('#f-cpf');
  await page.fill('#f-cpf', '52998224725');
  await page.fill('#f-nascimento', '01011990');
  await page.click('#seguir');
  await page.fill('#f-celular', '11912345678');
  await page.reload();
  await page.waitForSelector('#f-celular');
  assert.equal(await page.inputValue('#f-celular'), '(11) 91234-5678');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('fa_hub_rascunho').includes('senha')), false);
  await page.close();
});

test('alvos_de_toque_tem_o_tamanho_minimo', async () => {
  const { page } = await abrir(BASE, { hash: '#nova-pessoa', largura: 390 });
  await page.waitForSelector('[data-sistema="clinica"]');
  await page.click('[data-sistema="clinica"]');
  for (const [sel, min] of [['[data-sistema="clinica"]', 48], ['[data-papel="recepcao"]', 44], ['#np-ok', 48], ['nav a', 48]]) {
    const caixa = await page.locator(sel).first().boundingBox();
    assert.ok(caixa.height >= min, `${sel} tem ${caixa.height}px`);
  }
  await page.close();
});

test('menu_so_mostra_o_que_a_pessoa_pode_usar', async () => {
  const me = () => ({ nome: 'Ana', papel: 'gerente', apps: { clinica: true }, sistemas: [] });
  const { page } = await abrir({ me }, { hash: '#inicio' });
  await page.waitForSelector('.grade');
  const itens = await page.locator('nav a').allTextContents();
  assert.deepEqual(itens, ['Início', 'Minha ficha']);
  await page.close();
});

test('sistemas_exclui_apos_confirmar_e_recarrega_lista', async () => {
  let sistemas = [{ id: 'almox', rotulo: 'Almoxarifado', icone: '📦', ativo: true, funcoes: [] }];
  const { page, chamadas } = await abrir({
    sistema_listar: () => ({ sistemas }),
    sistema_excluir: (b) => {
      sistemas = sistemas.filter((s) => s.id !== b.id);
      return { ok: true };
    },
  }, { hash: '#sistemas' });
  await page.waitForSelector('[data-excluir="almox"]');
  page.once('dialog', (d) => d.dismiss());
  await page.click('[data-excluir="almox"]');
  assert.equal(chamadas.filter((c) => c.action === 'sistema_excluir').length, 0);
  page.once('dialog', (d) => d.accept());
  await page.click('[data-excluir="almox"]');
  await page.waitForSelector('text=Nenhum sistema novo conectado ainda.');
  assert.deepEqual(chamadas.find((c) => c.action === 'sistema_excluir'), { action: 'sistema_excluir', id: 'almox' });
  await page.close();
});

test('entrar_e_senha_mostram_logo_facaamigos_e_rotulo_so_email', async () => {
  const { page } = await abrir({ google_config: () => ({ client_id: '' }) }, { logado: false, hash: '#entrar' });
  await page.waitForSelector('#ident');
  assert.equal(await page.textContent('label[for="ident"]'), 'E-mail');
  assert.doesNotMatch(await page.textContent('main'), /ou CPF/i);
  const logoEntrar = page.locator('.cartao.entrada img.logo-entrada[src="/img/logo-facaamigos.png"]');
  assert.equal(await logoEntrar.count(), 1);
  assert.ok(await logoEntrar.evaluate((img) => img.complete && img.naturalWidth > 0));
  await page.click('a[href="#senha"]');
  await page.waitForSelector('#ident');
  assert.equal(await page.textContent('label[for="ident"]'), 'E-mail');
  assert.doesNotMatch(await page.textContent('main'), /ou CPF/i);
  const logoSenha = page.locator('.cartao.entrada img.logo-entrada[src="/img/logo-facaamigos.png"]');
  assert.equal(await logoSenha.count(), 1);
  assert.ok(await logoSenha.evaluate((img) => img.complete && img.naturalWidth > 0));
  await page.close();
});

test('topo_logado_mostra_logo_facaamigos', async () => {
  const { page } = await abrir(BASE, { hash: '#inicio' });
  await page.waitForSelector('.grade');
  const logoTopo = page.locator('#topo img.fa-logo-img[src="/img/logo-facaamigos.png"]');
  assert.equal(await logoTopo.count(), 1);
  assert.ok(await logoTopo.evaluate((img) => img.complete && img.naturalWidth > 0));
  await page.close();
});

test('primeiro_acesso_sem_ficha_redireciona_para_ficha_e_libera_apos_salvar', async () => {
  let temFicha = false;
  const me = () => ({ nome: 'Ana Souza', email: 'ana@t.com', papel: 'gerente', ficha: temFicha, apps: { clinica: true }, niveis: {}, sistemas: [] });
  const { page, chamadas } = await abrir({
    ...loginMock({ me }),
    ficha_ver: () => ({ ok: true, resumo: false, pessoa: { email: 'ana@t.com', nome: 'Ana Souza', cpf: null, data_nascimento: null, funcao: 'Recepcionista', unidade: 'Sede' }, ficha: null, lgpd_versao: '2026-12-1' }),
    ficha_salvar: () => { temFicha = true; return { ok: true }; },
    launch: () => ({ url: 'https://sistema.test/sso?t=1' }),
  }, { logado: false, hash: '#entrar?destino=clinica' });
  await entrar(page);
  await page.waitForSelector('#salvar-ficha');
  assert.match(await page.textContent('h1'), /Complete sua ficha/);
  // Menu enquanto não preenche só mostra "Minha ficha"
  assert.deepEqual(await page.locator('nav a').allTextContents(), ['Minha ficha']);
  assert.equal(chamadas.filter((c) => c.action === 'launch').length, 0);
  // Preenche a ficha e salva -> abre o destino (clinica) automaticamente
  await page.fill('#f-cpf', '52998224725');
  await page.fill('#f-nascimento', '01011990');
  await page.fill('#f-celular', '11912345678');
  await page.fill('#f-cep', '01310100');
  await page.waitForFunction(() => document.getElementById('f-logradouro').value === 'Av. Paulista');
  await page.fill('#f-numero', '100');
  await page.fill('#f-emergencia_nome', 'Maria');
  await page.fill('#f-emergencia_telefone', '11987654321');
  await page.click('[data-valor="clt"]');
  await page.check('#f-lgpd');
  await page.click('#salvar-ficha');
  await page.waitForURL('https://sistema.test/**');
  const salvo = chamadas.find((c) => c.action === 'ficha_salvar');
  assert.equal(salvo.cpf, '529.982.247-25');
  assert.equal(salvo.data_nascimento, '1990-01-01');
  assert.equal(salvo.ficha.vinculo, 'clt');
  assert.equal(salvo.ficha.lgpd_aceite, true);
  assert.deepEqual(chamadas.find((c) => c.action === 'launch'), { action: 'launch', app: 'clinica' });
  await page.close();
});
