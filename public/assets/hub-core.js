/* Hub v2: núcleo. API, sessão, rota por # (cada tela é um módulo hub-*.js que se registra) e utilitários. */
(function () {
  var API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/gestao-hub';
  var TK = 'fa_gestao_token', EK = 'fa_gestao_expires';
  var SVG_ICONES = {
    // Playground: escorregador lúdico + sol
    playground: '<path d="M5 20V6h4c3.5 0 5 11 10 14M5 10h4M5 14h4M9 6v14M3 20h18"/><circle cx="17" cy="6.5" r="2"/>',
    // Clínica: estetoscópio
    clinica: '<path d="M6 3v5a4 4 0 0 0 8 0V3M4.5 3H7M13 3h2.5M10 12v3a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="11" r="2"/>',
    // Simulador Financeiro: gráfico de barras + seta de crescimento
    financeiro: '<path d="M3 20h18M6 17v-3M10 17v-6M14 17v-4M18 17v-8M5 10l5-4 4 2.5L19 4m0 0h-3.5M19 4v3.5"/>',
    // Gestão de Pessoas (RH): equipe
    rh: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="16.5" cy="9" r="2.2"/><path d="M16.5 14.2a4.5 4.5 0 0 1 4.5 4.8"/>',
    // Porto Terapia: âncora sobre onda
    porto: '<circle cx="12" cy="5" r="1.8"/><path d="M12 6.8V17.5M9 10h6M6 12.5a6 5 0 0 0 12 0M3 20.5c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 6 0"/>',
    // Cacau Show: barra de chocolate com embalagem
    cacau: '<path d="M6 3h12v9H6V3zM12 3v9M6 7.5h12M5 13l14-2.5V21H5v-8zM5 15.5l14-2.5"/>',
    // Mapeamento Comportamental / Painel: cérebro estilizado
    painel: '<path d="M12 5v14M12 6.5a3.5 3.5 0 0 0-6.5 1.5 3 3 0 0 0-.5 5.5A3.5 3.5 0 0 0 8.5 19c1.8 0 3.5-1 3.5-2.5M12 6.5a3.5 3.5 0 0 1 6.5 1.5 3 3 0 0 1 .5 5.5A3.5 3.5 0 0 1 15.5 19c-1.8 0-3.5-1-3.5-2.5M8.5 10.5c1 0 1.5.5 1.5 1.5M15.5 10.5c-1 0-1.5.5-1.5 1.5"/>',
    // Eventos: ingresso perfurado
    eventos: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8zM9 6v2M9 11v2M9 16v2"/>',
    // Plano 2027: alvo com a meta no centro
    plano: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.8"/>',
    // Leads do mapeamento: conversa
    leads: '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5z"/><path d="M8.5 11.5h7M8.5 14.5h4M8.5 8.5h7"/>',
    // Padrão (sistemas conectados sem ícone próprio): grade modular
    padrao: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  };
  var Hub = window.Hub = { telas: {}, me: null, ICONES: SVG_ICONES };

  Hub.icone = function (id, custom) {
    var conhecido = !!SVG_ICONES[id];
    var span = Hub.el('span', { class: 'ico ' + (conhecido ? 'ico-' + id : 'ico-padrao'), 'aria-hidden': 'true' });
    if (!conhecido && custom && custom !== '🔷') {
      span.textContent = custom;
      return span;
    }
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.85');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = SVG_ICONES[id] || SVG_ICONES.padrao;
    span.appendChild(svg);
    return span;
  };

  Hub.token = function () {
    try {
      var e = localStorage.getItem(EK);
      if (e && new Date(e).getTime() <= Date.now()) return null;
      return localStorage.getItem(TK);
    } catch (x) { return null; }
  };
  Hub.guardar = function (t, e) { try { localStorage.setItem(TK, t); localStorage.setItem(EK, e || ''); } catch (x) { /* modo privado */ } };
  Hub.limpar = function () { try { localStorage.removeItem(TK); localStorage.removeItem(EK); } catch (x) { /* ignora */ } Hub.me = null; Hub.cache = {}; };
  Hub.cache = {};

  Hub.api = function (action, dados) {
    var h = { 'Content-Type': 'application/json' };
    var t = Hub.token();
    if (t) h.Authorization = 'Bearer ' + t;
    return fetch(API, { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ action: action }, dados || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .catch(function () { return { ok: false, status: 0, data: { error: 'sem conexão, tente de novo' } }; });
  };

  // el('div', {class:'x', onclick:fn, 'aria-label':'y'}, [filhos ou texto])
  Hub.el = function (tag, attrs, filhos) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'value') n.value = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    [].concat(filhos || []).forEach(function (f) { if (f !== null && f !== undefined && f !== false) n.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return n;
  };

  var tAviso;
  Hub.avisar = function (msg) {
    var a = document.getElementById('aviso');
    a.textContent = msg; a.classList.add('mostra');
    clearTimeout(tAviso); tAviso = setTimeout(function () { a.classList.remove('mostra'); }, 3500);
  };
  // Botão ocupado: resposta visual imediata (Doherty) e sem clique duplo.
  Hub.ocupado = function (btn, ligado, texto) {
    if (ligado) { btn.dataset.txt = btn.textContent; btn.textContent = texto || 'Enviando…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.txt || btn.textContent; btn.disabled = false; }
  };
  Hub.registrar = function (nome, tela) { Hub.telas[nome] = tela; };
  Hub.ehOwner = function () { return !!Hub.me && Hub.me.papel === 'owner'; };
  Hub.chaveLocal = function (prefixo) {
    var id = (Hub.me && Hub.me.email ? Hub.me.email : 'anon').toLowerCase();
    return prefixo + ':' + id;
  };

  function lerHash() {
    var h = location.hash.replace(/^#/, ''), i = h.indexOf('?'), q = {};
    if (i >= 0) h.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    return { nome: i < 0 ? h : h.slice(0, i), q: q };
  }
  Hub.ir = function (nome, q) {
    var s = '#' + nome, p = Object.keys(q || {}).filter(function (k) { return q[k]; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); });
    location.hash = s + (p.length ? '?' + p.join('&') : '');
  };

  // Sistemas que a pessoa pode abrir: id -> rótulo (os 8 nativos habilitados mais os cadastrados pelo conectivo).
  Hub.abertos = function () {
    var out = {};
    if (!Hub.me) return out;
    Object.keys(Hub.me.apps || {}).forEach(function (id) { if (Hub.me.apps[id]) out[id] = id; });
    (Hub.me.sistemas || []).forEach(function (s) { out[s.id] = s.rotulo; });
    return out;
  };
  Hub.abrir = function (id) {
    return Hub.api('launch', { app: id }).then(function (r) {
      if (r.ok && r.data.url) { location.href = r.data.url; return true; }
      Hub.avisar((r.data && r.data.error) || 'Não foi possível abrir agora.');
      return false;
    });
  };
  // Depois de entrar: se veio de um sistema (disjuntor), abre direto esse sistema; senão, o Início.
  Hub.depoisDeEntrar = function (destino) {
    Hub.me = null;
    return Hub.carregarMe().then(function () {
      if (/^[a-z][a-z0-9-]{1,30}$/.test(destino || '')) {
        if (Hub.abertos()[destino]) return Hub.abrir(destino);
        Hub.avisar('Você ainda não tem acesso a esse sistema. Peça a quem cuida do Hub.');
      }
      Hub.ir('inicio');
    });
  };
  Hub.carregarMe = function () {
    if (Hub.me || !Hub.token()) return Promise.resolve(Hub.me);
    return Hub.api('me').then(function (r) {
      if (r.status === 401) { Hub.limpar(); return null; }
      if (r.ok) Hub.me = r.data;
      return Hub.me;
    });
  };

  var MENU_ICONES = {
    inicio: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    pessoas: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.2"/><path d="M17 14a4.2 4.2 0 0 1 4 4.8"/>',
    acessos: '<path d="M15 7a4 4 0 1 0-3.8 5.2L4 19.4V21h2.5v-2H9v-2h1.8l2-2A4 4 0 0 0 15 7z"/>',
    plano: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.8"/>',
    leads: '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5z"/><path d="M8.5 11.5h7M8.5 14.5h4M8.5 8.5h7"/>',
    seo: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    'minha-ficha': '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  };

  function menuIcone(nome) {
    var span = Hub.el('span', { class: 'menu-ico', 'aria-hidden': 'true' });
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = MENU_ICONES[nome] || MENU_ICONES.inicio;
    span.appendChild(svg);
    return span;
  }

  function definirMenuAberto(aberto) {
    var topo = document.getElementById('topo');
    var btn = document.getElementById('menu-toggle');
    var painel = document.getElementById('topo-painel');
    if (!topo || !btn || !painel) return;
    topo.classList.toggle('aberto', !!aberto);
    btn.setAttribute('aria-expanded', String(!!aberto));
    btn.setAttribute('aria-label', aberto ? 'Recolher opções do Hub' : 'Abrir opções do Hub');
    painel.setAttribute('aria-hidden', String(!aberto));
  }

  function menu() {
    var m = document.getElementById('menu'), topo = document.getElementById('topo');
    topo.hidden = !Hub.me;
    document.body.classList.toggle('logado', !!Hub.me);
    definirMenuAberto(false);
    m.textContent = '';
    if (!Hub.me) return;
    document.getElementById('quem').textContent = Hub.me.nome || '';
    var atual = lerHash().nome;
    Object.keys(Hub.telas).forEach(function (nome) {
      var t = Hub.telas[nome];
      if (!t.menu || (t.dono && !Hub.ehOwner()) || (t.pode && !t.pode())) return;
      m.appendChild(Hub.el('a', {
        href: '#' + nome,
        'aria-current': atual === nome ? 'page' : null,
        onclick: function () { definirMenuAberto(false); },
      }, [
        menuIcone(nome),
        Hub.el('span', { class: 'menu-txt', text: t.titulo }),
      ]));
    });
  }

  Hub.menu = menu;

  function rotear() {
    var r = lerHash(), tela = Hub.telas[r.nome];
    Hub.carregarMe().then(function () {
      var logado = !!Hub.me;
      if (!tela) { Hub.ir(logado ? 'inicio' : 'entrar'); return; }
      if (!tela.publica && !logado) { Hub.ir('entrar', { destino: r.q.destino }); return; }
      if (tela.dono && !Hub.ehOwner()) { Hub.ir('inicio'); return; }
      menu();
      var main = document.getElementById('principal');
      main.textContent = '';
      tela.montar(main, r.q);
      var h = main.querySelector('h1');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    });
  }

  Hub.iniciar = function () {
    document.getElementById('sair').addEventListener('click', function () {
      definirMenuAberto(false);
      Hub.api('logout').then(function () { Hub.limpar(); Hub.ir('entrar'); });
    });
    var toggle = document.getElementById('menu-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var topo = document.getElementById('topo');
        definirMenuAberto(!topo.classList.contains('aberto'));
      });
    }
    document.addEventListener('click', function (e) {
      var topo = document.getElementById('topo');
      if (topo && topo.classList.contains('aberto') && !topo.contains(e.target)) {
        definirMenuAberto(false);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') definirMenuAberto(false);
    });
    // Ao voltar de um sistema pelo botão Voltar (bfcache), destrava botões que ficaram em "Abrindo…".
    window.addEventListener('pageshow', function () {
      document.querySelectorAll('.sis-btn[disabled]').forEach(function (b) { Hub.ocupado(b, false); });
    });
    window.addEventListener('hashchange', rotear);
    if (Hub.pwa && Hub.pwa.iniciar) Hub.pwa.iniciar();
    rotear();
  };
})();
