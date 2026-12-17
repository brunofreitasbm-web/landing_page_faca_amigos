// Ficha pessoal no autocadastro: validação, aceite LGPD, visibilidade e auditoria.
import assert from "node:assert/strict";
import { A, TOKEN_GERENTE, TOKEN_OWNER, chamar, contaBase, sha } from "./hub_bootstrap.ts";

const ficha = (over: Record<string, unknown> = {}) => ({
  rg: "12.345.678-9", sexo: "feminino", celular: "(11) 91234-5678", email_pessoal: "Ana.Pessoal@Email.com", cep: "01310-100",
  logradouro: "Av. Paulista", numero: "1000", complemento: "ap 12", bairro: "Bela Vista", cidade: "São Paulo", uf: "sp",
  emergencia_nome: "Maria", emergencia_telefone: "11987654321", vinculo: "clt", admissao: "2026-12-01",
  funcao: "Recepcionista", unidade: "Unidade A", lgpd_aceite: true, ...over,
});
async function convite(email: string, cpf?: string) {
  const r = await chamar("convite_link_gerar", { destinatario_email: email, destinatario_nome: "Ana", ...(cpf ? { cpf } : {}), itens: [{ sistema: "financeiro", permissao: "operar" }] });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  return r.corpo.token as string;
}
const cad = (token: string, email: string, f: unknown, extra: Record<string, unknown> = {}) =>
  chamar("convite_cadastrar", { token, nome: "Ana Souza", data_nascimento: "1990-01-01", email, password: "SenhaForte@1", cpf: "52998224725", ficha: f, ...extra }, null);
const fichaDe = (email: string) => A.tabela("fa_gestao_fichas").find((f) => f.email === email);
async function entrar(email: string) {
  const token = (email.replace(/[^a-z]/g, "") + "c".repeat(64)).slice(0, 64).replace(/[^0-9a-f]/g, "c");
  A.tabela("fa_gestao_sessoes").push({ token_hash: await sha(token), email, expires_at: new Date(Date.now() + 3600_000).toISOString() });
  return token;
}

Deno.test("ficha_valida_grava_normalizada_e_registra_aceite", async () => {
  const t = await convite("f1@t.com");
  const r = await cad(t, "f1@t.com", ficha());
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const f = fichaDe("f1@t.com")!;
  assert.equal(f.celular, "11912345678");
  assert.equal(f.cep, "01310100");
  assert.equal(f.uf, "SP");
  assert.equal(f.email_pessoal, "ana.pessoal@email.com");
  assert.equal(f.vinculo, "clt");
  assert.equal(f.lgpd_versao, "2026-12-1");
  assert.ok(f.lgpd_aceite_em);
  const c = A.tabela("fa_gestao_contas").find((x) => x.email === "f1@t.com")!;
  assert.equal(c.funcao, "Recepcionista");
  assert.equal(c.unidade, "Unidade A");
});

Deno.test("ficha_sem_aceite_lgpd_e_recusada_e_o_convite_fica_livre", async () => {
  const t = await convite("f2@t.com");
  const r = await cad(t, "f2@t.com", ficha({ lgpd_aceite: false }));
  assert.equal(r.status, 400);
  assert.equal(fichaDe("f2@t.com"), undefined);
  assert.equal(A.tabela("fa_gestao_convites").find((l) => l.destinatario_email === "f2@t.com")!.usado_em ?? null, null);
});

for (const [nome, over, msg] of [
  ["celular", { celular: "123" }, "informe o celular com DDD"],
  ["cep", { cep: "1234" }, "informe o CEP com 8 números"],
  ["uf", { uf: "XX" }, "escolha o estado (UF)"],
  ["vinculo", { vinculo: "outro" }, "escolha o tipo de vínculo"],
  ["emergencia", { emergencia_telefone: "" }, "informe o nome e o telefone do contato de emergência"],
  ["endereco", { numero: "" }, "complete o endereço (rua, número, bairro e cidade)"],
  ["email pessoal", { email_pessoal: "sem-arroba" }, "o e-mail pessoal parece incorreto"],
  ["admissao", { admissao: "31/12/2026" }, "data de admissão inválida"],
  ["conselho-sem-numero", { conselho_tipo: "CRP" }, "informe o tipo e o número do conselho (ex.: CRP 01/00100)"],
  ["conselho-sem-tipo", { conselho_numero: "01/00100" }, "informe o tipo e o número do conselho (ex.: CRP 01/00100)"],
  ["conselho-uf", { conselho_tipo: "CRP", conselho_numero: "01/00100", conselho_uf: "XX" }, "escolha o estado do conselho (UF)"],
] as Array<[string, Record<string, unknown>, string]>) {
  Deno.test(`ficha_invalida_${nome.replace(" ", "_")}_e_recusada`, async () => {
    const email = `inv-${nome.replace(" ", "")}@t.com`;
    const t = await convite(email);
    const r = await cad(t, email, ficha(over));
    assert.equal(r.status, 400);
    assert.equal(r.corpo.error, msg);
    assert.equal(A.tabela("fa_gestao_contas").find((c) => c.email === email), undefined);
  });
}

