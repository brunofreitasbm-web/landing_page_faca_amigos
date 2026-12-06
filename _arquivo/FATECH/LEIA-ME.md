# FATECH (arquivado em 28/11/2026)

- `site/`: código do site do evento (antes em `fatech/`), projeto Vercel separado.
- `supabase/fatech-sorteio/`: edge function do sorteio. A cópia publicada no Supabase continua no ar até ser removida pelo painel.
- Dados: a tabela `fa_fatech_sorteio` (133 linhas na data do arquivamento) NÃO foi apagada. A migration `supabase/migrations/20261121120000_fatech_sorteio.sql` fica onde está para não quebrar o histórico de migrations.
- A rota `/fatech` deixou de ser proxiada no `vercel.json` do site principal.
