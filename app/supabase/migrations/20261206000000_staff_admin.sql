-- Onboarding staff app: lets an admin add staff by email from the Staff page.
-- A person signs in once (magic link), which creates their auth.users row; an admin then grants a role.
-- The SQL editor and service role (auth.uid() is null) may call it too, which is how the first admin is added:
--   select grant_staff('<email>', 'admin', '<name>');

create or replace function grant_staff(p_email text, p_role staff_role, p_full_name text default null)
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare
  v_uid   uuid;
  v_email text := lower(trim(p_email));
begin
  if auth.uid() is not null and not has_role('admin') then
    raise exception 'Only admins can add staff' using errcode = '42501';
  end if;

  select id into v_uid from auth.users where lower(email) = v_email;
  if v_uid is null then
    raise exception 'No login for %. Ask them to sign in once at onboard.tandemtms.com, then add them again.', v_email
      using errcode = 'P0002';
  end if;

  insert into staff (user_id, email, full_name, role)
  values (v_uid, v_email, nullif(trim(p_full_name), ''), p_role)
  on conflict (user_id) do update
    set role = excluded.role,
        full_name = coalesce(excluded.full_name, staff.full_name),
        is_active = true;
  return v_uid;
end $$;

revoke execute on function grant_staff(text, staff_role, text) from public, anon;
grant  execute on function grant_staff(text, staff_role, text) to authenticated;
