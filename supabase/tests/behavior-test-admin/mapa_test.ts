// Mapa de leads: cruzamento, intervenções e abordagem (funções puras, sem banco).
import assert from "node:assert/strict";
import {
  andamentoDoPaciente,
  CRUZAMENTO_VAZIO,
  type Cruzamento,
  escolherPaciente,
  normalizarTelefone,
} from "../../functions/behavior-test-admin/cruzamento.ts";
import { ajustarPorContexto, sugerirIntervencoes } from "../../functions/behavior-test-admin/intervencoes.ts";
import { montarAbordagem, tipoDeAtendimento } from "../../functions/behavior-test-admin/abordagem.ts";

const area = (key: string, name: string, tier: string) => ({ key, name, score: 0, max: 10, tier, tier_label: "" });
const T3_CONDUTA = [
  area("emotional", "Emoções e segurança", "tier1"),
  area("conduct", "Rotina e limites", "tier3"),
  area("hyperactivity", "Foco e energia", "tier2"),
  area("peer", "Amizades e convivência", "tier1"),
  area("prosocial", "Empatia e gentileza", "tier1"),
];
const SO_TIER1 = T3_CONDUTA.map((a) => ({ ...a, tier: "tier1" }));
const UMA_TIER2 = SO_TIER1.map((a) => (a.key === "peer" ? { ...a, tier: "tier2" } : a));

const lead = (results: unknown, optIn = true) => ({
  child_first_name: "Miguel",
  child_age_range: "6-8",
  guardian_name: "Ana Souza",
  marketing_opt_in: optIn,
  results,
});
const cruz = (clinica: Cruzamento["clinica"], visitas = 0): Cruzamento => ({
  playground: { foi: visitas > 0, visitas, ultima_visita: null },
  sala_espera_visitas: 0,
  clinica,
});
const clinicaDe = (status: string, extra: Partial<NonNullable<Cruzamento["clinica"]>> = {}) => ({
  e_da_clinica: true,
  status_clinica: status,
  andamento: "x",
  tratamento: [] as string[],
  plano_saude: null as string | null,
  confere_nome: true,
  ...extra,
});

Deno.test("normalizarTelefone", () => {
  assert.equal(normalizarTelefone("(91) 98888-7777"), "5591988887777");
  assert.equal(normalizarTelefone("+5591988887777"), "5591988887777");
  assert.equal(normalizarTelefone("123"), "");
  assert.equal(normalizarTelefone(null), "");
});

Deno.test("escolherPaciente: nome bate, ou cai no mais avançado", () => {
  const ps = [
    { full_name: "Lia Souza", status: "alta", first_session_at: null, evaluated_at: null },
    { full_name: "Miguel Souza", status: "avaliacao", first_session_at: null, evaluated_at: null },
  ];
  assert.equal(escolherPaciente(ps, "miguel")?.paciente.full_name, "Miguel Souza");
  const sem = escolherPaciente(ps, "Pedro");
  assert.equal(sem?.confere_nome, false);
  assert.equal(sem?.paciente.full_name, "Miguel Souza");
  assert.equal(escolherPaciente([], "Pedro"), null);
});

Deno.test("andamentoDoPaciente", () => {
  assert.equal(
    andamentoDoPaciente({ full_name: "a", status: "ativo", first_session_at: "2026-03-15T12:00:00Z", evaluated_at: null }),
    "Em tratamento desde 03/2026",
  );
  assert.equal(andamentoDoPaciente({ full_name: "a", status: "pausado", first_session_at: null, evaluated_at: null }), "Tratamento pausado");
});

Deno.test("intervencoes: tier3 primeiro, sem repetir, só áreas em atenção", () => {
  const i = sugerirIntervencoes(T3_CONDUTA, { e_da_clinica: false, status_clinica: null, tratamento: [] });
  assert.equal(i[0], "Avaliação inicial e acolhimento");
  assert.deepEqual(i.slice(1, 4), ["Terapia ABA", "Orientação Parental", "Psicologia"]);
  assert.equal(new Set(i).size, i.length);
  assert.deepEqual(sugerirIntervencoes(SO_TIER1, { e_da_clinica: false, status_clinica: null, tratamento: [] }), []);
});

Deno.test("intervencoes: paciente ativo não recebe o que já faz", () => {
  const i = ajustarPorContexto(["Terapia ABA", "Psicologia", "Musicoterapia"], {
    e_da_clinica: true,
    status_clinica: "ativo",
    tratamento: ["Psicologia ABA"],
  }, true);
  assert.deepEqual(i, ["Musicoterapia"]);
});

