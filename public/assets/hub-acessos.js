/* Acessos diretos (disjuntor): por sistema, o acesso direto fica liberado ou só pelo Hub. Só owner. */
(function () {
  var el = Hub.el;
  var JUNTO = { eventos: 1, porto: 1 };            // seguem a chave do painel e do RH
  var NOME = { painel: 'Painel do site (e Eventos)', rh: 'Gestão de Pessoas (e Porto Terapia)' };
  Hub.registrar('acessos', {
    titulo: 'Acessos diretos',
    menu: true,
    dono: true,
    montar: function (raiz) {
      raiz.appendChild(el('h1', { text: 'Acessos diretos' }));
      raiz.appendChild(el('p', { class: 'suave', text: 'Liberado: a pessoa entra direto no sistema. Só pelo Hub: quem abrir o sistema é levado ao Hub, entra aqui e volta já logado.' }));
      var corpo = el('div', { class: 'cartao' });
      raiz.appendChild(corpo);
      raiz.appendChild(el('div', { class: 'acoes' }, [el('a', { class: 'btn sec', href: '#sistemas', text: 'Conectar novo sistema' })]));
      carregar(corpo);
    },
  });

  function carregar(corpo) {
    Hub.api('disjuntores_listar').then(function (r) {
      corpo.textContent = '';
      if (!r.ok) return corpo.appendChild(el('div', { class: 'erro', text: r.data.error || 'Não foi possível carregar.' }));
      r.data.sistemas.filter(function (s) { return !JUNTO[s.id]; }).forEach(function (s) {
        var chave = el('button', { class: 'chave-grande', type: 'button', role: 'switch', 'aria-checked': s.direto_liberado ? 'true' : 'false', 'data-sistema': s.id, text: s.direto_liberado ? 'Direto liberado' : 'Só pelo Hub' });
        var quando = s.alterado_em ? 'Alterado por ' + s.alterado_por + ' em ' + new Date(s.alterado_em).toLocaleString('pt-BR') : 'Nunca alterado';
        var linha = el('div', { class: 'linha' }, [
          el('span', { 'aria-hidden': 'true', text: Hub.ICONES[s.id] || '🔷' }),
          el('span', { class: 'nome', text: NOME[s.id] || s.rotulo }),
          chave,
          el('span', { class: 'pequeno suave', text: quando }),
        ]);
        chave.addEventListener('click', function () { virar(linha, chave, s, corpo); });
        corpo.appendChild(linha);
      });
    });
  }

  function aplicar(s, liberado, corpo) {
    Hub.api('disjuntor_definir', { sistema: s.id, direto_liberado: liberado }).then(function (r) {
      Hub.avisar(r.ok ? (liberado ? 'Acesso direto liberado.' : 'Agora só pelo Hub.') : (r.data.error || 'Não foi possível salvar.'));
      carregar(corpo);
    });
  }

  // Liberar é direto; cortar o acesso pede uma confirmação curta (evita clique sem querer).
  function virar(linha, chave, s, corpo) {
    if (!s.direto_liberado) return aplicar(s, true, corpo);
    chave.hidden = true;
    var conf = el('span', { class: 'chips' }, [
      el('span', { class: 'pequeno', text: 'Quem abrir ' + (NOME[s.id] || s.rotulo) + ' direto será levado ao Hub.' }),
      el('button', { class: 'chip', type: 'button', 'data-confirmar': 'sim', text: 'Confirmar', onclick: function () { aplicar(s, false, corpo); } }),
      el('button', { class: 'chip', type: 'button', text: 'Cancelar', onclick: function () { conf.remove(); chave.hidden = false; } }),
    ]);
    linha.appendChild(conf);
  }
})();
