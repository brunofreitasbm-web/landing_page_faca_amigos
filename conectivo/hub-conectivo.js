/* Kit do conectivo, lado do navegador. Copie este arquivo para o sistema novo (sem dependências, ES5).
   1) Ao abrir a tela de login:  HubConectivo.exigirHub({ sistema: 'meu-sistema' })  -> se o disjuntor estiver
      em "Só pelo Hub", leva a pessoa ao Hub, que faz o login e a devolve aqui já logada.
   2) Na página de entrada:  var ticket = HubConectivo.ticket()  -> o ?ticket= da volta do Hub (e o tira do endereço).
      Envie o ticket ao SEU servidor, que o troca por quem é a pessoa (hub-conectivo-servidor.mjs). */
(function (raiz) {
  var API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/gestao-hub';
  var HUB = 'https://gestao.institutofacaamigos.com.br/hub';

  function ticket() {
    var m = /[?&]ticket=([0-9a-f]{64})/.exec(location.search);
    if (!m) return null;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* ok */ }
    return m[1];
  }

  // Devolve uma Promise<boolean>: true = redirecionou ao Hub. Se o Hub não responder, libera (falha aberta).
  function exigirHub(o) {
    var api = o.api || API, hub = o.hub || HUB;
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, o.limiteMs || 3000);
    // text/plain evita o preflight de CORS: o Hub responde a esta consulta pública com CORS aberto.
    return fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'disjuntor_estado' }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(t);
        if (j && j.estado && j.estado[o.sistema] === false) { location.replace(hub + '#entrar?destino=' + encodeURIComponent(o.sistema)); return true; }
        return false;
      })
      .catch(function () { clearTimeout(t); return false; });
  }

  raiz.HubConectivo = { exigirHub: exigirHub, ticket: ticket };
})(window);
