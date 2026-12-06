/* Escolha de sistemas e permissões: clicar no ícone liga o sistema; três fichas dizem o que a pessoa pode fazer.
   Usado em "Nova pessoa" e ao ajustar quem já existe. Painel+Eventos e as empresas do RH aparecem como um ícone só. */
(function () {
  var el = Hub.el;
  var NIVEIS = [['ver', 'Só ver', 'consulta tudo, sem alterar nada'], ['operar', 'Operar', 'lança e edita, não muda configurações'], ['admin', 'Administrar', 'faz tudo, inclusive configurações e pessoas']];
  var AVALIADOR = ['Só aplica avaliações', 'aplica as avaliações e não mexe em mais nada'];
  var ROTULO_NIVEL = { ver: 'Só ver', operar: 'Operar', admin: 'Administrar' };
  var JUNTOS = { painel: ['painel', 'eventos'] };           // um ícone vale por dois sistemas
  var ESCONDIDOS = { eventos: 1, porto: 1 };                // entram pelo ícone do vizinho (ou são o site da empresa)
  var NOMES = { painel: 'Painel do site', rh: 'Gestão de Pessoas' };

  // modulos: lista de contas_listar.modulos. inicial: { permissoes, escopos, papeis } de uma conta existente (opcional).
  Hub.picker = function (modulos, inicial) {
    inicial = inicial || {};
    var perm = inicial.permissoes || {}, escopos = inicial.escopos || {}, papeis = inicial.papeis || {};
    var cartas = modulos.filter(function (m) { return !ESCONDIDOS[m.id]; }).map(function (m) {
      var nivel = perm[m.id] || null;
      return { m: m, ligado: !!nivel, nivel: nivel || 'operar', nivelOriginal: nivel, escopo: escopos[m.id] || null, avaliador: m.id === 'playground' && papeis[m.id] === 'AVALIADOR' };
    });
    var raiz = el('div'), grade = el('div', { class: 'grade' });
    raiz.appendChild(grade);
    var aoMudar = function () {};

    function desenhar() {
      grade.textContent = '';
      cartas.forEach(function (c) {
        var id = c.m.id;
        var b = el('button', { class: 'sis-btn', type: 'button', 'aria-pressed': c.ligado ? 'true' : 'false', 'data-sistema': id, onclick: function () { c.ligado = !c.ligado; desenhar(); aoMudar(); } }, [
          el('span', { class: 'ico', 'aria-hidden': 'true', text: c.m.icone || Hub.ICONES[id] || '🔷' }),
          el('span', { text: NOMES[id] || c.m.rotulo }),
        ]);
        var card = el('div', { class: 'sis' }, [b]);
        if (c.ligado) {
          var det = el('div', { class: 'detalhe', role: 'group', 'aria-label': 'Permissão em ' + (NOMES[id] || c.m.rotulo) });
          var chips = el('div', { class: 'chips' });
          NIVEIS.forEach(function (n) {
            chips.appendChild(el('button', { class: 'chip', type: 'button', 'data-nivel': n[0], 'aria-pressed': c.nivel === n[0] ? 'true' : 'false', text: n[1], onclick: function () { c.nivel = n[0]; c.avaliador = false; desenhar(); aoMudar(); } }));
          });
          // Playground: terapeuta que só aplica avaliações (papel AVALIADOR; no Hub vale como Operar).
          if (id === 'playground') {
            chips.appendChild(el('button', { class: 'chip', type: 'button', 'data-nivel': 'avaliador', 'aria-pressed': c.avaliador ? 'true' : 'false', text: AVALIADOR[0], onclick: function () { c.nivel = 'operar'; c.avaliador = true; desenhar(); aoMudar(); } }));
          }
          det.appendChild(chips);
          var dica = c.avaliador ? AVALIADOR : NIVEIS.filter(function (n) { return n[0] === c.nivel; })[0].slice(1);
          det.appendChild(el('p', { class: 'pequeno suave', text: dica[0] + ': ' + dica[1] + '.' }));
          if (c.m.escopos && c.m.escopos.length) {
            var emp = el('div', { class: 'chips', role: 'group', 'aria-label': 'Empresa' });
            c.m.escopos.forEach(function (e) {
              emp.appendChild(el('button', { class: 'chip', type: 'button', 'data-escopo': e.id, 'aria-pressed': c.escopo === e.id ? 'true' : 'false', text: e.rotulo, onclick: function () { c.escopo = e.id; desenhar(); aoMudar(); } }));
            });
            det.appendChild(el('p', { class: 'pequeno', text: 'Qual empresa?' }));
            det.appendChild(emp);
          }
          card.appendChild(det);
        }
        grade.appendChild(card);
      });
    }
    desenhar();

    var ligadas = function () { return cartas.filter(function (c) { return c.ligado; }); };
    var api = {
      el: raiz,
      aoMudar: function (f) { aoMudar = f; },
      // Mensagem de erro (ou null) antes de enviar.
      erro: function () {
        if (!ligadas().length) return 'Clique em pelo menos um sistema.';
        var semEmpresa = ligadas().filter(function (c) { return c.m.escopos && c.m.escopos.length && !c.escopo; })[0];
        return semEmpresa ? 'Escolha a empresa em ' + (NOMES[semEmpresa.m.id] || semEmpresa.m.rotulo) + '.' : null;
      },
      resumo: function () {
        return ligadas().map(function (c) {
          var emp = c.escopo ? ' — ' + c.m.escopos.filter(function (e) { return e.id === c.escopo; })[0].rotulo : '';
          return (NOMES[c.m.id] || c.m.rotulo) + emp + ' (' + (c.avaliador ? AVALIADOR[0] : ROTULO_NIVEL[c.nivel]) + ')';
        });
      },
      // Itens do convite (sistema + permissão). O Hub deriva o papel nativo da permissão.
      itens: function () {
        var out = [];
        ligadas().forEach(function (c) {
          (JUNTOS[c.m.id] || [c.m.id]).forEach(function (id) {
            var i = { sistema: id, permissao: c.nivel };
            if (c.escopo) i.escopo = c.escopo;
            if (c.avaliador) i.papel = 'AVALIADOR';
            out.push(i);
          });
        });
        return out;
      },
      // Campos de conta_salvar para uma conta existente. Papel nativo só é mantido se o nível não mudou.
      conta: function () {
        var p = {}, pp = {}, ee = {};
        ligadas().forEach(function (c) {
          (JUNTOS[c.m.id] || [c.m.id]).forEach(function (id) {
            p[id] = c.nivel;
            if (c.avaliador) pp[id] = 'AVALIADOR';
            else if (papeis[id] && papeis[id] !== 'AVALIADOR' && c.nivelOriginal === c.nivel) pp[id] = papeis[id];
          });
          if (c.escopo) ee[c.m.id] = c.escopo;
        });
        return { permissoes: p, papeis: pp, escopos: ee, derivar_papeis: true };
      },
    };
    return api;
  };
})();
