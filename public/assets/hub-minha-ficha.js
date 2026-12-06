/* Minha ficha: a própria pessoa revê e corrige os dados de contato e de trabalho. */
(function () {
  var el = Hub.el;
  Hub.registrar('minha-ficha', {
    titulo: 'Minha ficha',
    menu: true,
    montar: function (raiz) {
      raiz.appendChild(el('h1', { text: 'Minha ficha' }));
      var area = el('div', { class: 'cartao' });
      raiz.appendChild(area);
      Hub.api('ficha_ver', {}).then(function (r) {
        if (!r.ok) return area.appendChild(el('div', { class: 'erro', text: r.data.error || 'Não foi possível carregar.' }));
        var f = r.data.ficha || {}, d = {}, aceite = !!f.lgpd_aceite_em;
        Object.keys(f).forEach(function (k) { d[k] = f[k] == null ? '' : String(f[k]); });
        ['celular', 'emergencia_telefone'].forEach(function (k) { if (d[k]) d[k] = Hub.ficha.mascaras.tel(d[k]); });
        if (d.cep) d.cep = Hub.ficha.mascaras.cep(d.cep);
        var p2 = Hub.ficha.passo(2, d, {}), p3 = Hub.ficha.passo(3, d, {});
        var erro = el('div', { class: 'erro', role: 'alert', hidden: true });
        var cx = el('input', { id: 'f-lgpd', type: 'checkbox' });
        var salvar = el('button', { class: 'btn', type: 'button', id: 'salvar-ficha', text: 'Salvar', onclick: function () {
          var m = p2.erro() || p3.erro() || (!aceite && !cx.checked ? 'Aceite o aviso de privacidade para salvar.' : null);
          if (m) { erro.textContent = m; erro.hidden = false; return; }
          erro.hidden = true; Hub.ocupado(salvar, true, 'Salvando…');
          var ficha = Hub.ficha.payload(d); ficha.lgpd_aceite = true;
          Hub.api('ficha_salvar', { ficha: ficha }).then(function (x) {
            Hub.ocupado(salvar, false);
            if (!x.ok) { erro.textContent = x.data.error || 'Não foi possível salvar.'; erro.hidden = false; return; }
            Hub.avisar('Ficha salva.');
          });
        } });
        area.appendChild(erro);
        if (!r.data.ficha) area.appendChild(el('p', { class: 'suave', text: 'Você ainda não preencheu a ficha. Preencha para completar o seu cadastro.' }));
        area.appendChild(el('h2', { text: 'Contato e endereço' })); area.appendChild(p2.el);
        area.appendChild(el('h2', { text: 'Vínculo' })); area.appendChild(p3.el);
        if (!aceite) area.appendChild(el('label', { class: 'campo' }, [el('span', {}, [cx, ' Li e aceito o aviso de privacidade (versão ' + r.data.lgpd_versao + ').'])]));
        area.appendChild(el('div', { class: 'acoes' }, [salvar, el('a', { class: 'btn sec', href: '#senha', text: 'Trocar minha senha' })]));
      });
    },
  });
})();
