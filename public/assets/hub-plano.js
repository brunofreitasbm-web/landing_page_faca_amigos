/* Plano 2027: os indicadores do plano, com meta, situação e o que fazer.
   Lê a função plano-indicadores (separada do gestao-hub, que cuida do login).
   Owners sempre veem; as demais pessoas, só com linha em fa_plano_acesso. O servidor confere
   em toda chamada: esconder o botão aqui não é controle de acesso. */
(function () {
  var el = Hub.el;
  var API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/plano-indicadores';
  // situação -> [rótulo, classe do selo]. A classe .aviso é do balão flutuante e some com o selo.
  var SITUACAO = {
    agir: ['Precisa de ação', 'ruim'], atencao: ['Abaixo da meta', 'plano-atencao'], informar: ['Falta informar', 'plano-atencao'],
    indisponivel: ['Sem dado', ''], acompanhar: ['Em acompanhamento', ''], ok: ['No caminho', 'bom'],
  };
  var pedidoAtual = 0;

  function api(dados) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + Hub.token() }, body: JSON.stringify(dados) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .catch(function () { return { ok: false, status: 0, data: { error: 'Sem conexão. Tente de novo.' } }; })
      .then(function (r) {
        // Só a tela do plano encerra a sessão: a consulta feita pelo Início nunca derruba o Hub.
        if (r.status === 401 && dados.action !== 'acesso') { Hub.limpar(); Hub.avisar('Sua sessão terminou. Entre de novo.'); Hub.ir('entrar'); }
        return r;
      });
  }
  function podeVer() { return Hub.ehOwner() || !!(Hub.me && Hub.me.plano); }

  // Usado pelo Início: avisa se a pessoa pode ver. Owner responde na hora; falha = não mostra.
  Hub.plano = {
    acesso: function () {
      var me = Hub.me;
      if (podeVer()) return Promise.resolve(true);
      return api({ action: 'acesso' }).then(function (r) {
        var pode = r.ok && (r.data.nivel === 'ver' || r.data.nivel === 'operar');
        if (pode && Hub.me && Hub.me === me) { me.plano = true; Hub.menu(); }
        return pode;
      });
    },
  };

  Hub.registrar('plano', {
    titulo: 'Plano 2027',
    menu: true,
    pode: podeVer,
    montar: function (raiz, q) {
      var pedido = ++pedidoAtual;
      var resumo = el('p', { class: 'suave plano-resumo', role: 'status', text: 'Carregando os números…' });
      var escolha = el('div', { class: 'plano-mes' });
      var corpo = el('div', { 'aria-busy': 'true' });
      raiz.appendChild(el('div', { class: 'plano-topo' }, [el('div', {}, [el('h1', { text: 'Plano 2027' }), resumo]), escolha]));
      raiz.appendChild(corpo);
      esqueleto(corpo);

      function carregar() {
        return api({ action: 'painel', mes: q.mes || '' }).then(function (r) {
          if (pedido !== pedidoAtual || !raiz.contains(corpo)) return;
          corpo.removeAttribute('aria-busy');
          corpo.textContent = '';
          if (!r.ok) {
            resumo.textContent = '';
            var tentar = el('button', { class: 'btn', type: 'button', text: 'Tentar de novo', onclick: function () { Hub.ocupado(tentar, true, 'Carregando…'); carregar(); } });
            corpo.appendChild(el('div', { class: 'cartao' }, [
              el('div', { class: 'erro', role: 'alert', text: r.data.error || 'O painel não respondeu agora.' }),
              r.status === 403 ? el('a', { class: 'btn', href: '#inicio', text: 'Voltar ao Início' }) : tentar,
            ]));
            return;
          }
          if (Hub.me && !podeVer()) { Hub.me.plano = true; Hub.menu(); }
          mostrar(r.data);
        });
      }

      function mostrar(p) {
        var linhas = {};
        resumo.textContent = textoResumo(p);
        escolha.textContent = '';
        escolha.appendChild(el('label', { class: 'pequeno', for: 'plano-mes', text: 'Mês' }));
        escolha.appendChild(el('select', { id: 'plano-mes', onchange: function (e) { Hub.ir('plano', { mes: e.target.value }); } },
          p.meses.map(function (m) { return el('option', { value: m.valor, selected: m.valor === p.mes, text: m.rotulo }); })));
        corpo.appendChild(lista('Atualizados pelos sistemas', p.automaticos));
        corpo.appendChild(lista('Informados uma vez por mês', p.digitados));

        function lista(titulo, itens) {
          return el('section', { class: 'cartao plano-lista', 'aria-label': titulo }, [
            el('h2', { text: titulo }),
            el('ul', {}, itens.map(function (i) {
              var l = linhas[i.key] = { valor: el('div'), meta: el('div'), situacao: el('div', { class: 'plano-situacao' }) };
              preencher(l, i);
              return el('li', { class: 'plano-linha' + (i.entry && p.pode_editar ? ' com-campo' : ''), 'data-indicador': i.key }, [
                el('div', {}, [el('h3', { text: i.name }), i.owner && el('p', { class: 'pequeno suave', text: i.owner })]),
                i.entry && p.pode_editar && campo(i.entry, p.mes, atualizar),
                l.valor, l.meta, l.situacao,
              ]);
            })),
          ]);
        }
        // Depois de salvar, muda só os textos: o campo em que a pessoa está digitando fica intacto.
        function atualizar() {
          return api({ action: 'painel', mes: p.mes }).then(function (r) {
            if (!r.ok || pedido !== pedidoAtual) return;
            resumo.textContent = textoResumo(r.data);
            r.data.automaticos.concat(r.data.digitados).forEach(function (i) { if (linhas[i.key]) preencher(linhas[i.key], i); });
          });
        }
      }
      carregar();
    },
  });

  function esqueleto(corpo) {
    var ul = el('ul', { 'aria-hidden': 'true' });
    for (var n = 0; n < 6; n++) ul.appendChild(el('li', { class: 'plano-linha' }, [el('i', { class: 'plano-osso' }), el('i', { class: 'plano-osso' }), el('i', { class: 'plano-osso' }), el('i', { class: 'plano-osso' })]));
    corpo.appendChild(el('div', { class: 'cartao plano-lista' }, [ul]));
  }

  function textoResumo(p) {
    var todos = p.automaticos.concat(p.digitados);
    function quantos(s) { return todos.filter(function (i) { return i.status === s; }).length; }
    var agir = quantos('agir'), faltam = quantos('informar');
    var partes = [agir === 0 ? 'Nenhum indicador pede ação' : agir + (agir === 1 ? ' indicador pede ação' : ' indicadores pedem ação')];
    if (faltam) partes.push(faltam + (faltam === 1 ? ' número a informar' : ' números a informar'));
    if (p.ate) partes.push('até ' + p.ate.slice(8, 10) + '/' + p.ate.slice(5, 7));
    return partes.join(' · ');
  }

  function preencher(l, i) {
    var s = SITUACAO[i.status] || SITUACAO.indisponivel, c = i.comparison;
    l.valor.replaceChildren(i.value === null
      ? el('p', { class: 'suave', text: 'Sem número ainda' })
      : el('p', { class: 'plano-valor', text: i.value }));
    if (i.value !== null) l.valor.appendChild(el('p', { class: 'pequeno plano-comp ' + c.tone }, [
      el('span', { 'aria-hidden': 'true', text: c.text }), el('span', { class: 'plano-leitor', text: c.srText }),
    ]));
    l.meta.replaceChildren(el('p', { class: 'pequeno suave', text: 'Meta' }), el('p', { class: 'plano-meta', text: i.target }));
    var aberto = l.situacao.querySelector('details[open]');
    l.situacao.replaceChildren(el('span', { class: 'estado ' + s[1], text: s[0] }));
    if (i.reason) l.situacao.appendChild(el('p', { class: 'pequeno suave', text: i.reason }));
    if (i.action) l.situacao.appendChild(el('p', { class: 'plano-acao' }, [el('strong', { text: 'O que fazer: ' }), i.action]));
    if (i.details.length) l.situacao.appendChild(el('details', { class: 'pequeno', open: !!aberto }, [
      el('summary', { text: 'Ver detalhe' }), el('ul', {}, i.details.map(function (d) { return el('li', { text: d }); })),
    ]));
  }

  // Número que nenhum sistema fornece. Salva ao sair do campo ou com Enter.
  function campo(e, mes, aoSalvar) {
    var id = 'plano-' + e.key;
    var salvo = e.value === null ? '' : new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(e.value);
    var ocupado = false;
    var aviso = el('span', { id: id + '-aviso', class: 'dica', 'aria-live': 'polite' });
    var entrada = el('input', {
      id: id, inputmode: 'decimal', autocomplete: 'off', value: salvo, 'aria-describedby': id + '-aviso',
      placeholder: e.unit === '%' ? 'Ex.: 2,5' : 'Ex.: 1.000',
      oninput: function () { dizer(''); }, onblur: salvar,
    });
    function dizer(texto, erro) {
      aviso.textContent = texto;
      aviso.classList.toggle('plano-erro', !!erro);
      entrada.setAttribute('aria-invalid', erro ? 'true' : 'false');
    }
    function salvar() {
      var digitado = entrada.value.trim();
      if (ocupado || digitado === salvo) return;
      ocupado = true; entrada.readOnly = true; dizer('Salvando…');
      api({ action: 'salvar', chave: e.key, mes: mes, valor: digitado }).then(function (r) {
        ocupado = false; entrada.readOnly = false;
        if (!r.ok) { dizer(r.data.error || 'Não foi possível salvar. Tente de novo.', true); return; }
        salvo = digitado; dizer('Salvo');
        aoSalvar();
      });
    }
    return el('form', { class: 'campo plano-campo', onsubmit: function (ev) { ev.preventDefault(); salvar(); } }, [
      el('label', { for: id, text: e.label + ' (' + e.unit + ')' }), entrada, aviso,
    ]);
  }
})();
