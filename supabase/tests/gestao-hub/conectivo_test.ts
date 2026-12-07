// Conectivo: cadastro de sistemas, ticket de uso único e troca servidor a servidor.
import assert from "node:assert/strict";
import { A, TOKEN_GERENTE, TOKEN_OWNER, chamar, contaBase, sha } from "./hub_bootstrap.ts";

const sistemaNovo = { rotulo: "Almoxarifado", url_entrada: "https://almox.example.com/entrar", icone: "📦" };
let chave = "";

async function lancar(token: string, id = "almoxarifado") {
  const r = await chamar("launch", { app: id }, token);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  return new URL(r.corpo.url).searchParams.get("ticket")!;
}
async function sessaoDe(email: string) {
  const token = ("e" + email.length + "d").padEnd(64, "d");
  A.tabela("fa_gestao_sessoes").push({ token_hash: await sha(token), email, expires_at: new Date(Date.now() + 3600_000).toISOString() });
  return token;
}
const trocar = (ticket: string, over: Record<string, unknown> = {}, ip = "10.0.0.9") =>
  chamar("sso_trocar", { sistema: "almoxarifado", chave, ticket, ...over }, null, { "x-forwarded-for": ip });

Deno.test("so_owner_cadastra_sistema", async () => {
  assert.equal((await chamar("sistema_cadastrar", sistemaNovo, TOKEN_GERENTE)).status, 403);
  assert.equal((await chamar("sistema_cadastrar", sistemaNovo, null)).status, 401);
});

Deno.test("cadastro_devolve_chave_uma_vez_e_guarda_so_o_hash", async () => {
  const r = await chamar("sistema_cadastrar", sistemaNovo, TOKEN_OWNER);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  chave = r.corpo.chave;
  assert.equal(r.corpo.sistema.id, "almoxarifado");
  const linha = A.tabela("fa_gestao_sistemas").find((s) => s.id === "almoxarifado")!;
  assert.equal(linha.chave_hash, await sha(chave));
  assert.ok(!JSON.stringify(linha).includes(chave));
  const l = await chamar("sistema_listar", {}, TOKEN_OWNER);
  assert.ok(!JSON.stringify(l.corpo).includes(chave));
  assert.ok(!JSON.stringify(l.corpo).includes("chave_hash"));
});

Deno.test("cadastro_recusa_codigo_de_sistema_nativo_url_ruim_e_repetido", async () => {
  assert.equal((await chamar("sistema_cadastrar", { ...sistemaNovo, id: "clinica" }, TOKEN_OWNER)).status, 409);
  assert.equal((await chamar("sistema_cadastrar", { ...sistemaNovo, rotulo: "Outro", url_entrada: "http://inseguro.example.com" }, TOKEN_OWNER)).status, 400);
  assert.equal((await chamar("sistema_cadastrar", { ...sistemaNovo, rotulo: "Outro", url_entrada: "javascript:alert(1)" }, TOKEN_OWNER)).status, 400);
  assert.equal((await chamar("sistema_cadastrar", sistemaNovo, TOKEN_OWNER)).status, 409);
});

Deno.test("sistema_novo_aparece_no_disjuntor_e_no_convite", async () => {
  assert.equal((await chamar("disjuntor_estado", {}, null)).corpo.estado.almoxarifado, true);
  const r = await chamar("convite_link_gerar", { destinatario_email: "c1@t.com", itens: [{ sistema: "almoxarifado", permissao: "ver" }] }, TOKEN_OWNER);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.itens[0].sistema_nome, "Almoxarifado");
  assert.equal(r.corpo.itens[0].nivel, "ver");
});

Deno.test("cadastro_por_convite_dá_a_permissao_no_sistema_novo", async () => {
  const g = await chamar("convite_link_gerar", { destinatario_email: "c2@t.com", cpf: "39053344705", itens: [{ sistema: "almoxarifado", permissao: "operar" }] }, TOKEN_OWNER);
  const r = await chamar("convite_cadastrar", { token: g.corpo.token, nome: "Pessoa C", data_nascimento: "1990-01-01", email: "c2@t.com", password: "SenhaForte@1" }, null);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.sistema, "almoxarifado");
  assert.equal(A.tabela("fa_gestao_permissoes").find((p) => p.email === "c2@t.com" && p.modulo === "almoxarifado")?.nivel, "operar");
});

Deno.test("launch_usa_so_a_url_cadastrada_e_o_ticket_vale_60s", async () => {
  const r = await chamar("launch", { app: "almoxarifado", url: "https://evil.example.com" }, TOKEN_OWNER);
  assert.equal(r.status, 200);
  assert.ok(r.corpo.url.startsWith("https://almox.example.com/entrar?ticket="));
  const t = A.tabela("fa_gestao_conectivo_tickets").at(-1)!;
  const ttl = new Date(t.expira_em).getTime() - Date.now();
  assert.ok(ttl > 50_000 && ttl <= 60_000);
  assert.equal(t.permissao, "admin"); // owner
});

