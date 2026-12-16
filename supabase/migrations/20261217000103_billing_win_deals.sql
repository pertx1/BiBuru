-- Facturación · el primer logro también cuenta con una colaboración cobrada de CREAR-1 (`brand_deals.paid_cents`).
-- Sustituye la comprobación provisional de `collabs.paid_at` (esa tabla no llegó a existir). Se comprueba al llamarla
-- (`to_regclass`): esta migración corre antes que la de `brand_deals`.
create or replace function public.billing_has_win(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v boolean;
begin
  select exists (
    select 1 from public.orders o
    where o.paid_cents > 0 and o.status <> 'cancelado'
      and o.workspace_id in (select m.workspace_id from public.workspace_members m where m.user_id = p_user)
  ) into v;
  if not v and to_regclass('public.brand_deals') is not null then
    execute 'select exists (select 1 from public.brand_deals d where d.paid_cents > 0 and d.status <> ''perdida'' and d.workspace_id in '
         || '(select m.workspace_id from public.workspace_members m where m.user_id = $1))' into v using p_user;
  end if;
  return coalesce(v, false);
end;
$$;
revoke all on function public.billing_has_win(uuid) from public, anon, authenticated;
