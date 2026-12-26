-- Tela "Leads do mapeamento" do Hub de Gestão (public/assets/hub-leads.js): funil, retorno combinado e aviso no Telegram.
-- Idempotente. Ordem: esta migração, depois a função behavior-test-admin, depois o site.

-- 1) Funil comercial. "status" continua dizendo o que houve com o questionário (e é o que fa-health e fa-weekly-report
--    leem); "etapa" diz em que pé está a conversa com a família.
alter table public.fa_leads_teste_comportamento
  add column if not exists etapa text not null default 'novo',
  add column if not exists etapa_em timestamptz,
  add column if not exists retorno_em date;

alter table public.fa_leads_teste_comportamento drop constraint if exists fa_leads_teste_etapa_check;
alter table public.fa_leads_teste_comportamento add constraint fa_leads_teste_etapa_check
  check (etapa in ('novo', 'em_conversa', 'agendado', 'convertido', 'sem_interesse'));

update public.fa_leads_teste_comportamento
   set etapa = 'em_conversa', etapa_em = contacted_at
 where status = 'contacted' and etapa = 'novo';

-- 2) Aviso no Telegram dos relatórios. A fila (fa_kiosk_owner_notifications) e o envio a cada minuto
--    (owner-telegram-dispatch) são do PDV e já existem: aqui só entra um tipo novo. O CHECK e a função são editados a
--    partir da versão que está no banco, para nunca desfazer uma mudança feita pelo repositório do PDV.
do $$
declare
  regra text;
  funcao text;
  ancora constant text := '''RESUMO_DIARIO'', ''RESUMO_SEMANAL_CONSOLIDADO''';
begin
  select pg_get_constraintdef(oid) into strict regra from pg_constraint
   where conrelid = 'public.fa_kiosk_owner_notifications'::regclass
     and conname = 'fa_kiosk_owner_notifications_report_type_check';
  if position('LEAD_MAPEAMENTO' in regra) = 0 then
    if position('ARRAY[' in regra) = 0 then raise exception 'CHECK de report_type em formato inesperado: %', regra; end if;
    execute 'alter table public.fa_kiosk_owner_notifications drop constraint fa_kiosk_owner_notifications_report_type_check';
    execute 'alter table public.fa_kiosk_owner_notifications add constraint fa_kiosk_owner_notifications_report_type_check '
      || replace(regra, 'ARRAY[', 'ARRAY[''LEAD_MAPEAMENTO''::text, ');
  end if;

  funcao := pg_get_functiondef('public.fa_owner_telegram_claim_due(bigint)'::regprocedure);
  if position('LEAD_MAPEAMENTO' in funcao) = 0 then
    if position(ancora in funcao) = 0 then raise exception 'fa_owner_telegram_claim_due em formato inesperado'; end if;
    execute replace(funcao, ancora, ancora || ', ''LEAD_MAPEAMENTO''');
  end if;
end;
$$;

-- 3) Mapeamento concluído -> uma linha na fila. O chat é compartilhado: o texto nunca leva nome, telefone, criança ou
--    resultado, só o link, que exige login de dono no Hub. sent_at_ms/emailed_at_ms preenchidos = só Telegram (o e-mail
--    do lead já sai do behavior-test-webhook).
--    Uma falha aqui nunca pode impedir a família de ver o resultado, daí o "exception when others".
create or replace function public.fa_leads_avisar_conclusao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  agora_ms constant bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  insert into fa_kiosk_owner_notifications (report_type, business_date, title, body, dedupe_key, due_at_ms, sent_at_ms, emailed_at_ms)
  values (
    'LEAD_MAPEAMENTO',
    (now() at time zone 'America/Belem')::date,
    '🧩 Novo lead do mapeamento gratuito',
    E'Uma família acabou de concluir. Veja e chame no WhatsApp pelo Hub:\nhttps://gestao.institutofacaamigos.com.br/#leads?id=' || new.id,
    new.id::text, agora_ms, agora_ms, agora_ms
  );
  return null;
exception when others then
  raise warning 'fa_leads_avisar_conclusao: %', sqlerrm;
  return null;
end;
$$;
revoke execute on function public.fa_leads_avisar_conclusao() from public, anon, authenticated;

drop trigger if exists fa_leads_avisar_conclusao on public.fa_leads_teste_comportamento;
create trigger fa_leads_avisar_conclusao
  after update of status on public.fa_leads_teste_comportamento
  for each row
  when (old.status = 'started' and new.status = 'completed')
  execute function public.fa_leads_avisar_conclusao();
