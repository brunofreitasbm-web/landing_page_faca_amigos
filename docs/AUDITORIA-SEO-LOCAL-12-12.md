# Auditoria de SEO local — Clínica FaçaAmigos — 12/12/2026

Interno. Aplica as técnicas da seção 14 do brief: buscas com localização Belém, citações do NAP na web, concorrentes e o que o Google lê no site. NAP de referência = o do site (seção 2 + 14.1 do brief).

> Limites: as buscas foram feitas por um buscador com localização Belém, não pelo Google logado. A posição é aproximada e o Map Pack não aparece nessa coleta. Também não acessei o Search Console, o Perfil da Empresa nem o Instagram com login.

## 1. Nota: 61/100

| Dimensão | Peso | Nota | Por quê |
|---|---|---|---|
| Perfil do Google | 25% | 12/25 | Ficha existe com 5,0 ★ e 25 avaliações, mas exibia NAP errado e categoria "Clínica de saúde mental" (correção em andamento pelo Bruno). |
| Avaliações | 20% | 15/20 | 25 avaliações, todas 5 ★, exibidas no site com link para o Google. Ainda falta ritmo de novas avaliações e resposta a 100% delas. |
| SEO local na página | 20% | 17/20 | Cidade + serviço em title e H1, NAP visível, uma página por especialidade. A home disputava o termo cabeça com a /clinica (corrigido hoje). |
| NAP e citações | 15% | 5/15 | NAP 100% consistente no site, mas a clínica quase não aparece fora dele: nenhum diretório de saúde, nenhum diretório de ABA. |
| Schema local | 10% | 9/10 | `MedicalClinic` com endereço, geo de 7 casas, horário, telefone, `aggregateRating` real e FAQ, tudo no HTML servido. |
| Links e autoridade | 10% | 3/10 | 6 links externos de 3 domínios (Search Console). |

## 2. Posições (12/12, localização Belém)

| Busca | Posição | Página que aparece | Quem está na frente |
|---|---|---|---|
| terapia ABA Belém | 3º | `/clinica/terapia-aba` | Espaço Natividade (Instagram e site) |
| psicólogo infantil belém | 3º | `/clinica/psicologia-infantil` | Doctoralia, MundoPsicólogos |
| clínica TEA Belém | 7º | `/clinica` | CEAII, Natividade, Unimed NATITEA, UEPA, Doctoralia |
| clínica de autismo em Belém | 9º | **home** (não a /clinica) | CETEA, Natividade, Evolver, Priorit, Unimed, ASEITA |
| autismo belém | fora do top 10 | — | notícias, CETEA, **diretórios** (AutismoPerto, Nora, ClinicasABA) |

O que isso mostra:
1. **Canibalização confirmada.** No termo cabeça, quem aparece é a home, e não a /clinica. **Corrigido hoje**: a home deixou de dizer "clínica de autismo" no title e no H1 e manteve o link "clínica de autismo em Belém" apontando para a /clinica.
2. **"autismo belém" é dominado por diretórios.** Quem está no ClinicasABA e no AutismoPerto aparece por tabela. A FaçaAmigos não está em nenhum dos dois.
3. Nas buscas por serviço (ABA e psicologia), o site já está no top 3. O que trava é autoridade e mapa, não texto.

## 3. NAP — site × schema × web

**No site (75 páginas, `llms.txt` e `geo-facts.json`): consistente.**
- Endereço da clínica com CEP 66060-147 e bairro Umarizal em todas as ocorrências. Nenhuma ocorrência de "Fátima".
- Telefone visível da clínica: (91) 99178-2027. O 99319-9571 aparece só nos botões de valores e na /visita, por decisão do Bruno.
- CEPs dos playgrounds conferidos com fontes oficiais:
  - Parque Shopping: 66635-110 (site do shopping e Apple Maps).
  - Bosque Grão-Pará: 66635-894 (Yelp e Waze).
- Nenhuma ocorrência de Alcindo Cacela, 98228-0028 ou 98413-9001.

**Fora do site:**

| Fonte | O que mostra | Ação |
|---|---|---|
| Local do Instagram "faça amigos" (playground) | Parque Shopping, **"Rua K, 041", CEP 66615-700**, tel. (91) 99234-7673 | **Bruno:** corrigir o local no Instagram/Facebook para "Rod. Augusto Montenegro, 4300, CEP 66635-110". Hoje diverge do site e do Google. |
| Linktree `linktr.ee/facaamigos` | Rua Boaventura da Silva, 1573 | OK. |
| Busca pelos telefones errados (98228-0028, 98413-9001) | Nenhum resultado público | O erro estava só na ficha do Google, o que reforça a hipótese de edição sugerida ou perfil duplicado (seção 14.1). |
| Doctoralia, ClinicasABA, AutismoPerto, BR Terapeutas | FaçaAmigos **ausente** | Cadastrar (seção 5). |

## 4. Concorrentes — o que eles têm e a FaçaAmigos não

| Concorrente | Diferencial visível |
|---|---|
| Espaço Natividade | Aparece no orgânico com o site e com o Instagram, está no ClinicasABA e usa "Clínica especializada em Autismo" no title. |
| Instituto Priorit | Meta com CTA ("Agende a avaliação inicial sem compromisso"). |
| Evolver | Title "Clínica de Autismo e Terapia ABA em Belém". Está no ClinicasABA. |
| ASEITA, PUPA, Espaço Arima, BêAbá | Todos no ClinicasABA (13 clínicas de Belém listadas; só 1 informa convênio). |