Deno.test("launch_sem_permissao_e_negado", async () => {
  const r = await chamar("launch", { app: "almoxarifado" }, TOKEN_GERENTE);
  assert.equal(r.status, 403);
});

Deno.test("troca_devolve_pessoa_e_cargo_sem_permissao_generica_e_so_vale_uma_vez", async () => {
  A.tabela("fa_gestao_contas").find((c) => c.email === "c2@t.com")!.funcao = "Almoxarife";
  const t = await lancar(await sessaoDe("c2@t.com"));
  const r = await trocar(t);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.email, "c2@t.com");
  assert.equal(r.corpo.permissao, undefined); // ver/operar/admin não saem mais do Hub
  assert.equal(r.corpo.cargo, "Almoxarife");
  assert.equal(r.corpo.funcao, null); // sistema sem catálogo de funções publicado
  assert.equal(r.corpo.senha_hash, undefined);
  const de_novo = await trocar(t);
  assert.equal(de_novo.status, 401);
  assert.equal(de_novo.corpo.error, "ticket inválido ou expirado");
  assert.ok(A.tabela("fa_gestao_auditoria").some((a) => a.evento === "conectivo_troca" && a.email === "c2@t.com"));
});

Deno.test("falhas_devolvem_o_mesmo_erro_generico", async () => {
  const t = await lancar(TOKEN_OWNER);
  const erros = [
    await trocar(t, { chave: "hubk_errada" }, "10.0.1.1"),
    await trocar("0".repeat(64), {}, "10.0.1.2"),
    await trocar(t, { sistema: "clinica" }, "10.0.1.3"),
    await trocar(t, { sistema: "" }, "10.0.1.4"),
  ];
  for (const e of erros) {
    assert.equal(e.status, 401);
    assert.equal(e.corpo.error, "ticket inválido ou expirado");
  }
  assert.equal((await trocar(t, {}, "10.0.1.5")).status, 200); // o ticket continua bom depois das tentativas erradas
});

Deno.test("ticket_expirado_e_recusado", async () => {
  const t = await lancar(TOKEN_OWNER);
  const linha = A.tabela("fa_gestao_conectivo_tickets").find((x) => x.ticket_hash === undefined ? false : true)!;
  void linha;
  A.tabela("fa_gestao_conectivo_tickets").at(-1)!.expira_em = new Date(Date.now() - 1000).toISOString();
  assert.equal((await trocar(t, {}, "10.0.2.1")).status, 401);
});

Deno.test("pessoa_desativada_depois_do_clique_nao_entra", async () => {
  const t = await lancar(await sessaoDe("c2@t.com"));
  A.tabela("fa_gestao_contas").find((c) => c.email === "c2@t.com")!.ativo = false;
  assert.equal((await trocar(t, {}, "10.0.3.1")).status, 401);
  A.tabela("fa_gestao_contas").find((c) => c.email === "c2@t.com")!.ativo = true;
});

Deno.test("permissao_retirada_depois_do_clique_nao_entra", async () => {
  const t = await lancar(await sessaoDe("c2@t.com"));
  const i = A.tabela("fa_gestao_permissoes").findIndex((p) => p.email === "c2@t.com" && p.modulo === "almoxarifado");
  const [removida] = A.tabela("fa_gestao_permissoes").splice(i, 1);
  assert.equal((await trocar(t, {}, "10.0.4.1")).status, 401);
  A.tabela("fa_gestao_permissoes").push(removida);
});

Deno.test("sistema_desligado_recusa_troca_e_launch_e_some_do_estado", async () => {
  const t = await lancar(TOKEN_OWNER);
  assert.equal((await chamar("sistema_desligar", { id: "almoxarifado" }, TOKEN_OWNER)).status, 200);
  assert.equal((await trocar(t, {}, "10.0.5.1")).status, 401);
  assert.equal((await chamar("launch", { app: "almoxarifado" }, TOKEN_OWNER)).status, 400);
  assert.equal((await chamar("disjuntor_estado", {}, null)).corpo.estado.almoxarifado, undefined);
  await chamar("sistema_desligar", { id: "almoxarifado", ativo: true }, TOKEN_OWNER);
});

Deno.test("nova_chave_invalida_a_antiga", async () => {
  const antiga = chave;
  const r = await chamar("sistema_nova_chave", { id: "almoxarifado" }, TOKEN_OWNER);
  assert.equal(r.status, 200);
  chave = r.corpo.chave;
  assert.notEqual(chave, antiga);
  const t = await lancar(TOKEN_OWNER);
  assert.equal((await trocar(t, { chave: antiga }, "10.0.6.1")).status, 401);
  assert.equal((await trocar(t, {}, "10.0.6.2")).status, 200);
});

