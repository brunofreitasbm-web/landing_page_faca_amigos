# Login com Google no Hub de Gestão — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entrar no Hub de Gestão com a conta Google, só para contas ativas de `fa_gestao_contas`, mantendo senha e código como alternativa.

**Architecture:** O navegador recebe um token de identidade do Google (botão do Google Identity Services) e o envia à ação nova `login_google` da função `gestao-hub`. A função confere o token no endpoint `tokeninfo` do Google, acha a conta ativa e abre a sessão em `fa_gestao_sessoes`, igual à ação `verificar`. O ID do cliente fica na variável `GOOGLE_CLIENT_ID`; sem ela o botão some e a ação recusa.

**Tech Stack:** Deno (função Supabase `gestao-hub`, projeto `ivjvpdzsfjdpyabbzzuj`), JavaScript puro no navegador (`public/assets/hub-*.js`), Vercel, Google Cloud (OAuth).

**Spec:** `docs/superpowers/specs/2026-12-07-hub-login-google-design.md`

## Global Constraints

- Variável de ambiente da função: `GOOGLE_CLIENT_ID` (é público, não é segredo).
- Escopos pedidos ao Google: só `openid`, `email` e `profile`.
- Origem autorizada no Google: `https://gestao.institutofacaamigos.com.br`.
- Auditoria: eventos `login_google_ok` e `login_google_falhou`.
- Conta inexistente e conta inativa recebem a mesma mensagem de erro (não revela quem tem acesso).
- Decisão 1 do spec: o Google dispensa o código por e-mail.
- Decisão 2 do spec: vale o e-mail do Google igual a `login_email`, `email` ou `email_codigo` de uma conta com `ativo = true`.
- Não criar conta por login com Google; não remover senha e código; não mexer na Clínica, no PDV, na Gestão de Pessoas nem no Cacau Show; não usar o provedor Google do Supabase Auth.
- A função roda com `verify_jwt` desligado (`--no-verify-jwt`).
- Ordem de publicação: função primeiro, site depois.
- Testes rodam com: `deno test --no-check --config supabase/tests/gestao-hub/deno.json --allow-env --allow-net=none supabase/tests/gestao-hub`.
- Trabalhar na branch `feat/hub-login-google`. Nada vai para `main` (que publica na Vercel) sem o "sim" do Bruno.

## Review Focus

- E-mail do Google com maiúsculas ou espaços deve casar com o cadastro em minúsculas.
- O `tokeninfo` devolve `email_verified` como texto `"true"`; aceitar texto e booleano, recusar `"false"`.
- Duas contas diferentes que casam com o mesmo e-mail (campos diferentes): recusar, nunca escolher uma.
- `GOOGLE_CLIENT_ID` ausente: a ação responde 503, `google_config` devolve `client_id: null`, o botão não aparece e a senha segue funcionando.
- Conta com `auth_modo = "clinica"` (como a do Bruno) também entra com Google.

---

### Task 1: Ações `google_config` e `login_google` na função

**Files:**
- Modify: `supabase/functions/gestao-hub/index.ts` (ações públicas, junto de `login` e `verificar`, por volta das linhas 1600-1706; funções auxiliares perto de `acharContaPorLogin`, linha ~922)
- Create: `supabase/tests/gestao-hub/login_google_test.ts`

**Interfaces:**
- Consumes (já existem em `index.ts`): `str(v: unknown): string`, `jsonResponse(req, body, status?)`, `clientIp(req)`, `excedeuTentativas(admin, ip, login)`, `auditar(admin, req, evento, { email, detalhe })`, `estadoConta(admin, conta)`, `sha256Hex`, `randomHex(32)`, `SESSION_TTL_MS`, `maskEmail`, `quoteFilterValue`, tabelas `fa_gestao_sessoes` e `fa_gestao_login_attempts`.
- Produces:
  - `verificarTokenGoogle(credential: string): Promise<{ email: string } | null>` — `null` para qualquer falha.
  - `acharContaPorEmailGoogle(admin: Admin, email: string): Promise<Conta | "ambigua" | null>`.
  - Ação `google_config` → `200 { client_id: string | null }`.
  - Ação `login_google` (corpo `{ credential }`) → `200` com o mesmo formato da ação `verificar` (`token`, `expires_at`, `nome`, `papel` e o resultado de `estadoConta`). Erros: `400` sem credential, `503` com `GOOGLE_CLIENT_ID` ausente, `429` por excesso de tentativas, `401 { error: "Não foi possível validar o login com o Google." }` para token inválido, `403 { error: "Esta conta Google não tem acesso ao Hub." }` para conta inexistente, inativa ou ambígua.

