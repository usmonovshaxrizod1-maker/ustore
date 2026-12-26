-- Hisobot: oylik savdo rejasi va oxirgi 12 oy (Toshkent vaqti bilan).
alter table public.shop_settings add column if not exists sales_goal bigint;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'shop_settings_sales_goal_check') then
    alter table public.shop_settings add constraint shop_settings_sales_goal_check
      check (sales_goal is null or sales_goal between 1 and 10000000000000);
  end if;
end $$;

create or replace function public.ustore_report_months(p_shop_id uuid)
returns table (month text, sales numeric, orders bigint)
language sql stable security definer set search_path = '' as $$
  with m as (
    select generate_series(date_trunc('month', now() at time zone 'Asia/Tashkent') - interval '11 months',
                           date_trunc('month', now() at time zone 'Asia/Tashkent'), interval '1 month') as start
  )
  select to_char(m.start, 'YYYY-MM'), coalesce(sum(coalesce(o.payable_total, o.total_price, 0)), 0)::numeric, count(o.id)
  from m
  left join public.orders o
    on o.shop_id = p_shop_id
   and o.created_at >= m.start at time zone 'Asia/Tashkent'
   and o.created_at < (m.start + interval '1 month') at time zone 'Asia/Tashkent'
   and o.payment_status = 'PAID' and o.status <> 'CANCELLED'
   and coalesce(o.receipt_review_status, '') <> 'REJECTED'
  group by m.start order by m.start
$$;
revoke all on function public.ustore_report_months(uuid) from public, anon, authenticated;
grant execute on function public.ustore_report_months(uuid) to service_role;
