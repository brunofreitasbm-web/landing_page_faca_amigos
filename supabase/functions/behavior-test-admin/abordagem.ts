// Ficha de abordagem para a Supervisão Administrativa: ângulo, tipo de atendimento, pacote particular sugerido e
// roteiro de mensagens de WhatsApp. Funções puras. Regras de redação: pt-BR, sem emoji, sem citar transtorno nem o
// instrumento, sem preço (venda consultiva: valores só na conversa, com a arte planos-particular.png).

import { type Cruzamento, primeiroNome } from "./cruzamento.ts";
import { type AreaResultado, areasEmAtencao, sugerirIntervencoes } from "./intervencoes.ts";

export type Angulo = "avaliacao" | "conversa_leve" | "vinculo" | "complemento" | "retomada";
export type TipoAtendimento = "particular" | "convenio_guia" | "convenio_reembolso" | "desconhecido";

export const ANGULO_ROTULO: Record<Angulo, string> = {
  avaliacao: "Convite para avaliação inicial",
  conversa_leve: "Conversa leve e convite",
  vinculo: "Parabenizar e manter vínculo",
  complemento: "Complemento do que já faz",
  retomada: "Retomada acolhedora",
};

export interface LeadParaAbordagem {
  child_first_name: string | null;
  child_age_range: string | null;
  guardian_name: string | null;
  marketing_opt_in: boolean | null;
  results: unknown;
}

export interface Abordagem {
  angulo: Angulo;
  angulo_rotulo: string;
  resumo: string;
  tipo_atendimento: TipoAtendimento;
  pacote_sugerido: string | null;
  pacote_motivo: string | null;
  intervencoes: string[];
  avisos: string[];
  mensagens: string[];
}

const CONVENIOS_GUIA = ["iasep", "proasa"];

export function tipoDeAtendimento(planoSaude: string | null | undefined): TipoAtendimento {
  const p = (planoSaude ?? "").trim().toLowerCase();
  if (!p) return "desconhecido";
  if (p === "particular") return "particular";
  return CONVENIOS_GUIA.some((c) => p.includes(c)) ? "convenio_guia" : "convenio_reembolso";
}

// Pacote pela intensidade do mapeamento. Regra sugerida, a validar com a coordenação.
export function pacoteSugerido(areas: AreaResultado[]): { pacote: string; motivo: string } | null {
  if (areas.length === 0) return null;
  if (areas.length >= 2) {
    return { pacote: "Vínculo", motivo: "mais de uma área em atenção pede plano individualizado e mais de uma especialidade" };
  }
  if (areas[0].tier === "tier3") {
    return { pacote: "Laço", motivo: "uma área com atenção especial: uma ou duas especialidades e retorno à família" };
  }
  return { pacote: "Primeiro Passo ou Laço", motivo: "uma área para olhar de perto: começar leve e ajustar após a avaliação" };
}

function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

function nomeDaArea(a: AreaResultado): string {
  return a.name ?? a.key;
}

