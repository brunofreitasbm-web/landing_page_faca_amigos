/* Hub v2: núcleo. API, sessão, rota por # (cada tela é um módulo hub-*.js que se registra) e utilitários. */
(function () {
  var API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/gestao-hub';
  var TK = 'fa_gestao_token', EK = 'fa_gestao_expires'; // as mesmas chaves do /gestao: entrar em um vale no outro
  var Hub = window.Hub = { telas: {}, me: null, ICONES: { playground: '🎠', clinica: '🩺', financeiro: '📊', rh: '👥', cacau: '🍫', painel: '🧠', eventos: '🎟️', porto: '🌊' } };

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

  function menu() {
    var m = document.getElementById('menu'), topo = document.getElementById('topo');
    topo.hidden = !Hub.me;
    m.textContent = '';
    if (!Hub.me) return;
    document.getElementById('quem').textContent = Hub.me.nome || '';
    var atual = lerHash().nome;
    Object.keys(Hub.telas).forEach(function (nome) {
      var t = Hub.telas[nome];
      if (!t.menu || (t.dono && !Hub.ehOwner())) return;
      m.appendChild(Hub.el('a', { href: '#' + nome, text: t.titulo, 'aria-current': atual === nome ? 'page' : null }));
    });
  }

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
      Hub.api('logout').then(function () { Hub.limpar(); Hub.ir('entrar'); });
    });
    window.addEventListener('hashchange', rotear);
    rotear();
  };
})();
