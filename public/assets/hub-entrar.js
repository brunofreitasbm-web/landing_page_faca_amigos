/* Entrar: e-mail + senha, depois o código enviado por e-mail; ou "Entrar com Google" quando o Hub tem
   GOOGLE_CLIENT_ID. Mesmo backend do /gestao. */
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
      function logo() {
        return el('img', { class: 'logo-entrada', src: '/img/logo-facaamigos.png', alt: 'FaçaAmigos', width: '1024', height: '147' });
      }

      // Google: o token vai ao Hub, que confere e abre a sessão (sem código por e-mail). Sem client_id, nada aparece.
      function carregarGoogle(pronto) {
        if (window.google && window.google.accounts && window.google.accounts.id) return pronto();
        var s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.onload = pronto;
        document.head.appendChild(s);
      }
      function entrarComGoogle(credential) {
        erro.hidden = true;
        Hub.api('login_google', { credential: credential }).then(function (r) {
          if (!r.ok) return falha(r.data.error || 'Não foi possível entrar com o Google.');
          Hub.guardar(r.data.token, r.data.expires_at);
          Hub.depoisDeEntrar(q.destino);
        });
      }
      function blocoGoogle() {
        var area = el('div', { class: 'google', hidden: true });
        Hub.api('google_config').then(function (r) {
          var id = r.ok && r.data && r.data.client_id;
          if (!id) return;
          carregarGoogle(function () {
            var alvo = el('div', {});
            area.appendChild(el('p', { class: 'suave pequeno', text: 'ou' }));
            area.appendChild(alvo);
            window.google.accounts.id.initialize({ client_id: id, callback: function (resp) { entrarComGoogle(resp.credential); } });
            window.google.accounts.id.renderButton(alvo, { theme: 'outline', size: 'large', locale: 'pt-BR', text: 'signin_with', shape: 'pill' });
            area.hidden = false;
          });
        });
        return area;
      }

      function passoSenha() {
        cartao.textContent = '';
        var ident = el('input', { id: 'ident', autocomplete: 'username', required: true, value: q.identificador || '' });
        var senha = el('input', { id: 'senha', type: 'password', autocomplete: 'current-password', required: true });
        var ir = el('button', { class: 'btn grande', type: 'submit', text: 'Continuar' });
        cartao.appendChild(el('form', { novalidate: true, onsubmit: function (e) {
          e.preventDefault(); erro.hidden = true;
          if (!ident.value.trim() || !senha.value) return falha('Digite seu e-mail e a senha.');
          Hub.ocupado(ir, true, 'Verificando…');
          Hub.api('login', { identifier: ident.value.trim(), password: senha.value }).then(function (r) {
            Hub.ocupado(ir, false);
            if (!r.ok) return falha(r.data.error || 'Não foi possível entrar.');
            desafio = r.data.challenge_id; senha.value = '';
            passoCodigo(r.data.email_mascarado);
          });
        } }, [
          logo(),
          el('h1', { text: q.destino ? 'Entre para continuar' : 'Entrar' }),
          el('p', { class: 'suave', text: q.destino ? 'Você será levado ao sistema logo depois.' : 'Um só login para todos os sistemas.' }),
          erro,
          el('div', { class: 'campo' }, [el('label', { for: 'ident', text: 'E-mail' }), ident]),
          el('div', { class: 'campo' }, [el('label', { for: 'senha', text: 'Senha' }), senha]),
          ir,
          el('p', { class: 'pequeno' }, [el('a', { href: '#senha', text: 'Esqueci minha senha' })]),
        ]));
        cartao.appendChild(blocoGoogle());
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
          logo(),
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
