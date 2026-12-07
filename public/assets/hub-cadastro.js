/* Autocadastro pela pessoa convidada: 5 passos curtos (Você, Contato, Trabalho, Acesso, Conferir).
   O rascunho (sem a senha) fica no sessionStorage: recarregar a página não perde nada. */
(function () {
  var el = Hub.el, RK = 'fa_hub_rascunho';
  var TITULOS = ['Você', 'Contato', 'Trabalho', 'Acesso', 'Conferir'];
  var TEXTO_LGPD = 'O Instituto FaçaAmigos usa os seus dados pessoais para cadastrar o seu acesso, organizar a equipe e cumprir obrigações de trabalho. ' +
    'Eles ficam guardados com segurança, são vistos só por quem cuida do cadastro e não são vendidos nem compartilhados fora da operação. ' +
    'Você pode pedir para ver ou corrigir os seus dados quando quiser, na tela "Minha ficha".';

  function logo() {
    return el('img', { class: 'logo-entrada', src: '/img/logo-facaamigos.png', alt: 'FaçaAmigos', width: '1024', height: '147' });
  }

  Hub.registrar('cadastro', {
    publica: true,
    montar: function (raiz, q) {
      if (!q.token) return raiz.appendChild(el('div', { class: 'cartao entrada' }, [logo(), el('h1', { text: 'Link incompleto' }), el('p', { text: 'Abra o link do e-mail de convite que você recebeu.' })]));
      raiz.appendChild(el('p', { class: 'suave', text: 'Carregando seu convite…' }));
      Hub.api('convite_consultar', { token: q.token }).then(function (r) {
        raiz.textContent = '';
        if (!r.ok) return raiz.appendChild(el('div', { class: 'cartao entrada' }, [logo(), el('h1', { text: 'Convite indisponível' }), el('p', { text: r.data.error || 'Peça um novo convite.' })]));
        assistente(raiz, q.token, r.data.convite);
      });
    },
  });

  function rascunho() { try { return JSON.parse(sessionStorage.getItem(RK) || '{}'); } catch (e) { return {}; } }

  function assistente(raiz, token, conv) {
    var salvo = rascunho(), d = salvo.d || {}, n = salvo.n || 1, senha = '', aceite = false;
    d.email = conv.destinatario_email || d.email || '';
    if (!d.nome && conv.destinatario_nome) d.nome = conv.destinatario_nome;
    var modo = { nome: true, cpf: !!conv.precisa_cpf, nascimento: true, trabalho: true };
    var topo = el('div'), corpo = el('div', { class: 'cartao' }), erro = el('div', { class: 'erro', role: 'alert', hidden: true });
    raiz.appendChild(logo());
    raiz.appendChild(el('h1', { text: 'Crie a sua conta' }));
    raiz.appendChild(el('p', { class: 'suave', text: 'Você vai ter acesso a: ' + conv.itens.map(function (i) { return i.sistema_nome; }).join(', ') + '.' }));
    raiz.appendChild(topo); raiz.appendChild(corpo);

    function guardar() { try { sessionStorage.setItem(RK, JSON.stringify({ n: n, d: d })); } catch (e) { /* sem rascunho */ } }
    // Rascunho salvo a cada tecla e a cada clique (a senha nunca entra: fica só na memória).
    corpo.addEventListener('input', function () { setTimeout(guardar, 0); });
    corpo.addEventListener('click', function () { setTimeout(guardar, 0); });
    function barra() {
      topo.textContent = '';
      topo.appendChild(el('ol', { class: 'passos', 'aria-label': 'Passos do cadastro' }, TITULOS.map(function (t, i) {
        return el('li', { class: i + 1 < n ? 'feito' : '', 'aria-current': i + 1 === n ? 'step' : null, text: (i + 1) + '. ' + t });
      })));
    }
    function ir(novo) { n = novo; guardar(); desenhar(); }

    function desenhar() {
      barra(); corpo.textContent = ''; erro.hidden = true;
      corpo.appendChild(erro);
      var atual = null;
      if (n <= 3) {
        corpo.appendChild(el('h2', { text: ['Sobre você', 'Como falar com você', 'Seu trabalho'][n - 1] }));
        if (n === 1 && !conv.destinatario_email) corpo.appendChild(campoEmail());
        atual = Hub.ficha.passo(n, d, modo); corpo.appendChild(atual.el);
      } else if (n === 4) { atual = acesso(); }
      else { atual = conferir(); }
      var acoes = el('div', { class: 'acoes' });
      if (n > 1) acoes.appendChild(el('button', { class: 'btn sec', type: 'button', text: 'Voltar', onclick: function () { ir(n - 1); } }));
      var seguir = el('button', { class: 'btn', type: 'button', id: 'seguir', text: n === 5 ? 'Criar minha conta' : 'Continuar', onclick: function () {
        var m = atual.erro();
        if (m) { erro.textContent = m; erro.hidden = false; return; }
        if (n < 5) return ir(n + 1);
        enviar(seguir);
      } });
      acoes.appendChild(seguir); corpo.appendChild(acoes);
    }

    function campoEmail() {
      var i = el('input', { id: 'f-email', type: 'email', autocomplete: 'email', value: d.email || '' });
      i.addEventListener('input', function () { d.email = i.value; });
      return el('div', { class: 'campo' }, [el('label', { for: 'f-email', text: 'E-mail de acesso' }), i]);
    }

    function acesso() {
      var s = el('input', { id: 'f-senha', type: 'password', autocomplete: 'new-password', value: senha });
      var forca = el('div', { class: 'forca' }, [el('i')]);
      var cx = el('input', { id: 'f-lgpd', type: 'checkbox' }); cx.checked = aceite;
      cx.addEventListener('change', function () { aceite = cx.checked; });
      s.addEventListener('input', function () {
        senha = s.value;
        var p = [/.{8,}/, /[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(function (re) { return re.test(senha); }).length;
        forca.firstChild.style.width = (p * 20) + '%';
      });
      corpo.appendChild(el('h2', { text: 'Crie sua senha' }));
      corpo.appendChild(el('div', { class: 'campo' }, [el('label', { for: 'f-senha', text: 'Senha' }), s, forca, el('span', { class: 'dica', text: 'Pelo menos 8 caracteres. Misture letras, números e símbolos.' })]));
      corpo.appendChild(el('div', { class: 'lgpd', text: TEXTO_LGPD }));
      corpo.appendChild(el('label', { class: 'campo' }, [el('span', {}, [cx, ' Li e aceito o aviso de privacidade (versão ' + conv.lgpd_versao + ').'])]));
      return { erro: function () { return senha.length < 8 ? 'A senha precisa ter pelo menos 8 caracteres.' : !aceite ? 'Para continuar, aceite o aviso de privacidade.' : null; } };
    }

    function conferir() {
      var dl = el('dl', { class: 'confere' });
      Hub.ficha.resumoCampos.forEach(function (c) { if (d[c[1]]) { dl.appendChild(el('dt', { text: c[0] })); dl.appendChild(el('dd', { text: d[c[1]] })); } });
      corpo.appendChild(el('h2', { text: 'Confira seus dados' }));
      corpo.appendChild(dl);
      corpo.appendChild(el('div', { class: 'acoes' }, [1, 2, 3].map(function (i) { return el('button', { class: 'link', type: 'button', text: 'Editar ' + TITULOS[i - 1].toLowerCase(), onclick: function () { ir(i); } }); })));
      return { erro: function () { return null; } };
    }

    function enviar(btn) {
      Hub.ocupado(btn, true, 'Criando…');
      var ficha = Hub.ficha.payload(d); ficha.lgpd_aceite = true;
      Hub.api('convite_cadastrar', { token: token, nome: d.nome, cpf: d.cpf, data_nascimento: Hub.ficha.dataIso(d.nascimento), email: (d.email || '').trim().toLowerCase(), password: senha, ficha: ficha }).then(function (r) {
        if (!r.ok) { Hub.ocupado(btn, false); erro.textContent = r.data.error || 'Não foi possível criar a conta.'; erro.hidden = false; return; }
        try { sessionStorage.removeItem(RK); } catch (e) { /* ok */ }
        raiz.textContent = '';
        raiz.appendChild(el('div', { class: 'cartao entrada' }, [
          logo(),
          el('h1', { text: 'Pronto, ' + (d.nome || '').split(' ')[0] + '!' }),
          el('p', { text: 'Sua conta foi criada. Agora é só entrar com o seu e-mail e a senha que você acabou de criar.' }),
          el('a', { class: 'btn grande', href: '#entrar?identificador=' + encodeURIComponent((d.email || '').toLowerCase()) + (r.data.sistema ? '&destino=' + encodeURIComponent(r.data.sistema) : ''), text: 'Entrar' }),
        ]));
      });
    }
    desenhar();
  }
})();
