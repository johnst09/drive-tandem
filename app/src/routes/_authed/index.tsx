import { createFileRoute } from '@tanstack/react-router'
import { BoardPage } from '@/features/cases/BoardPage'

export const Route = createFileRoute('/_authed/')({ component: BoardPage })