Vantagem da FaçaAmigos: é a única que publica os convênios (IASEP e PROASA). No ClinicasABA, isso a destacaria entre as 13 clínicas.

Não copiar "avaliação sem compromisso": no site, a avaliação inicial conta como 1 sessão do plano. Também não usar superlativos ("a melhor").

## 5. Cadastros prontos para colar

**ClinicasABA** (`clinicasaba.com.br/cadastrar-clinica`). **Bloqueio:** exige conta com e-mail do domínio do site (ex.: `contato@institutofacaamigos.com.br`) e recusa Gmail. Se a clínica tiver um e-mail no domínio, o cadastro leva 5 minutos. Se não tiver, dá para criar uma caixa no domínio (Google Workspace, Zoho ou o provedor do domínio).

```text
Nome da clínica: FaçaAmigos — Centro de Terapia Comportamental
Site: https://institutofacaamigos.com.br/clinica
Estado: PA · Cidade: Belém · Bairro: Umarizal
Endereço: Rua Boaventura da Silva, 1573
CEP: 66060-147
Telefone/WhatsApp: (91) 99178-2027
Instagram: @facaamigos.belem
Serviços: Fonoaudiologia, Terapia ocupacional, Psicologia, Psicopedagogia, Neuropsicologia, Fisioterapia, Nutrição, Musicoterapia, Psicomotricidade, Integração sensorial
Sobre a clínica:
Centro de terapia comportamental no Umarizal, em Belém, para crianças e adolescentes com autismo (TEA), TDAH, atraso de fala ou dúvidas sobre o desenvolvimento, com ou sem laudo. Terapia ABA, fonoaudiologia, terapia ocupacional, psicologia infantil, psicopedagogia e outras especialidades no mesmo endereço, com plano terapêutico individual construído com a família. Convênios IASEP e PROASA (a clínica solicita a autorização da guia) e atendimento particular, com planos mensais de 4 a 24 sessões de 40 minutos. Coordenação de Isabella Gonçalves Freitas, psicóloga infantil (CRP 10/4727). Segunda a sexta, 8h às 18h; sábado, 8h às 11h45.
```

**AutismoPerto:** monta os perfis a partir de fontes públicas, provavelmente do Google Maps. Depois que a ficha do Google estiver corrigida, procurar a FaçaAmigos lá e usar "Reivindicar Empresa". Se não existir, pedir a inclusão.

**Doctoralia e BR Terapeutas:** mesmo texto e mesmo NAP. A Doctoralia é por profissional: criar o perfil da Isabella (CRP 10/4727) com o endereço da clínica.

Ao criar cada perfil, mandar a URL para entrar no `sameAs` do schema.

## 6. Feito no site nesta auditoria

- Home: title "FaçaAmigos Belém: Terapia Infantil, Playground e Circuito" e H1 "FaçaAmigos em Belém: terapia infantil, playground inclusivo e circuito". "Clínica de autismo" fica só na /clinica, e o link do texto da home para a /clinica foi mantido.
- `npm run check` agora barra "clínica de autismo" no H1 da home, para a canibalização não voltar.
- Mudanças anteriores do mesmo dia: TEA na /clinica, metas com CTA, FAQ de preço e convênio na /autismo e links internos para os guias. Detalhes em `SEO-CHANGELOG.md`.

## 7. Próximas ações (prioridade)

1. **Crítico — Bruno:** terminar a correção do Perfil do Google: categoria principal de serviço (ex.: "Centro de terapia" ou "Clínica médica"), NAP igual ao do site e sábado aberto. Sem isso não há Map Pack.
2. **Crítico — Bruno:** corrigir o local do Instagram do playground (Rua K, 041, CEP 66615-700).
3. **Adiado (decisão do Bruno em 12/12):** a clínica não tem e-mail no próprio domínio e vai continuar sem. Por isso o cadastro no ClinicasABA fica para depois; o texto continua pronto na seção 5. O domínio está na Vercel e não tem MX: se um dia quiser, um redirecionamento grátis para o Gmail (ImprovMX) resolve em cerca de 10 minutos.
4. **Alto:** Doctoralia (perfil da Isabella) e AutismoPerto.
5. **Alto:** Bing Places. Ele alimenta ChatGPT e Copilot, que não leem o Perfil do Google.
6. **Médio:** pedir links do Parque Shopping, do Grão-Pará e de parceiros para a `/clinica`.
7. **Médio:** manter um ritmo de avaliações no Google (sem intervalo maior que 2–3 semanas) e responder todas. Nas respostas, não confirmar que o autor é paciente (sigilo).
8. **Médio:** colocar "clínica de autismo em Belém" na bio e nas legendas do @facaamigos.belem. O Instagram da Natividade ranqueia em 1º em "terapia ABA Belém".
9. **Baixo:** acompanhar no Search Console se "clínica de autismo em Belém" migra da home para a /clinica (2–4 semanas).

Observação: o Google não mostra estrelas nos resultados para avaliações que a própria empresa publica no próprio site (regra de 2019 para LocalBusiness e Organization). O `aggregateRating` continua útil para IA e consistência, mas não vai gerar estrelas na busca. As estrelas aparecem no Map Pack, pelo Perfil.
