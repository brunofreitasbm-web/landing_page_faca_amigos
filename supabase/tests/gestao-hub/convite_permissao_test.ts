// Convite da v2: permissão escolhida por sistema, CPF opcional no convite e exigido no autocadastro.
// Rodar: deno test --no-check --config supabase/tests/gestao-hub/deno.json --allow-env --allow-net=none --allow-read supabase/tests/gestao-hub
import assert from "node:assert/strict";
import { A, chamar } from "./hub_bootstrap.ts";

const gerar = (over: Record<string, unknown>) => chamar("convite_link_gerar", { destinatario_nome: "Pessoa", ...over });
const itensDe = (email: string) => {
  const conv = A.tabela("fa_gestao_convites").find((l) => l.destinatario_email === email)!;
  return A.tabela("fa_gestao_convite_itens").filter((i) => i.convite_id === conv.id);
};
const cad = (token: string, email: string, extra: Record<string, unknown> = {}) => ({
  token, nome: "Pessoa Teste", data_nascimento: "1990-01-01", email, password: "SenhaForte@1", ...extra,
});

Deno.test("permissao_por_item_grava_o_nivel_escolhido", async () => {
  const r = await gerar({
    destinatario_email: "p1@t.com",
    itens: [{ sistema: "financeiro", permissao: "ver" }, { sistema: "porto", permissao: "admin", escopo: "porto" }],
  });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const itens = itensDe("p1@t.com");
  assert.equal(itens.find((i) => i.modulo === "financeiro")!.nivel, "ver");
  assert.equal(itens.find((i) => i.modulo === "porto")!.nivel, "admin");
});

Deno.test("sem_permissao_mantem_operar", async () => {
  const r = await gerar({ destinatario_email: "p2@t.com", itens: [{ sistema: "financeiro" }] });
  assert.equal(r.status, 200);
  assert.equal(itensDe("p2@t.com")[0].nivel, "operar");
});

Deno.test("permissao_invalida_cai_em_operar", async () => {
  const r = await gerar({ destinatario_email: "p3@t.com", itens: [{ sistema: "financeiro", permissao: "dono" }] });
  assert.equal(r.status, 200);
  assert.equal(itensDe("p3@t.com")[0].nivel, "operar");
});

Deno.test("papel_nativo_deriva_da_permissao", async () => {
  const r = await gerar({
    destinatario_email: "p4@t.com",
    itens: [{ sistema: "clinica", permissao: "ver", unidades: ["Unidade A"] }, { sistema: "playground", permissao: "admin" }],
  });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const itens = itensDe("p4@t.com");
  assert.equal(itens.find((i) => i.modulo === "clinica")!.papel_nativo, "recepcao");
  assert.equal(itens.find((i) => i.modulo === "playground")!.papel_nativo, "GERENTE");
});

Deno.test("papel_explicito_vence_a_derivacao", async () => {
  const r = await gerar({ destinatario_email: "p5@t.com", itens: [{ sistema: "clinica", permissao: "ver", papel: "supervisor" }] });
  assert.equal(r.status, 200);
  assert.equal(itensDe("p5@t.com")[0].papel_nativo, "supervisor");
});

Deno.test("sistema_com_catalogo_sem_papel_e_sem_permissao_continua_recusado", async () => {
  const r = await gerar({ destinatario_email: "p6@t.com", itens: [{ sistema: "playground" }] });
  assert.equal(r.status, 400);
});

Deno.test("convite_sem_cpf_e_aceito_e_o_cadastro_exige_cpf", async () => {
  const r = await gerar({ destinatario_email: "p7@t.com", itens: [{ sistema: "financeiro" }] });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const consulta = await chamar("convite_consultar", { token: r.corpo.token }, null);
  assert.equal(consulta.corpo.convite.precisa_cpf, true);
  const sem = await chamar("convite_cadastrar", cad(r.corpo.token, "p7@t.com"), null);
  assert.equal(sem.status, 400);
  assert.equal(sem.corpo.error, "informe um CPF válido");
  const invalido = await chamar("convite_cadastrar", cad(r.corpo.token, "p7@t.com", { cpf: "11111111111" }), null);
  assert.equal(invalido.status, 400);
  assert.equal(A.tabela("fa_gestao_convites").find((l) => l.destinatario_email === "p7@t.com")!.usado_em ?? null, null);
  const ok = await chamar("convite_cadastrar", cad(r.corpo.token, "p7@t.com", { cpf: "529.982.247-25" }), null);
  assert.equal(ok.status, 200, JSON.stringify(ok.corpo));
  assert.equal(A.tabela("fa_gestao_contas").find((c) => c.email === "p7@t.com")!.cpf, "52998224725");
});

Deno.test("cpf_ja_cadastrado_no_autocadastro_e_recusado", async () => {
  A.tabela("fa_gestao_contas").find((c) => c.email === "gerente@t.com")!.cpf = "52998224725";
  const r = await gerar({ destinatario_email: "p8@t.com", itens: [{ sistema: "financeiro" }] });
  const res = await chamar("convite_cadastrar", cad(r.corpo.token, "p8@t.com", { cpf: "52998224725" }), null);
  assert.equal(res.status, 409);
  assert.equal(A.tabela("fa_gestao_convites").find((l) => l.destinatario_email === "p8@t.com")!.usado_em ?? null, null);
});

Deno.test("cpf_diferente_do_convite_e_recusado", async () => {
  const r = await gerar({ destinatario_email: "p9@t.com", cpf: "39053344705", itens: [{ sistema: "financeiro" }] });
  const res = await chamar("convite_cadastrar", cad(r.corpo.token, "p9@t.com", { cpf: "52998224725" }), null);
  assert.equal(res.status, 400);
});

Deno.test("conta_salvar_com_derivar_papeis_usa_a_tabela_e_respeita_papel_dito", async () => {
  A.tabela("fa_gestao_contas").push({ email: "dv@t.com", email_codigo: "dv@t.com", nome: "Dv", papel: "gerente", ativo: true, auth_modo: "hub" });
  const r = await chamar("conta_salvar", {
    email: "dv@t.com", nome: "Dv", papel: "gerente", permissoes: { clinica: "ver", playground: "operar" },
    papeis: { playground: "GERENTE" }, derivar_papeis: true, provisionar: false,
  });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const p = (m: string) => A.tabela("fa_gestao_permissoes").find((x) => x.email === "dv@t.com" && x.modulo === m)!;
  assert.equal(p("clinica").papel_nativo, "recepcao");
  assert.equal(p("playground").papel_nativo, "GERENTE");
});

Deno.test("playground_avaliador_so_vem_quando_pedido_e_nunca_pela_permissao", async () => {
  const r = await gerar({ destinatario_email: "av1@t.com", itens: [{ sistema: "playground", permissao: "operar", papel: "AVALIADOR" }] });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const it = itensDe("av1@t.com")[0];
  assert.equal(it.papel_nativo, "AVALIADOR");
  assert.equal(it.nivel, "operar");
  // Sem papel explícito, nenhuma permissão deriva AVALIADOR.
  for (const permissao of ["ver", "operar", "admin"]) {
    const e = `av-${permissao}@t.com`;
    assert.equal((await gerar({ destinatario_email: e, itens: [{ sistema: "playground", permissao }] })).status, 200);
    assert.notEqual(itensDe(e)[0].papel_nativo, "AVALIADOR");
  }
});
