// Painel "Plano 2027" do Hub de Gestão (public/assets/hub-plano.js).
//
// Função separada do gestao-hub de propósito: o login de todos os sistemas passa por lá,
// e nada aqui pode derrubá-lo. Daqui só se LÊ a sessão que o gestao-hub criou.
//
// Fontes: vendas, metas diárias e NPS das lojas neste projeto (PDV); contratos, convênios,
// metas do plano e números digitados no projeto da Clínica. O navegador só recebe os
// indicadores prontos, nunca linha de paciente ou de família.
//
// Ações (POST { action }): `acesso` | `painel` { mes? } | `salvar` { chave, mes, valor }.
// Deploy com verify_jwt = false: o Bearer é o token de sessão do Hub, não um JWT.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { planPeriod, resolvePlanMonth, SERIES_START, shiftMonth, type DayWindow, type PlanPeriod } from "./periodo.ts";
import {
  buildIndicators,
  ENTRY_KEYS,
  parseEntry,
  type ClinicData,
  type ContractRow,
  type Entries,
  type EntryKey,
  type IndicatorConfig,
  type NpsCount,
  type StoreGoals,
  type StoresData,
  type StoreSlug,
} from "./regras.ts";

const ORIGENS = ["https://gestao.institutofacaamigos.com.br", "http://127.0.0.1:5500", "http://localhost:5500"];
const FUSO = "America/Sao_Paulo";
const CLINICA_ID = "c0000000-0000-0000-0000-000000000001";
const UNIDADE: Record<StoreSlug, string> = {
  playground: "11111111-1111-1111-1111-111111111111",
  playground_grao_para: "5fc99a57-81ee-4232-a105-1fcb4634cef4",
  circuito: "e43ba7a8-bd5f-47ad-b81d-dae7ea19d504",
};
const LOJAS = Object.keys(UNIDADE) as StoreSlug[];
const LOJA_POR_ID = new Map(LOJAS.map((s) => [UNIDADE[s], s]));
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function responder(req: Request, corpo: unknown, status = 200): Response {
  const origem = req.headers.get("Origin") ?? "";
  return new Response(corpo === null ? null : JSON.stringify(corpo), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
      "Access-Control-Allow-Headers": "content-type, authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      Vary: "Origin",
    },
  });
}

const dataCivil = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

