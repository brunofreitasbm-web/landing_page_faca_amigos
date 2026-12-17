-- Conselho profissional (CRP, CRM etc.) na ficha pessoal do Hub, para chegar ao perfil da Clínica.
-- Opcional: só terapeutas e demais profissionais regulamentados preenchem.
alter table public.fa_gestao_fichas
  add column if not exists conselho_tipo text,
  add column if not exists conselho_numero text,
  add column if not exists conselho_uf text;

comment on column public.fa_gestao_fichas.conselho_tipo is 'Sigla do conselho profissional (CRP, CRM, CREFITO...). Copiada para profiles.council_type da Clínica.';
comment on column public.fa_gestao_fichas.conselho_numero is 'Número de registro no conselho. Copiado para profiles.council_number da Clínica.';
comment on column public.fa_gestao_fichas.conselho_uf is 'UF do conselho. Copiada para profiles.council_uf da Clínica.';
