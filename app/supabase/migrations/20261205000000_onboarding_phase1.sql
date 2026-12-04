-- Onboarding app, phase 1 (staff tracker) for the OO_Recruiting Supabase project.
-- Scope: https://claude.ai/artifact/Q1BsbPySqeCcCJLELDazWF
--
-- Adds: staff roles, onboarding cases (one per qualified lead), drivers and trucks on a case,
-- the onboarding rules as data (stages, requirement types), the per-case checklist, documents,
-- background checks, previous employers and an audit log. Row-level security gives staff access
-- by role; drug test and Clearinghouse results are visible to safety and admin only.
--
-- Existing tables (leads, touches, campaigns, carrier_checks) keep their columns. This migration
-- only adds staff read/update policies to leads and touches so the app can open cases from them.
-- Column names on ob_drivers and ob_trucks follow Tandem_Base drivers and trucks for a later sync.

-- =========================================================================================
-- Staff and roles
-- =========================================================================================

create type staff_role as enum ('admin', 'recruiter', 'safety', 'viewer');

create table staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  full_name  text,
  role       staff_role not null default 'viewer',
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table staff is 'App staff logins and their role. Rows are added by an admin.';

-- True when the signed-in user is active staff holding one of the given roles.
create or replace function has_role(variadic roles staff_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff s
    where s.user_id = auth.uid() and s.is_active and s.role = any (roles)
  );
$$;

create or replace function is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s where s.user_id = auth.uid() and s.is_active);
$$;

-- =========================================================================================
-- Rules as data: stages and requirement types
-- =========================================================================================

create table onboarding_stages (
  code  text primary key,
  label text not null,
  seq   int  not null unique
);
comment on table onboarding_stages is 'Onboarding stages in order. A case sits at the lowest stage that still has an open required item.';

insert into onboarding_stages (code, label, seq) values
  ('qualified',        'Qualified',                     1),
  ('paperwork',        'Paperwork out',                 2),
  ('driver_checks',    'Driver checks',                 3),
  ('driver_documents', 'Driver documents',              4),
  ('truck_documents',  'Truck and business documents',  5),
  ('lease',            'Lease signed',                  6),
  ('inspection',       'Truck inspected',               7),
  ('ready',            'Ready to haul',                 8);

create type requirement_subject as enum ('driver', 'truck', 'case');

create table requirement_types (
  code               text primary key,
  label              text not null,
  stage              text not null references onboarding_stages (code),
  applies_to         requirement_subject not null,
  dq_file            boolean not null default false,  -- belongs in the 49 CFR 391.51 DQ file
  confidential       boolean not null default false,  -- Part 382 result: safety and admin only
  cfr_ref            text,
  renews_every       interval,                        -- null = once
  is_required        boolean not null default true,
  verify_roles       staff_role[] not null default '{safety,admin}',
  programs           text[],                          -- null = every program
  tandem_expiry_type text,                            -- Tandem truck_expiries.expiry_type for the sync
  tandem_qualification text,                          -- Tandem driver_qualifications.qualification
  sort               int not null default 0,
  is_active          boolean not null default true,
  description        text
);
comment on table requirement_types is 'Each onboarding item. A new case gets one checklist row per active type for its program.';

insert into requirement_types
  (code, label, stage, applies_to, dq_file, confidential, cfr_ref, renews_every, is_required, verify_roles, tandem_expiry_type, tandem_qualification, sort, description)
