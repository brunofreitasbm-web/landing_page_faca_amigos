// Login com Google no Hub: ações google_config e login_google.
// Rodar: deno test --no-check --config supabase/tests/gestao-hub/deno.json --allow-env --allow-read --allow-net=none supabase/tests/gestao-hub
import assert from "node:assert/strict";
import { A, chamar, contaBase, sha } from "./hub_bootstrap.ts";

const CLIENT = "cliente-teste.apps.googleusercontent.com";
const ERRO_TOKEN = "Não foi possível validar o login com o Google.";
const ERRO_ACESSO = "Esta conta Google não tem acesso ao Hub.";
const agora = () => Math.floor(Date.now() / 1000);

let n = 0;
const novoIp = () => `10.9.${Math.floor(++n / 250)}.${(n % 250) + 1}`; // um IP por chamada: o limite de tentativas é por IP

type Info = Record<string, unknown>;
const bom = (over: Info = {}): Info => ({
  aud: CLIENT, iss: "https://accounts.google.com", email: "gerente@t.com", email_verified: "true",
  exp: String(agora() + 600), ...over,
});

// Roda `fn` com o tokeninfo do Google simulado (info nulo = Google recusa o token) e GOOGLE_CLIENT_ID ligado.
async function comGoogle<T>(info: Info | null, fn: () => Promise<T>, status = 200): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (async (i: Request | URL | string, init?: RequestInit) => {
    const url = String(i instanceof Request ? i.url : i);
    if (url.startsWith("https://oauth2.googleapis.com/tokeninfo")) {
      return new Response(JSON.stringify(info ?? { error: "invalid_token" }), { status: info ? status : 400 });
    }
    return original(i as string, init);
  }) as typeof fetch;
  Deno.env.set("GOOGLE_CLIENT_ID", CLIENT);
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
    Deno.env.delete("GOOGLE_CLIENT_ID");
  }
}

const entrar = (extra: Record<string, unknown> = {}, ip = novoIp()) =>
  chamar("login_google", { credential: "tk", ...extra }, null, { "x-forwarded-for": ip });
const sessoes = () => A.tabela("fa_gestao_sessoes").length;
const auditoria = (evento: string) => A.tabela("fa_gestao_auditoria").filter((l) => l.evento === evento);

A.tabela("fa_gestao_contas").push(
  contaBase({ email: "inativa@t.com", email_codigo: "inativa@t.com", nome: "Inativa", ativo: false }),
  contaBase({ email: "pessoa1@t.com", email_codigo: "pessoa1@t.com", nome: "Pessoa Um", login_email: "login@t.com" }),
  contaBase({ email: "chave2@t.com", email_codigo: "real@t.com", nome: "Pessoa Dois" }),
  contaBase({ email: "dup@t.com", email_codigo: "dup@t.com", nome: "Dup Um" }),
  contaBase({ email: "outra@t.com", email_codigo: "outra@t.com", nome: "Dup Dois", login_email: "dup@t.com" }),
);

Deno.test("google_config_devolve_client_id_ou_null", async () => {
  Deno.env.delete("GOOGLE_CLIENT_ID");
  const sem = await chamar("google_config", {}, null);
  assert.equal(sem.status, 200);
  assert.equal(sem.corpo.client_id, null);
  Deno.env.set("GOOGLE_CLIENT_ID", CLIENT);
  try {
    const com = await chamar("google_config", {}, null);
    assert.equal(com.status, 200);
    assert.equal(com.corpo.client_id, CLIENT);
  } finally {
    Deno.env.delete("GOOGLE_CLIENT_ID");
  }
});

Deno.test("caminho_feliz_abre_sessao_igual_ao_verificar", async () => {
  await comGoogle(bom(), async () => {
    const antes = sessoes();
    const r = await entrar();
    assert.equal(r.status, 200);
    assert.match(r.corpo.token, /^[0-9a-f]{64}$/);
    assert.equal(sessoes(), antes + 1);
    assert.ok(await sessaoExiste(r.corpo.token, "gerente@t.com"));
    assert.equal(r.corpo.nome, "Gerente");
    assert.ok(r.corpo.expires_at);
    assert.ok(auditoria("login_google_ok").some((l) => l.email === "gerente@t.com"));
  });
});

async function sessaoExiste(token: string, email: string): Promise<boolean> {
  const h = await sha(token);
  return A.tabela("fa_gestao_sessoes").some((l) => l.token_hash === h && l.email === email);
}

Deno.test("email_com_maiusculas_e_espacos_casa", async () => {
  await comGoogle(bom({ email: " Gerente@T.com " }), async () => {
    const r = await entrar();
    assert.equal(r.status, 200);
  });
});

Deno.test("email_verified_texto_true_e_booleano_true_valem", async () => {
  for (const v of ["true", true]) {
    await comGoogle(bom({ email_verified: v }), async () => {
      const r = await entrar();
      assert.equal(r.status, 200, `email_verified=${String(v)}`);
    });
  }
});

