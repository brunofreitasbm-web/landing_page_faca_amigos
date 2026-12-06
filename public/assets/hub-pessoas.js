/* Pessoas: lista com busca; clicar numa pessoa abre a mesma tela de ícones, já preenchida, para ajustar permissões. */
(function () {
  var el = Hub.el;
  function estado(c) {
    if (!c.ativo) return ['Desativada', 'ruim'];
    if (c.papel === 'gerente' && !c.ficha && c.criado_por) return ['Ficha pendente', 'aviso'];
    return ['Ativa', 'bom'];
  }
  Hub.registrar('pessoas', {
    titulo: 'Pessoas',
    menu: true,
    dono: true,
    montar: function (raiz, q) {
      raiz.appendChild(el('h1', { text: 'Pessoas' }));
      var area = el('div');
      raiz.appendChild(area);
      Hub.api('contas_listar').then(function (r) {
        if (!r.ok) return area.appendChild(el('div', { class: 'erro', text: r.data.error || 'Não foi possível carregar.' }));
        if (q.email) {
          var c = r.data.contas.filter(function (x) { return x.email === q.email; })[0];
          if (c) return editar(area, c, r.data);
        }
        lista(area, r.data);
      });
    },
  });

  function lista(area, dados) {
    area.textContent = '';
    var busca = el('input', { id: 'busca', type: 'search', placeholder: 'Buscar por nome ou e-mail' });
    var corpo = el('div', { class: 'cartao' });
    area.appendChild(el('div', { class: 'acoes' }, [
      el('div', { class: 'campo' }, [el('label', { for: 'busca', text: 'Buscar' }), busca]),
      el('a', { class: 'btn', href: '#nova-pessoa', text: '+ Nova pessoa' }),
    ]));
    area.appendChild(corpo);
    function desenhar() {
      var t = busca.value.trim().toLowerCase();
      corpo.textContent = '';
      dados.contas.filter(function (c) { return !t || (c.nome + ' ' + c.email).toLowerCase().indexOf(t) >= 0; }).forEach(function (c) {
        var e = estado(c);
        corpo.appendChild(el('div', { class: 'linha' }, [
          el('button', { class: 'link nome', type: 'button', text: c.nome || c.email, onclick: function () { editar(area, c, dados); } }),
          el('span', { class: 'pequeno suave', text: c.email }),
          el('span', { class: 'estado ' + e[1], text: e[0] }),
        ]));
      });
      if (!corpo.firstChild) corpo.appendChild(el('p', { class: 'suave', text: 'Ninguém encontrado.' }));
    }
    busca.addEventListener('input', desenhar); desenhar();
  }

  function editar(area, c, dados) {
    area.textContent = '';
    var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
    area.appendChild(el('button', { class: 'link', type: 'button', text: '← Voltar para a lista', onclick: function () { lista(area, dados); } }));
    area.appendChild(el('h2', { text: c.nome }));
    area.appendChild(el('p', { class: 'suave', text: c.email }));
    area.appendChild(erro);
    if (c.papel === 'owner') {
      area.appendChild(el('p', { text: 'Esta pessoa é owner: tem acesso a tudo e não precisa de permissões.' }));
    } else {
      var pick = Hub.picker(dados.modulos, { permissoes: c.permissoes, escopos: c.escopos, papeis: c.papeis });
      var salvar = el('button', { class: 'btn', type: 'button', id: 'salvar-perm', text: 'Salvar permissões', onclick: function () {
        erro.hidden = true;
        var m = pick.erro();
        if (m) { erro.textContent = m; erro.hidden = false; return; }
        Hub.ocupado(salvar, true, 'Salvando…');
        Hub.api('conta_salvar', Object.assign({ email: c.email, nome: c.nome, email_codigo: c.email_codigo, papel: c.papel }, pick.conta())).then(function (r) {
          Hub.ocupado(salvar, false);
          if (!r.ok) { erro.textContent = r.data.error || 'Não foi possível salvar.'; erro.hidden = false; return; }
          Hub.avisar(r.data.falhas ? 'Salvo, mas ' + r.data.falhas + ' sistema(s) não aceitaram. Tente de novo.' : 'Permissões salvas.');
          Hub.cache = {};
        });
      } });
      area.appendChild(el('div', { class: 'cartao' }, [pick.el, el('div', { class: 'acoes' }, [salvar])]));
    }
    var acoes = el('div', { class: 'acoes' });
    acoes.appendChild(el('button', { class: 'btn sec', type: 'button', text: 'Ver ficha', onclick: function () { ficha(area, c); } }));
    if (c.auth_modo === 'hub' && c.ativo) {
      acoes.appendChild(el('button', { class: 'btn sec', type: 'button', text: 'Reenviar e-mail de acesso', onclick: function () {
        Hub.api('convidar', { email: c.email }).then(function (r) { Hub.avisar(r.ok ? 'E-mail enviado.' : (r.data.error || 'Não foi possível enviar.')); });
      } }));
    }
    acoes.appendChild(el('button', { class: 'btn sec', type: 'button', text: c.ativo ? 'Desativar' : 'Reativar', onclick: function () {
      if (c.ativo && !confirm('Desativar ' + c.nome + '? A pessoa perde o acesso a todos os sistemas.')) return;
      Hub.api('conta_ativo', { email: c.email, ativo: !c.ativo }).then(function (r) {
        if (!r.ok) return Hub.avisar(r.data.error || 'Não foi possível atualizar.');
        c.ativo = !c.ativo; Hub.avisar(c.ativo ? 'Pessoa reativada.' : 'Pessoa desativada.'); lista(area, dados);
      });
    } }));
    area.appendChild(acoes);
  }

  function ficha(area, c) {
    Hub.api('ficha_ver', { email: c.email }).then(function (r) {
      if (!r.ok) return Hub.avisar(r.data.error || 'Não foi possível abrir a ficha.');
      var dl = el('dl', { class: 'confere' });
      var f = r.data.ficha;
      if (!f) { area.appendChild(el('p', { class: 'suave', text: 'Esta pessoa ainda não preencheu a ficha.' })); return; }
      var linhas = [['Celular', f.celular], ['E-mail pessoal', f.email_pessoal], ['Endereço', [f.logradouro, f.numero, f.complemento, f.bairro, f.cidade, f.uf, f.cep].filter(Boolean).join(', ')],
        ['Emergência', f.emergencia_nome + ' · ' + f.emergencia_telefone], ['Vínculo', f.vinculo], ['Admissão', f.admissao], ['RG', f.rg], ['Aviso de privacidade aceito em', f.lgpd_aceite_em]];
      linhas.forEach(function (l) { if (l[1]) { dl.appendChild(el('dt', { text: l[0] })); dl.appendChild(el('dd', { text: l[1] })); } });
      area.appendChild(el('div', { class: 'cartao' }, [el('h2', { text: 'Ficha' }), dl, el('p', { class: 'pequeno suave', text: 'Esta leitura fica registrada na auditoria.' })]));
    });
  }
})();
