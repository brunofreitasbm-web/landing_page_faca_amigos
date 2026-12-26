/* Início: acesso rápido aos sistemas da pessoa. Favoritos no topo, usados recentemente e busca instantânea. */
(function () {
  var el = Hub.el;
  var NOMES = {
    playground: 'Playground',
    clinica: 'Clínica',
    financeiro: 'Simulador Financeiro',
    rh: 'Gestão de Pessoas',
    porto: 'Porto Terapia',
    cacau: 'Cacau Show',
    painel: 'Mapeamento Comportamental',
    eventos: 'Eventos',
    plano: 'PE 2029',
  };

  function lerLista(prefixo) {
    try {
      var raw = localStorage.getItem(Hub.chaveLocal(prefixo));
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function salvarLista(prefixo, arr) {
    try { localStorage.setItem(Hub.chaveLocal(prefixo), JSON.stringify(arr)); } catch (e) { /* modo privado */ }
  }

  function registrarRecente(id) {
    var rec = lerLista('fa_hub_recentes').filter(function (x) { return x !== id; });
    rec.unshift(id);
    salvarLista('fa_hub_recentes', rec.slice(0, 3));
  }

  function normalizar(txt) {
    return (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function estrelaSvg(cheia) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', cheia ? 'currentColor' : 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = '<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>';
    return svg;
  }

  Hub.registrar('inicio', {
    titulo: 'Início',
    menu: true,
    montar: function (raiz, q) {
      var abertos = Hub.abertos(), ids = Object.keys(abertos);

      // Suporte a atalho direto (#inicio?abrir=clinica)
      if (q && q.abrir && abertos[q.abrir]) {
        registrarRecente(q.abrir);
        Hub.abrir(q.abrir);
      }

      var itens = ids.map(function (id) {
        var s = (Hub.me.sistemas || []).filter(function (x) { return x.id === id; })[0];
        return {
          id: id,
          nome: (s && s.rotulo) || NOMES[id] || id,
          icone: s && s.icone,
          interno: false,
        };
      });

      var filtro = '';
      var buscaWrap = el('div', { class: 'busca-sis', hidden: true });
      var campoBusca = el('input', {
        id: 'busca-sis',
        type: 'search',
        placeholder: 'Buscar sistema…',
        'aria-label': 'Buscar sistema',
        autocomplete: 'off',
        oninput: function () {
          filtro = campoBusca.value.trim();
          render();
        },
      });
      buscaWrap.appendChild(campoBusca);

      var sub = el('p', { class: 'suave inicio-vazio', hidden: true, text: 'Você ainda não tem acesso a nenhum sistema. Peça a quem cuida do Hub.' });
      raiz.appendChild(el('div', { class: 'inicio-topo' }, [
        el('h1', { text: 'Olá, ' + ((Hub.me.nome || '').split(' ')[0] || 'bem-vindo') }),
        buscaWrap,
      ]));
      raiz.appendChild(sub);

      var area = el('div', { class: 'sis-area' });
      raiz.appendChild(area);

      // Banner de instalação abaixo da grade para nunca competir com os ícones dos sistemas acima da dobra.
      if (Hub.pwa && Hub.pwa.montarBanner) {
        raiz.appendChild(Hub.pwa.montarBanner());
      }

      function abrirItem(item, btn) {
        registrarRecente(item.id);
        if (item.interno) {
          Hub.ir(item.id);
          return;
        }
        if (btn) Hub.ocupado(btn, true, 'Abrindo…');
        Hub.abrir(item.id).then(function (ok) {
          if (!ok && btn) Hub.ocupado(btn, false);
        });
      }

      function toggleFav(id) {
        var favs = lerLista('fa_hub_favs');
        var idx = favs.indexOf(id);
        if (idx >= 0) favs.splice(idx, 1);
        else favs.push(id);
        salvarLista('fa_hub_favs', favs);
        render();
      }

      function cartaoSistema(item, ehFav) {
        var b = el('button', {
          class: 'sis-btn',
          type: 'button',
          'data-app': item.id,
          onclick: function () { abrirItem(item, b); },
        }, [
          Hub.icone(item.id, item.icone),
          el('span', { text: item.nome }),
          item.pendentes ? el('span', { class: 'sis-conta', text: String(item.pendentes), 'aria-label': item.pendentes + ' para fazer' }) : null,
        ]);

        var fav = el('button', {
          class: 'fav-btn',
          type: 'button',
          'data-fav': item.id,
          'aria-pressed': String(ehFav),
          'aria-label': ehFav ? 'Remover dos favoritos' : 'Fixar nos favoritos',
          title: ehFav ? 'Remover dos favoritos' : 'Fixar nos favoritos',
          onclick: function (e) {
            e.stopPropagation();
            toggleFav(item.id);
          },
        }, [estrelaSvg(ehFav)]);

        return el('div', { class: 'sis-card' }, [b, fav]);
      }

      function render() {
        area.textContent = '';
        sub.hidden = itens.length > 0;
        buscaWrap.hidden = itens.length < 5;

        var favs = lerLista('fa_hub_favs');
        var recentes = lerLista('fa_hub_recentes');
        var termo = normalizar(filtro);

        var visiveis = termo
          ? itens.filter(function (it) { return normalizar(it.nome).indexOf(termo) >= 0 || normalizar(it.id).indexOf(termo) >= 0; })
          : itens.slice();

        if (!visiveis.length) {
          if (termo) {
            area.appendChild(el('p', { class: 'suave', text: 'Nenhum sistema encontrado para "' + filtro + '".' }));
          }
          return;
        }

        // Faixa de recentes (quando não está filtrando e existem 4+ sistemas)
        if (!termo && itens.length >= 4) {
          var recItens = recentes
            .map(function (rid) { return itens.filter(function (x) { return x.id === rid; })[0]; })
            .filter(Boolean);
          if (recItens.length) {
            var faixa = el('div', { class: 'recentes-chips' });
            recItens.forEach(function (it) {
              var chip = el('button', {
                class: 'recente-chip',
                type: 'button',
                onclick: function () { abrirItem(it, chip); },
              }, [Hub.icone(it.id, it.icone), el('span', { text: it.nome })]);
              faixa.appendChild(chip);
            });
            area.appendChild(el('section', { class: 'sis-secao recentes', 'aria-label': 'Usados recentemente' }, [
              el('h2', { class: 'sis-sub', text: 'Usados recentemente' }),
              faixa,
            ]));
          }
        }

        var favItens = visiveis.filter(function (it) { return favs.indexOf(it.id) >= 0; });
        var outros = visiveis.filter(function (it) { return favs.indexOf(it.id) < 0; });

        if (favItens.length) {
          var gFav = el('div', { class: 'grade', 'data-secao': 'favoritos' });
          favItens.forEach(function (it) { gFav.appendChild(cartaoSistema(it, true)); });
          area.appendChild(el('section', { class: 'sis-secao', 'aria-label': 'Favoritos' }, [
            el('h2', { class: 'sis-sub', text: 'Favoritos' }),
            gFav,
          ]));
        }

        if (outros.length) {
          var gOutros = el('div', { class: 'grade', 'data-secao': 'todos' });
          outros.forEach(function (it) { gOutros.appendChild(cartaoSistema(it, false)); });
          if (favItens.length) {
            area.appendChild(el('section', { class: 'sis-secao', 'aria-label': 'Outros sistemas' }, [
              el('h2', { class: 'sis-sub', text: 'Outros sistemas' }),
              gOutros,
            ]));
          } else {
            area.appendChild(gOutros);
          }
        }
      }

      // Leads do mapeamento: tela do próprio Hub, em primeiro lugar para quem tem acesso, com quantas famílias esperam contato.
      if (Hub.leads) {
        var itemLeads = { id: 'leads', nome: 'Leads do mapeamento', icone: null, interno: true, pendentes: 0 };
        if (Hub.leads.pode()) itens.unshift(itemLeads);
        Hub.leads.consultar().then(function (r) {
          if (!r.pode || !raiz.contains(area)) return;
          var novo = itens.indexOf(itemLeads) < 0;
          if (novo) itens.unshift(itemLeads);
          itemLeads.pendentes = r.pendentes;
          if (novo || r.pendentes) render();
        });
      }

      render();

      // Tela do próprio Hub, posicionada entre os últimos ícones. Só para quem pode ver o painel do plano.
      if (Hub.plano && Hub.plano.acesso) {
        Hub.plano.acesso().then(function (pode) {
          if (pode && !itens.some(function (x) { return x.id === 'plano'; })) {
            itens.push({ id: 'plano', nome: 'PE 2029', icone: null, interno: true });
            render();
          }
        });
      }
    },
  });
})();
