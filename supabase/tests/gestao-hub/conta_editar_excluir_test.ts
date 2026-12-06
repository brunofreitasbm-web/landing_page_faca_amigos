// Editar e excluir pessoa (só owner). A exclusão apaga tudo da pessoa, inclusive a auditoria, e deixa um
// registro sem dados pessoais.
// Rodar: deno test --no-check --config supabase/tests/gestao-hub/deno.json --allow-env --allow-net=none --allow-read supabase/tests/gestao-hub
import assert from "node:assert/strict";
import { A, chamar, contaBase, TOKEN_GERENTE } from "./hub_bootstrap.ts";

const nova = (email: string, over: Record<string, unknown> = {}) => {
  A.tabela("fa_gestao_contas").push(contaBase({ email, email_codigo: email, nome: "Pessoa " + email, cpf: "52998224725", ...over }));
};
const contas = () => A.tabela("fa_gestao_contas");

Deno.test("editar_so_o_owner_e_troca_nome_funcao_unidade", async () => {
  nova("ed1@t.com");
  assert.equal((await chamar("conta_editar", { email: "ed1@t.com", nome: "X" }, TOKEN_GERENTE)).status, 403);
  const r = await chamar("conta_editar", { email: "ed1@t.com", nome: "Nome Novo", funcao: "Recepção", unidade: "Unidade A" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const c = contas().find((l) => l.email === "ed1@t.com")!;
  assert.deepEqual([c.nome, c.funcao, c.unidade], ["Nome Novo", "Recepção", "Unidade A"]);
  assert.ok(A.tabela("fa_gestao_auditoria").some((l) => l.evento === "conta_editada" && l.email === "ed1@t.com"));
});

Deno.test("editar_sem_campo_nome_vazio_ou_nada_e_recusado", async () => {
  nova("ed2@t.com");
  assert.equal((await chamar("conta_editar", { email: "ed2@t.com" })).status, 400);
  assert.equal((await chamar("conta_editar", { email: "ed2@t.com", nome: "  " })).status, 400);
});

Deno.test("editar_login_valida_e_nao_deixa_repetir_o_de_outra_conta", async () => {
  nova("ed3@t.com");
  nova("ed4@t.com", { login_email: "ocupado@t.com" });
  assert.equal((await chamar("conta_editar", { email: "ed3@t.com", login_email: "invalido" })).status, 400);
  assert.equal((await chamar("conta_editar", { email: "ed3@t.com", login_email: "OCUPADO@t.com" })).status, 409);
  const ok = await chamar("conta_editar", { email: "ed3@t.com", login_email: "Novo@T.com" });
  assert.equal(ok.status, 200, JSON.stringify(ok.corpo));
  assert.equal(contas().find((l) => l.email === "ed3@t.com")!.login_email, "novo@t.com");
});

Deno.test("editar_login_de_conta_da_clinica_e_recusado", async () => {
  nova("ed5@t.com", { auth_modo: "clinica" });
  assert.equal((await chamar("conta_editar", { email: "ed5@t.com", login_email: "x@t.com" })).status, 400);
});

Deno.test("excluir_exige_owner_email_certo_e_protege_owner_e_si_mesmo", async () => {
  nova("ex1@t.com");
  assert.equal((await chamar("conta_excluir", { email: "ex1@t.com", confirmar: "ex1@t.com" }, TOKEN_GERENTE)).status, 403);
  assert.equal((await chamar("conta_excluir", { email: "ex1@t.com", confirmar: "outro@t.com" })).status, 400);
  assert.equal((await chamar("conta_excluir", { email: "ex1@t.com" })).status, 400);
  assert.equal((await chamar("conta_excluir", { email: "bruno@t.com", confirmar: "bruno@t.com" })).status, 400);
  nova("ex2@t.com", { papel: "owner" });
  assert.equal((await chamar("conta_excluir", { email: "ex2@t.com", confirmar: "ex2@t.com" })).status, 400);
  assert.ok(contas().some((l) => l.email === "ex1@t.com"));
});

Deno.test("excluir_apaga_conta_convites_pessoa_e_auditoria_e_deixa_so_o_registro_neutro", async () => {
  nova("ex3@t.com", { cpf: "11144477735" });
  nova("ex4@t.com", { cpf: "52998224725" });
  A.tabela("fa_gestao_permissoes").push({ email: "ex3@t.com", modulo: "rh", nivel: "operar" });
  A.tabela("fa_gestao_pessoas").push({ cpf: "11144477735", email_real: "ex3@t.com", nome: "Ex Três" }, { cpf: "52998224725", email_real: "ex4@t.com", nome: "Ex Quatro" });
  A.tabela("fa_gestao_pessoa_contas").push({ id: "pc1", cpf: "11144477735", hub_email: "ex3@t.com" });
  A.tabela("fa_gestao_convites").push(
    { id: "cv1", destinatario_email: "ex3@t.com", cpf: null },
    { id: "cv2", destinatario_email: "x@t.com", usado_por: "ex3@t.com" },
    { id: "cv3", destinatario_email: "ex4@t.com" },
  );
  A.tabela("fa_gestao_convite_itens").push({ convite_id: "cv1", modulo: "rh" }, { convite_id: "cv3", modulo: "rh" });
  A.tabela("fa_gestao_auditoria").push(
    { evento: "usuario_cadastrado_convite", email: "ex3@t.com", detalhe: null },
    { evento: "convite_link_gerado", email: "bruno@t.com", detalhe: "para ex3@t.com" },
    { evento: "convite_link_gerado", email: "bruno@t.com", detalhe: "para ex4@t.com" },
  );
  const r = await chamar("conta_excluir", { email: "ex3@t.com", confirmar: "Ex3@T.com" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.ok(!contas().some((l) => l.email === "ex3@t.com"));
  assert.ok(contas().some((l) => l.email === "ex4@t.com"), "outra pessoa não é tocada");
  assert.deepEqual(A.tabela("fa_gestao_convites").map((l) => l.id), ["cv3"]);
  assert.deepEqual(A.tabela("fa_gestao_convite_itens").map((l) => l.convite_id), ["cv3"]);
  assert.ok(!A.tabela("fa_gestao_pessoas").some((l) => l.cpf === "11144477735"));
  assert.ok(A.tabela("fa_gestao_pessoas").some((l) => l.cpf === "52998224725"));
  const aud = A.tabela("fa_gestao_auditoria");
  assert.ok(!aud.some((l) => l.email === "ex3@t.com" || String(l.detalhe ?? "").includes("ex3@t.com")));
  assert.ok(aud.some((l) => String(l.detalhe ?? "").includes("ex4@t.com")), "auditoria de outra pessoa fica");
  const fato = aud.find((l) => l.evento === "conta_excluida")!;
  assert.equal(fato.email, "bruno@t.com");
  assert.ok(!JSON.stringify(fato).includes("ex3"));
});
