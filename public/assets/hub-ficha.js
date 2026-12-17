/* Campos da ficha pessoal, em blocos curtos. Usados no autocadastro (5 passos) e em "Minha ficha". */
(function () {
  var el = Hub.el;
  var UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  var VINCULOS = [['clt', 'CLT'], ['pj', 'PJ'], ['estagio', 'Estágio'], ['autonomo', 'Autônomo'], ['voluntario', 'Voluntário']];
  var SEXOS = [['feminino', 'Feminino'], ['masculino', 'Masculino'], ['outro', 'Outro'], ['nao_informar', 'Prefiro não informar']];
  var dig = function (v) { return String(v || '').replace(/\D/g, ''); };
  var M = {
    cpf: function (v) { var d = dig(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); },
    tel: function (v) { var d = dig(v).slice(0, 11); return d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3') : d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, ''); },
    cep: function (v) { var d = dig(v).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; },
    data: function (v) { var d = dig(v).slice(0, 8); return d.replace(/(\d{2})(\d)/, '$1/$2').replace(/(\d{2})(\d)/, '$1/$2'); },
  };
  function cpfOk(c) {
    c = dig(c);
    if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
    for (var t = 9; t < 11; t++) { var s = 0; for (var i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (((s * 10) % 11) % 10 !== +c[t]) return false; }
    return true;
  }
  function dataIso(br) { var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  function dataBr(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }

  // Um passo: devolve { el, erro() }. d guarda os valores; modo diz quais campos entram.
  function passo(n, d, modo) {
    var caixa = el('div'), inputs = {}, obrig = [];
    function campo(chave, rotulo, o) {
      o = o || {};
      var inp = el('input', { id: 'f-' + chave, type: o.tipo || 'text', autocomplete: o.auto || 'off', inputmode: o.modo, maxlength: o.max, value: d[chave] || '' });
      inp.addEventListener('input', function () { if (o.mascara) inp.value = o.mascara(inp.value); d[chave] = inp.value; if (o.aoDigitar) o.aoDigitar(inp.value); });
      inputs[chave] = inp;
      if (o.obrig) obrig.push([chave, rotulo]);
      return el('div', { class: 'campo' }, [el('label', { for: 'f-' + chave, text: rotulo + (o.obrig ? '' : ' (opcional)') }), inp, o.dica ? el('span', { class: 'dica', text: o.dica }) : null]);
    }
    function chips(chave, rotulo, lista, obr) {
      var linha = el('div', { class: 'chips', role: 'group', 'aria-label': rotulo });
      function pintar() { linha.textContent = ''; lista.forEach(function (x) { linha.appendChild(el('button', { class: 'chip', type: 'button', 'data-valor': x[0], 'aria-pressed': d[chave] === x[0] ? 'true' : 'false', text: x[1], onclick: function () { d[chave] = x[0]; pintar(); } })); }); }
      pintar(); if (obr) obrig.push([chave, rotulo]);
      return el('div', { class: 'campo' }, [el('span', { class: 'rot', text: rotulo + (obr ? '' : ' (opcional)') }), linha]);
    }
    var extra = null;
    if (n === 1) {
      if (modo.nome) caixa.appendChild(campo('nome', 'Nome completo', { obrig: 1, auto: 'name' }));
      if (modo.cpf) caixa.appendChild(campo('cpf', 'CPF', { obrig: 1, mascara: M.cpf, modo: 'numeric', dica: 'Com ou sem pontos, tanto faz.' }));
      if (modo.nascimento) caixa.appendChild(campo('nascimento', 'Data de nascimento', { obrig: 1, mascara: M.data, modo: 'numeric', dica: 'dia/mês/ano', auto: 'bday' }));
      caixa.appendChild(campo('rg', 'RG'));
      caixa.appendChild(chips('sexo', 'Sexo', SEXOS, false));
      extra = function () {
        if (modo.cpf && !cpfOk(d.cpf)) return 'O CPF não parece correto. Confira os números.';
        if (modo.nascimento && !dataIso(d.nascimento)) return 'Digite a data de nascimento como 31/12/1990.';
        return null;
      };
    } else if (n === 2) {
      var cepMsg = el('span', { class: 'dica', 'aria-live': 'polite' });
      caixa.appendChild(el('div', { class: 'dois' }, [campo('celular', 'Celular (WhatsApp)', { obrig: 1, mascara: M.tel, modo: 'tel', auto: 'tel' }), campo('email_pessoal', 'E-mail pessoal', { tipo: 'email', auto: 'email' })]));
      var cep = campo('cep', 'CEP', { obrig: 1, mascara: M.cep, modo: 'numeric', auto: 'postal-code', aoDigitar: function (v) {
        if (dig(v).length !== 8) return;
        cepMsg.textContent = 'Buscando endereço…';
        fetch('https://viacep.com.br/ws/' + dig(v) + '/json/').then(function (r) { return r.json(); }).then(function (j) {
          if (j.erro) { cepMsg.textContent = 'CEP não encontrado. Preencha o endereço.'; return; }
          [['logradouro', j.logradouro], ['bairro', j.bairro], ['cidade', j.localidade], ['uf', j.uf]].forEach(function (p) { if (p[1]) { d[p[0]] = p[1]; inputs[p[0]].value = p[1]; } });
          cepMsg.textContent = 'Confira o endereço e informe o número.'; inputs.numero.focus();
        }).catch(function () { cepMsg.textContent = 'Não consegui buscar o CEP. Preencha o endereço.'; });
      } });
      cep.appendChild(cepMsg); caixa.appendChild(cep);
      caixa.appendChild(campo('logradouro', 'Rua', { obrig: 1, auto: 'address-line1' }));
      caixa.appendChild(el('div', { class: 'dois' }, [campo('numero', 'Número', { obrig: 1 }), campo('complemento', 'Complemento')]));
      caixa.appendChild(el('div', { class: 'dois' }, [campo('bairro', 'Bairro', { obrig: 1 }), campo('cidade', 'Cidade', { obrig: 1, auto: 'address-level2' })]));
      var uf = el('select', { id: 'f-uf' }, [el('option', { value: '', text: 'Escolha' })].concat(UFS.map(function (u) { return el('option', { value: u, text: u }); })));
      uf.value = d.uf || ''; inputs.uf = uf; obrig.push(['uf', 'Estado']);
      uf.addEventListener('change', function () { d.uf = uf.value; });
      caixa.appendChild(el('div', { class: 'campo' }, [el('label', { for: 'f-uf', text: 'Estado (UF)' }), uf]));
      caixa.appendChild(el('h2', { text: 'Em caso de emergência' }));
      caixa.appendChild(el('div', { class: 'dois' }, [campo('emergencia_nome', 'Nome do contato', { obrig: 1 }), campo('emergencia_telefone', 'Telefone do contato', { obrig: 1, mascara: M.tel, modo: 'tel' })]));
    } else if (n === 3) {
      if (modo.trabalho) caixa.appendChild(el('div', { class: 'dois' }, [campo('funcao', 'Função', { dica: 'Ex.: recepcionista, terapeuta' }), campo('unidade', 'Unidade', { dica: 'Onde você trabalha' })]));
      caixa.appendChild(el('div', { class: 'dois' }, [campo('conselho_tipo', 'Conselho profissional', { dica: 'Ex.: CRP, CRM, CREFITO. Deixe em branco se não tiver.', max: 12 }), campo('conselho_numero', 'Número do registro', { dica: 'Ex.: 01/00100' })]));
      caixa.appendChild(campo('conselho_uf', 'Estado do conselho (UF)', { max: 2 }));
      caixa.appendChild(chips('vinculo', 'Tipo de vínculo', VINCULOS, true));
      caixa.appendChild(campo('admissao', 'Data de admissão', { tipo: 'date' }));
    }
    return {
      el: caixa,
      erro: function () {
        for (var i = 0; i < obrig.length; i++) if (!String(d[obrig[i][0]] || '').trim()) { if (inputs[obrig[i][0]]) inputs[obrig[i][0]].focus(); return 'Preencha: ' + obrig[i][1] + '.'; }
        return extra ? extra() : null;
      },
    };
  }

  // Objeto `ficha` que o Hub espera (o servidor normaliza e valida de novo).
  function payload(d) {
    var f = {}; ['rg', 'sexo', 'celular', 'email_pessoal', 'cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'emergencia_nome', 'emergencia_telefone', 'vinculo', 'admissao', 'conselho_tipo', 'conselho_numero', 'conselho_uf', 'funcao', 'unidade'].forEach(function (k) { if (d[k]) f[k] = d[k]; });
    return f;
  }
  Hub.ficha = { passo: passo, payload: payload, cpfOk: cpfOk, dataIso: dataIso, dataBr: dataBr, mascaras: M, resumoCampos: [['Nome', 'nome'], ['CPF', 'cpf'], ['Nascimento', 'nascimento'], ['Celular', 'celular'], ['E-mail pessoal', 'email_pessoal'], ['CEP', 'cep'], ['Rua', 'logradouro'], ['Número', 'numero'], ['Bairro', 'bairro'], ['Cidade', 'cidade'], ['UF', 'uf'], ['Emergência', 'emergencia_nome'], ['Telefone de emergência', 'emergencia_telefone'], ['Vínculo', 'vinculo'], ['Função', 'funcao'], ['Conselho', 'conselho_tipo'], ['Registro', 'conselho_numero'], ['Unidade', 'unidade']] };
})();
