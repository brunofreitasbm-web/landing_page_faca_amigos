# Conectivo: como ligar um sistema novo ao login do Hub

Todo sistema novo que tenha login **não cria tela de senha própria**: a pessoa entra no Hub e o Hub a entrega ao sistema com um ticket de uso único. As regras (permissão, desativação, disjuntor, ficha) ficam todas no Hub.

## O contrato (igual para qualquer tecnologia)

1. O sistema é cadastrado uma vez no Hub (menu **Acessos diretos → Conectar novo sistema**). O Hub devolve `HUB_SISTEMA` (código) e `HUB_CHAVE` (**aparece uma única vez**; no banco fica só o SHA-256).
2. A pessoa abre o sistema pelo Hub (ícone) ou, com o disjuntor em "Só pelo Hub", é levada ao Hub e volta já logada.
3. O Hub redireciona para `<endereço de entrada cadastrado>?ticket=<64 hex>`: uso único, vale 60 s.
4. O **servidor** do sistema troca o ticket (`sso_trocar`) e recebe `{ email, nome, unidade, funcao, permissao }`. `permissao` é `ver`, `operar` ou `admin`. Pessoa desativada, sem permissão, ticket repetido ou expirado: sempre o mesmo erro genérico (HTTP 401).
5. O sistema abre a sessão dele do jeito que quiser e traduz a permissão para os papéis dele.

## Ligar em 5 passos

1. Cadastre o sistema no Hub e guarde `HUB_URL`, `HUB_SISTEMA` e `HUB_CHAVE` como variáveis de ambiente **do servidor**.
2. Copie `conectivo/hub-conectivo-servidor.mjs` para o projeto.
3. Crie a rota de entrada (o endereço cadastrado), por exemplo:

```js
// Next.js: app/entrar/route.js   |   Vite/Express: GET /entrar
import { trocarTicket } from '@/lib/hub-conectivo-servidor.mjs';
export async function GET(req) {
  const ticket = new URL(req.url).searchParams.get('ticket');
  const pessoa = await trocarTicket(ticket, { hub: process.env.HUB_URL, sistema: process.env.HUB_SISTEMA, chave: process.env.HUB_CHAVE });
  // abra a sessão do sistema para pessoa.email e guarde pessoa.permissao ('ver' | 'operar' | 'admin')
}
```

4. Na tela de login do sistema, copie `conectivo/hub-conectivo.js` e chame `HubConectivo.exigirHub({ sistema: 'meu-sistema' })`. Com o disjuntor desligado a pessoa é levada ao Hub.
5. **Recuse também no servidor** (não só esconda a tela): chame `diretoLiberado('meu-sistema', { hub })` na rota de login de senha, se existir, e devolva 403 quando for `false`. Em Supabase Auth, use o hook `before-user-created`.

Supabase: a rota de entrada pode usar `auth.admin.generateLink` + `verifyOtp` (padrão do `issueSession` do clinica-erp) para abrir a sessão.

## Regras que valem para todos os sistemas

- Três permissões, sempre as mesmas: `ver`, `operar`, `admin`. Cada sistema traduz para os papéis dele.
- O Hub é a fonte da identidade: nunca peça senha própria no sistema novo.
- A chave nunca vai ao navegador. Trocar a chave (Hub → Sistemas) invalida a antiga na hora.
- Falha aberta: se o Hub estiver fora do ar, o kit libera o acesso direto (sessões abertas continuam valendo).
- Quem desativa a pessoa no Hub bloqueia a próxima troca de ticket; a sessão já aberta no sistema vale até acabar.

## Ações do Hub usadas pelo conectivo

`sistema_cadastrar`, `sistema_listar`, `sistema_atualizar`, `sistema_nova_chave`, `sistema_desligar` (owner) · `sso_trocar` (servidor a servidor, id + chave) · `disjuntor_estado` (público, só booleanos; envie `Content-Type: text/plain` para evitar preflight de CORS) · `launch` (cria o ticket para sistema cadastrado).
