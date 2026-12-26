/* Leads do mapeamento gratuito (owner e quem tem linha em fa_leads_acesso): quem concluiu, por onde começar, WhatsApp em um toque e funil.
   Fala com behavior-test-admin usando a própria sessão do Hub; o servidor confere o acesso em toda chamada.
   Enquanto a tela está aberta, uma consulta leve (leads_resumo) roda a cada 30 s e a lista só recarrega se algo mudou. */
(function () {
  var el = Hub.el;
  var API = 'https://ivjvpdzsfjdpyabbzzuj.supabase.co/functions/v1/behavior-test-admin';
  var INTERVALO_MS = 30000;
  var ETAPAS = [['novo', 'Novo'], ['em_conversa', 'Em conversa'], ['agendado', 'Avaliação agendada'], ['convertido', 'Virou paciente'], ['sem_interesse', 'Não avançou']];
  var FILAS = [['fazer', 'Para fazer'], ['em_conversa', 'Em conversa'], ['agendado', 'Agendados'], ['convertido', 'Viraram pacientes'], ['sem_interesse', 'Não avançaram'], ['todos', 'Todos']];
  var RECENTE_MS = 48 * 3600e3;
  var montagem = 0;

  function api(dados) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + Hub.token() }, body: JSON.stringify(dados) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .catch(function () { return { ok: false, status: 0, data: { error: 'Sem conexão. Tente de novo.' } }; });
  }

  function podeVer() { return Hub.ehOwner() || !!(Hub.me && Hub.me.leads); }

  // Usado pelo Início: se a pessoa pode ver e quantas famílias esperam contato. Falha = sem contador e, para quem não é owner, sem cartão.
  Hub.leads = {
    pode: podeVer,
    consultar: function () {
      var me = Hub.me;
      return api({ action: 'leads_resumo' }).then(function (r) {
        if (r.ok && !podeVer() && Hub.me && Hub.me === me) { me.leads = true; Hub.menu(); }
        return { pode: r.ok || podeVer(), pendentes: r.ok ? r.data.novos + r.data.retornos : 0 };
      });
    },
  };

  function hojeBelem() { return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); }
  function concluidoEm(l) { return Date.parse(l.completed_at || l.created_at) || 0; }
  function retornoVencido(l) { return !!l.retorno_em && l.retorno_em <= hojeBelem() && (l.etapa === 'em_conversa' || l.etapa === 'agendado'); }
  function naFila(l, fila) {
    if (fila === 'todos') return true;
    if (fila === 'fazer') return l.etapa === 'novo' || retornoVencido(l);
    return l.etapa === fila;
  }
  function haQuanto(ms) {
    var min = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (min < 2) return 'agora mesmo';
    if (min < 60) return 'há ' + min + ' min';
    var h = Math.floor(min / 60);
    if (h < 24) return 'há ' + h + ' h';
    var d = Math.floor(h / 24);
    return d === 1 ? 'há 1 dia' : 'há ' + d + ' dias';
  }
  function dataBr(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  function semAcento(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function linkWhats(l, texto) {
    var d = String(l.guardian_phone || '').replace(/\D/g, '');
    if (!d) return null;
    if (d.length <= 11) d = '55' + d;
    return 'https://wa.me/' + d + (texto ? '?text=' + encodeURIComponent(texto) : '');
  }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  Hub.registrar('leads', {
    titulo: 'Leads do mapeamento',
    menu: true,
    pode: podeVer,
    montar: function (raiz, q) {
      var eu = ++montagem;
      var leads = [], marca = null, fila = 'fazer', termo = '', mexendo = {}, consultando = false;
      var destaque = q.id || null;

      var resumo = el('p', { class: 'suave', role: 'status', text: 'Carregando os leads…' });
      var novidade = el('div', { class: 'leads-novidade', role: 'status', hidden: true }, [
        el('span', { text: 'A lista mudou.' }),
        el('button', { class: 'btn sec', type: 'button', text: 'Atualizar', onclick: function () { mexendo = {}; carregar(); } }),
      ]);
      var filas = el('div', { class: 'chips', role: 'group', 'aria-label': 'Filas de leads' });
      var busca = el('input', { id: 'leads-busca', type: 'search', placeholder: 'Buscar por nome, telefone ou e-mail', 'aria-label': 'Buscar lead', autocomplete: 'off', oninput: function () { termo = semAcento(busca.value.trim()); listar(); } });
      var lista = el('div', { class: 'leads-lista', 'aria-busy': 'true' });
      raiz.appendChild(el('h1', { text: 'Leads do mapeamento' }));
      raiz.appendChild(resumo);
      raiz.appendChild(filas);
      raiz.appendChild(el('div', { class: 'busca-sis leads-busca' }, [busca]));
      raiz.appendChild(novidade);
      raiz.appendChild(lista);

      function viva() { return eu === montagem && raiz.contains(lista); }

      function carregar() {
        return Promise.all([api({ action: 'leads_resumo' }), api({ action: 'list_leads_enriquecido', limit: 200 })]).then(function (rs) {
          if (!viva()) return;
          var r = rs[1];
          lista.removeAttribute('aria-busy');
          if (r.status === 401) { Hub.limpar(); Hub.avisar('Sua sessão terminou. Entre de novo.'); Hub.ir('entrar'); return; }
          if (!r.ok) {
            resumo.textContent = '';
            var tentar = el('button', { class: 'btn', type: 'button', text: 'Tentar de novo', onclick: function () { Hub.ocupado(tentar, true, 'Carregando…'); carregar(); } });
            lista.replaceChildren(el('div', { class: 'cartao' }, [el('div', { class: 'erro', role: 'alert', text: r.status === 403 ? 'Seu acesso não inclui os leads.' : r.data.error || 'Os leads não carregaram agora.' }),
              r.status === 403 ? el('a', { class: 'btn', href: '#inicio', text: 'Voltar ao Início' }) : tentar]));
            return;
          }
          // A marca é lida junto com a lista: se algo entrar no meio, a próxima consulta percebe.
          if (Hub.me && !podeVer()) { Hub.me.leads = true; Hub.menu(); }
          marca = rs[0].ok ? rs[0].data.marca : null;
          leads = r.data.leads || [];
          novidade.hidden = true;
          if (destaque) {
            var alvo = leads.filter(function (l) { return l.id === destaque; })[0];
            if (alvo && !naFila(alvo, fila)) fila = 'todos';
          }
          desenhar();
          if (destaque) {
            var c = lista.querySelector('[data-lead="' + CSS.escape(destaque) + '"]');
            if (c) { c.classList.add('destaque'); c.querySelector('details').open = true; c.scrollIntoView({ block: 'center' }); }
            destaque = null;
          }
        });
      }

      function vigiar() {
        if (!viva()) { clearInterval(relogio); document.removeEventListener('visibilitychange', vigiar); return; }
        if (document.hidden || consultando || marca === null) return;
        consultando = true;
        api({ action: 'leads_resumo' }).then(function (r) {
          consultando = false;
          if (!viva() || !r.ok || r.data.marca === marca) return;
          // Não troca a lista debaixo de quem está escrevendo ou lendo uma ficha.
          if (Object.keys(mexendo).length || lista.querySelector('details[open]')) novidade.hidden = false;
          else carregar();
        });
      }
      var relogio = setInterval(vigiar, INTERVALO_MS);
      document.addEventListener('visibilitychange', vigiar);

      function desenhar() {
        var novos = leads.filter(function (l) { return l.etapa === 'novo'; }).length;
        var retornos = leads.filter(retornoVencido).length;
        var pacientes = leads.filter(function (l) { return l.etapa === 'convertido'; }).length;
        resumo.textContent = [plural(novos, 'família sem contato', 'famílias sem contato'), plural(retornos, 'retorno para hoje', 'retornos para hoje'), plural(pacientes, 'virou paciente', 'viraram pacientes')].join(' · ');
        filas.replaceChildren.apply(filas, FILAS.map(function (f) {
          var n = leads.filter(function (l) { return naFila(l, f[0]); }).length;
          return el('button', { class: 'chip', type: 'button', 'data-fila': f[0], 'aria-pressed': String(f[0] === fila), text: f[1] + ' (' + n + ')', onclick: function () { fila = f[0]; desenhar(); filas.querySelector('[data-fila="' + fila + '"]').focus(); } });
        }));
        listar();
      }

      function listar() {
        var digitos = termo.replace(/\D/g, '');
        var visiveis = leads.filter(function (l) {
          if (!termo) return naFila(l, fila);
          return semAcento([l.guardian_name, l.child_first_name, l.guardian_email].join(' ')).indexOf(termo) >= 0
            || (digitos.length >= 3 && String(l.guardian_phone || '').replace(/\D/g, '').indexOf(digitos) >= 0);
        });
        // O servidor já põe atenção especial primeiro. Na fila de trabalho, retorno combinado e quem acabou de responder passam à frente.
        function peso(l) { return retornoVencido(l) ? 0 : Date.now() - concluidoEm(l) < RECENTE_MS ? 1 : 2; }
        if (fila === 'fazer' && !termo) visiveis = visiveis.map(function (l, i) { return [l, i]; }).sort(function (a, b) { return peso(a[0]) - peso(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
        lista.replaceChildren.apply(lista, visiveis.length ? visiveis.map(cartao) : [
          el('p', { class: 'cartao suave', text: termo ? 'Nenhum lead encontrado para essa busca.' : fila === 'fazer' ? 'Tudo em dia: nenhuma família esperando contato.' : 'Nenhum lead nesta fila.' }),
        ]);
      }

      function salvar(l, dados) {
        return api(Object.assign({ action: 'atualizar_lead', lead_id: l.id }, dados)).then(function (r) {
          if (!r.ok) { Hub.avisar(r.data.error || 'Não foi possível salvar.'); return false; }
          Object.assign(l, r.data.lead);
          // A própria mudança altera a marca: relê para não acusar novidade à toa.
          api({ action: 'leads_resumo' }).then(function (x) { if (x.ok && novidade.hidden) marca = x.data.marca; });
          return true;
        });
      }

      function cartao(l) {
        var a = l.abordagem || {}, cruz = l.cruzamento || {}, clin = cruz.clinica;
        var mensagens = a.mensagens || [], areas = (Array.isArray(l.results) ? l.results : []).filter(function (x) { return x && (x.tier === 'tier2' || x.tier === 'tier3'); })
          .sort(function (x, y) { return x.tier === y.tier ? 0 : x.tier === 'tier3' ? -1 : 1; });

        var selos = el('div', { class: 'leads-selos' });
        areas.forEach(function (x) { selos.appendChild(el('span', { class: 'estado ' + (x.tier === 'tier3' ? 'ruim' : 'leads-olhar'), text: (x.name || x.key) + (x.tier === 'tier3' ? ': atenção especial' : ': olhar de perto') })); });
        if (!areas.length) selos.appendChild(el('span', { class: 'estado bom', text: 'Fluindo bem' }));
        if (clin && clin.e_da_clinica) selos.appendChild(el('span', { class: 'estado', text: 'Clínica: ' + (clin.andamento || 'já é da casa') }));
        if (cruz.playground && cruz.playground.foi) selos.appendChild(el('span', { class: 'estado', text: 'Playground: ' + plural(cruz.playground.visitas, 'visita', 'visitas') }));
        if (retornoVencido(l)) selos.appendChild(el('span', { class: 'estado leads-olhar', text: 'Retorno combinado para ' + dataBr(l.retorno_em) }));

        var etapa = el('select', { id: 'etapa-' + l.id, onchange: function () { mudarEtapa(etapa.value); } },
          ETAPAS.map(function (e) { return el('option', { value: e[0], selected: e[0] === l.etapa, text: e[1] }); }));
        function mudarEtapa(nova, aviso) {
          etapa.disabled = true;
          return salvar(l, { etapa: nova }).then(function (ok) {
            etapa.disabled = false;
            etapa.value = l.etapa;
            if (!ok) return;
            Hub.avisar(aviso || 'Etapa salva.');
            // Com a ficha aberta o cartão fica no lugar; os contadores acompanham.
            if (viva() && !Object.keys(mexendo).length && !lista.querySelector('details[open]')) desenhar();
          });
        }

        var whats = linkWhats(l, mensagens[0]);
        var botao = whats && el('a', { class: 'btn', href: whats, target: '_blank', rel: 'noopener', text: 'Chamar no WhatsApp', onclick: function () {
          if (l.etapa === 'novo') mudarEtapa('em_conversa', 'Movido para Em conversa.');
        } });

        var notas = el('textarea', { id: 'notas-' + l.id, rows: '3', maxlength: '4000', oninput: function () { mexendo[l.id] = 1; } });
        notas.value = l.admin_notes || '';
        var retorno = el('input', { id: 'retorno-' + l.id, type: 'date', value: l.retorno_em || '', oninput: function () { mexendo[l.id] = 1; } });
        var guardar = el('button', { class: 'btn sec', type: 'button', text: 'Salvar anotação', onclick: function () {
          Hub.ocupado(guardar, true, 'Salvando…');
          salvar(l, { notas: notas.value, retorno_em: retorno.value }).then(function (ok) {
            Hub.ocupado(guardar, false);
            if (ok) { delete mexendo[l.id]; Hub.avisar('Anotação salva.'); }
          });
        } });

        var origem = [l.utm_source, l.utm_campaign].filter(Boolean).join(' / ');
        var ficha = el('details', { class: 'leads-ficha' }, [
          el('summary', { text: 'Ver ficha, roteiro e anotações' }),
          a.resumo && el('p', { text: a.resumo }),
          (a.avisos || []).length ? el('ul', { class: 'leads-avisos' }, a.avisos.map(function (t) { return el('li', { text: t }); })) : null,
          mensagens.length ? el('h3', { text: 'Roteiro de conversa' }) : null,
          mensagens.length ? el('ol', { class: 'leads-roteiro' }, mensagens.map(function (m) {
            return el('li', {}, [el('p', { text: m }), el('button', { class: 'link pequeno', type: 'button', text: 'Copiar', onclick: function () {
              navigator.clipboard.writeText(m).then(function () { Hub.avisar('Mensagem copiada.'); }, function () { Hub.avisar('Não foi possível copiar.'); });
            } })]);
          })) : null,
          el('p', { class: 'pequeno suave' }, [
            l.guardian_email && el('a', { href: 'mailto:' + l.guardian_email, text: l.guardian_email }),
            (l.guardian_email && origem ? ' · ' : '') + (origem ? 'Origem: ' + origem : ''),
          ]),
          el('div', { class: 'dois' }, [
            el('div', { class: 'campo' }, [el('label', { for: 'notas-' + l.id, text: 'Anotações' }), notas]),
            el('div', { class: 'campo' }, [el('label', { for: 'retorno-' + l.id, text: 'Retornar em' }), retorno, el('span', { class: 'dica', text: 'No dia, a família volta para a fila Para fazer.' })]),
          ]),
          guardar,
        ]);

        return el('article', { class: 'cartao leads-cartao', 'data-lead': l.id }, [
          el('div', { class: 'leads-topo' }, [
            el('div', {}, [
              el('h2', { text: l.guardian_name || 'Sem nome' }),
              el('p', { class: 'suave' , text: (l.child_first_name || 'Criança') + (l.child_age_range ? ', ' + l.child_age_range + ' anos' : '') + ' · concluiu ' + haQuanto(concluidoEm(l)) }),
            ]),
            el('div', { class: 'campo leads-etapa' }, [el('label', { for: 'etapa-' + l.id, text: 'Etapa' }), etapa]),
          ]),
          selos,
          el('div', { class: 'acoes' }, [botao]),
          ficha,
        ]);
      }

      carregar();
    },
  });
})();
