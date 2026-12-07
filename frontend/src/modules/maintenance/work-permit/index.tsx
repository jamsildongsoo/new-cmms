import type { RouteObject } from 'react-router-dom'
import { PermitForm, PermitList } from './PermitPages'
import { WorkPermitTemplatePage } from './WorkPermitTemplatePage'
export const permitRoutes: RouteObject[] = [
  { path: 'work-permit', element: <PermitList /> },
  { path: 'work-permit/new', element: <PermitForm /> },
  { path: 'work-permit/:id', element: <PermitForm /> },
  { path: 'work-permit/:id/edit', element: <PermitForm /> },
  { path: 'work-permit-templates', element: <WorkPermitTemplatePage /> },
]
