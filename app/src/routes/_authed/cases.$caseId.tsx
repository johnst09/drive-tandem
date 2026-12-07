import { createFileRoute } from '@tanstack/react-router'
import { CasePage } from '@/features/cases/CasePage'

export const Route = createFileRoute('/_authed/cases/$caseId')({ component: Page })

function Page() {
  const { caseId } = Route.useParams()
  return <CasePage key={caseId} caseId={caseId} />
}
