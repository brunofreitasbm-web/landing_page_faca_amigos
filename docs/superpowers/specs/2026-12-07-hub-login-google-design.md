# Login com Google no Hub de Gestão — desenho

Data: 2026-12-07. Status: aguardando aprovação do Bruno.

## Intenção e porquê

A equipe interna (recepção, terapeutas, gestão) entra em todos os sistemas pelo Hub
(`gestao.institutofacaamigos.com.br`, projeto Supabase `PLAY`, função `gestao-hub`). Hoje o
Hub pede senha e depois um código de 6 dígitos enviado por e-mail. O Bruno quer entrar
também com a conta Google. Como os outros sistemas já recebem a pessoa por ticket do Hub
(skill `conectivo-hub`), o login com Google existe em um lugar só.

## Objetivos

- Botão "Entrar com Google" na tela do Hub (`public/gestao.html`).
- Entra só quem já tem conta ativa em `fa_gestao_contas`.
- A sessão, o ticket e as permissões continuam como hoje.
- Cada tentativa (boa ou ruim) vai para a auditoria do Hub.

## Fora do escopo

- Nenhuma mudança na Clínica, no PDV, na Gestão de Pessoas ou no Cacau Show.
- Não criar contas automaticamente por login com Google.
- Não remover o login por senha e código (continua como alternativa).
- Não usar o provedor Google do Supabase Auth: o Hub tem sessão própria.

## O que seria falha, mesmo funcionando

- Qualquer conta Google conseguir entrar.
- Aceitar e-mail do Google não verificado.
- Entrar sem deixar registro na auditoria.

## Restrições

- A função `gestao-hub` roda com `verify_jwt` desligado; a proteção é o token de sessão do Hub.
- A tela de consentimento do Google será "Externa" (sem Workspace). A barreira real é a lista
  de contas do Hub, não a tela do Google.
- Ordem de publicação: função primeiro, site depois (como em `PUBLICAR.md`).

## Abordagens consideradas

1. **Botão do Google no navegador + verificação no Hub (escolhida, decisão minha).** O
   navegador recebe um token de identidade do Google e o envia para uma ação nova da função.
   A função confere o token e abre a sessão. Só precisa do ID do cliente (que é público), sem
   chave secreta e sem página de retorno.
2. **Fluxo com redirecionamento e chave secreta.** Mais peças (página de retorno, segredo
   guardado) para o mesmo resultado.
3. **Provedor Google do Supabase Auth.** Cria usuários no Supabase Auth, que o Hub não usa
   para sessão, e exigiria uma ponte. Descartada.

## Desenho

**Função `gestao-hub`, ação nova `login_google`** (recebe `credential`):

1. Limite de tentativas por IP, igual ao `login` (`excedeuTentativas`).
2. Valida o token com o Google: assinatura, `aud` = ID do cliente do Hub, `iss` do Google,
   validade e `email_verified = true`.
3. Procura a conta pelo e-mail do Google (ver decisão 2) e exige `ativo = true`.
4. Cria a sessão em `fa_gestao_sessoes` exatamente como a ação `verificar` e devolve a mesma
   resposta (`token`, `expires_at`, `nome`, `papel`, estado da conta).
5. Audita `login_google_ok` ou `login_google_falhou`. Mesma mensagem de erro para conta
   inexistente e inativa, como no login atual.

**Site (`public/gestao.html`, `public/assets/hub-core.js`):** carrega o script do Google,
mostra o botão, envia o `credential` à ação nova e segue o mesmo caminho de depois do código.

**Configuração (variável de ambiente da função):** `GOOGLE_CLIENT_ID`.

**Google Cloud:** consentimento "Externo" publicado em produção (só pede `openid`, `email` e
`profile`, que não exigem revisão do Google) e um ID de cliente da Web com a origem
`https://gestao.institutofacaamigos.com.br`.

**Testes** (pasta `supabase/tests/gestao-hub`): conta inexistente, conta inativa, e-mail não
verificado, `aud` errado, token vencido, e o caminho feliz.

## Decisões que preciso que você confirme

1. **O Google dispensa o código por e-mail?** Minha proposta: sim. O Google já provou que a
   pessoa controla a caixa de e-mail e tem a verificação em duas etapas dele.
2. **Qual e-mail do Google vale?** Minha proposta: o do login do Hub (`login_email` ou `email`)
   ou o e-mail real cadastrado (`email_codigo`), desde que seja de uma conta ativa.

## Deixado para quem for construir

Nome exato dos textos do botão, estilo visual (seguir o da tela atual) e como organizar os
testes dentro da pasta existente.
