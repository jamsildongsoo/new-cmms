import type { RouteObject } from 'react-router-dom'
import { WorkRequestFormPage } from './WorkOrderRequestFormPage'
import { WorkRequestListPage } from './WorkOrderRequestListPage'
export { getWorkRequest } from './workOrderRequest.api'
export type { WorkRequest } from './workOrderRequest.api'
export const workRequestRoutes: RouteObject[] = [
  { path: 'work-order-request', element: <WorkRequestListPage /> },
  { path: 'work-order-request/new', element: <WorkRequestFormPage mode="create" /> },
  {
    path: 'work-order-request/:workRequestId',
    element: <WorkRequestFormPage mode="view" />,
  },
  {
    path: 'work-order-request/:workRequestId/edit',
    element: <WorkRequestFormPage mode="edit" />,
  },
]
