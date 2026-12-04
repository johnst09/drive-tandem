-- Hardening after the Supabase security advisor ran on phase 1 (2026-12-04).
-- Trigger functions are not callable over the API; has_role and is_staff are signed-in only;
-- touch_updated_at gets a fixed search_path.

revoke execute on function case_requirement_after()    from public, anon, authenticated;
revoke execute on function case_requirement_changed()  from public, anon, authenticated;
revoke execute on function onboarding_case_logged()    from public, anon, authenticated;
revoke execute on function seed_driver_requirements()  from public, anon, authenticated;
revoke execute on function seed_truck_requirements()   from public, anon, authenticated;
revoke execute on function touch_updated_at()          from public, anon, authenticated;

revoke execute on function has_role(staff_role[]) from public, anon;
revoke execute on function is_staff()             from public, anon;
grant  execute on function has_role(staff_role[]) to authenticated;
grant  execute on function is_staff()             to authenticated;

alter function touch_updated_at() set search_path = public;
