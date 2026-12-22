# SEO-CHANGELOG (interno, não vai para o site)

Registro de cada mudança de SEO/GEO: data, URL e o que mudou, para medir o efeito no Search Console.

## 22/12/2026 — Home institucional: missão, visão, valores e jornada

| URL | O que mudou |
|---|---|
| `/` | Missão, visão e valores logo abaixo da prova do topo; seção com as 5 etapas do cuidado, com link para `/metodologia`; subtítulo do topo apresenta o grupo inteiro (convênios e CRP seguem na faixa de prova e no bloco da Clínica). "Para pais" (mapeamento, guias, e-books) desceu para depois das avaliações. Title, H1, meta, FAQ e JSON-LD iguais. |
| `/quem-somos` | Mesmo bloco de missão, visão e valores. Texto único em `src/data/identidade.json`. |

## 21/12/2026 — /aprender a partir das perguntas do Search Console (20/09 a 19/12)

Ponto de partida: 80 impressões e 0 cliques em consultas em forma de pergunta (58 consultas). Medir CTR e posição destas URLs a partir do dia do deploy.

| URL | O que mudou |
|---|---|
| `/aprender/o-que-e-neurodivergencia-e-atipico`, `/tdah-ou-autismo-diferencas`, `/plano-de-saude-cobre-terapia-aba`, `/integracao-sensorial-sinais`, `/laudo-e-ciptea` | Title, meta description, H1, resposta direta, H2 em pergunta, FAQ com FAQPage, CTA no meio e no fim, WhatsApp com texto por assunto. Plano de saúde: Tema 1295 do STJ e critérios do STF para cobertura fora do rol. |
| `/aprender/quanto-custa-terapia-aba-autismo-belem` | Página nova. |
| `/neurodivergencia` | Canônica passa a ser `/aprender/o-que-e-neurodivergencia-e-atipico`; links internos apontam para ela; saiu do sitemap. Sem 301 por enquanto: a página antiga está revisada pela Isabella e a nova ainda não. |
| `/clinica/fonoaudiologia` | FAQ "Onde tem fonoaudiologia infantil em Belém?". Não foi criada página nova: esta já cobre a intenção local. |
| `/aprender` | Guias agrupados por tema (campo `tema` de cada JSON). |

### Pendentes
- Isabella ler os 6 textos. Enquanto `"revisao": "pendente"` no JSON, a página assina "Equipe FaçaAmigos". Depois de aprovado, trocar para `"feita"`: aparece "Revisado por Isabella". Então avaliar o 301 de `/neurodivergencia`.
- Revisão jurídica: plano de saúde e CIPTEA/TDAH/meia-entrada.
- `direitos.json` chama a norma 5.310/2026 de "lei estadual"; o texto no banco de leis da ALEPA é o **Decreto** 5.310/2026, que regulamenta a Lei 9.061/2020. Conferir e corrigir.

## 17/12/2026 — Copy de conversão e alinhamento ao termo "clínica de autismo em Belém"

| URL | O que mudou |
|---|---|
| `/clinica` | Title "Clínica de Autismo em Belém \| ABA, Fono e TO \| FaçaAmigos", H1 "Clínica de autismo em Belém: terapia infantil com equipe multidisciplinar" e meta description do brief de 17/12 (teste do termo fraco; "TEA" mantido na resposta curta e no FAQ). Hero reescrito (cidade, bairro, especialidades, convênios e "sem laudo para começar"), CTA "Agendar avaliação no WhatsApp". Nova resposta curta (`#resposta-curta`) e fatos rápidos (`#geo-facts`). "Como funciona" em 4 passos (WhatsApp, acolhimento, avaliação em ambiente natural, plano e devolutiva). Nova seção com as 4 objeções (laudo, preço, plano, horário). Botões de serviço de "Saber mais" para "Perguntar sobre". FAQ "Preciso de laudo?" esclarece que o laudo com CID só vale para a guia do convênio. |
| `/clinica` (avaliações) | Contagem da Clínica no Google atualizada de 25 para 26 (nota 5,0), em `src/data/avaliacoes-google.json`. O `aggregateRating` do schema lê o mesmo arquivo. Link direto de "Avaliar no Google" segue vazio até o Bruno informar a URL. |
| `/clinica/terapia-aba`, `/fonoaudiologia`, `/terapia-ocupacional`, `/psicologia-infantil` | Título do bloco de CTA reescrito para falar da situação da família. |
| WhatsApp (91) 99319-9571 | Mantido só nos botões de valores (`/planos`, `/clinica`, `/visita`): é a linha comercial de vendas consultivas, confirmado pelo Bruno em 17/12/2026. NAP público segue (91) 99178-2027. |

## 09/12/2026 — Brief SEO + GEO (P0 e parte do P1)

