// Perfil da Clínica recebe do Hub o nome completo, CPF, nascimento, telefone e conselho (CRP).
// O gatilho de auth.users da Clínica cria o perfil só com o início do e-mail como nome.
import assert from "node:assert/strict";
import { A, B, chamar, contaBase } from "./hub_bootstrap.ts";

const perfil = (email: string) => B.tabela("profiles").find((l) => l.email === email);

function semearClinica(email: string, extra: Record<string, unknown> = {}) {
  const id = crypto.randomUUID();
  B.usuarios.push({ id, email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(), last_sign_in_at: null, banned_until: null });
  B.tabela("profiles").push({ id, email, role: "terapeuta", active: true, full_name: "Ana.Clinica", ...extra });
}
function semearHub(email: string, extra: Record<string, unknown> = {}, ficha: Record<string, unknown> | null = null) {
  A.tabela("fa_gestao_contas").push(contaBase({
    email, email_codigo: email, nome: "Ana Clara Souza", clinica_email: email, cpf: "52998224725", data_nascimento: "1990-02-03", ...extra,
  }));
  if (ficha) A.tabela("fa_gestao_fichas").push({ email, celular: "11912345678", conselho_tipo: "CRP", conselho_numero: "01/00100", conselho_uf: "PA", ...ficha });
}
const provisionar = (email: string) => chamar("conta_provisionar", { email });

Deno.test("perfil criado pelo gatilho recebe nome completo, CPF, nascimento, telefone e CRP do Hub", async () => {
  semearClinica("ana.clinica@t.com");
  semearHub("ana.clinica@t.com", {}, {});
  A.tabela("fa_gestao_permissoes").push({ email: "ana.clinica@t.com", modulo: "clinica", nivel: "operar", papel_nativo: "terapeuta", escopo: null, unidades: [] });
  const r = await provisionar("ana.clinica@t.com");
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const p = perfil("ana.clinica@t.com")!;
  assert.equal(p.full_name, "Ana Clara Souza");
  assert.equal(p.cpf, "52998224725");
  assert.equal(p.birth_date, "1990-02-03");
  assert.equal(p.phone, "11912345678");
  assert.equal(p.council_type, "CRP");
  assert.equal(p.council_number, "01/00100");
  assert.equal(p.council_uf, "PA");
});

Deno.test("nome ajustado à mão na Clínica e dados já preenchidos não são sobrescritos", async () => {
  semearClinica("cris.clinica@t.com", { full_name: "Cris (gestora)", birth_date: "1991-01-01", council_type: "CRM" });
  semearHub("cris.clinica@t.com", { nome: "Cristina Alves", data_nascimento: "1990-02-03" }, { conselho_tipo: "CRP" });
  A.tabela("fa_gestao_permissoes").push({ email: "cris.clinica@t.com", modulo: "clinica", nivel: "operar", papel_nativo: "terapeuta", escopo: null, unidades: [] });
  const r = await provisionar("cris.clinica@t.com");
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const p = perfil("cris.clinica@t.com")!;
  assert.equal(p.full_name, "Cris (gestora)");
  assert.equal(p.birth_date, "1991-01-01");
  assert.equal(p.council_type, "CRM");
  assert.equal(p.cpf, "52998224725"); // vazio na Clínica: este sim é preenchido
});

Deno.test("nome provisório do e-mail com ponto também é trocado pelo nome do Hub", async () => {
  semearClinica("ian.silva@t.com", { full_name: "Ian.Silva" });
  semearHub("ian.silva@t.com", { nome: "Ian Silva Goldim", cpf: "11144477735" }, null);
  A.tabela("fa_gestao_permissoes").push({ email: "ian.silva@t.com", modulo: "clinica", nivel: "operar", papel_nativo: "terapeuta", escopo: null, unidades: [] });
  const r = await provisionar("ian.silva@t.com");
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(perfil("ian.silva@t.com")!.full_name, "Ian Silva Goldim");
});

Deno.test("rodar de novo não faz nenhuma atualização extra no perfil", async () => {
  const antes = B.chamadas.filter((c) => c === "update:profiles" || c === "insert:profiles").length;
  const r = await provisionar("ana.clinica@t.com");
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(B.chamadas.filter((c) => c === "update:profiles" || c === "insert:profiles").length, antes);
});

Deno.test("CPF já usado por outro perfil não impede o resto de ser gravado nem derruba o acesso", async () => {
  semearClinica("bia.clinica@t.com", { full_name: "Bia.Clinica" });
  semearHub("bia.clinica@t.com", { nome: "Bia Lima", cpf: "39053344705" }, {});
  A.tabela("fa_gestao_permissoes").push({ email: "bia.clinica@t.com", modulo: "clinica", nivel: "operar", papel_nativo: "terapeuta", escopo: null, unidades: [] });
  B.tabela("profiles").push({ id: crypto.randomUUID(), email: "outra@t.com", role: "recepcao", active: true, full_name: "Outra", cpf: "39053344705" });
  B.unicos["profiles"] = ["cpf"];
  const r = await provisionar("bia.clinica@t.com");
  delete B.unicos["profiles"];
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const p = perfil("bia.clinica@t.com")!;
  assert.equal(p.full_name, "Bia Lima");
  assert.equal(p.council_number, "01/00100");
  assert.equal(p.cpf ?? null, null);
});

// Estes arquivos compartilham o mesmo "banco" simulado: devolve tudo como estava para os outros testes.
Deno.test("limpeza dos dados de teste do perfil da Clínica", () => {
  const emails = ["ana.clinica@t.com", "bia.clinica@t.com", "cris.clinica@t.com", "ian.silva@t.com", "outra@t.com"];
  const ids = new Set(B.tabela("profiles").filter((l) => emails.includes(l.email as string)).map((l) => l.id));
  B.tabelas["profiles"] = B.tabela("profiles").filter((l) => !ids.has(l.id));
  B.usuarios = B.usuarios.filter((u) => !emails.includes(u.email));
  A.tabelas["fa_gestao_contas"] = A.tabela("fa_gestao_contas").filter((l) => !emails.includes(l.email as string));
  A.tabelas["fa_gestao_fichas"] = A.tabela("fa_gestao_fichas").filter((l) => !emails.includes(l.email as string));
  A.tabelas["fa_gestao_permissoes"] = A.tabela("fa_gestao_permissoes").filter((l) => !emails.includes(l.email as string));
});
