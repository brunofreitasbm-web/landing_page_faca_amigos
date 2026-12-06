# Disjuntor de acesso direto: como cada sistema obedece

No Hub v2 (menu **Acessos diretos**) o owner escolhe, por sistema, **Direto liberado** (padrão, nada muda) ou **Só pelo Hub**. Com "Só pelo Hub", quem abrir o sistema é levado a `https://gestao.institutofacaamigos.com.br/hub#entrar?destino=<sistema>`; depois do login o Hub abre o sistema já logado.

- A consulta pública é `POST gestao-hub {"action":"disjuntor_estado"}` e devolve `{ ok, estado: { playground: true, clinica: false, ... } }` (verdadeiro = direto liberado). Cache de 30 s. Sem pessoas, só booleanos.
- **Falha aberta:** se o Hub não responder, o sistema libera o acesso direto.
- O disjuntor controla a **entrada** (tela de login). Quem já tem sessão aberta continua até a sessão acabar.
- Os ids são `playground`, `clinica`, `financeiro`, `rh`, `porto`, `cacau`, `painel`, `eventos` e os sistemas cadastrados pelo conectivo. `painel`/`eventos` e `rh`/`porto` viram juntos.

## Neste repositório (já aplicado)

`/admin` (`painel`): a função `behavior-test-admin` recusa o login direto com 403 `so_pelo_hub` e a página redireciona ao Hub. O SSO continua funcionando. O interruptor antigo `admin_login_direto` (escopo do login direto) segue como está.

## Nos sistemas externos (Playground/PDV, Clínica, RH, Simulador, Cacau)

Cole na tela de login (navegador). É o mesmo `conectivo/hub-conectivo.js`:

```html
<script src="/hub-conectivo.js"></script>
<script>HubConectivo.exigirHub({ sistema: 'playground' });</script>
```

Para fechar de verdade, **recuse também no servidor**: na rota de login por senha, chame `diretoLiberado('playground', { hub })` (kit `hub-conectivo-servidor.mjs`) e responda 403 quando for `false`. Em Supabase Auth, o hook `before-user-created` ou uma checagem em `requireSessao`. Sem isso o disjuntor só vale para a tela, não para a API de login do Supabase.