async function sha256Hex(s: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Quem = { email: string; nivel: "nenhum" | "ver" | "operar" };

/** Pessoa da sessão do Hub e o que ela pode aqui. null = sessão inválida, vencida ou conta desligada. */
async function identificar(hub: SupabaseClient, req: Request): Promise<Quem | null> {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { data: sessao, error } = await hub
    .from("fa_gestao_sessoes").select("email, expires_at").eq("token_hash", await sha256Hex(token)).maybeSingle();
  if (error) throw new Error(error.message);
  if (!sessao || !(Date.parse(sessao.expires_at) > Date.now())) return null;
  const [conta, acesso] = await Promise.all([
    hub.from("fa_gestao_contas").select("papel, ativo").eq("email", sessao.email).maybeSingle(),
    hub.from("fa_plano_acesso").select("nivel").eq("email", sessao.email).maybeSingle(),
  ]);
  if (conta.error) throw new Error(conta.error.message);
  if (!conta.data?.ativo) return null;
  if (conta.data.papel === "owner") return { email: sessao.email, nivel: "operar" };
  const nivel = acesso.data?.nivel;
  return { email: sessao.email, nivel: nivel === "ver" || nivel === "operar" ? nivel : "nenhum" };
}

function falhou(fonte: string, erro: unknown): null {
  console.error(`[plano] ${fonte}:`, erro instanceof Error ? erro.message : erro);
  return null;
}

/** Metas, donos, ações e números digitados. */
async function lerPlano(clinica: SupabaseClient, periodo: PlanPeriod) {
  const [configs, digitados] = await Promise.all([
    clinica.from("plan_indicators").select("key, owner, action, targets, trigger_value, trigger_from"),
    clinica.from("plan_indicator_entries").select("key, competence_month, value")
      .in("competence_month", [`${periodo.month}-01`, `${periodo.previousMonth}-01`]),
  ]);
  if (configs.error) throw new Error(configs.error.message);
  if (digitados.error) throw new Error(digitados.error.message);
  const entries: Entries = {};
  for (const e of digitados.data ?? []) {
    (entries[e.key as EntryKey] ??= {})[String(e.competence_month).slice(0, 7)] = Number(e.value);
  }
  return {
    configs: (configs.data ?? []).map((c) => ({
      ...c,
      trigger_value: c.trigger_value === null ? null : Number(c.trigger_value),
    })) as IndicatorConfig[],
    entries,
  };
}

async function lerLojas(pdv: SupabaseClient, periodo: PlanPeriod): Promise<StoresData> {
  // 4 meses para trás cobrem as duas médias de 3 meses do Circuito.
  const primeiro = shiftMonth(periodo.month, -4);
  const inicio = `${primeiro < SERIES_START ? SERIES_START : primeiro}-01`;
  const fim = periodo.window?.end ?? `${periodo.month}-01`;
  const todas = Object.values(UNIDADE);

  const nps = async (janela: DayWindow | null, unidades: string[]): Promise<NpsCount> => {
    if (!janela) return { answers: 0, promoters: 0, detractors: 0 };
    const { data, error } = await pdv.rpc("fa_mcp_nps", { p_inicio: janela.start, p_fim: janela.end, p_units: unidades });
    if (error) throw new Error(error.message);
    const r = data as { respostas: number; promotores: number; detratores: number };
    return { answers: r.respostas, promoters: r.promotores, detractors: r.detratores };
  };

  const [vendas, metas, npsAntes, ...npsLoja] = await Promise.all([
    pdv.rpc("fa_mcp_faturamento", { p_inicio: inicio, p_fim: fim, p_units: todas }),
    pdv.from("fa_kiosk_unit_daily_goals").select("unit_id, weekday, goal_cents"),
    periodo.previousWindow ? nps(periodo.previousWindow, todas) : null,
    ...LOJAS.map((s) => nps(periodo.window, [UNIDADE[s]])),
  ]);
  if (vendas.error) throw new Error(vendas.error.message);
  if (metas.error) throw new Error(metas.error.message);

  const goals: StoreGoals = {};
  for (const g of metas.data ?? []) {
    const loja = LOJA_POR_ID.get(g.unit_id as string);
    if (loja) (goals[loja] ??= {})[Number(g.weekday)] = Number(g.goal_cents);
  }
  const porDia = (vendas.data as { por_dia: { data: string; unit_id: string; pedidos: number; total_cents: number }[] }).por_dia;
  return {
    days: porDia.flatMap((d) => {
      const store = LOJA_POR_ID.get(d.unit_id);
      return store ? [{ date: d.data, store, orders: Number(d.pedidos), cents: Number(d.total_cents) }] : [];
    }),
    goals,
    nps: Object.fromEntries(LOJAS.map((s, i) => [s, npsLoja[i]])) as StoresData["nps"],
    npsPrevious: npsAntes,
  };
}

async function lerClinica(clinica: SupabaseClient): Promise<ClinicData> {
  const [contratos, pacientes] = await Promise.all([
    clinica.from("patient_contracts")
      .select("patient_id, billing_mode, monthly_fee, status, start_date, end_date, updated_at")
      .eq("clinic_id", CLINICA_ID).eq("plan_type", "particular"),
    clinica.from("patients").select("created_at, patient_insurance(is_private, insurers(name))")
      .eq("clinic_id", CLINICA_ID).in("status", ["ativo", "avaliacao"]),
  ]);
  if (contratos.error) throw new Error(contratos.error.message);
  if (pacientes.error) throw new Error(pacientes.error.message);
  const dia = (iso: string) => dataCivil(new Date(iso));
  type Convenio = { is_private: boolean; insurers: { name: string } | null };
  return {
    contracts: (contratos.data as ContractRow[]).map((c) => ({ ...c, updated_at: dia(c.updated_at) })),
    patients: (pacientes.data as unknown as { created_at: string; patient_insurance: Convenio[] }[]).map((p) => {
      const plano = p.patient_insurance.find((i) => i.insurers?.name && !i.is_private);
      return {
        created_at: dia(p.created_at),
        payer: plano?.insurers?.name ?? (p.patient_insurance.some((i) => i.is_private) ? "Particular" : null),
      };
    }),
  };
}

async function painel(hub: SupabaseClient, clinica: SupabaseClient, mesPedido: unknown, podeEditar: boolean) {
  const hoje = dataCivil(new Date());
  const mes = resolvePlanMonth(typeof mesPedido === "string" ? mesPedido : undefined, hoje);
  const periodo = planPeriod(mes, hoje);
  // Loja ou Clínica fora do ar vira aviso na linha; sem as metas não há painel.
  const [plano, stores, clinic] = await Promise.all([
    lerPlano(clinica, periodo),
    lerLojas(hub, periodo).catch((e) => falhou("PDV", e)),
    lerClinica(clinica).catch((e) => falhou("Clínica", e)),
  ]);
  const { automatic, typed } = buildIndicators({ period: periodo, ...plano, stores, clinic });
  const meses: { valor: string; rotulo: string }[] = [];
  for (let m = hoje.slice(0, 7); m >= SERIES_START; m = shiftMonth(m, -1)) {
    meses.push({ valor: m, rotulo: `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}` });
  }
  return {
    mes,
    meses,
    ate: periodo.open && periodo.window ? periodo.window.end : null,
    pode_editar: podeEditar,
    automaticos: automatic,
    digitados: typed,
  };
}

/** Grava (ou apaga, se vazio) um dos números digitados do mês. */
async function salvar(hub: SupabaseClient, clinica: SupabaseClient, req: Request, quem: Quem, corpo: Record<string, unknown>) {
  const chave = String(corpo.chave ?? "");
  const mes = String(corpo.mes ?? "");
  if (
    !(ENTRY_KEYS as readonly string[]).includes(chave) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ||
    mes < SERIES_START || mes > dataCivil(new Date()).slice(0, 7)
  ) {
    return responder(req, { error: "Mês ou indicador inválido. Recarregue a página." }, 400);
  }
  const valor = parseEntry(String(corpo.valor ?? ""), chave === "folha_variavel" ? "%" : "R$");
  if (valor === undefined) return responder(req, { error: "Digite só o número, como 80.000 ou 2,5." }, 400);

  const tabela = clinica.from("plan_indicator_entries");
  const { error } = valor === null
    ? await tabela.delete().eq("key", chave).eq("competence_month", `${mes}-01`)
    // updated_by é perfil da Clínica; quem digitou pelo Hub fica na auditoria do Hub.
    : await tabela.upsert(
      { key: chave, competence_month: `${mes}-01`, value: valor, updated_by: null, updated_at: new Date().toISOString() },
      { onConflict: "key,competence_month" },
    );
  if (error) {
    falhou("gravação", error.message);
    return responder(req, { error: "Não foi possível salvar. Tente de novo." }, 502);
  }
  const { error: erroAuditoria } = await hub.from("fa_gestao_auditoria").insert({
    evento: valor === null ? "plano_numero_apagado" : "plano_numero_salvo",
    email: quem.email,
    app: "plano",
    detalhe: `${chave} ${mes}`,
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
    user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300),
  });
  if (erroAuditoria) falhou("auditoria", erroAuditoria.message);
  return responder(req, { ok: true });
}

