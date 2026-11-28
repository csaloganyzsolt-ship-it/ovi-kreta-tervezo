-- Google-fiókos belépés: a Google a nevet `name` (és gyakran `full_name`) kulcson adja át; a profil neve innen is kitöltődik.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  subscribed boolean := coalesce(new.raw_user_meta_data ->> 'newsletter_subscribed', '') = 'true';
  v_name text := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(new.raw_user_meta_data ->> 'name'), ''), ''), 120);
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), v_name)
  on conflict (id) do nothing;

  if subscribed and new.email is not null then
    insert into public.newsletter_subscribers (email, user_id, subscribed, subscribed_at)
    values (lower(trim(new.email)), new.id, true, now())
    on conflict (email) do update set subscribed = true, subscribed_at = now(), unsubscribed_at = null;
  end if;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- A már létező, üres nevű profilok kitöltése a Google által átadott névvel.
update public.profiles p
set full_name = left(trim(u.raw_user_meta_data ->> 'name'), 120)
from auth.users u
where u.id = p.id
  and coalesce(p.full_name, '') = ''
  and coalesce(trim(u.raw_user_meta_data ->> 'name'), '') <> '';
