/* Início: só os sistemas que a pessoa pode abrir. Um clique abre o sistema já logado. */
(function () {
  var el = Hub.el;
  Hub.registrar('inicio', {
    titulo: 'Início',
    menu: true,
    montar: function (raiz) {
      var abertos = Hub.abertos(), ids = Object.keys(abertos);
      var grade = el('div', { class: 'grade' });
      raiz.appendChild(el('h1', { text: 'Olá, ' + ((Hub.me.nome || '').split(' ')[0] || 'bem-vindo') + '!' }));
      raiz.appendChild(el('p', { class: 'suave', text: ids.length ? 'Escolha onde você quer entrar.' : 'Você ainda não tem acesso a nenhum sistema. Peça a quem cuida do Hub.' }));
      raiz.appendChild(grade);
      // Nomes dos 8 sistemas nativos; os cadastrados pelo conectivo já trazem o próprio nome.
      var nomes = { playground: 'Playground', clinica: 'Clínica', financeiro: 'Simulador Financeiro', rh: 'Gestão de Pessoas', porto: 'Porto Terapia', cacau: 'Cacau Show', painel: 'Mapeamento Comportamental', eventos: 'Eventos' };
      ids.forEach(function (id) {
        var s = (Hub.me.sistemas || []).filter(function (x) { return x.id === id; })[0];
        var b = el('button', { class: 'sis-btn', type: 'button', onclick: function () { Hub.ocupado(b, true, 'Abrindo…'); Hub.abrir(id).then(function (ok) { if (!ok) Hub.ocupado(b, false); }); } }, [
          Hub.icone(id, s && s.icone),
          el('span', { text: (s && s.rotulo) || nomes[id] || id }),
        ]);
        grade.appendChild(b);
      });
      // Tela do próprio Hub, primeira da grade. Só para quem pode ver o painel do plano.
      Hub.plano.acesso().then(function (pode) {
        if (pode) grade.insertBefore(el('button', { class: 'sis-btn', type: 'button', onclick: function () { Hub.ir('plano'); } }, [Hub.icone('plano'), el('span', { text: 'Plano 2027' })]), grade.firstChild);
      });
    },
  });
})();
