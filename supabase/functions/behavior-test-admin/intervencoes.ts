// Sugestão de intervenções do Centro de Terapia FaçaAmigos a partir das áreas em atenção do mapeamento.
// Material de apoio para a conversa da Supervisão com a família: nunca é diagnóstico, e quem define o plano é a
// avaliação inicial (mesma regra do roteador de public/chatbot-clinica/base-conhecimento-clinica.md).

import { semAcento } from "./cruzamento.ts";

export interface AreaResultado {
  key: string;
  name?: string;
  tier: string;
}

export interface ContextoClinica {
  e_da_clinica: boolean;
  status_clinica: string | null; // lead | avaliacao | ativo | pausado | alta | evadido
  tratamento: string[]; // disciplinas já na agenda do paciente
}

export const AVALIACAO_INICIAL = "Avaliação inicial e acolhimento";

// Da mais indicada para a menos. Base: roteador de queixas do chatbot da clínica.
export const INTERVENCOES_POR_AREA: Record<string, string[]> = {
  emotional: ["Psicologia", "Orientação Parental"],
  conduct: ["Terapia ABA", "Orientação Parental", "Psicologia"],
  hyperactivity: ["Avaliação Neuropsicológica", "Psicopedagogia", "Psicomotricidade"],
  peer: ["Treino de Habilidades Sociais", "Musicoterapia"],
  prosocial: ["Treino de Habilidades Sociais", "Orientação Parental"],
};

// Palavras que, na disciplina da agenda (texto livre), indicam que a família já faz aquela intervenção.
const PISTAS: Record<string, string[]> = {
  "Terapia ABA": ["aba"],
  "Psicologia": ["psicolog"],
  "Orientação Parental": ["parental", "orientacao"],
  "Avaliação Neuropsicológica": ["neuropsico"],
  "Psicopedagogia": ["psicopedag"],
  "Psicomotricidade": ["psicomotr"],
  "Treino de Habilidades Sociais": ["habilidades sociais", "social"],
  "Musicoterapia": ["musico"],
};

export function jaFaz(intervencao: string, tratamento: string[]): boolean {
  const pistas = PISTAS[intervencao] ?? [];
  return tratamento.some((t) => {
    const d = semAcento(t);
    return pistas.some((p) => d.includes(p));
  });
}

// Áreas em atenção (tier2 e tier3), tier3 primeiro. Só olha o que o teste apontou.
export function areasEmAtencao(results: unknown): AreaResultado[] {
  if (!Array.isArray(results)) return [];
  const lista = (results as AreaResultado[]).filter((r) => r && (r.tier === "tier2" || r.tier === "tier3"));
  return [...lista.filter((r) => r.tier === "tier3"), ...lista.filter((r) => r.tier === "tier2")];
}

// Intervenções só pelas áreas em atenção, sem repetir, na ordem tier3 -> tier2.
export function sugestoesBase(results: unknown): string[] {
  const vistas = new Set<string>();
  for (const area of areasEmAtencao(results)) {
    for (const i of INTERVENCOES_POR_AREA[area.key] ?? []) vistas.add(i);
  }
  return [...vistas];
}

// Ajuste pelo contexto da família na clínica.
export function ajustarPorContexto(base: string[], ctx: ContextoClinica, temAreaEmAtencao: boolean): string[] {
  if (!temAreaEmAtencao) return [];
  const emCurso = ctx.e_da_clinica && (ctx.status_clinica === "ativo" || ctx.status_clinica === "avaliacao");
  if (emCurso) return base.filter((i) => !jaFaz(i, ctx.tratamento));
  const entrada = !ctx.e_da_clinica || ctx.status_clinica === "lead" || ctx.status_clinica === "evadido";
  return entrada ? [AVALIACAO_INICIAL, ...base] : base;
}

export function sugerirIntervencoes(results: unknown, ctx: ContextoClinica): string[] {
  return ajustarPorContexto(sugestoesBase(results), ctx, areasEmAtencao(results).length > 0);
}
