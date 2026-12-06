/* Entrar: e-mail ou CPF + senha, depois o código enviado por e-mail. Mesmo backend do /gestao. */
(function () {
  var el = Hub.el;
  Hub.registrar('entrar', {
    publica: true,
    montar: function (raiz, q) {
      var desafio = null;
      var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
      var cartao = el('div', { class: 'cartao entrada' });
      raiz.appendChild(cartao);
      function falha(msg) { erro.textContent = msg; erro.hidden = false; }

      function passoSenha() {
        cartao.textContent = '';
        var ident = el('input', { id: 'ident', autocomplete: 'username', required: true, value: q.identificador || '' });
        var senha = el('input', { id: 'senha', type: 'password', autocomplete: 'current-password', required: true });
        var ir = el('button', { class: 'btn grande', type: 'submit', text: 'Continuar' });
        cartao.appendChild(el('form', { novalidate: true, onsubmit: function (e) {
          e.preventDefault(); erro.hidden = true;
          if (!ident.value.trim() || !senha.value) return falha('Digite seu e-mail (ou CPF) e a senha.');
          Hub.ocupado(ir, true, 'Verificando…');
          Hub.api('login', { identifier: ident.value.trim(), password: senha.value }).then(function (r) {
            Hub.ocupado(ir, false);
            if (!r.ok) return falha(r.data.error || 'Não foi possível entrar.');
            desafio = r.data.challenge_id; senha.value = '';
            passoCodigo(r.data.email_mascarado);
          });
        } }, [
          el('h1', { text: q.destino ? 'Entre para continuar' : 'Entrar' }),
          el('p', { class: 'suave', text: q.destino ? 'Você será levado ao sistema logo depois.' : 'Um só login para todos os sistemas.' }),
          erro,
          el('div', { class: 'campo' }, [el('label', { for: 'ident', text: 'E-mail ou CPF' }), ident]),
          el('div', { class: 'campo' }, [el('label', { for: 'senha', text: 'Senha' }), senha]),
          ir,
          el('p', { class: 'pequeno' }, [el('a', { href: '#senha', text: 'Esqueci minha senha' })]),
        ]));
      }

      function passoCodigo(email) {
        cartao.textContent = '';
        var codigo = el('input', { id: 'codigo', class: 'codigo', inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code' });
        var ir = el('button', { class: 'btn grande', type: 'submit', text: 'Entrar' });
        cartao.appendChild(el('form', { novalidate: true, onsubmit: function (e) {
          e.preventDefault(); erro.hidden = true;
          Hub.ocupado(ir, true, 'Entrando…');
          Hub.api('verificar', { challenge_id: desafio, code: codigo.value }).then(function (r) {
            if (!r.ok) {
              Hub.ocupado(ir, false);
              if (r.data.reiniciar) { passoSenha(); }
              return falha(r.data.error || 'Código incorreto.');
            }
            Hub.guardar(r.data.token, r.data.expires_at);
            Hub.depoisDeEntrar(q.destino);
          });
        } }, [
          el('h1', { text: 'Digite o código' }),
          el('p', { class: 'suave', text: 'Enviamos um código de 6 números para ' + (email || 'o seu e-mail') + '.' }),
          erro,
          el('div', { class: 'campo' }, [el('label', { for: 'codigo', text: 'Código' }), codigo]),
          ir,
        ]));
        codigo.focus();
      }
      passoSenha();
    },
  });
})();
