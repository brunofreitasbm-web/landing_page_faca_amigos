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

-- Aviso do lead no Telegram dos relatórios: curto, com contato e resumo do mapeamento.
-- Decisão do Bruno em 26/12/2026: nome, telefone e resultado podem aparecer nesse chat. O nome da criança fica fora.
create or replace function public.fa_leads_avisar_conclusao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  agora_ms constant bigint := (extract(epoch from now()) * 1000)::bigint;
  areas constant jsonb := case when jsonb_typeof(new.results) = 'array' then new.results else '[]'::jsonb end;
  fone text := regexp_replace(coalesce(new.guardian_phone, ''), '\D', '', 'g');
  especial text;
  perto text;
begin
  select string_agg(a ->> 'name', ', ') filter (where a ->> 'tier' = 'tier3'),
         string_agg(a ->> 'name', ', ') filter (where a ->> 'tier' = 'tier2')
    into especial, perto
    from jsonb_array_elements(areas) a;
  if length(fone) between 10 and 11 then fone := '55' || fone; end if;

  -- concat_ws pula as linhas nulas. "Rótulo: valor" sai com o valor em negrito no owner-telegram-dispatch.
  insert into fa_kiosk_owner_notifications (report_type, business_date, title, body, dedupe_key, due_at_ms, sent_at_ms, emailed_at_ms)
  values (
    'LEAD_MAPEAMENTO',
    (now() at time zone 'America/Belem')::date,
    '🧩 Novo lead: ' || coalesce(nullif(trim(regexp_replace(new.guardian_name, '\s+', ' ', 'g')), ''), 'sem nome'),
    concat_ws(E'\n',
      'Criança: ' || nullif(new.child_age_range, '') || ' anos',
      '🔴 Atenção especial: ' || especial,
      '🟡 Olhar de perto: ' || perto,
      case when especial is null and perto is null then '🟢 Resultado: fluindo bem' end,
      'WhatsApp: https://wa.me/' || nullif(fone, ''),
      'Ficha: https://gestao.institutofacaamigos.com.br/#leads?id=' || new.id),
    new.id::text, agora_ms, agora_ms, agora_ms
  );
  return null;
exception when others then
  raise warning 'fa_leads_avisar_conclusao: %', sqlerrm;
  return null;
end;
$$;
revoke execute on function public.fa_leads_avisar_conclusao() from public, anon, authenticated;