Deno.test("email_nao_verificado_recusado", async () => {
  for (const v of ["false", false, undefined]) {
    await comGoogle(bom({ email_verified: v }), async () => {
      const antes = sessoes();
      const falhas = auditoria("login_google_falhou").length;
      const r = await entrar();
      assert.equal(r.status, 401);
      assert.equal(r.corpo.error, ERRO_TOKEN);
      assert.equal(sessoes(), antes);
      assert.equal(auditoria("login_google_falhou").length, falhas + 1);
    });
  }
});

Deno.test("aud_de_outro_cliente_recusado", async () => {
  await comGoogle(bom({ aud: "outro.apps.googleusercontent.com" }), async () => {
    const antes = sessoes();
    const r = await entrar();
    assert.equal(r.status, 401);
    assert.equal(r.corpo.error, ERRO_TOKEN);
    assert.equal(sessoes(), antes);
  });
});

Deno.test("iss_estranho_token_vencido_e_recusa_do_google_sao_recusados", async () => {
  const casos: Array<[string, Info | null, number]> = [
    ["iss estranho", bom({ iss: "https://evil.example" }), 200],
    ["token vencido", bom({ exp: String(agora() - 10) }), 200],
    ["google recusa", null, 400],
    ["sem e-mail", bom({ email: "" }), 200],
  ];
  for (const [nome, info, status] of casos) {
    await comGoogle(info, async () => {
      const antes = sessoes();
      const r = await entrar();
      assert.equal(r.status, 401, nome);
      assert.equal(r.corpo.error, ERRO_TOKEN, nome);
      assert.equal(sessoes(), antes, nome);
    }, status);
  }
});

Deno.test("conta_inexistente_e_inativa_tem_a_mesma_resposta", async () => {
  const respostas: Array<{ status: number; error: string }> = [];
  for (const email of ["ninguem@t.com", "inativa@t.com"]) {
    await comGoogle(bom({ email }), async () => {
      const antes = sessoes();
      const r = await entrar();
      respostas.push({ status: r.status, error: r.corpo.error });
      assert.equal(sessoes(), antes, email);
    });
  }
  assert.deepEqual(respostas[0], respostas[1]);
  assert.deepEqual(respostas[0], { status: 403, error: ERRO_ACESSO });
  assert.ok(auditoria("login_google_falhou").some((l) => l.detalhe === "fora_da_lista"));
});

Deno.test("casa_por_login_email_e_por_email_codigo", async () => {
  for (const [email, nome] of [["login@t.com", "Pessoa Um"], ["real@t.com", "Pessoa Dois"]] as const) {
    await comGoogle(bom({ email }), async () => {
      const r = await entrar();
      assert.equal(r.status, 200, email);
      assert.equal(r.corpo.nome, nome);
    });
  }
});

Deno.test("conta_com_senha_da_clinica_tambem_entra", async () => {
  await comGoogle(bom({ email: "bruno@t.com" }), async () => {
    const r = await entrar();
    assert.equal(r.status, 200);
    assert.equal(r.corpo.nome, "Bruno");
  });
});

Deno.test("email_em_duas_contas_e_recusado", async () => {
  await comGoogle(bom({ email: "dup@t.com" }), async () => {
    const antes = sessoes();
    const r = await entrar();
    assert.equal(r.status, 403);
    assert.equal(r.corpo.error, ERRO_ACESSO);
    assert.equal(sessoes(), antes);
    assert.ok(auditoria("login_google_falhou").some((l) => l.detalhe === "ambigua"));
  });
});

Deno.test("sem_client_id_responde_503_e_sem_credential_400", async () => {
  Deno.env.delete("GOOGLE_CLIENT_ID");
  const sem = await chamar("login_google", { credential: "tk" }, null, { "x-forwarded-for": novoIp() });
  assert.equal(sem.status, 503);
  await comGoogle(bom(), async () => {
    const vazio = await entrar({ credential: "" });
    assert.equal(vazio.status, 400);
  });
});

Deno.test("muitas_falhas_do_mesmo_ip_dao_429", async () => {
  const ip = novoIp();
  const agoraIso = new Date().toISOString();
  for (let i = 0; i < 5; i++) A.tabela("fa_gestao_login_attempts").push({ id: `g${n}-${i}`, ip, login: `google:${ip}`, created_at: agoraIso });
  await comGoogle(bom(), async () => {
    const antes = sessoes();
    const r = await entrar({}, ip);
    assert.equal(r.status, 429);
    assert.equal(sessoes(), antes);
  });
});

Deno.test("falha_de_um_ip_nao_bloqueia_outro", async () => {
  await comGoogle(bom({ aud: "outro" }), async () => {
    for (let i = 0; i < 6; i++) await entrar();
  });
  await comGoogle(bom(), async () => {
    const r = await entrar();
    assert.equal(r.status, 200);
  });
});
