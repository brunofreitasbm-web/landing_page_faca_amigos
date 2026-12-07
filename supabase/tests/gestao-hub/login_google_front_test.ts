// Tela de entrada do Hub (public/assets/hub-entrar.js): botão "Entrar com Google".
// O módulo roda aqui com um DOM falso; o contrato com a função (google_config / login_google) é o de login_google_test.ts.
// Rodar: deno test --no-check --config supabase/tests/gestao-hub/deno.json --allow-env --allow-read --allow-net=none supabase/tests/gestao-hub
import assert from "node:assert/strict";

const raizRepo = new URL("../../../", import.meta.url);
const ler = (caminho: string) => Deno.readTextFile(new URL(caminho, raizRepo));

type No = Record<string, any>;
function no(tag: string, attrs: Record<string, unknown> = {}, filhos: unknown = []): No {
  const lista = Array.isArray(filhos) ? [...filhos] : [filhos];
  const n: No = { tag, attrs, filhos: lista, hidden: Boolean(attrs.hidden), textContent: String(attrs.text ?? ""), value: "" };
  n.appendChild = (c: unknown) => { n.filhos.push(c); return c; };
  n.focus = () => {};
  return n;
}
function achar(n: unknown, pred: (x: No) => boolean): No | null {
  if (!n || typeof n !== "object") return null;
  const x = n as No;
  if (pred(x)) return x;
  for (const f of x.filhos ?? []) {
    const r = achar(f, pred);
    if (r) return r;
  }
  return null;
}
const esperar = () => new Promise((r) => setTimeout(r, 0));

type Resposta = { ok: boolean; status: number; data: Record<string, unknown> };
// Carrega hub-entrar.js com Hub, document e google simulados e devolve o que a tela fez.
async function montarTela(respostas: Record<string, Resposta>) {
  const g = globalThis as Record<string, any>;
  const guardados: unknown[][] = [];
  const depois: unknown[] = [];
  const chamadas: Array<{ action: string; dados: unknown }> = [];
  const scripts: No[] = [];
  const google = { inicializado: null as No | null, botoes: [] as unknown[] };
  let montar!: (raiz: No, q: Record<string, unknown>) => void;

  g.Hub = {
    el: no,
    registrar: (_nome: string, def: { montar: typeof montar }) => { montar = def.montar; },
    ocupado: () => {},
    api: (action: string, dados: unknown) => { chamadas.push({ action, dados }); return Promise.resolve(respostas[action] ?? { ok: false, status: 0, data: {} }); },
    guardar: (...a: unknown[]) => { guardados.push(a); },
    depoisDeEntrar: (d: unknown) => { depois.push(d); },
  };
  g.window = g;
  delete g.google;
  g.document = {
    head: { appendChild: (s: No) => { scripts.push(s); } },
    createElement: (tag: string) => no(tag),
  };
  (0, eval)(await ler("public/assets/hub-entrar.js"));

  const raiz = no("main");
  montar(raiz, { destino: "clinica" });
  await esperar();

  // O Google carregou: expõe google.accounts.id e dispara o onload do script.
  const carregarGoogle = () => {
    g.google = { accounts: { id: {
      initialize: (cfg: No) => { google.inicializado = cfg; },
      renderButton: (alvo: unknown, opcoes: unknown) => { google.botoes.push({ alvo, opcoes }); },
    } } };
    scripts[0]?.onload?.();
  };
  return { raiz, scripts, google, chamadas, guardados, depois, carregarGoogle };
}

const OK = (data: Record<string, unknown>): Resposta => ({ ok: true, status: 200, data });

Deno.test("sem_client_id_nao_carrega_o_google_nem_mostra_botao", async () => {
  const t = await montarTela({ google_config: OK({ client_id: null }) });
  assert.equal(t.scripts.length, 0);
  assert.equal(t.google.botoes.length, 0);
  assert.ok(achar(t.raiz, (n) => n.tag === "form"), "o formulário de senha continua na tela");
});

Deno.test("google_config_com_falha_nao_quebra_a_tela", async () => {
  const t = await montarTela({ google_config: { ok: false, status: 0, data: { error: "sem conexão, tente de novo" } } });
  assert.equal(t.scripts.length, 0);
  assert.ok(achar(t.raiz, (n) => n.tag === "form"));
});

Deno.test("com_client_id_carrega_o_script_do_google_e_desenha_o_botao", async () => {
  const t = await montarTela({ google_config: OK({ client_id: "cli.apps.googleusercontent.com" }) });
  assert.equal(t.scripts.length, 1);
  assert.equal(t.scripts[0].src, "https://accounts.google.com/gsi/client");
  t.carregarGoogle();
  assert.equal(t.google.inicializado?.client_id, "cli.apps.googleusercontent.com");
  assert.equal(t.google.botoes.length, 1);
});

Deno.test("credencial_do_google_abre_a_sessao_e_segue_para_o_destino", async () => {
  const t = await montarTela({
    google_config: OK({ client_id: "cli" }),
    login_google: OK({ token: "t".repeat(64), expires_at: "2026-12-14T00:00:00Z" }),
  });
  t.carregarGoogle();
  await t.google.inicializado!.callback({ credential: "jwt-do-google" });
  await esperar();
  assert.deepEqual(t.chamadas.filter((c) => c.action === "login_google"), [{ action: "login_google", dados: { credential: "jwt-do-google" } }]);
  assert.deepEqual(t.guardados, [["t".repeat(64), "2026-12-14T00:00:00Z"]]);
  assert.deepEqual(t.depois, ["clinica"]);
});

Deno.test("erro_do_login_google_aparece_na_tela_e_nao_guarda_sessao", async () => {
  const t = await montarTela({
    google_config: OK({ client_id: "cli" }),
    login_google: { ok: false, status: 403, data: { error: "Esta conta Google não tem acesso ao Hub." } },
  });
  t.carregarGoogle();
  await t.google.inicializado!.callback({ credential: "jwt" });
  await esperar();
  const erro = achar(t.raiz, (n) => n.attrs?.class === "erro");
  assert.ok(erro);
  assert.equal(erro!.textContent, "Esta conta Google não tem acesso ao Hub.");
  assert.equal(erro!.hidden, false);
  assert.equal(t.guardados.length, 0);
  assert.equal(t.depois.length, 0);
});

Deno.test("csp_libera_o_google_e_gestao_html_sobe_a_versao_do_script", async () => {
  const vercel = await ler("vercel.json");
  const csp = JSON.parse(vercel).headers
    .flatMap((h: { headers?: Array<{ key: string; value: string }> }) => h.headers ?? [])
    .find((h: { key: string }) => h.key === "Content-Security-Policy-Report-Only")?.value as string;
  assert.ok(csp, "política de segurança encontrada em vercel.json");
  const diretiva = (nome: string) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(nome + " ")) ?? "";
  for (const nome of ["script-src", "connect-src", "frame-src"]) {
    assert.ok(diretiva(nome).includes("https://accounts.google.com"), `${nome} libera accounts.google.com`);
  }
  assert.ok(diretiva("style-src").includes("https://accounts.google.com/gsi/style"), "style-src libera o estilo do botão");
  assert.ok((await ler("public/gestao.html")).includes("/assets/hub-entrar.js?v=2"));
});
