---
name: conectivo-hub
description: Use ao criar ou alterar qualquer sistema com login do ecossistema Faça Amigos. O login passa a ser o do Hub (conectivo): nunca crie tela de senha própria; use ticket do Hub, as funções que o próprio sistema publica e o disjuntor.
---

# Conectivo do Hub

Todo sistema novo com login usa o Hub como porta de entrada. Contrato completo: `docs/CONECTIVO.md` (neste repositório: `brunofreitasbm-web/landing_page_faca_amigos`). Kit para copiar: `conectivo/hub-conectivo.js` (navegador) e `conectivo/hub-conectivo-servidor.mjs` (servidor).

## Regras

1. **Nunca crie tela de senha, cadastro ou "esqueci a senha" no sistema.** Quem entra vem do Hub com `?ticket=` (64 hex, uso único, 60 s).
2. O **servidor** troca o ticket com `trocarTicket(ticket, { hub, sistema, chave })` e recebe `{ email, nome, unidade, cargo, funcao, dono }`. Abra a sessão do sistema a partir disso.
3. **Não use ver/operar/admin.** `funcao` é o id de uma função do PRÓPRIO sistema, que ele publica em `GET /api/hub/funcoes` (`{ funcoes: [{ id, rotulo }] }`, público). `dono: true` = owner do Hub, vai para a função mais alta.
4. A chave do sistema (`HUB_CHAVE`) fica só no servidor, em variável de ambiente, nunca no navegador nem no Git.
5. Na tela de login chame `HubConectivo.exigirHub({ sistema })` e, no servidor, recuse login direto quando `diretoLiberado(sistema)` for `false`. Falha aberta se o Hub não responder.
6. Dados pessoais (ficha) continuam no Hub; peça ao dono antes de receber mais do que identidade básica e permissão.
7. O dono cadastra o sistema no Hub (Acessos diretos → Conectar novo sistema), que devolve `HUB_SISTEMA` e `HUB_CHAVE` uma única vez. Não tente cadastrar sozinho.

## Passo a passo ao criar um sistema

Peça ao dono o código e a chave, copie o kit, crie a rota de entrada (o endereço cadastrado) que troca o ticket e abre a sessão, adicione a chamada do disjuntor na tela de login e no servidor, teste ticket repetido (deve falhar), pessoa sem permissão (deve falhar) e disjuntor desligado (redireciona ao Hub).

## Para valer em qualquer repositório futuro

Skills de repositório só valem nele. Copie esta pasta para `~/.claude/skills/conectivo-hub/` (usuário) ou para o `.claude/skills/` de cada projeto novo.
