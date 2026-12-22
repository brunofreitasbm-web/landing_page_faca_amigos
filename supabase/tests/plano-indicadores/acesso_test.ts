// Função plano-indicadores: quem entra, o que o navegador recebe e a gravação dos números.
import assert from "node:assert/strict";
import { projeto } from "../gestao-hub/fake_supabase.ts";

Deno.env.set("SUPABASE_URL", "http://a");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "ka");
Deno.env.set("CLINICA_SUPABASE_URL", "http://b");
Deno.env.set("CLINICA_SUPABASE_SERVICE_ROLE_KEY", "kb");
let handler!: (req: Request) => Promise<Response>;
(Deno as unknown as { serve: unknown }).serve = (h: typeof handler) => { handler = h; };
await import("../../functions/plano-indicadores/index.ts");

const A = projeto("http://a");
const B = projeto("http://b");
const sha = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("");

const TOKENS: Record<string, string> = {};
async function pessoa(nome: string, letra: string, conta: Record<string, unknown>, validadeMs = 3600_000) {
  const email = `${nome}@t.com`;
  TOKENS[nome] = letra.repeat(64);
  A.tabela("fa_gestao_contas").push({ email, papel: "gerente", ativo: true, ...conta });
  A.tabela("fa_gestao_sessoes").push({ token_hash: await sha(TOKENS[nome]), email, expires_at: new Date(Date.now() + validadeMs).toISOString() });
}
await pessoa("dono", "a", { papel: "owner" });
await pessoa("leitora", "b", {});
await pessoa("gerente", "c", {});
await pessoa("desligada", "d", { papel: "owner", ativo: false });
await pessoa("vencida", "e", { papel: "owner" }, -1000);
A.tabela("fa_plano_acesso").push({ email: "leitora@t.com", nivel: "ver" });

A.rpcs.fa_mcp_faturamento = () => ({ por_dia: [], por_forma_pagamento: [] });
A.rpcs.fa_mcp_nps = () => ({ respostas: 0, promotores: 0, detratores: 0 });
const CLINICA = "c0000000-0000-0000-0000-000000000001";
B.tabela("plan_indicators").push({ key: "faturado_clinica", owner: "Dono", action: "Agir", targets: { "2026-09": 100 }, trigger_value: 10, trigger_from: null });
B.tabela("patients").push({ clinic_id: CLINICA, status: "ativo", full_name: "Nome Fictício", created_at: "2026-09-01T12:00:00Z", patient_insurance: [{ is_private: false, insurers: { name: "Convênio X" } }] });
B.tabela("patient_contracts").push({
  clinic_id: CLINICA, plan_type: "particular", patient_id: "paciente-1", billing_mode: "pacote", monthly_fee: 1000, status: "ativo",
  start_date: "2026-09-02", end_date: null, updated_at: "2026-09-02T12:00:00Z",
});

async function chamar(quem: string | null, corpo: Record<string, unknown>) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (quem) headers.authorization = `Bearer ${TOKENS[quem] ?? quem}`;
  const r = await handler(new Request("http://f", { method: "POST", headers, body: JSON.stringify(corpo) }));
  // deno-lint-ignore no-explicit-any
  return { status: r.status, corpo: await r.json() as any };
}

Deno.test("sem sessão, sessão vencida, conta desligada e token estranho não entram", async () => {
  for (const quem of [null, "vencida", "desligada", "f".repeat(64), "x"]) {
    for (const action of ["acesso", "painel", "salvar"]) assert.equal((await chamar(quem, { action })).status, 401, `${quem} ${action}`);
  }
});

Deno.test("owner opera, leitora só vê, gerente sem linha não entra", async () => {
  assert.equal((await chamar("dono", { action: "acesso" })).corpo.nivel, "operar");
  assert.equal((await chamar("leitora", { action: "acesso" })).corpo.nivel, "ver");
  assert.equal((await chamar("gerente", { action: "acesso" })).corpo.nivel, "nenhum");
  assert.equal((await chamar("gerente", { action: "painel" })).status, 403);
  assert.equal((await chamar("dono", { action: "painel" })).corpo.pode_editar, true);
  assert.equal((await chamar("leitora", { action: "painel" })).corpo.pode_editar, false);
  const r = await chamar("leitora", { action: "salvar", chave: "glosa", mes: "2026-10", valor: "5" });
  assert.equal(r.status, 403);
  assert.equal(B.tabela("plan_indicator_entries").length, 0);
});

Deno.test("o navegador recebe só os indicadores, nunca dado de paciente", async () => {
  const r = await chamar("dono", { action: "painel", mes: "2026-10" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.mes, "2026-10");
  assert.equal(r.corpo.automaticos.length + r.corpo.digitados.length, 14);
  assert.equal(r.corpo.automaticos.find((i: { key: string }) => i.key === "particulares_ativos").value, "1");
  const texto = JSON.stringify(r.corpo);
  assert.ok(!texto.includes("Nome Fictício") && !texto.includes("paciente-1"));
});

Deno.test("salvar grava, corrige e apaga o número do mês, com auditoria", async () => {
  const salvar = (valor: string) => chamar("dono", { action: "salvar", chave: "faturado_clinica", mes: "2026-10", valor });
  assert.equal((await salvar("80.000")).status, 200);
  assert.equal((await salvar("81.500,50")).status, 200);
  const linhas = B.tabela("plan_indicator_entries");
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].value, 81500.5);
  assert.equal(linhas[0].competence_month, "2026-10-01");
  const auditoria = A.tabela("fa_gestao_auditoria").at(-1)!;
  assert.equal(auditoria.email, "dono@t.com");
  assert.equal(auditoria.detalhe, "faturado_clinica 2026-10");
  assert.equal((await salvar("")).status, 200);
  assert.equal(B.tabela("plan_indicator_entries").length, 0);
});

Deno.test("salvar recusa texto, indicador desconhecido e mês fora da série", async () => {
  const base = { action: "salvar", chave: "glosa", mes: "2026-10", valor: "10" };
  for (const troca of [{ valor: "dez" }, { chave: "targets" }, { mes: "2026-08" }, { mes: "2999-01" }, { mes: "2026-13" }]) {
    assert.equal((await chamar("dono", { ...base, ...troca })).status, 400, JSON.stringify(troca));
  }
  assert.equal(B.tabela("plan_indicator_entries").length, 0);
});

Deno.test("loja fora do ar avisa na linha; sem as metas o painel diz que não respondeu", async () => {
  A.operacoesComErro.add("rpc:fa_mcp_faturamento");
  const r = await chamar("dono", { action: "painel", mes: "2026-10" });
  assert.equal(r.status, 200);
  assert.match(r.corpo.automaticos.find((i: { key: string }) => i.key === "grao_para").reason, /caixa das lojas não respondeu/);
  A.operacoesComErro.clear();
  B.tabelasComErro.add("plan_indicators");
  assert.equal((await chamar("dono", { action: "painel" })).status, 502);
  B.tabelasComErro.clear();
});
