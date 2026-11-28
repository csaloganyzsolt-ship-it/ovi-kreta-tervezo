-- Kuponok: felhasználónkénti limit, csomagszűrés és atomi beváltás (sorzár alatt, versenyhelyzet ellen).
-- A migráció idempotens, többször is lefuttatható.

-- NULL = korlátlan felhasználónként; pozitív szám = ugyanaz az e-mail cím legfeljebb ennyiszer használhatja. A meglévő kuponok is 1-et kapnak.
alter table public.coupons add column if not exists max_uses_per_user integer default 1;
-- NULL vagy üres tömb = minden csomagra érvényes; egyébként a csomagkódok listája (daily, weekly, weekly_detailed, academic_daily, academic_weekly).
alter table public.coupons add column if not exists allowed_products text[] default null;

do $$
begin
  alter table public.coupons add constraint coupons_max_uses_per_user_check check (max_uses_per_user is null or max_uses_per_user >= 1);
exception when duplicate_object then null;
end $$;

-- Gyors felhasználónkénti lekérdezés.
create index if not exists idx_coupon_redemptions_code_email on public.coupon_redemptions (coupon_code, lower(user_email));
-- Ugyanarra a dokumentumra ugyanaz a kupon csak egyszer naplózódhat (idempotens beváltás gyors kereséséhez).
create index if not exists idx_coupon_redemptions_code_document on public.coupon_redemptions (coupon_code, document_id);

-- Atomi beváltás: a kuponsor FOR UPDATE zárat kap, így párhuzamos kéréseknél sem léphető túl sem az összesített, sem a felhasználónkénti keret.
-- p_enforce = false: a fizetés már megtörtént (részleges kupon), ezért csak naplóz, de ugyanúgy idempotensen.
-- Visszatérés: {"ok": true, "already": bool} vagy {"ok": false, "reason": not_found|inactive|expired|product|exhausted|per_user}.
create or replace function public.redeem_coupon_atomic(
  p_code text,
  p_user_email text,
  p_document_id text,
  p_plan_mode text,
  p_plan_key text,
  p_original_price integer,
  p_discount_amount integer,
  p_final_price integer,
  p_enforce boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_email text := nullif(lower(btrim(coalesce(p_user_email, ''))), '');
  v_coupon public.coupons%rowtype;
  v_total integer;
  v_user integer;
begin
  select * into v_coupon from public.coupons where code = v_code for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  -- Idempotencia: ugyanarra a dokumentumra már van beváltás.
  if p_document_id is not null and exists (
    select 1 from public.coupon_redemptions where coupon_code = v_code and document_id = p_document_id
  ) then
    return jsonb_build_object('ok', true, 'already', true);
  end if;

  if p_enforce then
    if v_coupon.is_active is not true then
      return jsonb_build_object('ok', false, 'reason', 'inactive');
    end if;
    if v_coupon.valid_until is not null and v_coupon.valid_until < now() then
      return jsonb_build_object('ok', false, 'reason', 'expired');
    end if;
    if p_plan_key is not null and v_coupon.allowed_products is not null
       and cardinality(v_coupon.allowed_products) > 0
       and not (p_plan_key = any (v_coupon.allowed_products)) then
      return jsonb_build_object('ok', false, 'reason', 'product');
    end if;
    if v_coupon.max_uses is not null then
      select count(*) into v_total from public.coupon_redemptions where coupon_code = v_code;
      if v_total >= v_coupon.max_uses then
        return jsonb_build_object('ok', false, 'reason', 'exhausted');
      end if;
    end if;
    if v_coupon.max_uses_per_user is not null and v_email is not null then
      select count(*) into v_user from public.coupon_redemptions
        where coupon_code = v_code and lower(user_email) = v_email;
      if v_user >= v_coupon.max_uses_per_user then
        return jsonb_build_object('ok', false, 'reason', 'per_user');
      end if;
    end if;
  end if;

  insert into public.coupon_redemptions (coupon_code, user_email, document_id, plan_mode, original_price, discount_amount, final_price)
  values (v_code, v_email, p_document_id, p_plan_mode, p_original_price, p_discount_amount, p_final_price);
  return jsonb_build_object('ok', true, 'already', false);
end;
$$;

revoke execute on function public.redeem_coupon_atomic(text, text, text, text, text, integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.redeem_coupon_atomic(text, text, text, text, text, integer, integer, integer, boolean) to service_role;