| URL | O que mudou |
|---|---|
| `/` | Title, meta description, og/twitter trocados para o texto do brief (home = hub). H1 único: "FaçaAmigos em Belém: clínica de autismo, playground inclusivo e circuito"; slogan segue como `<p class="h1-look">`. Bloco da clínica encurtado (endereço, horário e convênios em 1 linha cada, 4 especialidades, "Conhecer a clínica →"). `primaryImageOfPage` = fachada da clínica. Depoimentos do Playground re-rotulados como do Playground. Nova seção "Avaliações no Google" com blocos separados da Clínica e do Playground. |
| `/` e `/clinica` (JSON-LD) | `Organization` com o endereço, geo e telefone da Clínica (Opção A do brief). E-mail `institutofacaamigos@gmail.com` mantido no `MedicalClinic`: **confirmado pelo Bruno em 09/12/2026** como e-mail oficial; passa a aparecer também na `/clinica`. |
| `/clinica` | Meta description e H1 do brief. Seção "Avaliações da Clínica no Google" antes do FAQ. `id="faq"` no FAQ. Linha com WhatsApp e e-mail da clínica. |
| `/clinica/*` (14 páginas) | Novo esqueleto: Resposta curta (`#resposta-curta`) → Fatos rápidos (`#geo-facts`) → texto → Como é na FaçaAmigos (5 passos + Método) → Avaliações da Clínica no Google → Planos e valores → FAQ (`#faq`) → CTA (WhatsApp + mapeamento) com NAP. `speakable` aponta para `#resposta-curta` e `#geo-facts`. |
| `/clinica/terapia-aba`, `/fonoaudiologia`, `/terapia-ocupacional`, `/psicologia-infantil`, `/psicopedagogia`, `/avaliacao-neuropsicologica`, `/autismo`, `/tdah`, `/metodologia`, `/planos`, `/playground`, `/circuito`, `/aprender/convenio-iasep-proasa-terapia-autismo` | Title, meta description e H1 da tabela da seção 5 do brief. |
| `/clinica/terapia-aba`, `/fonoaudiologia`, `/terapia-ocupacional`, `/psicologia-infantil` | FAQ revisado com as perguntas da seção 6.3 (dateModified = 2026-12-09). |
| `/aprender/*` (25 guias) | Assinatura "Por Isabella Gonçalves Freitas, psicóloga infantil (CRP 10/4727) — Atualizado em DD/MM/AAAA" (de `dateModified`), `article:published_time`/`modified_time`, disclaimer padrão. 6 guias ganharam o 2º link para página dinheiro. |
| `llms.txt`, `llms-full.txt` | Clínica primeiro (NAP, horário, convênios, e-mail, CNPJ, fatos). Home descrita como hub. |
| `geo-facts.json` | Novo bloco `clinica` gerado de `src/data/marca.json` por `npm run geo`. |
| `sitemap.xml` | `lastmod` real; prioridade `/clinica` 0.9, serviços principais e `/autismo`/`/tdah` 0.8. |

### Pendentes
- Avaliações do Google: `src/data/avaliacoes-google.json` está vazio (total 0). Sem dado real, o site mostra só o convite para avaliar, sem nota e sem `AggregateRating`. Ao copiar as avaliações reais do Google (autor, nota, data, texto literal, nota média e total), o resumo, os cards e o `AggregateRating`/`Review` entram sozinhos.
- Place ID / link "Pedir avaliações" do Perfil da Clínica e do Playground (`avaliarUrl`), para o convite levar direto ao formulário.
- WhatsApp (91) 99319-9571: Bruno decidiu em 09/12/2026 manter nos botões de valores de `/planos` e `/clinica` e na `/visita` (linha dos anúncios). NAP visível segue (91) 99178-2027.
- Novos guias da seção 6.2 (IASEP passo a passo, "não fala aos 2 anos") e revisão dos existentes: precisam de texto aprovado pela Isabella.

## 12/12/2026 — Atualização do brief (auditoria Google + Search Console, seção 14)