- [ ] **Step 1: Escrever os testes que falham em `login_google_test.ts`**

Cabeçalho no mesmo estilo de `recadastro_status_test.ts` (comentário com o comando, import de `./hub_bootstrap.ts`). Helper do arquivo: `google(tokeninfo, status = 200)` troca `globalThis.fetch` para responder a URLs que começam com `https://oauth2.googleapis.com/tokeninfo` com o JSON dado e delega o resto ao fetch anterior; devolve a função que restaura. Constante `CLIENT = "cliente-teste.apps.googleusercontent.com"`. Um `tokeninfo` bom é `{ aud: CLIENT, iss: "https://accounts.google.com", email: "gerente@t.com", email_verified: "true", exp: String(Math.floor(Date.now()/1000) + 600) }`. Cada teste liga `Deno.env.set("GOOGLE_CLIENT_ID", CLIENT)` e restaura no `finally`.

Testes (nome → asserções):
  - `google_config_devolve_client_id_ou_null` → com a variável: `corpo.client_id === CLIENT`; sem ela: `null`; status 200 nos dois e sem Bearer.
  - `caminho_feliz_abre_sessao_igual_ao_verificar` → `login_google` com `credential: "tk"` e token `gerente@t.com`: status 200; `corpo.token` tem 64 hex; existe linha em `A.tabela("fa_gestao_sessoes")` com `token_hash === await sha(corpo.token)` e `email === "gerente@t.com"`; `corpo.nome === "Gerente"`; `corpo.expires_at` presente; auditoria `login_google_ok` registrada (procurar em `A.tabela("fa_gestao_auditoria")`).
  - `email_com_maiusculas_e_espacos_casa` → tokeninfo com `email: " Gerente@T.com "` → 200.
  - `email_verified_texto_true_e_booleano_true_valem` → `"true"` e `true` → 200; `"false"` → 403 ou 401 (ver teste seguinte) sem sessão nova.
  - `email_nao_verificado_recusado` → `email_verified: "false"` → 401 com a mensagem de token inválido; nenhuma sessão criada; auditoria `login_google_falhou`.
  - `aud_de_outro_cliente_recusado` → `aud: "outro"` → 401.
  - `iss_estranho_ou_token_vencido_recusado` → `iss: "https://evil.example"` → 401; `exp` no passado → 401; `tokeninfo` com status 400 → 401.
  - `conta_inexistente_e_inativa_mesma_resposta` → e-mail desconhecido e conta com `ativo: false` (criar com `contaBase`) → ambos 403 com o mesmo `error`; nenhuma sessão.
  - `casa_por_login_email_e_email_codigo` → conta com `login_email: "login@t.com"` e outra com `email_codigo: "real@t.com"` (e `email` diferente) → ambas entram.
  - `conta_clinica_entra` → token `bruno@t.com` (conta `auth_modo: "clinica"`) → 200.
  - `email_em_duas_contas_e_recusado` → duas contas ativas, uma com `email: "dup@t.com"` e outra com `login_email: "dup@t.com"` → 403 e nenhuma sessão.
  - `sem_client_id_responde_503` → sem `GOOGLE_CLIENT_ID` → 503; sem `credential` → 400.
  - `muitas_falhas_dao_429` → inserir 10 linhas recentes em `fa_gestao_login_attempts` com `login: "google"` e o IP de teste `10.0.0.1`; próxima chamada → 429. (Conferir o limite real em `excedeuTentativas` e usar o mesmo número.)

- [ ] **Step 2: Rodar e ver falhar**

Run: o comando de testes da seção Global Constraints, filtrando: `... supabase/tests/gestao-hub/login_google_test.ts`
Expected: FAIL (a ação `login_google` ainda não existe; resposta de ação desconhecida).

- [ ] **Step 3: Implementar `verificarTokenGoogle` e `acharContaPorEmailGoogle`**

Em `index.ts`, perto de `acharContaPorLogin`. `verificarTokenGoogle` chama `https://oauth2.googleapis.com/tokeninfo?id_token=<encodeURIComponent(credential)>` com timeout curto (`AbortSignal.timeout(5000)`); aceita só se: resposta `ok`, `aud === GOOGLE_CLIENT_ID`, `iss` é `https://accounts.google.com` ou `accounts.google.com`, `exp` no futuro, `email_verified` é `"true"` ou `true`, `email` não vazio. Devolve o e-mail em minúsculas e sem espaços. Decisão minha: usar `tokeninfo` (o Google confere assinatura e validade) em vez de baixar as chaves públicas, porque o volume é de poucos logins de equipe por dia.
`acharContaPorEmailGoogle` consulta `fa_gestao_contas` com `.or(email.eq.X,login_email.eq.X,email_codigo.eq.X)` (usar `quoteFilterValue`), filtra `ativo`, devolve `null` se nenhuma, `"ambigua"` se mais de uma conta distinta, ou a conta.

