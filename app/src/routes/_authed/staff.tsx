import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useMe } from '@/lib/staff'
import { StaffPage } from '@/features/staff/StaffPage'

export const Route = createFileRoute('/_authed/staff')({ component: Gate })

function Gate() {
  const { is } = useMe()
  return is('admin') ? <StaffPage /> : <Navigate to="/" />
}
