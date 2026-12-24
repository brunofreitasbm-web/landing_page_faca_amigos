/* Hub PWA: registro seguro do Service Worker, banner de instalação (Android/Desktop/iOS),
   aviso de atualização e indicador offline/online. */
(function () {
  var el = Hub.el;
  var DISMISS_KEY = 'fa_hub_pwa_dismiss';
  var DISMISS_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias
  var promptEvento = null;
  var swEmEspera = null;
  var slotBanner = null;
  var recarregando = false;

  function estaInstalado() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  function ehIOS() {
    var ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function dispensadoRecentemente() {
    try {
      var ts = Number(localStorage.getItem(DISMISS_KEY) || '0');
      return ts > 0 && (Date.now() - ts) < DISMISS_MS;
    } catch (e) { return false; }
  }

  function dispensar() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) { /* modo privado */ }
    atualizarBanner();
  }

  function podeRegistrarSW() {
    if (!('serviceWorker' in navigator)) return false;
    var h = location.hostname;
    return h === 'gestao.institutofacaamigos.com.br' || h === 'localhost' || h === '127.0.0.1' || h === 'hub.test';
  }

  function barraStatus() {
    return document.getElementById('pwa-status');
  }

  function renderizarStatus() {
    var host = barraStatus();
    if (!host) return;
    host.textContent = '';
    var temConteudo = false;

    if (!navigator.onLine) {
      temConteudo = true;
      host.appendChild(el('div', { class: 'pwa-bar pwa-offline', id: 'pwa-offline', role: 'status' }, [
        el('span', { text: 'Você está sem internet. Os sistemas precisam de conexão para abrir.' }),
      ]));
    }

    if (swEmEspera) {
      temConteudo = true;
      host.appendChild(el('div', { class: 'pwa-bar pwa-update', id: 'pwa-update', role: 'status' }, [
        el('span', { text: 'Nova versão do Hub disponível.' }),
        el('button', {
          class: 'pwa-bar-btn',
          type: 'button',
          text: 'Atualizar agora',
          onclick: function () {
            if (swEmEspera) swEmEspera.postMessage({ type: 'SKIP_WAITING' });
          },
        }),
      ]));
    }

    host.hidden = !temConteudo;
  }

  function atualizarBanner() {
    if (!slotBanner) return;
    slotBanner.textContent = '';
    if (estaInstalado() || dispensadoRecentemente()) {
      slotBanner.hidden = true;
      return;
    }

    if (promptEvento) {
      var btnInstalar = el('button', {
        class: 'btn',
        type: 'button',
        id: 'pwa-instalar',
        text: 'Instalar app',
        onclick: function () {
          if (!promptEvento) return;
          var ev = promptEvento;
          promptEvento = null;
          ev.prompt();
          Promise.resolve(ev.userChoice).then(function (choice) {
            if (choice && choice.outcome === 'accepted') {
              Hub.avisar('Instalando o Hub Gestão…');
            }
            atualizarBanner();
          }).catch(function () { atualizarBanner(); });
        },
      });
      slotBanner.appendChild(el('section', { class: 'pwa-banner', 'aria-label': 'Instalar aplicativo' }, [
        el('div', { class: 'pwa-banner-txt' }, [
          el('strong', { text: 'Instale o Hub Gestão no seu aparelho' }),
          el('p', { class: 'pequeno suave', text: 'Acesso em 1 toque direto da tela inicial, como um aplicativo.' }),
        ]),
        el('div', { class: 'pwa-banner-acoes' }, [
          btnInstalar,
          el('button', { class: 'link pequeno', type: 'button', text: 'Agora não', onclick: dispensar }),
        ]),
      ]));
      slotBanner.hidden = false;
      return;
    }

    if (ehIOS()) {
      var passos = el('ol', { class: 'pwa-ios-passos', hidden: true }, [
        el('li', { text: 'Toque no botão Compartilhar (quadrado com seta para cima) na barra do Safari.' }),
        el('li', { text: 'Role e toque em "Adicionar à Tela de Início", depois em "Adicionar".' }),
      ]);
      var btnGuia = el('button', {
        class: 'btn sec',
        type: 'button',
        'aria-expanded': 'false',
        text: 'Como instalar no iPhone',
        onclick: function () {
          var aberto = !passos.hidden;
          passos.hidden = aberto;
          btnGuia.setAttribute('aria-expanded', String(!aberto));
        },
      });
      slotBanner.appendChild(el('section', { class: 'pwa-banner', 'aria-label': 'Instalar no iPhone ou iPad' }, [
        el('div', { class: 'pwa-banner-txt' }, [
          el('strong', { text: 'Adicione o Hub Gestão à Tela de Início' }),
          el('p', { class: 'pequeno suave', text: 'Abra seus sistemas em 1 toque, em tela cheia.' }),
          passos,
        ]),
        el('div', { class: 'pwa-banner-acoes' }, [
          btnGuia,
          el('button', { class: 'link pequeno', type: 'button', text: 'Agora não', onclick: dispensar }),
        ]),
      ]));
      slotBanner.hidden = false;
      return;
    }

    slotBanner.hidden = true;
  }

  function registrarSW() {
    if (!podeRegistrarSW()) return;
    navigator.serviceWorker.register('/gestao-sw.js', { scope: '/' }).then(function (reg) {
      if (reg.waiting) {
        swEmEspera = reg.waiting;
        renderizarStatus();
      }
      reg.addEventListener('updatefound', function () {
        var novo = reg.installing;
        if (!novo) return;
        novo.addEventListener('statechange', function () {
          if (novo.state === 'installed' && navigator.serviceWorker.controller) {
            swEmEspera = novo;
            renderizarStatus();
          }
        });
      });
    }).catch(function () { /* ignora em contextos sem suporte a SW */ });

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (recarregando) return;
      recarregando = true;
      location.reload();
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    promptEvento = e;
    atualizarBanner();
  });

  window.addEventListener('appinstalled', function () {
    promptEvento = null;
    atualizarBanner();
    Hub.avisar('Hub Gestão instalado!');
  });

  window.addEventListener('offline', function () {
    renderizarStatus();
  });

  window.addEventListener('online', function () {
    renderizarStatus();
    Hub.avisar('Conexão restabelecida.');
  });

  Hub.pwa = {
    estaInstalado: estaInstalado,
    montarBanner: function () {
      slotBanner = el('div', { class: 'pwa-slot', hidden: true });
      atualizarBanner();
      return slotBanner;
    },
    iniciar: function () {
      renderizarStatus();
      if (document.readyState === 'complete') registrarSW();
      else window.addEventListener('load', registrarSW, { once: true });
    },
  };
})();
