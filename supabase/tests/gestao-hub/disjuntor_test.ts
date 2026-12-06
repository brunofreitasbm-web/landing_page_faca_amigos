// Disjuntor: só o owner vira a chave; o estado público devolve só booleanos.
import assert from "node:assert/strict";
import { A, TOKEN_GERENTE, TOKEN_OWNER, chamar } from "./hub_bootstrap.ts";

Deno.test("estado_publico_nasce_tudo_liberado_e_so_tem_booleanos", async () => {
  const r = await chamar("disjuntor_estado", {}, null);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.estado.playground, true);
  for (const v of Object.values(r.corpo.estado)) assert.equal(typeof v, "boolean");
  assert.deepEqual(Object.keys(r.corpo).sort(), ["estado", "ok"]);
});

Deno.test("gerente_nao_vira_a_chave", async () => {
  const r = await chamar("disjuntor_definir", { sistema: "playground", direto_liberado: false }, TOKEN_GERENTE);
  assert.equal(r.status, 403);
  assert.equal((await chamar("disjuntor_estado", {}, null)).corpo.estado.playground, true);
});

Deno.test("sem_sessao_nao_vira_a_chave", async () => {
  const r = await chamar("disjuntor_definir", { sistema: "playground", direto_liberado: false }, null);
  assert.equal(r.status, 401);
});

Deno.test("owner_fecha_audita_e_o_estado_publico_reflete", async () => {
  const r = await chamar("disjuntor_definir", { sistema: "playground", direto_liberado: false }, TOKEN_OWNER);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const e = await chamar("disjuntor_estado", {}, null);
  assert.equal(e.corpo.estado.playground, false);
  assert.equal(e.corpo.estado.clinica, true);
  assert.ok(A.tabela("fa_gestao_auditoria").some((a) => a.evento === "disjuntor_alterado" && a.app === "playground"));
  const l = await chamar("disjuntores_listar", {}, TOKEN_OWNER);
  const linha = l.corpo.sistemas.find((s: { id: string }) => s.id === "playground");
  assert.equal(linha.direto_liberado, false);
  assert.equal(linha.alterado_por, "bruno@t.com");
});

Deno.test("owner_reabre", async () => {
  await chamar("disjuntor_definir", { sistema: "playground", direto_liberado: true }, TOKEN_OWNER);
  assert.equal((await chamar("disjuntor_estado", {}, null)).corpo.estado.playground, true);
});

Deno.test("painel_e_eventos_viram_juntos_e_rh_e_porto_tambem", async () => {
  await chamar("disjuntor_definir", { sistema: "eventos", direto_liberado: false }, TOKEN_OWNER);
  await chamar("disjuntor_definir", { sistema: "rh", direto_liberado: false }, TOKEN_OWNER);
  const e = (await chamar("disjuntor_estado", {}, null)).corpo.estado;
  assert.equal(e.painel, false);
  assert.equal(e.eventos, false);
  assert.equal(e.rh, false);
  assert.equal(e.porto, false);
});

Deno.test("sistema_desconhecido_e_valor_invalido_sao_recusados", async () => {
  assert.equal((await chamar("disjuntor_definir", { sistema: "naoexiste", direto_liberado: false }, TOKEN_OWNER)).status, 400);
  assert.equal((await chamar("disjuntor_definir", { sistema: "playground", direto_liberado: "sim" }, TOKEN_OWNER)).status, 400);
});
