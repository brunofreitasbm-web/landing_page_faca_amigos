/* Sistemas conectados (conectivo): cadastrar um sistema novo no Hub em 3 passos, trocar a chave, desligar. Só owner. */
(function () {
  var el = Hub.el;
  Hub.registrar('sistemas', {
    dono: true,
    montar: function (raiz) {
      raiz.appendChild(el('h1', { text: 'Sistemas conectados' }));
      var corpo = el('div');
      raiz.appendChild(corpo);
      lista(corpo);
    },
  });

  function lista(corpo) {
    corpo.textContent = '';
    Hub.api('sistema_listar').then(function (r) {
      if (!r.ok) return corpo.appendChild(el('div', { class: 'erro', text: r.data.error || 'Não foi possível carregar.' }));
      var cartao = el('div', { class: 'cartao' });
      r.data.sistemas.forEach(function (s) {
        cartao.appendChild(el('div', { class: 'linha' }, [
          el('span', { 'aria-hidden': 'true', text: s.icone || '🔷' }),
          el('span', { class: 'nome', text: s.rotulo + ' (' + s.id + ')' }),
          el('span', { class: 'pequeno suave', text: (s.funcoes || []).length ? (s.funcoes.length + ' funções') : 'sem funções publicadas' }),
          el('button', { class: 'chip', type: 'button', text: 'Atualizar funções', onclick: function () {
            Hub.api('sistema_sincronizar', { id: s.id }).then(function (x) { Hub.avisar(x.ok ? 'Funções atualizadas: ' + x.data.funcoes.map(function (f) { return f.rotulo; }).join(', ') : (x.data.error || 'Erro.')); if (x.ok) lista(corpo); });
          } }),
          el('span', { class: 'estado ' + (s.ativo ? 'bom' : 'ruim'), text: s.ativo ? 'Ligado' : 'Desligado' }),
          el('button', { class: 'chip', type: 'button', text: 'Trocar chave', onclick: function () {
            if (!confirm('A chave antiga para de funcionar na hora. Continuar?')) return;
            Hub.api('sistema_nova_chave', { id: s.id }).then(function (x) { if (x.ok) chaveNova(corpo, s.id, x.data.chave); else Hub.avisar(x.data.error || 'Erro.'); });
          } }),
          el('button', { class: 'chip', type: 'button', text: s.ativo ? 'Desligar' : 'Religar', onclick: function () {
            Hub.api('sistema_desligar', { id: s.id, ativo: !s.ativo }).then(function () { lista(corpo); });
          } }),
          el('button', { class: 'chip perigo', type: 'button', 'data-excluir': s.id, text: 'Excluir', onclick: function () {
            if (!confirm('Excluir ' + s.rotulo + ' (' + s.id + ') do Hub? As permissões ligadas a ele somem e não dá para desfazer.')) return;
            Hub.api('sistema_excluir', { id: s.id }).then(function (x) {
              if (!x.ok) return Hub.avisar(x.data.error || 'Não foi possível excluir.');
              Hub.cache = {};
              Hub.avisar('Sistema excluído.');
              lista(corpo);
            });
          } }),
        ]));
      });
      if (!r.data.sistemas.length) cartao.appendChild(el('p', { class: 'suave', text: 'Nenhum sistema novo conectado ainda.' }));
      corpo.appendChild(cartao);
      corpo.appendChild(el('button', { class: 'btn', type: 'button', id: 'novo-sistema', text: 'Conectar novo sistema', onclick: function () { passo1(corpo); } }));
    });
  }

  function passo1(corpo) {
    corpo.textContent = '';
    var nome = el('input', { id: 'sis-nome', required: true }), icone = el('input', { id: 'sis-icone', maxlength: '4', placeholder: '📦' });
    var url = el('input', { id: 'sis-url', type: 'url', placeholder: 'https://meusistema.com.br/entrar', required: true });
    var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
    var ir = el('button', { class: 'btn', type: 'submit', text: 'Conectar' });
    corpo.appendChild(el('form', { class: 'cartao', novalidate: true, onsubmit: function (e) {
      e.preventDefault(); erro.hidden = true; Hub.ocupado(ir, true);
      Hub.api('sistema_cadastrar', { rotulo: nome.value.trim(), icone: icone.value.trim(), url_entrada: url.value.trim() }).then(function (r) {
        Hub.ocupado(ir, false);
        if (!r.ok) { erro.textContent = r.data.error || 'Não foi possível conectar.'; erro.hidden = false; return; }
        chaveNova(corpo, r.data.sistema.id, r.data.chave);
      });
    } }, [
      el('h2', { text: 'Como se chama o sistema?' }), erro,
      el('div', { class: 'dois' }, [
        el('div', { class: 'campo' }, [el('label', { for: 'sis-nome', text: 'Nome' }), nome]),
        el('div', { class: 'campo' }, [el('label', { for: 'sis-icone', text: 'Ícone (um emoji)' }), icone]),
      ]),
      el('div', { class: 'campo' }, [el('label', { for: 'sis-url', text: 'Endereço de entrada do sistema' }), url, el('span', { class: 'dica', text: 'É para onde o Hub leva a pessoa, com um ticket de uso único.' })]),
      ir,
    ]));
  }

  // A chave só aparece agora: o Hub guarda apenas o resumo (hash) dela.
  function chaveNova(corpo, id, chave) {
    corpo.textContent = '';
    var codigo = 'HUB_URL=https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/gestao-hub\nHUB_SISTEMA=' + id + '\nHUB_CHAVE=' + chave;
    corpo.appendChild(el('div', { class: 'cartao' }, [
      el('h1', { text: 'Sistema conectado' }),
      el('div', { class: 'erro', text: 'Copie a chave agora. Ela não aparece de novo (se perder, é só trocar a chave).' }),
      el('div', { class: 'mono', id: 'sis-chave', text: codigo }),
      el('div', { class: 'acoes' }, [
        el('button', { class: 'btn', type: 'button', text: 'Copiar', onclick: function () { (navigator.clipboard ? navigator.clipboard.writeText(codigo) : Promise.reject()).then(function () { Hub.avisar('Copiado.'); }, function () { Hub.avisar('Selecione e copie.'); }); } }),
        el('button', { class: 'btn sec', type: 'button', text: 'Concluir', onclick: function () { lista(corpo); } }),
      ]),
      el('p', { class: 'pequeno suave', text: 'Guarde estas três linhas como variáveis de ambiente do servidor do sistema novo. Veja docs/CONECTIVO.md para colar o kit.' }),
    ]));
  }
})();