- [ ] **Step 4: Implementar as ações `google_config` e `login_google`**

`google_config` fica antes do bloco que exige sessão, público, sem limite de tentativas. `login_google` ao lado de `verificar`: ordem das checagens = `GOOGLE_CLIENT_ID` ausente (503) → `credential` vazio (400) → `excedeuTentativas(admin, ip, "google")` (429) → `verificarTokenGoogle` (401) → `acharContaPorEmailGoogle` (403) → criar sessão como em `verificar` (mesmos `SESSION_TTL_MS`, `randomHex(32)`, `sha256Hex`) → auditar `login_google_ok` → devolver o mesmo corpo de `verificar`. Toda falha 401/403 insere `{ ip, login: "google" }` em `fa_gestao_login_attempts` e audita `login_google_falhou` com `detalhe` (`token`, `fora_da_lista` ou `ambigua`).

- [ ] **Step 5: Rodar e ver passar**

Run: o mesmo comando do Step 2.
Expected: PASS em todos os testes de `login_google_test.ts`.

- [ ] **Step 6: Rodar a suíte inteira**

Run: o comando completo da seção Global Constraints.
Expected: PASS, sem teste antigo quebrado.

- [ ] **Step 7: Commit**

```bash
git checkout -b feat/hub-login-google
git add supabase/functions/gestao-hub/index.ts supabase/tests/gestao-hub/login_google_test.ts docs/superpowers
git commit -m "feat(hub): login com Google (ações google_config e login_google)"
```

---

### Task 2: Botão "Entrar com Google" na tela do Hub

**Files:**
- Modify: `public/assets/hub-entrar.js` (função `passoSenha`, que desenha o cartão de entrada)
- Modify: `public/gestao.html` (subir `hub-entrar.js?v=1` para `?v=2`)
- Modify: `vercel.json` (cabeçalho `Content-Security-Policy-Report-Only`, linha ~47)
- Create: `supabase/tests/gestao-hub/login_google_front_test.ts`

**Interfaces:**
- Consumes: ações `google_config` e `login_google` da Task 1 (`Hub.api(action, dados)` devolve `{ ok, data }`); `Hub.guardar(token, expires_at)`, `Hub.depoisDeEntrar(q.destino)`, `Hub.el`, `Hub.ocupado`.
- Produces: nada que outra tarefa use.

- [ ] **Step 1: Escrever o teste de contrato que falha**

Seguir o estilo de `recadastro_contrato_front_test.ts` (lê arquivos do repositório e confere o conteúdo). Testes:
  - `entrar_chama_google_config_e_login_google` → `hub-entrar.js` contém `'google_config'`, `'login_google'` e `https://accounts.google.com/gsi/client`.
  - `entrar_nao_quebra_sem_google` → `hub-entrar.js` só desenha o botão quando `client_id` vem preenchido (conferir a presença de uma condição sobre `client_id`).
  - `csp_libera_o_google` → `vercel.json` tem `https://accounts.google.com` em `script-src`, `connect-src`, `frame-src` e `style-src`.
  - `gestao_html_versao_nova` → `gestao.html` referencia `hub-entrar.js?v=2`.

- [ ] **Step 2: Rodar e ver falhar**

Run: o comando de testes filtrando `supabase/tests/gestao-hub/login_google_front_test.ts`
Expected: FAIL (arquivos ainda sem as mudanças).

- [ ] **Step 3: Implementar o botão em `hub-entrar.js`**

Em `passoSenha`, depois do formulário de senha, um bloco com o texto "ou" e um `div` para o botão. Chamar `Hub.api('google_config')`; se `client_id` for `null` ou a chamada falhar, não mostrar nada. Se houver, carregar `https://accounts.google.com/gsi/client` (uma vez, `async`), chamar `google.accounts.id.initialize({ client_id, callback })` e `google.accounts.id.renderButton(div, { theme: 'outline', size: 'large', locale: 'pt-BR', text: 'signin_with' })`. O `callback` recebe `{ credential }` e chama `Hub.api('login_google', { credential })`; em sucesso faz `Hub.guardar(r.data.token, r.data.expires_at); Hub.depoisDeEntrar(q.destino)`; em erro mostra `r.data.error` com a função `falha` existente. Texto de apoio em português; sem `innerHTML` (usar `Hub.el`, como o resto do arquivo).

- [ ] **Step 4: Atualizar `gestao.html` e a CSP em `vercel.json`**

