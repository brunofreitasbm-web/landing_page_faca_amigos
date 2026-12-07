/* Minha ficha: no primeiro acesso completa a ficha do Hub; depois a pessoa revê e corrige os próprios dados. */
(function () {
  var el = Hub.el;
  var TEXTO_LGPD = 'O Instituto FaçaAmigos usa os seus dados pessoais para cadastrar o seu acesso, organizar a equipe e cumprir obrigações de trabalho. ' +
    'Eles ficam guardados com segurança, são vistos só por quem cuida do cadastro e não são vendidos nem compartilhados fora da operação. ' +
    'Você pode pedir para ver ou corrigir os seus dados quando quiser, na tela "Minha ficha".';
  Hub.registrar('minha-ficha', {
    titulo: 'Minha ficha',
    menu: true,
    montar: function (raiz, q) {
      var titulo = el('h1', { text: 'Minha ficha' });
      raiz.appendChild(titulo);
      var area = el('div', { class: 'cartao' });
      raiz.appendChild(area);
      Hub.api('ficha_ver', {}).then(function (r) {
        if (!r.ok) return area.appendChild(el('div', { class: 'erro', text: r.data.error || 'Não foi possível carregar.' }));
        var primeiroAcesso = !r.data.ficha;
        var p = r.data.pessoa || {}, f = r.data.ficha || {}, d = {}, aceite = !!f.lgpd_aceite_em;
        Object.keys(f).forEach(function (k) { d[k] = f[k] == null ? '' : String(f[k]); });
        if (!d.funcao && p.funcao) d.funcao = String(p.funcao);
        if (!d.unidade && p.unidade) d.unidade = String(p.unidade);
        if (!d.cpf && p.cpf) d.cpf = Hub.ficha.mascaras.cpf(p.cpf);
        if (!d.nascimento && p.data_nascimento) d.nascimento = Hub.ficha.dataBr(p.data_nascimento);
        ['celular', 'emergencia_telefone'].forEach(function (k) { if (d[k]) d[k] = Hub.ficha.mascaras.tel(d[k]); });
        if (d.cep) d.cep = Hub.ficha.mascaras.cep(d.cep);

        var pedirCpf = primeiroAcesso && !p.cpf;
        var pedirNasc = primeiroAcesso && !p.data_nascimento;
        var p1 = primeiroAcesso ? Hub.ficha.passo(1, d, { cpf: pedirCpf, nascimento: pedirNasc }) : null;
        var p2 = Hub.ficha.passo(2, d, {}), p3 = Hub.ficha.passo(3, d, { trabalho: primeiroAcesso });
        var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
        var cx = el('input', { id: 'f-lgpd', type: 'checkbox' });
        var salvar = el('button', { class: 'btn', type: 'button', id: 'salvar-ficha', text: primeiroAcesso ? 'Salvar e continuar' : 'Salvar', onclick: function () {
          var m = (p1 ? p1.erro() : null) || p2.erro() || p3.erro() || (!aceite && !cx.checked ? 'Aceite o aviso de privacidade para salvar.' : null);
          if (m) { erro.textContent = m; erro.hidden = false; return; }
          erro.hidden = true; Hub.ocupado(salvar, true, 'Salvando…');
          var ficha = Hub.ficha.payload(d); ficha.lgpd_aceite = true;
          var corpo = { ficha: ficha };
          if (pedirCpf && d.cpf) corpo.cpf = d.cpf;
          if (pedirNasc && d.nascimento) corpo.data_nascimento = Hub.ficha.dataIso(d.nascimento);
          Hub.api('ficha_salvar', corpo).then(function (x) {
            Hub.ocupado(salvar, false);
            if (!x.ok) { erro.textContent = x.data.error || 'Não foi possível salvar.'; erro.hidden = false; return; }
            if (Hub.me) Hub.me.ficha = true;
            Hub.avisar('Ficha salva.');
            if (primeiroAcesso) {
              var dest = q && q.destino;
              if (/^[a-z][a-z0-9-]{1,30}$/.test(dest || '') && Hub.abertos()[dest]) {
                Hub.abrir(dest);
                return;
              }
              Hub.ir('inicio');
            }
          });
        } });

        area.appendChild(erro);
        if (primeiroAcesso) {
          titulo.textContent = 'Complete sua ficha';
          area.appendChild(el('div', { class: 'ok', text: 'Primeiro acesso: preencha sua ficha do Hub para liberar o acesso aos sistemas.' }));
          area.appendChild(el('h2', { text: 'Sobre você' }));
          area.appendChild(p1.el);
        }
        area.appendChild(el('h2', { text: 'Contato e endereço' })); area.appendChild(p2.el);
        area.appendChild(el('h2', { text: primeiroAcesso ? 'Trabalho e vínculo' : 'Vínculo' })); area.appendChild(p3.el);
        if (!aceite) {
          area.appendChild(el('div', { class: 'lgpd', text: TEXTO_LGPD }));
          area.appendChild(el('label', { class: 'campo' }, [el('span', {}, [cx, ' Li e aceito o aviso de privacidade (versão ' + r.data.lgpd_versao + ').'])]));
        }
        var botoes = [salvar];
        if (!primeiroAcesso) botoes.push(el('a', { class: 'btn sec', href: '#senha', text: 'Trocar minha senha' }));
        area.appendChild(el('div', { class: 'acoes' }, botoes));
      });
    },
  });
})();
