-- Funções (papéis) que o PRÓPRIO sistema conectado publica (GET <origem>/api/hub/funcoes). O Hub guarda uma cópia
-- para o dono escolher a função de cada pessoa; o ticket devolve essa função, não mais ver/operar/admin.
alter table public.fa_gestao_sistemas
  add column if not exists funcoes jsonb not null default '[]'::jsonb;
comment on column public.fa_gestao_sistemas.funcoes is
  'Cópia das funções publicadas pelo sistema: [{id, rotulo}]. Atualizada em sistema_cadastrar e sistema_sincronizar.';
