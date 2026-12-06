// Row shapes for the OO_Recruiting tables the app uses (phase 1 onboarding schema).
// Regenerate the full set with `npm run types` if the schema changes.

export type StaffRole = 'admin' | 'recruiter' | 'safety' | 'viewer'
export type CaseStatus = 'active' | 'onboarded' | 'withdrawn' | 'disqualified'
export type RequirementStatus =
  | 'not_started' | 'requested' | 'received' | 'verified' | 'rejected' | 'waived' | 'expired'
export type RequirementSubject = 'driver' | 'truck' | 'case'
export type CheckKind = 'MVR' | 'PSP' | 'CLEARINGHOUSE' | 'DRUG_TEST' | 'EMPLOYMENT'
export type LeadStage =
  | 'new' | 'contacted' | 'qualified' | 'docs_sent' | 'onboarded' | 'hauling' | 'lost' | 'no_fit'

export interface Staff {
  user_id: string
  email: string
  full_name: string | null
  role: StaffRole
  is_active: boolean
  created_at: string
}

export interface Stage { code: string; label: string; seq: number }

export interface RequirementType {
  code: string
  label: string
  stage: string
  applies_to: RequirementSubject
  dq_file: boolean
  confidential: boolean
  cfr_ref: string | null
  renews_every: string | null
  is_required: boolean
  verify_roles: StaffRole[]
  programs: string[] | null
  sort: number
  is_active: boolean
  description: string | null
}

export interface Lead {
  id: string
  full_name: string | null
  phone: string | null
  email: string | null
  source: string
  stage: LeadStage | null
  score: number | null
  program: string
  home_city: string | null
  home_zip: string | null
  truck_year: number | null
  truck_make: string | null
  truck_count: number | null
  tt_experience_months: number | null
  dot_number: string | null
  notes: string | null
  created_at: string | null
}

export interface OnboardingCase {
  id: string
  lead_id: string
  program: string
  status: CaseStatus
  stage: string
  assigned_to: string | null
  target_start_on: string | null
  completed_at: string | null
  end_reason: string | null
  created_at: string
  updated_at: string
}

export interface CaseBoardRow {
  id: string
  lead_id: string
  program: string
  status: CaseStatus
  stage: string
  stage_label: string
  stage_seq: number
  assigned_to: string | null
  target_start_on: string | null
  created_at: string
  updated_at: string
  full_name: string | null
  phone: string | null
  score: number | null
  required_items: number
  done_items: number
  problem_items: number
}

export interface Driver {
  id: string
  case_id: string
  first_name: string
  last_name: string
  date_of_birth: string | null
  phone_number: string | null
  email: string | null
  license_state: string | null
  cdl_number: string | null
  cdl_class: string | null
  cdl_expires_on: string | null
  driver_type: string
  hired_on: string | null
}

export interface Truck {
  id: string
  case_id: string
  driver_id: string | null
  owner_business: string | null
  unit_number: string | null
  vin: string | null
  make: string | null
  model: string | null
  model_year: number | null
  license_plate: string | null
  license_plate_state: string | null
  cab_type: string | null
  tare_weight_lbs: number | null
  eld_serial: string | null
}

export interface Document {
  id: string
  case_id: string
  driver_id: string | null
  truck_id: string | null
  document_type: string
  storage_path: string
  original_name: string
  mime_type: string
  size_bytes: number
  source: string
  uploaded_by: string | null
  created_at: string
}

export interface CaseRequirement {
  id: string
  case_id: string
  requirement_code: string
  driver_id: string | null
  truck_id: string | null
  status: RequirementStatus
  due_on: string | null
  expires_on: string | null
  document_id: string | null
  verified_by: string | null
  verified_at: string | null
  note: string | null
  updated_at: string
}

export interface BackgroundCheck {
  id: string
  case_id: string
  driver_id: string
  kind: CheckKind
  vendor: string
  vendor_ref: string | null
  ordered_at: string | null
  received_at: string | null
  outcome: 'clear' | 'review' | 'fail' | null
  summary: string | null
  document_id: string | null
  created_by: string | null
  created_at: string
}

export interface EmploymentAttempt { at: string; method: string; by: string | null; note: string | null }

export interface EmploymentHistory {
  id: string
  driver_id: string
  employer: string
  dot_regulated: boolean
  from_on: string | null
  to_on: string | null
  contact_name: string | null
  contact_phone: string | null
  contact_email: string | null
  attempts: EmploymentAttempt[]
  response_at: string | null
  outcome: 'verified' | 'no_response' | 'discrepancy' | null
  note: string | null
  created_at: string
}

export interface CaseEvent {
  id: number
  case_id: string
  at: string
  actor: string | null
  kind: string
  detail: Record<string, unknown>
}

export interface ExpiringRow {
  id: string
  case_id: string
  requirement_code: string
  label: string
  driver_id: string | null
  truck_id: string | null
  status: RequirementStatus
  expires_on: string
  days_left: number
}
