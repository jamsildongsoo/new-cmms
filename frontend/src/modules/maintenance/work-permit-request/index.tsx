import type { RouteObject } from 'react-router-dom'
import { PermitRequestFormPage, PermitRequestListPage } from './PermitRequestPages'

export const permitRequestRoutes: RouteObject[] = [
  { path: 'work-permit-request', element: <PermitRequestListPage /> },
  { path: 'work-permit-request/new', element: <PermitRequestFormPage /> },
  { path: 'work-permit-request/:id', element: <PermitRequestFormPage /> },
  { path: 'work-permit-request/:id/edit', element: <PermitRequestFormPage /> },
]
