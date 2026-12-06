/* Escolha de sistemas e funções: uma linha por sistema (Lei de Hick e Proximidade). Clicar no nome liga o sistema;
   ao lado, as funções que o PRÓPRIO sistema tem (vêm do Hub: modulos[].papeis). Só os sistemas sem funções próprias
   (Painel, Simulador, Cacau, sistemas conectados) usam os três níveis genéricos do Hub.
   Usado em "Nova pessoa" e ao ajustar quem já existe. Painel+Eventos entram como uma linha só. */
(function () {
  var el = Hub.el;
  var NIVEIS = [['ver', 'Só ver'], ['operar', 'Operar'], ['admin', 'Administrar']];
  var JUNTOS = { painel: ['painel', 'eventos'] };           // uma linha vale por dois sistemas
  var ESCONDIDOS = { eventos: 1, porto: 1 };                // entram pela linha do vizinho (ou são o site da empresa)
  var NOMES = { painel: 'Painel do site', rh: 'Gestão de Pessoas' };
  // O Hub guarda também um nível (ver/operar/admin) para decidir se o sistema abre. Quem tem função de gerência
  // lá dentro é admin; as demais funções são operar.
  var GERENCIA = { supervisor: 1, GERENTE: 1 };
  // Frase de ajuda só onde ela é conhecida; as demais funções aparecem pelo nome que têm no sistema.
  var AJUDA = { AVALIADOR: 'Só aplica as avaliações.' };

  function achar(lista, id) { return (lista || []).filter(function (x) { return x.id === id; })[0] || null; }

  // modulos: contas_listar.modulos. inicial: { permissoes, escopos, papeis } de uma conta existente (opcional).
  Hub.picker = function (modulos, inicial) {
    inicial = inicial || {};
    var perm = inicial.permissoes || {}, escopos = inicial.escopos || {}, papeis = inicial.papeis || {};
    var cartas = modulos.filter(function (m) { return !ESCONDIDOS[m.id]; }).map(function (m) {
      var nivel = perm[m.id] || null, tem = (m.papeis || []).length > 0;
      var papel = tem && achar(m.papeis, papeis[m.id]) ? papeis[m.id] : (tem && m.papeis.length === 1 ? m.papeis[0].id : null);
      return {
        m: m, ligado: !!nivel, nivel: nivel || 'operar', nivelOriginal: nivel, escopo: escopos[m.id] || null,
        tem: tem, papel: papel, papelOriginal: papeis[m.id] || null,
      };
    });
    var raiz = el('div'), lista = el('div', { class: 'sis-lista' });
    raiz.appendChild(lista);
    var aoMudar = function () {};
    var nomeDe = function (c) { return NOMES[c.m.id] || c.m.rotulo; };
    var nivelDe = function (c) {
      if (!c.tem) return c.nivel;
      return c.papel === c.papelOriginal && c.nivelOriginal ? c.nivelOriginal : (GERENCIA[c.papel] ? 'admin' : 'operar');
    };

    function chip(texto, atributos, ligado, acao) {
      var a = { class: 'chip', type: 'button', 'aria-pressed': ligado ? 'true' : 'false', text: texto, onclick: acao };
      for (var k in atributos) a[k] = atributos[k];
      return el('button', a);
    }

    function desenhar() {
      lista.textContent = '';
      cartas.forEach(function (c) {
        var id = c.m.id;
        var b = el('button', { class: 'sis-btn lin', type: 'button', 'aria-pressed': c.ligado ? 'true' : 'false', 'data-sistema': id, onclick: function () { c.ligado = !c.ligado; desenhar(); aoMudar(); } }, [
          el('span', { class: 'ico', 'aria-hidden': 'true', text: c.m.icone || Hub.ICONES[id] || '🔷' }),
          el('span', { class: 'nome-sis', text: nomeDe(c) }),
        ]);
        var det = el('div', { class: 'detalhe', role: 'group', 'aria-label': 'Função em ' + nomeDe(c) });
        if (!c.ligado) {
          det.appendChild(el('span', { class: 'pequeno suave', text: 'Sem acesso' }));
        } else {
          var chips = el('div', { class: 'chips' });
          if (c.tem) {
            c.m.papeis.forEach(function (p) {
              chips.appendChild(chip(p.rotulo, { 'data-papel': p.id }, c.papel === p.id, function () { c.papel = p.id; desenhar(); aoMudar(); }));
            });
          } else {
            NIVEIS.forEach(function (n) {
              chips.appendChild(chip(n[1], { 'data-nivel': n[0] }, c.nivel === n[0], function () { c.nivel = n[0]; desenhar(); aoMudar(); }));
            });
          }
          det.appendChild(chips);
          if (c.tem && c.papel && AJUDA[c.papel]) det.appendChild(el('p', { class: 'pequeno suave', text: AJUDA[c.papel] }));
          if (c.tem && !c.papel && c.papelOriginal) det.appendChild(el('p', { class: 'pequeno suave', text: 'Função atual (' + c.papelOriginal + ') será mantida se você não escolher outra.' }));
          if (c.m.escopos && c.m.escopos.length) {
            var emp = el('div', { class: 'chips', role: 'group', 'aria-label': 'Empresa' });
            c.m.escopos.forEach(function (e) {
              emp.appendChild(chip(e.rotulo, { 'data-escopo': e.id }, c.escopo === e.id, function () { c.escopo = e.id; desenhar(); aoMudar(); }));
            });
            det.appendChild(el('div', { class: 'empresa' }, [el('span', { class: 'pequeno', text: 'Empresa' }), emp]));
          }
        }
        lista.appendChild(el('div', { class: 'sis' + (c.ligado ? ' ligado' : '') }, [b, det]));
      });
    }
    desenhar();

    var ligadas = function () { return cartas.filter(function (c) { return c.ligado; }); };
    var rotuloEscolha = function (c) {
      if (c.tem) { var p = achar(c.m.papeis, c.papel); return p ? p.rotulo : (c.papelOriginal || ''); }
      return NIVEIS.filter(function (n) { return n[0] === c.nivel; })[0][1];
    };
    var api = {
      el: raiz,
      aoMudar: function (f) { aoMudar = f; },
      // Mensagem de erro (ou null) antes de enviar.
      erro: function () {
        if (!ligadas().length) return 'Clique em pelo menos um sistema.';
        var semFuncao = ligadas().filter(function (c) { return c.tem && !c.papel && !c.papelOriginal; })[0];
        if (semFuncao) return 'Escolha a função em ' + nomeDe(semFuncao) + '.';
        var semEmpresa = ligadas().filter(function (c) { return c.m.escopos && c.m.escopos.length && !c.escopo; })[0];
        return semEmpresa ? 'Escolha a empresa em ' + nomeDe(semEmpresa) + '.' : null;
      },
      resumo: function () {
        return ligadas().map(function (c) {
          var emp = c.escopo ? ' — ' + c.m.escopos.filter(function (e) { return e.id === c.escopo; })[0].rotulo : '';
          return nomeDe(c) + emp + ' (' + rotuloEscolha(c) + ')';
        });
      },
      // Itens do convite: sistema + nível do Hub + função do próprio sistema (quando ele tem).
      itens: function () {
        var out = [];
        ligadas().forEach(function (c) {
          (JUNTOS[c.m.id] || [c.m.id]).forEach(function (id) {
            var i = { sistema: id, permissao: nivelDe(c) };
            if (c.escopo) i.escopo = c.escopo;
            if (c.tem && c.papel) i.papel = c.papel;
            out.push(i);
          });
        });
        return out;
      },
      // Campos de conta_salvar para uma conta existente.
      conta: function () {
        var p = {}, pp = {}, ee = {};
        ligadas().forEach(function (c) {
          (JUNTOS[c.m.id] || [c.m.id]).forEach(function (id) {
            p[id] = nivelDe(c);
            if (c.tem && (c.papel || c.papelOriginal)) pp[id] = c.papel || c.papelOriginal;
          });
          if (c.escopo) ee[c.m.id] = c.escopo;
        });
        return { permissoes: p, papeis: pp, escopos: ee, derivar_papeis: true };
      },
    };
    return api;
  };
})();