values
  ('ENGLISH_PROFICIENCY', 'English proficiency check', 'qualified', 'driver', false, false, '391.11(b)(2)', null, true, '{recruiter,safety,admin}', null, null, 10,
   'Recruiter confirms on the qualifying call.'),
  ('APPLICATION', 'Employment application', 'paperwork', 'driver', true, false, '391.21', null, true, '{safety,admin}', null, null, 20,
   'Currently completed on the NTCI online application.'),
  ('CONSENTS', 'FCRA disclosure and check consents', 'paperwork', 'driver', false, false, null, null, true, '{recruiter,safety,admin}', null, null, 30,
   'MVR, PSP, Clearinghouse and previous-employer release.'),
  ('CLEARINGHOUSE_QUERY', 'Clearinghouse full query', 'driver_checks', 'driver', false, true, '382.701', '1 year', true, '{safety,admin}', null, 'CLEARINGHOUSE_QUERY', 40,
   'Pre-hire full query; a limited query every year after.'),
  ('MVR', 'MVR, every state licensed in 3 years', 'driver_checks', 'driver', true, false, '391.23(a)', '1 year', true, '{safety,admin}', null, 'MVR', 50,
   'Within 30 days of hire, then yearly. The CDLIS MVR also proves medical certification.'),
  ('PSP', 'PSP report', 'driver_checks', 'driver', false, false, null, null, false, '{safety,admin}', null, null, 60,
   'Optional. Needs its own consent.'),
  ('EMPLOYMENT_HISTORY', 'Previous-employer safety history', 'driver_checks', 'driver', true, false, '391.23(d)', null, true, '{safety,admin}', null, null, 70,
   '3 years of DOT employers; each attempt logged in employment_history.'),
  ('DRUG_TEST', 'Pre-employment drug test', 'driver_checks', 'driver', false, true, '382.301', null, true, '{safety,admin}', null, null, 80,
   'Negative result before any dispatch.'),
  ('CDL', 'CDL, front and back', 'driver_documents', 'driver', true, false, '391.33', null, true, '{safety,admin}', null, 'CDL', 90,
   'Class A. Check for a non-domiciled marking. Expiry = license expiry.'),
  ('MEDICAL_CERT', 'Medical certification', 'driver_documents', 'driver', true, false, '391.51(b)(7)', null, true, '{safety,admin}', null, 'MEDICAL_CERT', 100,
   'Verified on the CDLIS MVR; examiner on the National Registry. Expiry up to 2 years.'),
  ('W9', 'W-9', 'truck_documents', 'case', false, false, null, null, true, '{recruiter,safety,admin}', null, null, 110,
   'Name and TIN match the settlement payee.'),
  ('TRUCK_TITLE', 'Truck title', 'truck_documents', 'truck', false, false, '376.12', null, true, '{recruiter,safety,admin}', null, null, 120,
   'Owner on title matches the lessor on the lease.'),
  ('REGISTRATION', 'Truck registration (IRP)', 'truck_documents', 'truck', false, false, null, '1 year', true, '{recruiter,safety,admin}', 'REGISTRATION', null, 130, null),
  ('DOT_INSPECTION', 'Annual DOT inspection', 'truck_documents', 'truck', false, false, '396.17', '1 year', true, '{safety,admin}', 'DOT_INSPECTION', null, 140, null),
  ('NTL_INSURANCE', 'Bobtail or non-trucking liability insurance', 'truck_documents', 'truck', false, false, null, null, true, '{safety,admin}', 'BOBTAIL_INSURANCE', null, 150,
   'Certificate names US1 as additional insured. Expiry = policy end.'),
  ('PHYSICAL_DAMAGE_INSURANCE', 'Physical damage insurance', 'truck_documents', 'truck', false, false, null, null, false, '{safety,admin}', 'PHYSICAL_DAMAGE_INSURANCE', null, 160, null),
  ('OCC_ACC_INSURANCE', 'Occupational accident insurance', 'truck_documents', 'case', false, false, null, null, true, '{safety,admin}', null, null, 170,
   'Required by the lease unless bought through US1 deductions.'),
  ('LEASE', 'Independent contractor agreement', 'lease', 'case', false, false, '376.12', null, true, '{safety,admin}', null, null, 180,
   'Sent and signed through Acrobat Sign.'),
  ('EQUIPMENT_RECEIPT', 'Equipment receipt', 'lease', 'truck', false, false, '376.11(b)', null, true, '{safety,admin}', null, null, 190, null),
  ('US1_INSPECTION', 'US1 truck inspection', 'inspection', 'truck', false, false, null, '3 months', true, '{safety,admin}', 'QUARTERLY_INSPECTION', null, 200,
   'Photo checklist at the yard.'),
  ('ELD_INSTALL', 'ELD installed and linked', 'inspection', 'truck', false, false, '395.8', null, true, '{safety,admin}', null, null, 210,
   'Record the ELD serial on the truck.'),
  ('DQ_REVIEW', 'DQ file review and sign-off', 'ready', 'driver', true, false, '391.25', '1 year', true, '{safety,admin}', null, 'ANNUAL_REVIEW', 220,
   'Signed by the qualifications team; repeats yearly as the annual review.');

