/* SEO (só owner): auditoria do site, velocidade (PageSpeed) e acesso dos robôs de IA.
   Regras da auditoria adaptadas do OpenSEO (https://github.com/every-app/open-seo, licença MIT,
   (c) 2026 Ben Senescu): src/server/lib/audit/issues/page-reporters.ts e multipage.ts.
   Roda no navegador: o host gestao. serve o MESMO deploy do site, então as páginas são lidas
   na mesma origem, sem servidor, sem chave e sem custo. Pesquisa de palavras-chave, ranking e
   backlinks do OpenSEO dependem da DataForSEO (paga por uso) e ficam para uma segunda fase. */
(function () {
  var el = Hub.el;
  var SITE = 'https://institutofacaamigos.com.br';
  var MAX_PAGINAS = 150, PARALELO = 4, MAX_LINKS_CONFERIR = 80;
  var GUARDA = 'fa_seo_ultima_auditoria', GUARDA_PSI = 'fa_seo_psi_chave';

  // Limites iguais aos do OpenSEO (page-reporters.ts).
  var TITULO_MAX = 60, TITULO_MIN = 10, DESC_MAX = 160, DESC_MIN = 70, POUCO_TEXTO = 150, LENTO_MS = 1500;

  // tipo -> [gravidade, rótulo, como resolver]
  var TIPOS = {
    'pagina-quebrada': ['erro', 'Página quebrada (4xx/5xx)', 'Corrija o endereço ou tire a página do sitemap.'],
    'sem-titulo': ['erro', 'Sem <title>', 'Todo endereço precisa de um título único.'],
    'sem-descricao': ['erro', 'Sem meta description', 'Escreva de 70 a 160 caracteres que façam a pessoa clicar.'],
    'sem-h1': ['erro', 'Sem H1', 'Cada página precisa de um título principal (H1).'],
    'noindex': ['erro', 'Marcada como noindex', 'Se a página deve aparecer no Google, tire o noindex. Se não deve, tire do sitemap.'],
    'link-interno-quebrado': ['erro', 'Link interno quebrado', 'Troque o link pelo endereço certo.'],
    'canonical-diferente': ['aviso', 'Canonical aponta para outro endereço', 'Confira se é de propósito; se não for, o canonical deve ser o próprio endereço.'],
    'sem-canonical': ['aviso', 'Sem canonical', 'Adicione <link rel="canonical"> com o endereço da própria página.'],
    'titulo-longo': ['aviso', 'Título com mais de 60 caracteres', 'O Google corta títulos longos. Deixe a palavra principal no começo.'],
    'titulo-curto': ['aviso', 'Título com menos de 10 caracteres', 'Use um título que diga o que a página oferece.'],
    'descricao-longa': ['aviso', 'Descrição com mais de 160 caracteres', 'O Google corta o excesso. Encurte.'],
    'descricao-curta': ['aviso', 'Descrição com menos de 70 caracteres', 'Aproveite o espaço para convencer o clique.'],
    'varios-h1': ['aviso', 'Mais de um H1', 'Deixe um só H1 e passe os outros para H2.'],
    'pulo-de-titulo': ['aviso', 'Hierarquia de títulos pula nível', 'Ex.: de H2 direto para H4. Use a ordem H1 > H2 > H3.'],
    'pouco-texto': ['aviso', 'Pouco texto (menos de 150 palavras)', 'Páginas finas raramente ranqueiam. Responda as dúvidas da família.'],
    'imagem-sem-alt': ['aviso', 'Imagens sem texto alternativo', 'Descreva cada imagem no alt (ajuda o Google e leitores de tela).'],
    'titulo-duplicado': ['aviso', 'Título repetido em outra página', 'Cada página precisa de um título próprio.'],
    'descricao-duplicada': ['aviso', 'Descrição repetida em outra página', 'Cada página precisa de uma descrição própria.'],
    'redireciona': ['aviso', 'Endereço do sitemap redireciona', 'Ponha no sitemap o endereço final, sem redirecionamento.'],
    'orfa': ['aviso', 'Página órfã (nenhum link interno chega nela)', 'Linke a página a partir de outra do site.'],
    'sem-og': ['info', 'Sem imagem de compartilhamento (og:image)', 'Sem ela o WhatsApp e o Instagram mostram o link sem foto.'],
    'sem-schema': ['info', 'Sem dados estruturados (JSON-LD)', 'Schema ajuda o Google e as IAs a entenderem a página.'],
    'resposta-lenta': ['info', 'Resposta lenta (mais de 1,5 s)', 'Pode ser rede no momento do teste. Repita antes de mexer.'],
    'sem-links': ['info', 'Sem links para outras páginas', 'Ligue a página ao resto do site.'],
  };
  var PESO = { erro: 0, aviso: 1, info: 2 };
  var ROTULO_GRAV = { erro: 'Erro', aviso: 'Atenção', info: 'Melhoria' };

  var ROBOS = [
    ['Googlebot', 'Google (busca)'], ['Bingbot', 'Bing e Copilot'], ['Google-Extended', 'Gemini e AI Overviews'],
    ['GPTBot', 'ChatGPT (treino)'], ['OAI-SearchBot', 'ChatGPT (busca)'], ['ChatGPT-User', 'ChatGPT (quando alguém pede)'],
    ['ClaudeBot', 'Claude'], ['PerplexityBot', 'Perplexity'], ['CCBot', 'Common Crawl'], ['Applebot-Extended', 'Apple Intelligence'],
  ];

  Hub.registrar('seo', {
    titulo: 'SEO',
    menu: true,
    dono: true,
    montar: function (raiz, q) {
      raiz.appendChild(el('h1', { text: 'SEO do site' }));
      raiz.appendChild(el('p', { class: 'suave', text: 'Só os donos veem esta tela. Ferramentas do OpenSEO adaptadas para o institutofacaamigos.com.br.' }));
      var abas = [['auditoria', 'Auditoria do site'], ['velocidade', 'Velocidade'], ['ia', 'Robôs de IA'], ['mais', 'Palavras-chave e ranking']];
      var atual = q.aba && abas.some(function (a) { return a[0] === q.aba; }) ? q.aba : 'auditoria';
      var nav = el('div', { class: 'chips', role: 'group', 'aria-label': 'Ferramentas de SEO' });
      abas.forEach(function (a) {
        nav.appendChild(el('button', { class: 'chip', type: 'button', 'aria-pressed': a[0] === atual ? 'true' : 'false', text: a[1], onclick: function () { Hub.ir('seo', { aba: a[0] }); } }));
      });
      raiz.appendChild(nav);
      var corpo = el('div', { class: 'seo-corpo' });
      raiz.appendChild(corpo);
      ({ auditoria: telaAuditoria, velocidade: telaVelocidade, ia: telaIA, mais: telaMais })[atual](corpo);
    },
  });

  // ---------- utilidades ----------
  function caminho(u) { try { var x = new URL(u, SITE); return (x.pathname.replace(/\/+$/, '') || '/') + x.search; } catch (e) { return null; } }
  function local(p) { return location.origin + p; }
  function publico(p) { return SITE + (p === '/' ? '/' : p); }
  function ehInterno(href) {
    try { var x = new URL(href, SITE); return x.host === 'institutofacaamigos.com.br' || x.host === location.host; } catch (e) { return false; }
  }
  function ehArquivo(p) { return /\.[a-z0-9]{2,5}$/i.test(p.split('?')[0]); }
  function baixar(nome, texto, tipo) {
    var a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: tipo })), download: nome });
    document.body.appendChild(a); a.click(); a.remove();
  }
  function lerGuardado(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modo privado */ } }

  function emLotes(itens, n, fn, aoAvancar) {
    var i = 0, feitos = 0, saida = new Array(itens.length);
    return new Promise(function (ok) {
      if (!itens.length) return ok(saida);
      function proximo() {
        if (i >= itens.length) return;
        var k = i++;
        fn(itens[k]).then(function (r) { saida[k] = r; }, function () { saida[k] = null; }).then(function () {
          feitos++; if (aoAvancar) aoAvancar(feitos, itens.length);
          if (feitos === itens.length) ok(saida); else proximo();
        });
      }
      for (var j = 0; j < Math.min(n, itens.length); j++) proximo();
    });
  }

  // ---------- auditoria ----------
  function telaAuditoria(corpo) {
    var ultima = lerGuardado(GUARDA);
    var cartao = el('div', { class: 'cartao' }, [
      el('h2', { text: 'Auditoria técnica' }),
      el('p', { text: 'Lê todas as páginas do sitemap e confere título, descrição, H1, canonical, noindex, imagens sem alt, texto, links quebrados, páginas órfãs e conteúdo repetido.' }),
      el('p', { class: 'pequeno suave', text: 'Leva cerca de 1 minuto. Não gasta nada e não muda o site.' }),
    ]);
    var progresso = el('p', { class: 'pequeno', role: 'status', 'aria-live': 'polite' });
    var resultado = el('div');
    var btn = el('button', { class: 'btn', type: 'button', text: 'Rodar auditoria', onclick: function () {
      Hub.ocupado(btn, true, 'Auditando…');
      resultado.textContent = '';
      auditar(function (msg) { progresso.textContent = msg; }).then(function (rel) {
        Hub.ocupado(btn, false);
        progresso.textContent = '';
        var antes = lerGuardado(GUARDA);
        guardar(GUARDA, rel);
        mostrarRelatorio(resultado, rel, antes);
      }, function (e) {
        Hub.ocupado(btn, false);
        progresso.textContent = '';
        resultado.appendChild(el('div', { class: 'erro', text: (e && e.message) || 'Não foi possível auditar agora.' }));
      });
    } });
    cartao.appendChild(el('div', { class: 'acoes' }, [btn]));
    cartao.appendChild(progresso);
    corpo.appendChild(cartao);
    corpo.appendChild(resultado);
    if (ultima) mostrarRelatorio(resultado, ultima, null);
  }

  function lerSitemap() {
    return fetch('/sitemap.xml', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Não consegui ler o sitemap.xml (' + r.status + ').');
      return r.text();
    }).then(function (xml) {
      var doc = new DOMParser().parseFromString(xml, 'application/xml');
      var locs = [].map.call(doc.getElementsByTagName('loc'), function (n) { return n.textContent.trim(); });
      var vistos = {};
      return locs.map(caminho).filter(function (p) { if (!p || vistos[p]) return false; vistos[p] = 1; return true; });
    });
  }

  function lerPagina(p) {
    var t0 = performance.now();
    return fetch(local(p), { cache: 'no-store', credentials: 'omit' }).then(function (r) {
      var ms = Math.round(performance.now() - t0);
      var tipo = r.headers.get('content-type') || '';
      var final = caminho(r.url.replace(location.origin, SITE));
      if (!/text\/html/.test(tipo) || !r.ok) return { caminho: p, status: r.status, ms: ms, html: false, final: final };
      return r.text().then(function (html) {
        var pg = analisar(html, p);
        pg.status = r.status; pg.ms = ms; pg.final = final; pg.redirecionou = r.redirected && final !== p;
        return pg;
      });
    }, function () { return { caminho: p, status: 0, ms: 0, html: false }; });
  }

  // Equivalente ao page-analyzer.ts do OpenSEO, com DOMParser.
  function analisar(html, p) {
    var d = new DOMParser().parseFromString(html, 'text/html');
    var meta = function (sel) { var n = d.querySelector(sel); return n ? (n.getAttribute('content') || '').trim() : null; };
    var canon = d.querySelector('link[rel="canonical"]');
    var h1s = [].map.call(d.querySelectorAll('h1'), function (h) { return h.textContent.replace(/\s+/g, ' ').trim(); });
    var ordem = [].map.call(d.querySelectorAll('h1,h2,h3,h4,h5,h6'), function (h) { return +h.tagName.slice(1); });
    var imgs = d.querySelectorAll('img');
    var semAlt = [].filter.call(imgs, function (i) { return !i.hasAttribute('alt'); }).length;
    var links = {};
    [].forEach.call(d.querySelectorAll('a[href]'), function (a) {
      var h = a.getAttribute('href');
      if (/^(javascript:|mailto:|tel:|#|https?:\/\/wa\.me|https?:\/\/api\.whatsapp)/i.test(h)) return;
      if (!ehInterno(h)) return;
      var c = caminho(h); if (c) links[c.split('#')[0]] = 1;
    });
    [].forEach.call(d.querySelectorAll('script,style,noscript,svg,template'), function (n) { n.remove(); });
    var texto = d.body ? d.body.textContent.replace(/\s+/g, ' ').trim() : '';
    var robots = (meta('meta[name="robots" i]') || '').toLowerCase();
    return {
      caminho: p, html: true,
      titulo: d.title ? d.title.trim() : '',
      descricao: meta('meta[name="description" i]'),
      canonical: canon ? canon.getAttribute('href') : null,
      robots: robots, indexavel: robots.indexOf('noindex') < 0,
      og: !!meta('meta[property="og:image"]'),
      schema: !!d.querySelector('script[type="application/ld+json"]') || /application\/ld\+json/.test(html),
      h1: h1s.length, ordem: ordem,
      imagens: imgs.length, semAlt: semAlt,
      palavras: texto ? texto.split(' ').length : 0,
      links: Object.keys(links),
    };
  }

  function problemasDaPagina(pg) {
    var out = [];
    var add = function (tipo, det) { out.push({ tipo: tipo, caminho: pg.caminho, det: det || '' }); };
    if (!pg.status || pg.status >= 400) { add('pagina-quebrada', 'status ' + (pg.status || 'sem resposta')); return out; }
    if (pg.redirecionou) add('redireciona', 'vai para ' + pg.final);
    if (pg.ms > LENTO_MS) add('resposta-lenta', pg.ms + ' ms');
    if (!pg.html) return out;
    // O host gestao. manda X-Robots-Tag noindex em tudo de propósito; aqui só vale o meta robots da página.
    if (!pg.indexavel) add('noindex', pg.robots);
    if (!pg.canonical) add('sem-canonical');
    else if (caminho(pg.canonical) !== (pg.final || pg.caminho)) add('canonical-diferente', pg.canonical);
    if (!pg.titulo) add('sem-titulo');
    else if (pg.titulo.length > TITULO_MAX) add('titulo-longo', pg.titulo.length + ' caracteres: ' + pg.titulo);
    else if (pg.titulo.length < TITULO_MIN) add('titulo-curto', pg.titulo);
    if (!pg.descricao) add('sem-descricao');
    else if (pg.descricao.length > DESC_MAX) add('descricao-longa', pg.descricao.length + ' caracteres');
    else if (pg.descricao.length < DESC_MIN) add('descricao-curta', pg.descricao.length + ' caracteres: ' + pg.descricao);
    if (pg.h1 === 0) add('sem-h1');
    else if (pg.h1 > 1) add('varios-h1', pg.h1 + ' H1');
    for (var i = 1; i < pg.ordem.length; i++) if (pg.ordem[i] > pg.ordem[i - 1] + 1) { add('pulo-de-titulo', 'H' + pg.ordem[i - 1] + ' → H' + pg.ordem[i]); break; }
    if (pg.indexavel && pg.palavras < POUCO_TEXTO) add('pouco-texto', pg.palavras + ' palavras');
    if (pg.semAlt) add('imagem-sem-alt', pg.semAlt + ' de ' + pg.imagens);
    if (!pg.og) add('sem-og');
    if (!pg.schema) add('sem-schema');
    if (pg.indexavel && !pg.links.length) add('sem-links');
    return out;
  }

  function auditar(avisar) {
    avisar('Lendo o sitemap…');
    return lerSitemap().then(function (caminhos) {
      var cortado = caminhos.length > MAX_PAGINAS;
      caminhos = caminhos.slice(0, MAX_PAGINAS);
      return emLotes(caminhos, PARALELO, lerPagina, function (f, t) { avisar('Lendo páginas: ' + f + ' de ' + t); }).then(function (paginas) {
        paginas = paginas.filter(Boolean);
        var problemas = [];
        paginas.forEach(function (pg) { problemas = problemas.concat(problemasDaPagina(pg)); });

        // Entre páginas (multipage.ts): repetidos, órfãs e links internos quebrados.
        var ok = paginas.filter(function (pg) { return pg.html && pg.indexavel; });
        [['titulo', 'titulo-duplicado'], ['descricao', 'descricao-duplicada']].forEach(function (par) {
          var grupos = {};
          ok.forEach(function (pg) { var v = (pg[par[0]] || '').trim().toLowerCase(); if (v) (grupos[v] = grupos[v] || []).push(pg.caminho); });
          Object.keys(grupos).forEach(function (v) {
            var g = grupos[v]; if (g.length < 2) return;
            g.forEach(function (c) { problemas.push({ tipo: par[1], caminho: c, det: 'igual a ' + g.filter(function (x) { return x !== c; }).join(', ') }); });
          });
        });
        var recebe = {}, conhecidos = {};
        paginas.forEach(function (pg) { conhecidos[pg.caminho] = pg.status; if (pg.final) conhecidos[pg.final] = pg.status; });
        var origens = {};
        paginas.forEach(function (pg) {
          (pg.links || []).forEach(function (l) {
            if (l !== pg.caminho) recebe[l] = 1;
            (origens[l] = origens[l] || []).push(pg.caminho);
          });
        });
        ok.forEach(function (pg) { if (pg.caminho !== '/' && !recebe[pg.caminho]) problemas.push({ tipo: 'orfa', caminho: pg.caminho, det: '' }); });

        var aConferir = Object.keys(origens).filter(function (l) { return !(l in conhecidos) && !ehArquivo(l); }).slice(0, MAX_LINKS_CONFERIR);
        return emLotes(aConferir, PARALELO, function (l) {
          return fetch(local(l), { method: 'HEAD', cache: 'no-store', credentials: 'omit' }).then(function (r) { return [l, r.status]; }, function () { return [l, 0]; });
        }, function (f, t) { avisar('Conferindo links internos fora do sitemap: ' + f + ' de ' + t); }).then(function (res) {
          res.filter(Boolean).forEach(function (x) {
            if (x[1] && x[1] < 400) return;
            origens[x[0]].forEach(function (de) { problemas.push({ tipo: 'link-interno-quebrado', caminho: de, det: x[0] + ' (status ' + (x[1] || 'sem resposta') + ')' }); });
          });
          var comErro = {};
          problemas.forEach(function (pb) { if (TIPOS[pb.tipo][0] === 'erro') comErro[pb.caminho] = 1; });
          return {
            quando: new Date().toISOString(),
            paginas: paginas.length, cortado: cortado,
            saudavel: Math.round(100 * (paginas.length - Object.keys(comErro).length) / Math.max(1, paginas.length)),
            problemas: problemas,
            resumo: paginas.map(function (pg) { return { c: pg.caminho, s: pg.status, t: pg.titulo || '', d: (pg.descricao || '').length, w: pg.palavras || 0 }; }),
          };
        });
      });
    });
  }

  function mostrarRelatorio(alvo, rel, antes) {
    alvo.textContent = '';
    var conta = { erro: 0, aviso: 0, info: 0 };
    rel.problemas.forEach(function (p) { conta[TIPOS[p.tipo][0]]++; });
    var quando = new Date(rel.quando).toLocaleString('pt-BR');
    var comparar = '';
    if (antes && antes.quando !== rel.quando) {
      var dif = rel.problemas.length - antes.problemas.length;
      comparar = dif === 0 ? ' Mesmo total da auditoria anterior.' : dif < 0 ? ' ' + (-dif) + ' a menos que a anterior.' : ' ' + dif + ' a mais que a anterior.';
    }
    alvo.appendChild(el('div', { class: 'resumo' }, [
      el('div', { class: 'seo-nota' }, [el('span', { class: 'seo-num', text: rel.saudavel + '%' }), el('span', { text: ' das ' + rel.paginas + ' páginas sem erro' })]),
      el('p', { class: 'pequeno', text: conta.erro + ' erros, ' + conta.aviso + ' pontos de atenção e ' + conta.info + ' melhorias. Auditoria de ' + quando + '.' + comparar }),
      rel.cortado ? el('p', { class: 'pequeno', text: 'O sitemap tem mais de ' + MAX_PAGINAS + ' endereços; li só os primeiros.' }) : null,
    ]));

    var grupos = {};
    rel.problemas.forEach(function (p) { (grupos[p.tipo] = grupos[p.tipo] || []).push(p); });
    var tipos = Object.keys(grupos).sort(function (a, b) { return PESO[TIPOS[a][0]] - PESO[TIPOS[b][0]] || grupos[b].length - grupos[a].length; });
    if (!tipos.length) alvo.appendChild(el('div', { class: 'ok', text: 'Nenhum problema encontrado.' }));
    var cartao = el('div', { class: 'cartao' });
    tipos.forEach(function (t) {
      var info = TIPOS[t], itens = grupos[t];
      var lista = el('ul', { class: 'seo-lista' });
      itens.forEach(function (p) {
        lista.appendChild(el('li', {}, [
          el('a', { href: publico(p.caminho), target: '_blank', rel: 'noopener', text: p.caminho }),
          p.det ? el('span', { class: 'suave', text: ' · ' + p.det }) : null,
        ]));
      });
      cartao.appendChild(el('details', { class: 'seo-item' }, [
        el('summary', {}, [
          el('span', { class: 'estado ' + ({ erro: 'ruim', aviso: 'seo-atencao', info: '' })[info[0]], text: ROTULO_GRAV[info[0]] }),
          el('span', { class: 'nome', text: ' ' + info[1] + ' (' + itens.length + ')' }),
        ]),
        el('p', { class: 'pequeno suave', text: info[2] }),
        lista,
      ]));
    });
    if (tipos.length) alvo.appendChild(cartao);
    alvo.appendChild(el('div', { class: 'acoes' }, [
      el('button', { class: 'btn sec', type: 'button', text: 'Baixar problemas (CSV)', onclick: function () {
        var linhas = [['gravidade', 'problema', 'pagina', 'detalhe']].concat(rel.problemas.map(function (p) { return [ROTULO_GRAV[TIPOS[p.tipo][0]], TIPOS[p.tipo][1], publico(p.caminho), p.det]; }));
        baixar('auditoria-seo-' + rel.quando.slice(0, 10) + '.csv', '\ufeff' + linhas.map(function (l) { return l.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n'), 'text/csv');
      } }),
    ]));
  }

  // ---------- velocidade (PageSpeed Insights, grátis) ----------
  function telaVelocidade(corpo) {
    var chave = lerGuardado(GUARDA_PSI) || '';
    var cartao = el('div', { class: 'cartao' }, [
      el('h2', { text: 'Velocidade e Core Web Vitals' }),
      el('p', { text: 'Roda o Lighthouse do Google na página escolhida, no celular e no computador. Os mesmos números que o OpenSEO mostra na auditoria.' }),
    ]);
    var sel = el('input', { id: 'seo-url', type: 'text', value: '/clinica', list: 'seo-sugestoes', autocomplete: 'off' });
    var dl = el('datalist', { id: 'seo-sugestoes' });
    ['/', '/clinica', '/playground', '/circuito', '/mapeamento', '/planos', '/aprender', '/autismo', '/tdah'].forEach(function (p) { dl.appendChild(el('option', { value: p })); });
    cartao.appendChild(el('div', { class: 'campo' }, [el('label', { for: 'seo-url', text: 'Página (caminho do site)' }), sel, dl]));
    var campoChave = el('input', { id: 'seo-chave', type: 'password', value: chave, autocomplete: 'off', placeholder: 'opcional' });
    cartao.appendChild(el('details', { class: 'pequeno' }, [
      el('summary', { text: 'Chave da API do PageSpeed (opcional)' }),
      el('div', { class: 'campo' }, [
        el('label', { for: 'seo-chave', text: 'Chave do Google Cloud' }), campoChave,
        el('span', { class: 'dica', text: 'Sem chave funciona, mas o Google limita o uso. A chave fica só neste navegador. Restrinja-a ao domínio gestao.institutofacaamigos.com.br.' }),
      ]),
    ]));
    var saida = el('div');
    var btn = el('button', { class: 'btn', type: 'button', text: 'Medir', onclick: function () {
      var p = caminho(sel.value.trim() || '/');
      if (!p) return Hub.avisar('Caminho inválido.');
      guardar(GUARDA_PSI, campoChave.value.trim());
      Hub.ocupado(btn, true, 'Medindo (até 1 min)…');
      saida.textContent = '';
      Promise.all(['mobile', 'desktop'].map(function (e) { return psi(publico(p), e, campoChave.value.trim()); })).then(function (rs) {
        Hub.ocupado(btn, false);
        rs.forEach(function (r, i) { saida.appendChild(cartaoPSI(i ? 'Computador' : 'Celular', r)); });
      });
    } });
    cartao.appendChild(el('div', { class: 'acoes' }, [btn]));
    corpo.appendChild(cartao);
    corpo.appendChild(saida);
  }

  function psi(url, estrategia, chave) {
    var q = 'url=' + encodeURIComponent(url) + '&strategy=' + estrategia + '&locale=pt_BR' +
      ['performance', 'seo', 'accessibility', 'best-practices'].map(function (c) { return '&category=' + c; }).join('') + (chave ? '&key=' + encodeURIComponent(chave) : '');
    return fetch('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' + q).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) return { erro: r.status === 429 ? 'O Google limitou as medições sem chave. Tente em alguns minutos ou use uma chave.' : ((d.error && d.error.message) || 'Erro ' + r.status) };
        return d;
      });
    }, function () { return { erro: 'Sem conexão com o PageSpeed.' }; });
  }

  function cartaoPSI(nome, d) {
    var c = el('div', { class: 'cartao' }, [el('h2', { text: nome })]);
    if (d.erro) { c.appendChild(el('div', { class: 'erro', text: d.erro })); return c; }
    var lh = d.lighthouseResult || {}, cat = lh.categories || {}, au = lh.audits || {};
    var notas = el('div', { class: 'seo-notas' });
    [['performance', 'Desempenho'], ['seo', 'SEO'], ['accessibility', 'Acessibilidade'], ['best-practices', 'Boas práticas']].forEach(function (k) {
      var v = cat[k[0]] ? Math.round(cat[k[0]].score * 100) : null;
      notas.appendChild(el('div', { class: 'seo-nota-box ' + (v === null ? '' : v >= 90 ? 'bom' : v >= 50 ? 'medio' : 'ruim') }, [el('strong', { text: v === null ? '–' : String(v) }), el('span', { text: k[1] })]));
    });
    c.appendChild(notas);
    var m = el('ul', { class: 'seo-lista' });
    [['largest-contentful-paint', 'LCP (maior elemento visível)'], ['cumulative-layout-shift', 'CLS (página pulando)'], ['total-blocking-time', 'TBT (travamento)'], ['first-contentful-paint', 'Primeiro conteúdo'], ['speed-index', 'Índice de velocidade']].forEach(function (k) {
      if (au[k[0]]) m.appendChild(el('li', {}, [el('strong', { text: k[1] + ': ' }), au[k[0]].displayValue || '–']));
    });
    var campo = d.loadingExperience && d.loadingExperience.overall_category;
    if (campo) m.appendChild(el('li', {}, [el('strong', { text: 'Usuários reais (Chrome, 28 dias): ' }), ({ FAST: 'rápido', AVERAGE: 'médio', SLOW: 'lento' })[campo] || campo]));
    c.appendChild(m);
    var opor = Object.keys(au).map(function (k) { return au[k]; }).filter(function (a) { return a.details && a.details.type === 'opportunity' && a.score !== null && a.score < 0.9; })
      .sort(function (a, b) { return (b.details.overallSavingsMs || 0) - (a.details.overallSavingsMs || 0); }).slice(0, 5);
    if (opor.length) {
      c.appendChild(el('p', { class: 'pequeno', text: 'O que mais pesa:' }));
      var l = el('ul', { class: 'seo-lista' });
      opor.forEach(function (a) { l.appendChild(el('li', { text: a.title + (a.displayValue ? ' (' + a.displayValue + ')' : '') })); });
      c.appendChild(l);
    }
    return c;
  }

  // ---------- robôs de IA (parte grátis do "AI Visibility" do OpenSEO) ----------
  function telaIA(corpo) {
    var cartao = el('div', { class: 'cartao' }, [
      el('h2', { text: 'Os robôs de busca e de IA conseguem ler o site?' }),
      el('p', { text: 'Lê o robots.txt do site principal e confere o llms.txt. Se um robô estiver bloqueado, aquela IA não cita o FaçaAmigos.' }),
    ]);
    var saida = el('div', { class: 'cartao' }, [el('p', { class: 'suave', text: 'Conferindo…' })]);
    corpo.appendChild(cartao);
    corpo.appendChild(saida);
    // No host gestao. o /robots.txt é o privado (Disallow: /); o middleware entrega o do site em /_seo/robots.txt.
    Promise.all([
      fetch('/_seo/robots.txt', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }, function () { return ''; }),
      fetch('/llms.txt', { method: 'HEAD', cache: 'no-store' }).then(function (r) { return r.ok; }, function () { return false; }),
      fetch('/llms-full.txt', { method: 'HEAD', cache: 'no-store' }).then(function (r) { return r.ok; }, function () { return false; }),
    ]).then(function (r) {
      saida.textContent = '';
      if (!r[0]) { saida.appendChild(el('div', { class: 'erro', text: 'Não consegui ler o robots.txt do site.' })); return; }
      var regras = lerRobots(r[0]);
      ROBOS.forEach(function (b) {
        var liberado = permitido(regras, b[0], '/') && permitido(regras, b[0], '/clinica');
        saida.appendChild(el('div', { class: 'linha' }, [
          el('span', { class: 'nome', text: b[1] }),
          el('span', { class: 'pequeno suave mono-curto', text: b[0] }),
          el('span', { class: 'estado ' + (liberado ? 'bom' : 'ruim'), text: liberado ? 'Pode ler' : 'Bloqueado' }),
        ]));
      });
      [['llms.txt', r[1]], ['llms-full.txt', r[2]]].forEach(function (x) {
        saida.appendChild(el('div', { class: 'linha' }, [
          el('span', { class: 'nome', text: 'Arquivo ' + x[0] + ' (resumo do site para IAs)' }),
          el('span', { class: 'estado ' + (x[1] ? 'bom' : 'seo-atencao'), text: x[1] ? 'Publicado' : 'Não encontrado' }),
        ]));
      });
      var sitemap = /^\s*sitemap\s*:/im.test(r[0]);
      saida.appendChild(el('div', { class: 'linha' }, [
        el('span', { class: 'nome', text: 'Sitemap declarado no robots.txt' }),
        el('span', { class: 'estado ' + (sitemap ? 'bom' : 'seo-atencao'), text: sitemap ? 'Sim' : 'Não' }),
      ]));
    });
  }

  // Grupos do robots.txt: [{agentes:[...], regras:[[allow?, caminho]]}].
  function lerRobots(txt) {
    var grupos = [], g = null, ultimaFoiAgente = false;
    txt.split(/\r?\n/).forEach(function (linha) {
      linha = linha.replace(/#.*/, '').trim();
      var m = linha.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) return;
      var k = m[1].toLowerCase(), v = m[2].trim();
      if (k === 'user-agent') {
        if (!g || !ultimaFoiAgente) { g = { agentes: [], regras: [] }; grupos.push(g); }
        g.agentes.push(v.toLowerCase()); ultimaFoiAgente = true; return;
      }
      ultimaFoiAgente = false;
      if (g && (k === 'allow' || k === 'disallow')) g.regras.push([k === 'allow', v]);
    });
    return grupos;
  }
  function permitido(grupos, robo, p) {
    robo = robo.toLowerCase();
    var g = grupos.filter(function (x) { return x.agentes.indexOf(robo) >= 0; });
    if (!g.length) g = grupos.filter(function (x) { return x.agentes.indexOf('*') >= 0; });
    var melhor = null;
    g.forEach(function (x) {
      x.regras.forEach(function (r) {
        if (r[1] === '' ) return;
        var re = new RegExp('^' + r[1].replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
        if (re.test(p) && (!melhor || r[1].length > melhor[1].length || (r[1].length === melhor[1].length && r[0]))) melhor = r;
      });
    });
    return !melhor || melhor[0];
  }

  // ---------- fase 2 ----------
  function telaMais(corpo) {
    corpo.appendChild(el('div', { class: 'cartao' }, [
      el('h2', { text: 'Palavras-chave, ranking, concorrentes e backlinks' }),
      el('p', { text: 'Estas ferramentas do OpenSEO usam dados da DataForSEO, que cobra por consulta (centavos de dólar cada). Ficam prontas quando houver uma chave da DataForSEO ou da treg guardada no servidor do Hub.' }),
      el('ul', { class: 'seo-lista' }, [
        el('li', { text: 'Pesquisa de palavras-chave: volume de busca em Belém e no Brasil, dificuldade e ideias relacionadas.' }),
        el('li', { text: 'Ranking: em que posição a Clínica, o Playground e o Circuito aparecem no Google para cada termo.' }),
        el('li', { text: 'Concorrentes: para quais termos Evolver, Espaço Natividade, Espaço Evoluir e Instituto PUPA aparecem.' }),
        el('li', { text: 'Backlinks: quem linka para o site e quem linka para os concorrentes.' }),
      ]),
    ]));
  }
})();
