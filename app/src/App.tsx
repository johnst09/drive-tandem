import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useSession } from './lib/session'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import NotStaff from './pages/NotStaff'
import Board from './pages/Board'
import Leads from './pages/Leads'
import CaseDetail from './pages/CaseDetail'
import Queue from './pages/Queue'
import StaffPage from './pages/Staff'
import { TandemMark } from './components/TandemMark'

const ROLE_LABEL = { admin: 'Admin', recruiter: 'Recruiter', safety: 'Safety', viewer: 'Viewer' } as const

export default function App() {
  const { session, me, ready, loadError, is } = useSession()

  if (!ready) return <div className="center muted">Loading…</div>
  if (!session) return <Login />
  if (loadError) return <div className="center error">Could not load your account: {loadError}</div>
  if (!me) return <NotStaff />

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <TandemMark className="logo" />
          <span>Tandem</span>
          <span className="app-name">Onboarding</span>
        </div>
        <nav>
          <NavLink to="/" end>Board</NavLink>
          <NavLink to="/leads">Qualified leads</NavLink>
          <NavLink to="/queue">Review and expiry</NavLink>
          {is('admin') && <NavLink to="/staff">Staff</NavLink>}
        </nav>
        <div className="who">
          <span title={me.email}>{me.full_name || me.email}</span>
          <span className={`role role-${me.role}`}>{ROLE_LABEL[me.role]}</span>
          <button className="link" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Board />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/cases/:id" element={<CaseDetail />} />
          <Route path="/queue" element={<Queue />} />
          <Route path="/staff" element={is('admin') ? <StaffPage /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  )
}