-- =========================================================================================
-- Cases, drivers, trucks
-- =========================================================================================

create type case_status as enum ('active', 'onboarded', 'withdrawn', 'disqualified');

create table onboarding_cases (
  id               uuid primary key default gen_random_uuid(),
  lead_id          uuid not null unique references leads (id),
  program          text not null default 'us1-chicago',
  status           case_status not null default 'active',
  stage            text not null default 'qualified' references onboarding_stages (code),
  assigned_to      uuid references staff (user_id),
  target_start_on  date,
  completed_at     timestamptz,
  end_reason       text,
  tandem_synced_at timestamptz,
  created_by       uuid default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (status not in ('withdrawn', 'disqualified') or end_reason is not null)
);
create index on onboarding_cases (status, stage);

create table ob_drivers (
  id               uuid primary key default gen_random_uuid(),
  case_id          uuid not null references onboarding_cases (id) on delete cascade,
  first_name       text not null,
  last_name        text not null,
  date_of_birth    date,
  phone_number     text,
  email            text,
  license_state    text,
  cdl_number       text,
  cdl_class        text,
  cdl_expires_on   date,
  driver_type      text not null default 'OWNER_OPERATOR'
                   check (driver_type in ('OWNER_OPERATOR', 'FLEET_DRIVER', 'COMPANY_DRIVER')),
  hired_on         date,
  tandem_driver_id uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on ob_drivers (case_id);
comment on table ob_drivers is 'Drivers on a case. Columns mirror Tandem_Base drivers. No SSN is stored.';

create table ob_trucks (
  id                  uuid primary key default gen_random_uuid(),
  case_id             uuid not null references onboarding_cases (id) on delete cascade,
  driver_id           uuid references ob_drivers (id) on delete set null,
  owner_business      text,
  unit_number         text,
  vin                 text,
  make                text,
  model               text,
  model_year          int,
  license_plate       text,
  license_plate_state text,
  cab_type            text check (cab_type in ('DAY_CAB', 'SLEEPER')),
  tare_weight_lbs     int,
  eld_serial          text,
  tandem_truck_id     uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on ob_trucks (case_id);
comment on table ob_trucks is 'Trucks on a case. Columns mirror Tandem_Base trucks (ownership LEASED on sync).';

-- =========================================================================================
-- Documents, checklist, checks, previous employers
-- =========================================================================================

create table ob_documents (
  id             uuid primary key default gen_random_uuid(),
  case_id        uuid not null references onboarding_cases (id) on delete cascade,
  driver_id      uuid references ob_drivers (id) on delete set null,
  truck_id       uuid references ob_trucks (id) on delete set null,
  document_type  text not null references requirement_types (code),
  storage_path   text not null unique,  -- object path in the onboarding-docs bucket
  original_name  text not null,
  mime_type      text not null,
  size_bytes     bigint not null,
  sha256         text,
  source         text not null default 'upload' check (source in ('upload', 'esign', 'vendor')),
  uploaded_by    uuid default auth.uid(),
  created_at     timestamptz not null default now()
);
create index on ob_documents (case_id);

create type requirement_status as enum
  ('not_started', 'requested', 'received', 'verified', 'rejected', 'waived', 'expired');

create table case_requirements (
  id               uuid primary key default gen_random_uuid(),
  case_id          uuid not null references onboarding_cases (id) on delete cascade,
  requirement_code text not null references requirement_types (code),
  driver_id        uuid references ob_drivers (id) on delete cascade,
  truck_id         uuid references ob_trucks (id) on delete cascade,
  status           requirement_status not null default 'not_started',
  due_on           date,
  expires_on       date,
  document_id      uuid references ob_documents (id) on delete set null,
  verified_by      uuid references staff (user_id),
  verified_at      timestamptz,
  note             text,
  updated_at       timestamptz not null default now(),
  check (num_nonnulls(driver_id, truck_id) <= 1)
);
create unique index case_requirements_uniq
  on case_requirements (case_id, requirement_code,
                        coalesce(driver_id, '00000000-0000-0000-0000-000000000000'::uuid),
                        coalesce(truck_id,  '00000000-0000-0000-0000-000000000000'::uuid));
create index on case_requirements (status, expires_on);

create type check_kind as enum ('MVR', 'PSP', 'CLEARINGHOUSE', 'DRUG_TEST', 'EMPLOYMENT');

create table background_checks (
  id          uuid primary key default gen_random_uuid(),
  case_id     uuid not null references onboarding_cases (id) on delete cascade,
  driver_id   uuid not null references ob_drivers (id) on delete cascade,
  kind        check_kind not null,
  vendor      text not null default 'NTCI',
  vendor_ref  text,
  ordered_at  timestamptz,
  received_at timestamptz,
  outcome     text check (outcome in ('clear', 'review', 'fail')),
  summary     text,
  document_id uuid references ob_documents (id) on delete set null,
  raw         jsonb,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index on background_checks (case_id);
comment on table background_checks is 'Check results by vendor. DRUG_TEST and CLEARINGHOUSE rows are safety and admin only (Part 382).';

create table employment_history (
  id            uuid primary key default gen_random_uuid(),
  driver_id     uuid not null references ob_drivers (id) on delete cascade,
  employer      text not null,
  dot_regulated boolean not null default true,
  from_on       date,
  to_on         date,
  contact_name  text,
  contact_phone text,
  contact_email text,
  attempts      jsonb not null default '[]',  -- [{at, method, by, note}]
  response_at   timestamptz,
  outcome       text check (outcome in ('verified', 'no_response', 'discrepancy')),
  note          text,
  created_at    timestamptz not null default now()
);
create index on employment_history (driver_id);

create table case_events (
  id       bigint generated always as identity primary key,
  case_id  uuid not null references onboarding_cases (id) on delete cascade,
  at       timestamptz not null default now(),
  actor    uuid default auth.uid(),
  kind     text not null,  -- case_opened, stage_changed, status_changed, requirement_changed
  detail   jsonb not null default '{}'
);
create index on case_events (case_id, at desc);

-- =========================================================================================
-- Functions and triggers
-- =========================================================================================

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger onboarding_cases_touch before update on onboarding_cases for each row execute function touch_updated_at();
create trigger ob_drivers_touch       before update on ob_drivers       for each row execute function touch_updated_at();
create trigger ob_trucks_touch        before update on ob_trucks        for each row execute function touch_updated_at();

-- Adds the checklist rows a driver, truck or case needs. Safe to call twice.
create or replace function seed_requirements(p_case uuid, p_subject requirement_subject, p_subject_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_program text;
begin
  select program into v_program from onboarding_cases where id = p_case;
  insert into case_requirements (case_id, requirement_code, driver_id, truck_id)
  select p_case, rt.code,
         case when p_subject = 'driver' then p_subject_id end,
         case when p_subject = 'truck'  then p_subject_id end
  from requirement_types rt
  where rt.is_active and rt.applies_to = p_subject
    and (rt.programs is null or v_program = any (rt.programs))
  on conflict do nothing;
end $$;

create or replace function seed_driver_requirements() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform seed_requirements(new.case_id, 'driver', new.id);
  return new;
end $$;

create or replace function seed_truck_requirements() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform seed_requirements(new.case_id, 'truck', new.id);
  return new;
end $$;

create trigger ob_drivers_seed after insert on ob_drivers for each row execute function seed_driver_requirements();
create trigger ob_trucks_seed  after insert on ob_trucks  for each row execute function seed_truck_requirements();

-- Sets the case stage to the lowest stage with an open required item; marks the case onboarded
-- when none are left, and mirrors progress onto leads.stage. An onboarded case stays onboarded:
-- later expiries show in expiring_requirements instead of reopening it.
create or replace function recompute_case_stage(p_case uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_case   onboarding_cases%rowtype;
  v_stage  text;
begin
  select * into v_case from onboarding_cases where id = p_case for update;
  if not found or v_case.status <> 'active' then
    return;
  end if;

  select s.code into v_stage
  from case_requirements cr
  join requirement_types rt on rt.code = cr.requirement_code
  join onboarding_stages s on s.code = rt.stage
  where cr.case_id = p_case and rt.is_required and cr.status not in ('verified', 'waived')
  order by s.seq
  limit 1;

  if v_stage is null then
    update onboarding_cases
       set stage = 'ready', status = 'onboarded', completed_at = coalesce(completed_at, now())
     where id = p_case and status <> 'onboarded';
    update leads set stage = 'onboarded' where id = v_case.lead_id and stage <> 'onboarded';
  else
    if v_stage is distinct from v_case.stage then
      update onboarding_cases set stage = v_stage where id = p_case;
    end if;
    if (select seq from onboarding_stages where code = v_stage) > 2 then
      update leads set stage = 'docs_sent' where id = v_case.lead_id and stage in ('new', 'contacted', 'qualified');
    end if;
  end if;
end $$;

-- Guards who may verify an item, stamps who did, logs the change and recomputes the stage.
create or replace function case_requirement_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_roles staff_role[];
begin
  new.updated_at := now();
  if new.status = 'verified' and old.status is distinct from 'verified' then
    select verify_roles into v_roles from requirement_types where code = new.requirement_code;
    -- auth.uid() is null for the service role and SQL run by the owner: those may verify.
    if auth.uid() is not null and not has_role(variadic v_roles) then
      raise exception 'Only % may verify %', array_to_string(v_roles, ', '), new.requirement_code
        using errcode = '42501';
    end if;
    new.verified_by := auth.uid();
    new.verified_at := now();
  elsif new.status <> 'verified' then
    new.verified_by := null;
    new.verified_at := null;
  end if;
  return new;
end $$;

create trigger case_requirements_guard before update on case_requirements
for each row execute function case_requirement_changed();

create or replace function case_requirement_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into case_events (case_id, kind, detail)
    values (new.case_id, 'requirement_changed',
            jsonb_build_object('requirement', new.requirement_code, 'requirement_id', new.id,
                               'from', old.status, 'to', new.status));
  end if;
  perform recompute_case_stage(new.case_id);
  return null;
end $$;

create trigger case_requirements_after after insert or update on case_requirements
for each row execute function case_requirement_after();

create or replace function onboarding_case_logged() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into case_events (case_id, kind, detail) values (new.id, 'case_opened', jsonb_build_object('lead_id', new.lead_id));
  else
    if new.stage is distinct from old.stage then
      insert into case_events (case_id, kind, detail) values (new.id, 'stage_changed', jsonb_build_object('from', old.stage, 'to', new.stage));
    end if;
    if new.status is distinct from old.status then
      insert into case_events (case_id, kind, detail) values (new.id, 'status_changed',
        jsonb_build_object('from', old.status, 'to', new.status, 'reason', new.end_reason));
      if new.status in ('withdrawn', 'disqualified') then
        update leads set stage = 'lost', lost_reason = coalesce(lost_reason, new.end_reason) where id = new.lead_id;
      end if;
    end if;
  end if;
  return null;
end $$;

create trigger onboarding_cases_logged after insert or update on onboarding_cases
for each row execute function onboarding_case_logged();

-- Opens a case from a qualified lead: one driver (from the lead's name and contact) and one truck
-- (from the lead's truck year and make), with their checklists. Returns the case id.
create or replace function open_case(p_lead uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_lead  leads%rowtype;
  v_case  uuid;
  v_drv   uuid;
  v_first text;
  v_last  text;
begin
  if auth.uid() is not null and not has_role('admin', 'recruiter') then
    raise exception 'Only recruiters and admins can open a case' using errcode = '42501';
  end if;

  select * into v_lead from leads where id = p_lead;
  if not found then
    raise exception 'Lead % not found', p_lead;
  end if;

  select id into v_case from onboarding_cases where lead_id = p_lead;
  if found then
    return v_case;
  end if;

  v_first := coalesce(nullif(split_part(trim(v_lead.full_name), ' ', 1), ''), 'Unknown');
  v_last  := coalesce(nullif(trim(substr(trim(v_lead.full_name), length(v_first) + 1)), ''), '-');

  insert into onboarding_cases (lead_id, program, assigned_to)
  values (p_lead, coalesce(v_lead.program, 'us1-chicago'),
          case when auth.uid() is not null and is_staff() then auth.uid() end)
  returning id into v_case;

  perform seed_requirements(v_case, 'case', null);

  insert into ob_drivers (case_id, first_name, last_name, phone_number, email)
  values (v_case, v_first, v_last, v_lead.phone, v_lead.email)
  returning id into v_drv;

  insert into ob_trucks (case_id, driver_id, model_year, make)
  values (v_case, v_drv, v_lead.truck_year, v_lead.truck_make);

  update leads set stage = 'qualified' where id = p_lead and stage in ('new', 'contacted');
  perform recompute_case_stage(v_case);
  return v_case;
end $$;

-- Marks verified items past their expiry as expired. Run nightly (pg_cron or a scheduled task).
create or replace function expire_requirements()
returns int language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  update case_requirements set status = 'expired'
  where status = 'verified' and expires_on is not null and expires_on < current_date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Items that expire in the next 30 days, or already have.
create view expiring_requirements with (security_invoker = true) as
select cr.id, cr.case_id, cr.requirement_code, rt.label, cr.driver_id, cr.truck_id,
       cr.status, cr.expires_on, cr.expires_on - current_date as days_left
from case_requirements cr
join requirement_types rt on rt.code = cr.requirement_code
where cr.expires_on is not null
  and cr.status in ('verified', 'expired')
  and cr.expires_on <= current_date + 30
order by cr.expires_on;

-- One row per case for the board.
create view case_board with (security_invoker = true) as
select c.id, c.lead_id, c.program, c.status, c.stage, s.label as stage_label, s.seq as stage_seq,
       c.assigned_to, c.target_start_on, c.created_at, c.updated_at,
       l.full_name, l.phone, l.score,
       count(cr.*) filter (where rt.is_required)                                          as required_items,
       count(cr.*) filter (where rt.is_required and cr.status in ('verified', 'waived'))  as done_items,
       count(cr.*) filter (where cr.status in ('rejected', 'expired'))                    as problem_items
from onboarding_cases c
join leads l on l.id = c.lead_id
join onboarding_stages s on s.code = c.stage
left join case_requirements cr on cr.case_id = c.id
left join requirement_types rt on rt.code = cr.requirement_code
group by c.id, s.label, s.seq, l.full_name, l.phone, l.score;

-- =========================================================================================
-- Row-level security
-- =========================================================================================

alter table staff              enable row level security;
alter table onboarding_stages  enable row level security;
alter table requirement_types  enable row level security;
alter table onboarding_cases   enable row level security;
alter table ob_drivers         enable row level security;
alter table ob_trucks          enable row level security;
alter table ob_documents       enable row level security;
alter table case_requirements  enable row level security;
alter table background_checks  enable row level security;
alter table employment_history enable row level security;
alter table case_events        enable row level security;

-- Staff list: everyone on staff reads it; admins manage it.
create policy staff_read  on staff for select to authenticated using (is_staff());
create policy staff_admin on staff for all    to authenticated using (has_role('admin')) with check (has_role('admin'));

-- Rules: staff read; admins edit.
create policy stages_read  on onboarding_stages for select to authenticated using (is_staff());
create policy stages_admin on onboarding_stages for all    to authenticated using (has_role('admin')) with check (has_role('admin'));
create policy rtypes_read  on requirement_types for select to authenticated using (is_staff());
create policy rtypes_admin on requirement_types for all    to authenticated using (has_role('admin')) with check (has_role('admin'));

-- Working tables: staff read; admin, recruiter and safety write. Deletes are admin only.
create policy cases_read   on onboarding_cases for select to authenticated using (is_staff());
create policy cases_insert on onboarding_cases for insert to authenticated with check (has_role('admin', 'recruiter'));
create policy cases_update on onboarding_cases for update to authenticated using (has_role('admin', 'recruiter', 'safety'));
create policy cases_delete on onboarding_cases for delete to authenticated using (has_role('admin'));

create policy drivers_read  on ob_drivers for select to authenticated using (is_staff());
create policy drivers_write on ob_drivers for insert to authenticated with check (has_role('admin', 'recruiter', 'safety'));
create policy drivers_upd   on ob_drivers for update to authenticated using (has_role('admin', 'recruiter', 'safety'));
create policy drivers_del   on ob_drivers for delete to authenticated using (has_role('admin'));

create policy trucks_read  on ob_trucks for select to authenticated using (is_staff());
create policy trucks_write on ob_trucks for insert to authenticated with check (has_role('admin', 'recruiter', 'safety'));
create policy trucks_upd   on ob_trucks for update to authenticated using (has_role('admin', 'recruiter', 'safety'));
create policy trucks_del   on ob_trucks for delete to authenticated using (has_role('admin'));

create policy docs_read  on ob_documents for select to authenticated using (is_staff());
create policy docs_write on ob_documents for insert to authenticated with check (has_role('admin', 'recruiter', 'safety'));
create policy docs_del   on ob_documents for delete to authenticated using (has_role('admin'));

create policy reqs_read  on case_requirements for select to authenticated using (is_staff());
create policy reqs_write on case_requirements for insert to authenticated with check (has_role('admin', 'recruiter', 'safety'));
create policy reqs_upd   on case_requirements for update to authenticated using (has_role('admin', 'recruiter', 'safety'));
create policy reqs_del   on case_requirements for delete to authenticated using (has_role('admin'));

create policy emp_read  on employment_history for select to authenticated using (is_staff());
create policy emp_write on employment_history for insert to authenticated with check (has_role('admin', 'recruiter', 'safety'));
create policy emp_upd   on employment_history for update to authenticated using (has_role('admin', 'recruiter', 'safety'));
create policy emp_del   on employment_history for delete to authenticated using (has_role('admin'));

-- Checks: drug test and Clearinghouse rows are safety and admin only.
create policy checks_read on background_checks for select to authenticated
  using (has_role('admin', 'safety') or (is_staff() and kind not in ('DRUG_TEST', 'CLEARINGHOUSE')));
create policy checks_write on background_checks for insert to authenticated
  with check (has_role('admin', 'safety') or (has_role('recruiter') and kind not in ('DRUG_TEST', 'CLEARINGHOUSE')));
create policy checks_upd on background_checks for update to authenticated
  using (has_role('admin', 'safety') or (has_role('recruiter') and kind not in ('DRUG_TEST', 'CLEARINGHOUSE')))
  with check (has_role('admin', 'safety') or (has_role('recruiter') and kind not in ('DRUG_TEST', 'CLEARINGHOUSE')));
create policy checks_del on background_checks for delete to authenticated using (has_role('admin'));

-- Audit log: staff read; rows come only from triggers.
create policy events_read on case_events for select to authenticated using (is_staff());

-- Existing recruiting tables: staff can read leads and touches; recruiters and admins update leads
-- and log touches. The service role and the call queue keep working as before.
create policy leads_staff_read   on leads   for select to authenticated using (is_staff());
create policy leads_staff_update on leads   for update to authenticated using (has_role('admin', 'recruiter'));
create policy touches_staff_read on touches for select to authenticated using (is_staff());
create policy touches_staff_add  on touches for insert to authenticated with check (has_role('admin', 'recruiter'));

-- Functions callable from the app.
revoke execute on function open_case(uuid)                                       from public, anon;
revoke execute on function seed_requirements(uuid, requirement_subject, uuid)    from public, anon, authenticated;
revoke execute on function recompute_case_stage(uuid)                            from public, anon, authenticated;
revoke execute on function expire_requirements()                                 from public, anon, authenticated;
grant  execute on function open_case(uuid) to authenticated;

-- =========================================================================================
-- File storage: private bucket, path = <case_id>/<file>
-- =========================================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('onboarding-docs', 'onboarding-docs', false, 26214400)  -- 25 MB per file
on conflict (id) do nothing;

create policy onboarding_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'onboarding-docs' and is_staff());
create policy onboarding_docs_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'onboarding-docs' and has_role('admin', 'recruiter', 'safety'));
create policy onboarding_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'onboarding-docs' and has_role('admin'));
