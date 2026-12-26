// Tela "Leads" do Hub: quem entra em behavior-test-admin com a sessão do Hub e o que muda no lead. Dados fictícios.
import assert from "node:assert/strict";
import { projeto } from "../gestao-hub/fake_supabase.ts";

Deno.env.set("SUPABASE_URL", "http://a");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "ka");
let handler!: (req: Request) => Promise<Response>;
(Deno as unknown as { serve: unknown }).serve = (h: typeof handler) => { handler = h; };
await import("../../functions/behavior-test-admin/index.ts");

const A = projeto("http://a");
const sha = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const TOKENS: Record<string, string> = {};
async function pessoa(nome: string, letra: string, conta: Record<string, unknown>, validadeMs = 3600_000) {
  TOKENS[nome] = letra.repeat(64);
  A.tabela("fa_gestao_contas").push({ email: `${nome}@t.com`, papel: "gerente", ativo: true, ...conta });
  A.tabela("fa_gestao_sessoes").push({ token_hash: await sha(TOKENS[nome]), email: `${nome}@t.com`, expires_at: new Date(Date.now() + validadeMs).toISOString() });
}
await pessoa("dono", "a", { papel: "owner" });
await pessoa("gerente", "b", {});
await pessoa("liberada", "e", {});
await pessoa("liberada_desligada", "1", { ativo: false });
for (const n of ["liberada", "liberada_desligada"]) A.tabela("fa_leads_acesso").push({ email: `${n}@t.com` });
await pessoa("desligado", "c", { papel: "owner", ativo: false });
await pessoa("vencido", "d", { papel: "owner" }, -1000);
TOKENS.equipe = "sessao-do-painel";
A.tabela("fa_teste_admin_sessions").push({ token: TOKENS.equipe, clinica_user_id: "u", admin_email: "e@t.com", escopo: "equipe", expires_at: new Date(Date.now() + 3600_000).toISOString() });

const T = "fa_leads_teste_comportamento";
const lead = (id: string, extra: Record<string, unknown> = {}) => {
  const l = { id, status: "completed", etapa: "novo", contacted_at: null, retorno_em: null, admin_notes: null, updated_at: "2026-12-01", child_first_name: "Teo", guardian_name: "Rita", guardian_phone: "5591900000000", results: [], ...extra };
  A.tabela(T).push(l);
  return l;
};

async function chamar(quem: string, corpo: Record<string, unknown>) {
  const r = await handler(new Request("http://f", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://gestao.institutofacaamigos.com.br", authorization: `Bearer ${TOKENS[quem] ?? quem}` },
    body: JSON.stringify(corpo),
  }));
  // deno-lint-ignore no-explicit-any
  return { status: r.status, corpo: await r.json() as any, cors: r.headers.get("access-control-allow-origin") };
}

Deno.test("só dono ou pessoa liberada, com conta ativa e sessão válida, usa a tela", async () => {
  for (const quem of ["desligado", "liberada_desligada", "vencido", "f".repeat(64), "x"]) {
    for (const action of ["leads_resumo", "list_leads_enriquecido", "atualizar_lead"]) assert.equal((await chamar(quem, { action })).status, 401, `${quem} ${action}`);
  }
  for (const action of ["leads_resumo", "list_leads_enriquecido", "atualizar_lead"]) assert.equal((await chamar("gerente", { action })).status, 403, action);
  assert.equal((await chamar("liberada", { action: "leads_resumo" })).status, 200);
  const r = await chamar("dono", { action: "leads_resumo" });
  assert.equal(r.status, 200);
  assert.equal(r.cors, "https://gestao.institutofacaamigos.com.br");
});

Deno.test("a sessão do Hub só alcança as ações da tela; a equipe do painel não mexe no funil", async () => {
  for (const action of ["export_leads_csv", "update_config", "get_lead", "reviews_delete"]) for (const quem of ["dono", "liberada"]) assert.equal((await chamar(quem, { action })).status, 403, `${quem} ${action}`);
  assert.equal((await chamar("equipe", { action: "atualizar_lead" })).status, 403);
  assert.equal((await chamar("equipe", { action: "leads_resumo" })).status, 403);
});

Deno.test("resumo conta novos e retornos vencidos e ignora quem não concluiu", async () => {
  A.tabelas[T] = [];
  lead("1");
  lead("2", { status: "started" });
  lead("3", { status: "contacted", etapa: "em_conversa", retorno_em: "2026-01-01" });
  lead("4", { status: "contacted", etapa: "em_conversa", retorno_em: "2999-01-01" });
  const { corpo } = await chamar("dono", { action: "leads_resumo" });
  assert.equal(corpo.novos, 1);
  assert.equal(corpo.retornos, 1);
  assert.match(corpo.marca, /^3:/);
});

Deno.test("etapa leva status e contacted_at junto, e voltar para novo desfaz", async () => {
  A.tabelas[T] = [];
  const l = lead("1", { retorno_em: "2026-12-30" }) as Record<string, unknown>;
  assert.equal((await chamar("dono", { action: "atualizar_lead", lead_id: "1", etapa: "em_conversa" })).status, 200);
  assert.equal(l.status, "contacted");
  const quando = l.contacted_at;
  assert.ok(quando);
  await chamar("dono", { action: "atualizar_lead", lead_id: "1", etapa: "convertido" });
  assert.equal(l.contacted_at, quando, "mantém a data do primeiro contato");
  assert.equal(l.retorno_em, null);
  await chamar("dono", { action: "atualizar_lead", lead_id: "1", etapa: "novo" });
  assert.deepEqual([l.status, l.contacted_at], ["completed", null]);
});

Deno.test("anotação e retorno não mexem na etapa; valores inválidos são recusados", async () => {
  A.tabelas[T] = [];
  const l = lead("1") as Record<string, unknown>;
  assert.equal((await chamar("dono", { action: "atualizar_lead", lead_id: "1", notas: " ligar à tarde ", retorno_em: "2026-12-30" })).status, 200);
  assert.deepEqual([l.etapa, l.admin_notes, l.retorno_em], ["novo", "ligar à tarde", "2026-12-30"]);
  for (const ruim of [{ etapa: "outra" }, { retorno_em: "30/12" }, { retorno_em: "2026-13-45" }, {}]) {
    assert.equal((await chamar("dono", { action: "atualizar_lead", lead_id: "1", ...ruim })).status, 400, JSON.stringify(ruim));
  }
  assert.equal((await chamar("dono", { action: "atualizar_lead", lead_id: "9", notas: "x" })).status, 404);
});

Deno.test("marcar contatado no painel antigo entra no funil sem rebaixar quem já avançou", async () => {
  A.tabelas[T] = [];
  const a = lead("1") as Record<string, unknown>, b = lead("2", { etapa: "agendado" }) as Record<string, unknown>;
  for (const lead_id of ["1", "2"]) assert.equal((await chamar("equipe", { action: "mark_contacted", lead_id })).status, 200);
  assert.deepEqual([a.etapa, b.etapa], ["em_conversa", "agendado"]);
});
