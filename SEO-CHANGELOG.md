# SEO-CHANGELOG (interno, não vai para o site)

Registro de cada mudança de SEO/GEO: data, URL e o que mudou, para medir o efeito no Search Console.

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