Deno.test("tipoDeAtendimento", () => {
  assert.equal(tipoDeAtendimento(null), "desconhecido");
  assert.equal(tipoDeAtendimento("Particular"), "particular");
  assert.equal(tipoDeAtendimento("IASEP"), "convenio_guia");
  assert.equal(tipoDeAtendimento("Unimed"), "convenio_reembolso");
});

Deno.test("abordagem: lead novo com tier3 -> avaliação e pacote Vínculo (2 áreas)", () => {
  const a = montarAbordagem(lead(T3_CONDUTA), cruz(CRUZAMENTO_VAZIO.clinica));
  assert.equal(a.angulo, "avaliacao");
  assert.equal(a.pacote_sugerido, "Vínculo");
  assert.equal(a.tipo_atendimento, "desconhecido");
  assert.match(a.mensagens[2], /convênio ou particular/);
});

Deno.test("abordagem: uma área tier3 -> Laço; uma tier2 -> conversa leve", () => {
  const um3 = T3_CONDUTA.map((a) => (a.key === "hyperactivity" ? { ...a, tier: "tier1" } : a));
  assert.equal(montarAbordagem(lead(um3), cruz(CRUZAMENTO_VAZIO.clinica)).pacote_sugerido, "Laço");
  const a = montarAbordagem(lead(UMA_TIER2), cruz(CRUZAMENTO_VAZIO.clinica));
  assert.equal(a.angulo, "conversa_leve");
  assert.equal(a.pacote_sugerido, "Primeiro Passo ou Laço");
});

Deno.test("abordagem: sem área em atenção -> vínculo, sem pacote", () => {
  const a = montarAbordagem(lead(SO_TIER1), cruz(CRUZAMENTO_VAZIO.clinica));
  assert.equal(a.angulo, "vinculo");
  assert.equal(a.pacote_sugerido, null);
});

Deno.test("abordagem: paciente ativo -> complemento, sem pacote novo", () => {
  const a = montarAbordagem(lead(T3_CONDUTA), cruz(clinicaDe("ativo", { tratamento: ["Psicologia ABA"], plano_saude: "Particular" })));
  assert.equal(a.angulo, "complemento");
  assert.equal(a.pacote_sugerido, null);
  assert.ok(!a.intervencoes.includes("Terapia ABA"));
});

Deno.test("abordagem: evadido -> retomada; convênio IASEP -> guia, sem pacote", () => {
  assert.equal(montarAbordagem(lead(T3_CONDUTA), cruz(clinicaDe("evadido"))).angulo, "retomada");
  const g = montarAbordagem(lead(T3_CONDUTA), cruz(clinicaDe("lead", { plano_saude: "IASEP" })));
  assert.equal(g.tipo_atendimento, "convenio_guia");
  assert.equal(g.pacote_sugerido, null);
  assert.match(g.mensagens[2], /guia/);
});

Deno.test("abordagem: sem opt-in não oferece pacote nem terapia", () => {
  const a = montarAbordagem(lead(T3_CONDUTA, false), cruz(CRUZAMENTO_VAZIO.clinica));
  assert.equal(a.mensagens.length, 2);
  assert.ok(a.avisos.some((x) => x.includes("Sem autorização")));
  assert.ok(!a.mensagens.join(" ").match(/pacote|Vínculo|Laço/));
});

Deno.test("abordagem: clínica indisponível avisa", () => {
  const a = montarAbordagem(lead(T3_CONDUTA), cruz(null));
  assert.ok(a.avisos.some((x) => x.includes("Não foi possível consultar a clínica")));
});

Deno.test("abordagem: nenhuma mensagem tem emoji, preço ou palavra proibida", () => {
  const cenarios = [
    montarAbordagem(lead(T3_CONDUTA), cruz(CRUZAMENTO_VAZIO.clinica)),
    montarAbordagem(lead(UMA_TIER2), cruz(CRUZAMENTO_VAZIO.clinica)),
    montarAbordagem(lead(SO_TIER1), cruz(CRUZAMENTO_VAZIO.clinica)),
    montarAbordagem(lead(T3_CONDUTA), cruz(clinicaDe("ativo"))),
    montarAbordagem(lead(T3_CONDUTA), cruz(clinicaDe("alta", { plano_saude: "Unimed" }))),
    montarAbordagem(lead(T3_CONDUTA), cruz(clinicaDe("lead", { plano_saude: "Particular" }))),
  ];
  for (const c of cenarios) {
    for (const m of c.mensagens) {
      assert.doesNotMatch(m, /\p{Extended_Pictographic}/u, m);
      assert.doesNotMatch(m, /R\$|\d+,\d{2}|transtorno|autismo|TDAH|teste|1º|maior|melhor/i, m);
    }
  }
});
