/* Nova pessoa: nome e e-mail, clicar nos ícones, escolher a permissão, OK. O e-mail do convite sai pelo Brevo
   e a pessoa preenche a própria ficha. */
(function () {
  var el = Hub.el;
  Hub.registrar('nova-pessoa', {
    dono: true,
    montar: function (raiz) {
      raiz.appendChild(el('h1', { text: 'Nova pessoa' }));
      var carregando = el('p', { class: 'suave', text: 'Carregando…' });
      raiz.appendChild(carregando);
      Hub.api('contas_listar').then(function (r) {
        carregando.remove();
        if (!r.ok) return raiz.appendChild(el('div', { class: 'erro', text: r.data.error || 'Não foi possível carregar.' }));
        form(raiz, r.data.modulos);
      });
    },
  });

  function form(raiz, modulos) {
    var nome = el('input', { id: 'np-nome', autocomplete: 'off', required: true });
    var email = el('input', { id: 'np-email', type: 'email', autocomplete: 'off', required: true });
    var pick = Hub.picker(modulos);
    var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
    var resumo = el('div', { class: 'resumo', 'aria-live': 'polite' });
    var ok = el('button', { class: 'btn grande', type: 'submit', id: 'np-ok', text: 'OK, enviar convite' });
    var f = el('form', { novalidate: true, onsubmit: enviar }, [
      el('section', { class: 'cartao' }, [
        el('h2', { text: '1. Quem é?' }),
        el('div', { class: 'dois' }, [
          el('div', { class: 'campo' }, [el('label', { for: 'np-nome', text: 'Nome' }), nome]),
          el('div', { class: 'campo' }, [el('label', { for: 'np-email', text: 'E-mail' }), email]),
        ]),
        el('p', { class: 'pequeno suave', text: 'O resto (CPF, endereço, contato) a própria pessoa preenche.' }),
      ]),
      el('section', { class: 'cartao' }, [el('h2', { text: '2. Onde ela entra e o que pode fazer?' }), pick.el]),
      erro, resumo, ok,
    ]);
    raiz.appendChild(f);

    function atualizar() {
      var linhas = pick.resumo();
      resumo.textContent = linhas.length
        ? (nome.value.trim().split(' ')[0] || 'A pessoa') + ' vai receber: ' + linhas.join(' · ')
        : 'Clique nos ícones acima para escolher os sistemas.';
    }
    pick.aoMudar(atualizar); nome.addEventListener('input', atualizar); atualizar();

    function enviar(e) {
      e.preventDefault(); erro.hidden = true;
      var msg = nome.value.trim().length < 3 ? 'Digite o nome da pessoa.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()) ? 'Digite um e-mail válido.' : pick.erro();
      if (msg) { erro.textContent = msg; erro.hidden = false; return; }
      Hub.ocupado(ok, true);
      Hub.api('convite_link_gerar', { destinatario_nome: nome.value.trim(), destinatario_email: email.value.trim().toLowerCase(), itens: pick.itens() }).then(function (r) {
        Hub.ocupado(ok, false);
        if (!r.ok) { erro.textContent = r.data.error || 'Não foi possível enviar.'; erro.hidden = false; return; }
        pronto(raiz, nome.value.trim(), r.data);
      });
    }
  }

  // Fim positivo: diz o que aconteceu e o que vem agora.
  function pronto(raiz, nome, d) {
    raiz.textContent = '';
    var primeiro = nome.split(' ')[0];
    raiz.appendChild(el('h1', { text: d.email_enviado ? 'Convite enviado para ' + primeiro : 'Convite criado para ' + primeiro }));
    raiz.appendChild(el('div', { class: d.email_enviado ? 'ok' : 'erro', text: d.email_enviado
      ? primeiro + ' vai receber um e-mail com o botão "Criar minha conta" e preencher a própria ficha. O link vale por 7 dias.'
      : 'O e-mail não saiu. Copie o link abaixo e envie você mesmo.' }));
    var link = el('div', { class: 'mono', id: 'np-link', text: d.link });
    raiz.appendChild(link);
    raiz.appendChild(el('div', { class: 'acoes' }, [
      el('button', { class: 'btn sec', type: 'button', text: 'Copiar link', onclick: function () { (navigator.clipboard ? navigator.clipboard.writeText(d.link) : Promise.reject()).then(function () { Hub.avisar('Link copiado.'); }, function () { Hub.avisar('Selecione o link e copie.'); }); } }),
      el('button', { class: 'btn', type: 'button', text: 'Convidar outra pessoa', onclick: function () { raiz.textContent = ''; Hub.telas['nova-pessoa'].montar(raiz); } }),
      el('a', { class: 'btn sec', href: '#pessoas', text: 'Ver pessoas' }),
    ]));
  }
})();