Subir a versão do script para `?v=2`. Na política `Content-Security-Policy-Report-Only` acrescentar `https://accounts.google.com` em `script-src`, `connect-src` e `frame-src`, e `https://accounts.google.com/gsi/style` em `style-src`. Mexer só nessa linha.

- [ ] **Step 5: Rodar e ver passar**

Run: o mesmo comando do Step 2, depois a suíte inteira.
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add public/assets/hub-entrar.js public/gestao.html vercel.json supabase/tests/gestao-hub/login_google_front_test.ts
git commit -m "feat(hub): botão Entrar com Google na tela de entrada"
```

---

### Task 3: Credencial no Google Cloud e configuração no Supabase

**Files:**
- Modify: `PUBLICAR.md` (nova seção "Login com Google no Hub", no estilo das seções existentes: ordem, comandos e como desligar)

**Interfaces:**
- Consumes: nada de código.
- Produces: o valor real de `GOOGLE_CLIENT_ID` (formato `...apps.googleusercontent.com`) configurado como variável da função `gestao-hub` no projeto `ivjvpdzsfjdpyabbzzuj`.

- [ ] **Step 1: Pedir o "sim" do Bruno para criar a credencial**

Criar um ID de cliente OAuth é criar uma credencial de acesso: confirmar no chat antes de clicar em "Criar".

- [ ] **Step 2: Configurar o Google Auth Platform na aba do Google Cloud**

No projeto `project-ff90d5bb-79d8-4437-90e` (aba já aberta): tela de consentimento com tipo "Externo", nome do app "Hub FaçaAmigos", e-mail de suporte e de contato do Bruno, escopos `openid`, `email` e `profile`, e **publicar em produção** (em modo teste só entram os usuários de teste e o acesso expira). Depois criar o cliente OAuth do tipo "Aplicativo da Web", nome "Hub FaçaAmigos", com a origem JavaScript autorizada `https://gestao.institutofacaamigos.com.br` (sem URI de redirecionamento). Copiar só o ID do cliente.
Expected: um ID terminando em `.apps.googleusercontent.com`.

- [ ] **Step 3: Gravar `GOOGLE_CLIENT_ID` na função do Supabase**

Projeto `ivjvpdzsfjdpyabbzzuj`: `supabase secrets set GOOGLE_CLIENT_ID=<id> --project-ref ivjvpdzsfjdpyabbzzuj` ou a ferramenta MCP `create_edge_function_secret` (carregar com ToolSearch).
Expected: o segredo aparece na lista de segredos do projeto.

- [ ] **Step 4: Documentar em `PUBLICAR.md`**

Seção curta com: ordem (variável, função, site), o comando de deploy e como desligar (apagar `GOOGLE_CLIENT_ID`: o botão some e a ação recusa).

- [ ] **Step 5: Commit**

```bash
git add PUBLICAR.md
git commit -m "docs: publicação do login com Google no Hub"
```

---

### Task 4: Publicação e prova de ponta a ponta

**Files:** nenhum arquivo novo.

**Interfaces:**
- Consumes: Tasks 1 a 3.
- Produces: login com Google no ar em `https://gestao.institutofacaamigos.com.br`.

- [ ] **Step 1: Pedir o "sim" do Bruno para publicar**

Mostrar o resumo da branch e pedir confirmação antes do deploy da função e do envio para `main`.

- [ ] **Step 2: Publicar a função primeiro**

`supabase functions deploy gestao-hub --no-verify-jwt --project-ref ivjvpdzsfjdpyabbzzuj` (ou a ferramenta MCP `deploy_edge_function`).
Expected: `google_config` responde `200` com o `client_id` certo; confirmar com um `curl -X POST` na URL da função com `{"action":"google_config"}`.

- [ ] **Step 3: Publicar o site**

Mesclar `feat/hub-login-google` em `main` e enviar; a Vercel publica `facaamigos-site`.
Expected: deploy do projeto `facaamigos-site` com `readyState: READY`.

- [ ] **Step 4: Provar no navegador (conta do Bruno)**

Abrir `https://gestao.institutofacaamigos.com.br`, clicar em "Entrar com Google", entrar com a conta do Bruno.
Expected: cai no início do Hub sem pedir código; abrir um sistema (ex.: Centro de Terapia) e confirmar que o ticket do Hub funciona.

- [ ] **Step 5: Provar a recusa**

Tentar com uma conta Google que não está em `fa_gestao_contas`.
Expected: mensagem "Esta conta Google não tem acesso ao Hub."; nenhuma linha nova em `fa_gestao_sessoes`; `login_google_falhou` na auditoria; o login por senha e código continua funcionando.
