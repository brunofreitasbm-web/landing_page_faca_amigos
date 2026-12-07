-- Cupom do vendedor (Mapa de leads): 60% sobre o plano cheio, creditado a um lead e valendo numa unidade do PDV.
-- O cupom em si nasce em fa_kiosk_coupons (DESCONTO_PCT 60, uso único, prefixo VENDA-) pela função behavior-test-admin
-- (action emitir_cupom_lead). Esta tabela só liga o cupom ao lead; um cupom ativo por lead.
create table if not exists public.fa_lead_cupons (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.fa_leads_teste_comportamento (id) on delete cascade,
  code text not null,
  unit_id uuid not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists fa_lead_cupons_lead_idx on public.fa_lead_cupons (lead_id, created_at desc);

-- Só a service role (Edge Function) lê e grava; sem policy = negado para anon e authenticated.
alter table public.fa_lead_cupons enable row level security;
