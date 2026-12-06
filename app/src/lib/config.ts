// Public values: the project URL and its publishable key are meant to ship in the browser.
// Row-level security in the database decides what each signed-in staff member can see.
// Never put a service role key or other secret here. VITE_SUPABASE_URL / VITE_SUPABASE_KEY override them.
export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://spdygxiepyaajgbyepzk.supabase.co'
export const SUPABASE_KEY: string =
  import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_yEDpcG-V0f2a0CfsD6sYvw_9kqU7nE9'

export const DOCS_BUCKET = 'onboarding-docs'
export const NTCI_APPLICATION_URL = 'https://US1L.ntconsult.com/pq.aspx?cw7779'
