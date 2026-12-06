// Funções puras do cruzamento lead x ecossistema (aba "Mapa de leads"). Sem acesso a banco: quem busca os dados é o
// index.ts. Nada daqui é gravado no lead; o resultado é montado na hora para a Supervisão Administrativa.

// Mesma regra do behavior-test-webhook (normalizePhone + isValidPhone): 55 + DDD + número, 12 ou 13 dígitos.
// Devolve "" quando não dá para formar um telefone válido, para nunca casar "" com "".
export function normalizarTelefone(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  const comPais = digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
  return /^55\d{10,11}$/.test(comPais) ? comPais : "";
}

export function normalizarEmail(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

// Minúsculas e sem acento, para comparar nome da criança e disciplina da agenda.
export function semAcento(raw: unknown): string {
  return String(raw ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

export function primeiroNome(raw: unknown): string {
  return semAcento(raw).split(/\s+/)[0] ?? "";
}

export interface PacienteClinica {
  full_name: string;
  status: string;
  first_session_at: string | null;
  evaluated_at: string | null;
}

// Do mais avançado para o menos, para escolher um paciente quando o responsável tem mais de um filho na clínica e
// nenhum bate com o nome da criança do lead.
const ORDEM_STATUS = ["evadido", "lead", "alta", "avaliacao", "pausado", "ativo"];

// confere_nome = false: o responsável é da clínica, mas nenhuma criança tem o primeiro nome do lead (pode ser irmão).
export function escolherPaciente(
  pacientes: PacienteClinica[],
  nomeCrianca: string,
): { paciente: PacienteClinica; confere_nome: boolean } | null {
  if (pacientes.length === 0) return null;
  const alvo = primeiroNome(nomeCrianca);
  const igual = alvo ? pacientes.find((p) => primeiroNome(p.full_name) === alvo) : undefined;
  if (igual) return { paciente: igual, confere_nome: true };
  const melhor = [...pacientes].sort((a, b) => ORDEM_STATUS.indexOf(b.status) - ORDEM_STATUS.indexOf(a.status))[0];
  return { paciente: melhor, confere_nome: false };
}

function mesAno(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // Belém é UTC-3 o ano todo (sem horário de verão).
  const b = new Date(d.getTime() - 3 * 3600 * 1000);
  return `${String(b.getUTCMonth() + 1).padStart(2, "0")}/${b.getUTCFullYear()}`;
}

// Texto curto do andamento, só a partir de status e datas (nada de prontuário).
export function andamentoDoPaciente(p: PacienteClinica): string {
  const desde = mesAno(p.first_session_at);
  switch (p.status) {
    case "lead":
      return "Contato inicial";
    case "avaliacao":
      return "Em avaliação";
    case "ativo":
      return desde ? `Em tratamento desde ${desde}` : "Em tratamento";
    case "pausado":
      return "Tratamento pausado";
    case "alta":
      return "Recebeu alta";
    case "evadido":
      return "Interrompeu o tratamento";
    default:
      return "Sem status";
  }
}

export interface Cruzamento {
  playground: { foi: boolean; visitas: number; ultima_visita: string | null };
  sala_espera_visitas: number;
  // null = a Clínica não respondeu (a lista continua, a coluna mostra "indisponível").
  clinica: null | {
    e_da_clinica: boolean;
    status_clinica: string | null;
    andamento: string | null;
    tratamento: string[];
    plano_saude: string | null; // nome do convênio, "Particular" ou null
    confere_nome: boolean;
  };
}

export const CRUZAMENTO_VAZIO: Cruzamento = {
  playground: { foi: false, visitas: 0, ultima_visita: null },
  sala_espera_visitas: 0,
  clinica: { e_da_clinica: false, status_clinica: null, andamento: null, tratamento: [], plano_saude: null, confere_nome: true },
};