| URL | O que mudou |
|---|---|
| `/` | Title encurtado para 59 caracteres (o anterior, de 73, saía cortado): "FaçaAmigos Belém: Clínica de Autismo, Playground e Circuito". Meta com "TEA", 153 caracteres. |
| `/clinica` | Title com "TEA": "Clínica TEA em Belém \| Autismo, ABA, Fono e TO \| FaçaAmigos". H1: "Clínica de autismo em Belém (TEA): terapia infantil com equipe multidisciplinar". Meta do brief 14.4 com TEA e CTA, encurtada para 152 caracteres (a original tinha 194 e o Google cortaria o CTA). |
| `/clinica/terapia-aba` | Meta trocada (antes só repetia endereço/horário): benefício + TEA + convênio + sábado + CTA, 160 caracteres. Links para os guias "quantas horas por semana", "diagnóstico: e agora?" e "plano de saúde cobre ABA". |
| `/clinica/psicologia-infantil` | Meta abre com "Psicólogo infantil em Belém" (consulta com 30 impressões e 0 clique) + convênio + CTA. |
| `/autismo` (alvo "autismo belém") | Meta com convênio e CTA. +5 perguntas no FAQ (visível + JSON-LD): onde fica a clínica de autismo (TEA) em Belém, convênio, quanto custa (sem valor, só planos e WhatsApp), avaliação e idade, sábado. Respostas reaproveitam os dados já aprovados da `/clinica`. Link para `/clinica` e para 2 guias. `dateModified` 2026-12-12. |
| `/clinica/fonoaudiologia`, `/clinica/avaliacao-inicial` | Links para os guias com menos links internos (atraso de fala × linguagem, autismo ou atraso de fala, primeiro contato, diagnóstico: e agora?). |
| `sitemap.xml` | `lastmod` regerado pelas datas reais do git. |

### Verificações de 12/12
- JSON-LD está no HTML servido (sem JS): conferido no site em produção com user-agent do Googlebot. Home: Organization, MedicalClinic, 2 LocalBusiness, FAQPage. `/clinica`: MedicalClinic, FAQPage, BreadcrumbList. Todos os FAQPage com perguntas visíveis e respostas em texto puro.
- Por que o Search Console não mostra "FAQ" nem "Empresa local": desde 2023 o Google só exibe resultado rico de FAQ para sites governamentais e de saúde muito conhecidos, e o relatório some para os demais; e o Search Console não tem relatório de "Empresa local". O teste certo é o Rich Results Test na URL (deve listar "Perguntas frequentes" e "Empresas locais" como itens detectados). As mudanças de 09/12 também têm só 3 dias.
- Redirecionamentos: todos com 1 salto só (http→https, www→sem www, `.html`, barra final, `/servicos`, `/eventos`, `/teste`, política antiga do playground). Nenhum link interno nem URL do sitemap aponta para redirect. Os 5 do Search Console devem ser esses, que é o esperado (não é erro): conferir no relatório se o motivo é "Página com redirecionamento" (normal) ou "Erro de redirecionamento" (aí precisa da URL).
- Grep: nenhuma ocorrência de Alcindo Cacela, 98228-0028 ou 98413-9001 no site, schema, `llms.txt` ou `geo-facts.json`.

### Pendentes (Bruno)
- Pedir indexação no Search Console de `/`, `/clinica`, `/autismo`, `/clinica/terapia-aba` e dos guias que ganharam links.
- Listar as 9 URLs "descobertas e não indexadas" do Search Console para eu conferir uma a uma (reforcei os links dos guias com menos links internos, que são os candidatos prováveis).
- Cadastros com o NAP da seção 2/14.1: Doctoralia, clinicasaba.com.br, BR Terapeutas (precisam de login). Ao criar, me passar as URLs para entrar no `sameAs`.
- Decisão do Bruno em 12/12/2026: o WhatsApp (91) 99319-9571 (linha dos anúncios) continua só nos botões de valores de `/planos` e `/clinica` e na `/visita`. Não entra em NAP, schema, `llms.txt` nem `geo-facts.json`; o NAP público segue (91) 99178-2027.

## 12/12/2026 — Auditoria de SEO local (docs/AUDITORIA-SEO-LOCAL-12-12.md)

| URL | O que mudou |
|---|---|
| `/` | Canibalização confirmada: em "clínica de autismo em Belém" aparecia a home (9º), não a `/clinica`. Title → "FaçaAmigos Belém: Terapia Infantil, Playground e Circuito"; H1 → "FaçaAmigos em Belém: terapia infantil, playground inclusivo e circuito"; meta sem "clínica de autismo". O link "clínica de autismo em Belém" do texto da home para a `/clinica` foi mantido. Aprovado pelo Bruno. |
| `scripts/check.mjs` | H1 da home precisa citar "terapia" + "Belém" e não pode repetir "clínica de autismo". |

## 12/12/2026 — E-mail comercial

| URL | O que mudou |
|---|---|
| Site inteiro, schema (`Organization`/`MedicalClinic`), `llms.txt`, `llms-full.txt`, `geo-facts.json`, rodapé, termos, descadastro, base do chatbot | E-mail comercial passa a ser **contato@institutofacaamigos.com.br** (Bruno, 12/12/2026). O domínio recebe por ImprovMX (MX conferido). O Gmail antigo segue só como destino interno dos avisos de lead (`LEAD_NOTIFY_EMAIL`), sem aparecer no site. |
