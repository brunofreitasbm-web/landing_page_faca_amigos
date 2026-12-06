-- Hub v2: disjuntor de acesso direto, ficha pessoal, conectivo para sistemas novos.
-- Aditiva e idempotente. Toda tabela nasce com RLS ligado e sem policy: só a service role acessa.

-- 1) Disjuntor: por sistema, o acesso direto (sem passar pelo Hub) está liberado ou não.
-- Sem linha = liberado. Nasce tudo liberado: nada muda até o dono virar a chave.
create table if not exists public.fa_gestao_disjuntores (
  sistema text primary key,
  direto_liberado boolean not null default true,
  alterado_por text,
  alterado_em timestamptz not null default now()
);
alter table public.fa_gestao_disjuntores enable row level security;
comment on table public.fa_gestao_disjuntores is
  'Disjuntor do Hub: direto_liberado=false obriga quem abre o sistema a entrar pelo Hub. Só a service role acessa.';

-- 2) Ficha pessoal preenchida pela própria pessoa no autocadastro. Nome, CPF, nascimento, unidade e função
-- continuam em fa_gestao_contas. Só a service role lê; a leitura passa pela ação ficha_ver (auditada).
create table if not exists public.fa_gestao_fichas (
  email text primary key references public.fa_gestao_contas (email) on delete cascade on update cascade,
  rg text,
  sexo text,
  celular text,
  email_pessoal text,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf text,
  emergencia_nome text,
  emergencia_telefone text,
  vinculo text,
  admissao date,
  lgpd_aceite_em timestamptz,
  lgpd_versao text,
  atualizado_em timestamptz not null default now()
);
alter table public.fa_gestao_fichas enable row level security;
comment on table public.fa_gestao_fichas is
  'Ficha pessoal da equipe (dado pessoal, LGPD). Só a service role acessa; leitura por ficha_ver com auditoria.';

-- 3) Conectivo: sistemas novos cadastrados no Hub (os 8 atuais continuam no código).
create table if not exists public.fa_gestao_sistemas (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,30}$'),
  rotulo text not null,
  icone text,
  url_entrada text not null,
  url_login text,
  chave_hash text not null,
  ativo boolean not null default true,
  criado_por text,
  criado_em timestamptz not null default now()
);
alter table public.fa_gestao_sistemas enable row level security;
comment on table public.fa_gestao_sistemas is
  'Sistemas conectados ao Hub pelo conectivo. chave_hash guarda só o SHA-256 da chave, mostrada uma única vez.';

-- Ticket de uso único (60 s) que o Hub entrega a um sistema cadastrado; o servidor do sistema o troca por sso_trocar.
create table if not exists public.fa_gestao_conectivo_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_hash text not null unique,
  sistema text not null,
  email text not null,
  permissao text not null check (permissao in ('ver', 'operar', 'admin')),
  expira_em timestamptz not null,
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);
alter table public.fa_gestao_conectivo_tickets enable row level security;
create index if not exists fa_gestao_conectivo_tickets_expira_idx
  on public.fa_gestao_conectivo_tickets (expira_em);

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'fa-gestao-conectivo-limpeza';
    perform cron.schedule(
      'fa-gestao-conectivo-limpeza',
      '55 6 * * *',
      $cron$ delete from public.fa_gestao_conectivo_tickets where expira_em < now() - interval '1 day'; $cron$
    );
  end if;
end $$;

-- 4) Módulos deixam de ser uma lista fixa no banco: o catálogo (os 8 atuais mais os cadastrados em
-- fa_gestao_sistemas) é validado no código da função. Sem isto, um sistema novo não poderia receber permissão.
alter table public.fa_gestao_permissoes drop constraint if exists fa_gestao_permissoes_modulo_check;
alter table public.fa_gestao_convite_itens drop constraint if exists fa_gestao_convite_itens_modulo_check;
alter table public.fa_gestao_provisionamento drop constraint if exists fa_gestao_provisionamento_modulo_check;
alter table public.fa_gestao_bloqueios drop constraint if exists fa_gestao_bloqueios_modulo_check;
