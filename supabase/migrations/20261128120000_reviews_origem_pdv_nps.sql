-- Avaliações NPS respondidas no PDV (fa_crm_nps_surveys) passam a entrar em fa_playground_reviews como PENDENTES,
-- para a moderação escolher quais publicar no site. source_ref evita importar a mesma pesquisa duas vezes.
alter table public.fa_playground_reviews add column if not exists source_ref text;
create unique index if not exists uq_fa_playground_reviews_source_ref
  on public.fa_playground_reviews(source_ref) where source_ref is not null;