Deno.test("limite_de_tentativas_por_ip_devolve_429", async () => {
  let ultimo = 0;
  for (let i = 0; i < 40; i++) ultimo = (await trocar("1".repeat(64), { chave: "x" }, "10.9.9.9")).status;
  assert.equal(ultimo, 429);
});

Deno.test("me_lista_os_sistemas_cadastrados_que_a_pessoa_pode_abrir", async () => {
  const dono = await chamar("me", {}, TOKEN_OWNER);
  assert.ok(dono.corpo.sistemas.some((s: { id: string; nivel: string }) => s.id === "almoxarifado" && s.nivel === "admin"));
  const pessoa = await chamar("me", {}, await sessaoDe("c2@t.com"));
  assert.deepEqual(pessoa.corpo.sistemas.map((s: { id: string; nivel: string }) => [s.id, s.nivel]), [["almoxarifado", "operar"]]);
  const sem = await chamar("me", {}, TOKEN_GERENTE);
  assert.deepEqual(sem.corpo.sistemas, []);
});

Deno.test("conta_salvar_aceita_permissao_em_sistema_cadastrado", async () => {
  A.tabela("fa_gestao_contas").push(contaBase({ email: "c9@t.com", email_codigo: "c9@t.com", nome: "C9" }));
  const r = await chamar("conta_salvar", { email: "c9@t.com", nome: "C9", papel: "gerente", permissoes: { almoxarifado: "ver" }, provisionar: false }, TOKEN_OWNER);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(A.tabela("fa_gestao_permissoes").find((p) => p.email === "c9@t.com")?.nivel, "ver");
  const l = await chamar("contas_listar", {}, TOKEN_OWNER);
  assert.ok(l.corpo.modulos.some((m: { id: string }) => m.id === "almoxarifado"));
});

Deno.test("funcoes_publicadas_pelo_sistema_viram_a_funcao_do_ticket", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    assert.equal(String(url), "https://almox.example.com/api/hub/funcoes");
    return new Response(JSON.stringify({ funcoes: [{ id: "estoquista", rotulo: "Estoquista" }, { id: "chefe", rotulo: "Chefe" }] }));
  }) as typeof fetch;
  try {
    assert.equal((await chamar("sistema_sincronizar", { id: "almoxarifado" }, TOKEN_GERENTE)).status, 403);
    const s = await chamar("sistema_sincronizar", { id: "almoxarifado" }, TOKEN_OWNER);
    assert.equal(s.status, 200, JSON.stringify(s.corpo));
    const l = await chamar("contas_listar", {}, TOKEN_OWNER);
    assert.deepEqual(l.corpo.modulos.find((m: { id: string }) => m.id === "almoxarifado").papeis.map((f: { id: string }) => f.id), ["estoquista", "chefe"]);
    // Função fora do catálogo é recusada no convite; a do catálogo vai para o ticket.
    const ruim = await chamar("convite_link_gerar", { destinatario_email: "c7@t.com", itens: [{ sistema: "almoxarifado", papel: "dono" }] }, TOKEN_OWNER);
    assert.equal(ruim.status, 400);
    A.tabela("fa_gestao_contas").push(contaBase({ email: "c8chefe@t.com", email_codigo: "c8chefe@t.com", nome: "C8" }));
    const ok = await chamar("conta_salvar", { email: "c8chefe@t.com", nome: "C8", papel: "gerente", permissoes: { almoxarifado: "operar" }, papeis: { almoxarifado: "chefe" }, provisionar: false }, TOKEN_OWNER);
    assert.equal(ok.status, 200, JSON.stringify(ok.corpo));
    const r = await trocar(await lancar(await sessaoDe("c8chefe@t.com")), {}, "10.0.2.1");
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.funcao, "chefe");
    assert.equal(r.corpo.permissao, undefined);
  } finally {
    globalThis.fetch = original;
  }
});

Deno.test("sistema_excluir_remove_sistema_e_rastro_e_recusa_gerente", async () => {
  assert.equal((await chamar("sistema_excluir", { id: "almoxarifado" }, TOKEN_GERENTE)).status, 403);
  const ex = await chamar("sistema_excluir", { id: "almoxarifado" }, TOKEN_OWNER);
  assert.equal(ex.status, 200, JSON.stringify(ex.corpo));
  assert.equal(A.tabela("fa_gestao_sistemas").some((s) => s.id === "almoxarifado"), false);
  assert.equal(A.tabela("fa_gestao_permissoes").some((p) => p.modulo === "almoxarifado"), false);
  assert.equal(A.tabela("fa_gestao_conectivo_tickets").some((t) => t.sistema === "almoxarifado"), false);
  assert.equal((await chamar("sistema_excluir", { id: "almoxarifado" }, TOKEN_OWNER)).status, 404);
});