function cap(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function primeiroNomeExibicao(raw: string | null): string {
  const n = (raw ?? "").trim().split(/\s+/)[0] ?? "";
  return n ? cap(n) : "";
}

// TODO(human): abertura do ângulo "Convite para avaliação inicial" (lead novo, com área em atenção especial).
// É a primeira mensagem que a família recebe. Hoje há um texto neutro; troque pela voz da FaçaAmigos.
// Regras: sem emoji, sem preço, sem citar transtorno ou "teste". Use {responsavel} e {crianca} já resolvidos.
function aberturaAvaliacao(responsavel: string, crianca: string): string {
  return `Oi, ${responsavel}, tudo bem? Aqui é da FaçaAmigos. Vi que você fez o mapeamento de ${crianca} e quis te dar um retorno com calma.`;
}

function mensagemFinalAtendimento(tipo: TipoAtendimento, crianca: string, pacote: string | null): string {
  if (tipo === "convenio_guia") {
    return `Como vocês têm convênio, a clínica solicita a guia: é preciso enviar laudo com CID, carteirinha e documento. Quer que eu te explique o passo a passo?`;
  }
  if (tipo === "convenio_reembolso") {
    return `Como o plano não é conveniado, a clínica emite nota fiscal e relatório detalhado para você pedir reembolso. Quer que eu te explique como funciona?`;
  }
  if (tipo === "particular" && pacote) {
    return `Trabalhamos com pacotes de sessões conforme a necessidade de ${crianca}. O ${pacote} costuma ser um bom começo, e a avaliação define o plano. Posso te explicar?`;
  }
  return `O atendimento seria por convênio ou particular? Assim eu te explico o caminho certo para ${crianca}.`;
}

export function montarAbordagem(lead: LeadParaAbordagem, cruz: Cruzamento): Abordagem {
  const crianca = primeiroNomeExibicao(lead.child_first_name) || "a criança";
  const responsavel = primeiroNomeExibicao(lead.guardian_name) || "tudo bem";
  const areas = areasEmAtencao(lead.results);
  const nomesAreas = juntar(areas.map(nomeDaArea).map((n) => n.toLowerCase()));
  const plural = areas.length > 1;
  const clin = cruz.clinica;
  const status = clin?.status_clinica ?? null;
  const eDaClinica = !!clin?.e_da_clinica;
  const emCurso = eDaClinica && (status === "ativo" || status === "avaliacao");
  const encerrado = eDaClinica && (status === "pausado" || status === "alta" || status === "evadido");
  const temTier3 = areas.some((a) => a.tier === "tier3");
  const optIn = lead.marketing_opt_in === true;

  let angulo: Angulo;
  if (emCurso) angulo = "complemento";
  else if (encerrado) angulo = "retomada";
  else if (areas.length === 0) angulo = "vinculo";
  else angulo = temTier3 ? "avaliacao" : "conversa_leve";

  const tipo = tipoDeAtendimento(clin?.plano_saude);
  const intervencoes = sugerirIntervencoes(lead.results, {
    e_da_clinica: eDaClinica,
    status_clinica: status,
    tratamento: clin?.tratamento ?? [],
  });
  const terapias = juntar(intervencoes.filter((i) => i !== "Avaliação inicial e acolhimento").slice(0, 3));

  // Pacote só para quem pode comprar particular e ainda não está em tratamento.
  const venderPacote = !emCurso && (tipo === "particular" || tipo === "desconhecido");
  const sug = venderPacote ? pacoteSugerido(areas) : null;

  // Resumo para a Supervisão.
  const faixa = lead.child_age_range ? `, ${lead.child_age_range} anos` : "";
  const fraseAreas = areas.length
    ? areas
        .map((a) => `${nomeDaArea(a)} ${a.tier === "tier3" ? "pede atenção especial" : "merece um olhar mais de perto"}`)
        .join("; ")
    : "Nenhuma área em atenção";
  const fraseClinica = clin === null
    ? "dados da clínica indisponíveis"
    : eDaClinica
    ? `já é da clínica (${clin.andamento ?? "sem andamento"})`
    : "ainda não é da clínica";
  const frasePlay = cruz.playground.foi
    ? `foi ao Playground ${cruz.playground.visitas} ${cruz.playground.visitas === 1 ? "vez" : "vezes"}`
    : "não foi ao Playground";
  const resumo = `${crianca}${faixa}. ${fraseAreas}. ${cap(fraseClinica)}; ${frasePlay}.`;

  const avisos: string[] = [];
  if (!optIn) avisos.push("Sem autorização para novidades: fale só do resultado que a família pediu e não ofereça pacote nem promoção.");
  if (clin && eDaClinica && !clin.confere_nome) avisos.push("O responsável é da clínica, mas o nome da criança não bate: confirme de qual criança se trata.");
  if (clin === null) avisos.push("Não foi possível consultar a clínica agora; confirme se a família já é atendida antes de ofertar.");
  if (sug) avisos.push("Valores: não escreva preço na conversa; envie a arte planos-particular.png e conduza de forma consultiva.");

  // Roteiro. Sem autorização para novidades, só retorno do resultado e uma pergunta.
  let mensagens: string[];
  if (!optIn) {
    mensagens = [
      `Oi, ${responsavel}, tudo bem? Aqui é da FaçaAmigos. Você fez o mapeamento de ${crianca} e eu queria te dar um retorno sobre o resultado.`,
      `Posso te explicar com calma o que apareceu nas respostas?`,
    ];
  } else if (angulo === "avaliacao") {
    mensagens = [
      aberturaAvaliacao(responsavel, crianca),
      `Nas respostas, ${nomesAreas} ${plural ? "apareceram como pontos que merecem" : "apareceu como um ponto que merece"} cuidado. Isso não é diagnóstico: é um sinal de que um olhar profissional pode ajudar a compreender com mais clareza o dia a dia de ${crianca}. No nosso Centro de Terapia temos ${terapias || "profissionais para isso"}.`,
      `${
        tipo === "particular" || tipo === "desconhecido"
          ? `O primeiro passo é uma avaliação inicial, para a equipe conhecer ${crianca} e montar um plano sob medida. `
          : ""
      }${mensagemFinalAtendimento(tipo, crianca, sug?.pacote ?? null)}`,
    ];
  } else if (angulo === "conversa_leve") {
    mensagens = [
      `Oi, ${responsavel}, tudo bem? Aqui é da FaçaAmigos. Vi que você fez o mapeamento de ${crianca} e quis te dar um retorno com calma.`,
      `Nas respostas, ${nomesAreas} ${plural ? "merecem" : "merece"} um olhar mais de perto, o que é comum nessa fase. Algumas orientações simples já ajudam, e se fizer sentido temos ${terapias || "profissionais para conversar com você"}.`,
      `${crianca} também pode conhecer o Playground, e a nossa equipe pode te orientar sobre uma avaliação inicial se você quiser. ${mensagemFinalAtendimento(tipo, crianca, sug?.pacote ?? null)}`,
    ];
  } else if (angulo === "vinculo") {
    mensagens = [
      `Oi, ${responsavel}, tudo bem? Aqui é da FaçaAmigos. Vi que você fez o mapeamento de ${crianca} e quis te dar um retorno.`,
      `O resultado foi bem positivo: ${crianca} está lidando bem com as áreas avaliadas. Parabéns pelo cuidado.`,
      `Quando quiser, o Playground e o Mural da Família são boas formas de seguir acompanhando. Posso te contar como funcionam?`,
    ];
  } else if (angulo === "complemento") {
    mensagens = [
      `Oi, ${responsavel}, tudo bem? Aqui é da FaçaAmigos. Estamos acompanhando ${crianca} na clínica e queria conversar sobre o mapeamento que você fez.`,
      terapias
        ? `O mapeamento indicou ${nomesAreas}. Além do que ${crianca} já faz, ${terapias} podem complementar o plano.`
        : `O resultado reforça o que a equipe já vem acompanhando com ${crianca}.`,
      `Posso pedir para a equipe do terapeuta responsável avaliar isso com você?`,
    ];
  } else {
    mensagens = [
      `Oi, ${responsavel}, tudo bem? Aqui é da FaçaAmigos. Faz um tempo que não conversamos sobre ${crianca}, e lembramos com carinho.`,
      `O mapeamento mais recente apontou ${nomesAreas || "alguns pontos"}. Pode ser um bom momento para retomar com um plano ajustado.`,
      `Quer que eu veja um horário para uma conversa com a equipe?`,
    ];
  }

  return {
    angulo,
    angulo_rotulo: ANGULO_ROTULO[angulo],
    resumo,
    tipo_atendimento: tipo,
    pacote_sugerido: sug?.pacote ?? null,
    pacote_motivo: sug?.motivo ?? null,
    intervencoes,
    avisos,
    mensagens: mensagens.map((m) => m.replace(/\s+/g, " ").trim()),
  };
}

export { primeiroNome };
