-- Quem, além dos owners, usa a tela "Leads do mapeamento" do Hub de Gestão (função behavior-test-admin).
-- Tabela própria porque salvar as permissões de uma pessoa no Hub apaga e regrava as linhas dela em
-- fa_gestao_permissoes (mesmo desenho de fa_plano_acesso). As pessoas entram à mão, nunca por este repositório público.
create table if not exists public.fa_leads_acesso (
  email text primary key references public.fa_gestao_contas (email) on delete cascade on update cascade,
  created_at timestamptz not null default now()
);

alter table public.fa_leads_acesso enable row level security;
revoke all on public.fa_leads_acesso from anon, authenticated;

comment on table public.fa_leads_acesso is
  'Pessoas com acesso à tela Leads do mapeamento além dos owners. Sem linha = sem acesso. Só a service role lê.';
