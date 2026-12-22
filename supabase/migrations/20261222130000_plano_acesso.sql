-- Quem, além dos owners, vê o painel "Plano 2027" no Hub de Gestão (função plano-indicadores).
-- Tabela própria porque salvar as permissões de uma pessoa no Hub apaga e regrava as linhas
-- dela em fa_gestao_permissoes. Metas e números do plano continuam no banco da Clínica.
create table if not exists public.fa_plano_acesso (
  email text primary key references public.fa_gestao_contas (email) on delete cascade on update cascade,
  -- ver = só leitura; operar = também informa os números do mês.
  nivel text not null default 'ver' check (nivel in ('ver', 'operar')),
  created_at timestamptz not null default now()
);

alter table public.fa_plano_acesso enable row level security;
revoke all on public.fa_plano_acesso from anon, authenticated;

comment on table public.fa_plano_acesso is
  'Pessoas com acesso ao painel Plano 2027 além dos owners. Sem linha = sem acesso. Só a service role lê.';