const semSessao = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return responder(req, null, 204);
  if (req.method !== "POST") return responder(req, { error: "método não permitido" }, 405);
  try {
    const corpo = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!corpo || typeof corpo !== "object") return responder(req, { error: "pedido inválido" }, 400);
    const hub = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, semSessao);
    const quem = await identificar(hub, req);
    if (!quem) return responder(req, { error: "Sua sessão terminou. Entre de novo." }, 401);
    if (corpo.action === "acesso") return responder(req, { nivel: quem.nivel });
    if (quem.nivel === "nenhum") return responder(req, { error: "Você não tem acesso a este painel. Peça a um dos donos do Hub." }, 403);

    const url = Deno.env.get("CLINICA_SUPABASE_URL");
    const chave = Deno.env.get("CLINICA_SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !chave) throw new Error("conexão com a Clínica não configurada");
    const clinica = createClient(url, chave, semSessao);

    if (corpo.action === "painel") return responder(req, await painel(hub, clinica, corpo.mes, quem.nivel === "operar"));
    if (corpo.action === "salvar") {
      if (quem.nivel !== "operar") return responder(req, { error: "Seu acesso é só de leitura." }, 403);
      return await salvar(hub, clinica, req, quem, corpo);
    }
    return responder(req, { error: "ação desconhecida" }, 400);
  } catch (e) {
    falhou("erro", e);
    return responder(req, { error: "O painel não respondeu agora. Tente de novo em alguns minutos." }, 502);
  }
});
