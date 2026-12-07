/* Esqueci / trocar a senha: o código vai para o e-mail cadastrado e a pessoa define a nova senha. */
(function () {
  var el = Hub.el;
  Hub.registrar('senha', {
    publica: true,
    titulo: 'Senha',
    montar: function (raiz) {
      var desafio = null;
      var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
      var cartao = el('div', { class: 'cartao entrada' });
      raiz.appendChild(cartao);
      function falha(m) { erro.textContent = m; erro.hidden = false; }
      function logo() {
        return el('img', { class: 'logo-entrada', src: '/img/logo-facaamigos.png', alt: 'FaçaAmigos', width: '1024', height: '147' });
      }

      function pedir() {
        cartao.textContent = '';
        var ident = el('input', { id: 'ident', autocomplete: 'username', required: true });
        var ir = el('button', { class: 'btn grande', type: 'submit', text: 'Enviar código' });
        cartao.appendChild(el('form', { novalidate: true, onsubmit: function (e) {
          e.preventDefault(); erro.hidden = true;
          if (!ident.value.trim()) return falha('Digite seu e-mail.');
          Hub.ocupado(ir, true);
          Hub.api('esqueci', { identifier: ident.value.trim() }).then(function (r) {
            Hub.ocupado(ir, false);
            if (!r.ok) return falha(r.data.error || 'Tente de novo em instantes.');
            desafio = r.data.challenge_id; definir(r.data.mensagem);
          });
        } }, [
          logo(),
          el('h1', { text: 'Esqueci minha senha' }),
          el('p', { class: 'suave', text: 'Informe seu e-mail. Enviamos um código para o e-mail cadastrado.' }),
          erro,
          el('div', { class: 'campo' }, [el('label', { for: 'ident', text: 'E-mail' }), ident]),
          ir,
          el('p', { class: 'pequeno' }, [el('a', { href: '#entrar', text: 'Voltar para entrar' })]),
        ]));
      }

      function definir(msg) {
        cartao.textContent = '';
        var codigo = el('input', { id: 'codigo', class: 'codigo', inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code' });
        var nova = el('input', { id: 'nova', type: 'password', autocomplete: 'new-password', required: true });
        var ir = el('button', { class: 'btn grande', type: 'submit', text: 'Salvar nova senha' });
        cartao.appendChild(el('form', { novalidate: true, onsubmit: function (e) {
          e.preventDefault(); erro.hidden = true;
          if (nova.value.length < 8) return falha('A senha precisa ter pelo menos 8 caracteres.');
          Hub.ocupado(ir, true);
          Hub.api('redefinir', { challenge_id: desafio, code: codigo.value, new_password: nova.value }).then(function (r) {
            Hub.ocupado(ir, false);
            if (!r.ok) { if (r.data.reiniciar) pedir(); return falha(r.data.error || 'Não foi possível trocar a senha.'); }
            Hub.avisar('Senha trocada. Entre com a nova senha.');
            Hub.limpar(); Hub.ir('entrar');
          });
        } }, [
          logo(),
          el('h1', { text: 'Defina a nova senha' }),
          el('p', { class: 'suave', text: msg || 'Digite o código que chegou no seu e-mail.' }),
          erro,
          el('div', { class: 'campo' }, [el('label', { for: 'codigo', text: 'Código' }), codigo]),
          el('div', { class: 'campo' }, [el('label', { for: 'nova', text: 'Nova senha' }), nova, el('span', { class: 'dica', text: 'Pelo menos 8 caracteres.' })]),
          ir,
        ]));
      }
      pedir();
    },
  });
})();