Deno.test("cadastro_sem_ficha_continua_valido", async () => {
  const t = await convite("f3@t.com", "39053344705");
  const r = await chamar("convite_cadastrar", { token: t, nome: "Ana Souza", data_nascimento: "1990-01-01", email: "f3@t.com", password: "SenhaForte@1" }, null);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(fichaDe("f3@t.com"), undefined);
});

Deno.test("ficha_ver_propria_completa_sem_auditoria", async () => {
  const t = await entrar("f1@t.com");
  const antes = A.tabela("fa_gestao_auditoria").filter((a) => a.evento === "ficha_vista").length;
  const r = await chamar("ficha_ver", {}, t);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.resumo, false);
  assert.equal(r.corpo.ficha.rg, "12.345.678-9");
  assert.equal(A.tabela("fa_gestao_auditoria").filter((a) => a.evento === "ficha_vista").length, antes);
});

Deno.test("ficha_ver_do_owner_e_completa_e_auditada", async () => {
  const r = await chamar("ficha_ver", { email: "f1@t.com" }, TOKEN_OWNER);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.resumo, false);
  assert.equal(r.corpo.ficha.emergencia_nome, "Maria");
  assert.ok(A.tabela("fa_gestao_auditoria").some((a) => a.evento === "ficha_vista" && a.email === "f1@t.com"));
});

Deno.test("ficha_ver_de_outra_pessoa_sem_poder_e_negada", async () => {
  const r = await chamar("ficha_ver", { email: "f1@t.com" }, TOKEN_GERENTE);
  assert.equal(r.status, 403);
  assert.equal(r.corpo.ficha, undefined);
});

Deno.test("ficha_ver_do_gestor_da_clinica_e_so_resumo", async () => {
  A.tabela("fa_gestao_contas").push(contaBase({ email: "chefe@t.com", email_codigo: "chefe@t.com", nome: "Chefe" }));
  A.tabela("fa_gestao_permissoes").push({ email: "chefe@t.com", modulo: "clinica", nivel: "admin" });
  const t = await entrar("chefe@t.com");
  const r = await chamar("ficha_ver", { email: "f1@t.com" }, t);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.resumo, true);
  assert.deepEqual(Object.keys(r.corpo.contato).sort(), ["celular", "email_pessoal"]);
  assert.equal(r.corpo.pessoa.cpf, undefined);
  assert.equal(r.corpo.ficha, undefined);
});

Deno.test("ficha_salvar_corrige_a_propria_ficha_sem_novo_aceite", async () => {
  const t = await entrar("f1@t.com");
  const aceiteAntes = fichaDe("f1@t.com")!.lgpd_aceite_em;
  const r = await chamar("ficha_salvar", { ficha: ficha({ celular: "21999998888", lgpd_aceite: false }) }, t);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(fichaDe("f1@t.com")!.celular, "21999998888");
  assert.equal(fichaDe("f1@t.com")!.lgpd_aceite_em, aceiteAntes);
  assert.ok(A.tabela("fa_gestao_auditoria").some((a) => a.evento === "ficha_atualizada" && a.email === "f1@t.com"));
});

Deno.test("contas_listar_marca_quem_tem_ficha", async () => {
  const r = await chamar("contas_listar", {}, TOKEN_OWNER);
  assert.equal(r.corpo.contas.find((c: { email: string }) => c.email === "f1@t.com").ficha, true);
  assert.equal(r.corpo.contas.find((c: { email: string }) => c.email === "gerente@t.com").ficha, false);
});

Deno.test("ficha_com_conselho_grava_normalizado", async () => {
  const t = await convite("f9@t.com", "71428793860");
  const r = await cad(t, "f9@t.com", ficha({ conselho_tipo: " crp ", conselho_numero: "01/00100", conselho_uf: "pa" }), { cpf: "71428793860" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const f = fichaDe("f9@t.com")!;
  assert.equal(f.conselho_tipo, "CRP");
  assert.equal(f.conselho_numero, "01/00100");
  assert.equal(f.conselho_uf, "PA");
});

Deno.test("ficha_sem_conselho_continua_valida", async () => {
  const t = await convite("f10@t.com", "11144477735");
  const r = await cad(t, "f10@t.com", ficha(), { cpf: "11144477735" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(fichaDe("f10@t.com")!.conselho_tipo, null);
});
