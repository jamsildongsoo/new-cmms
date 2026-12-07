import type { RouteObject } from 'react-router-dom'
import { PurchaseRequestList } from './purchase-request/PurchaseRequestList'
import { PurchaseRequestForm } from './purchase-request/PurchaseRequestForm'
import { PurchaseOrderList } from './purchase-order/PurchaseOrderList'
import { PurchaseOrderForm } from './purchase-order/PurchaseOrderForm'
export const purchaseRoutes: RouteObject[] = [
  { path: 'purchase-request', element: <PurchaseRequestList /> },
  { path: 'purchase-request/new', element: <PurchaseRequestForm mode="create" /> },
  { path: 'purchase-request/:id/edit', element: <PurchaseRequestForm mode="edit" /> },
  { path: 'purchase-request/:id', element: <PurchaseRequestForm mode="view" /> },
  { path: 'purchase-order', element: <PurchaseOrderList /> },
  { path: 'purchase-order/new', element: <PurchaseOrderForm mode="create" /> },
  { path: 'purchase-order/:id/edit', element: <PurchaseOrderForm mode="edit" /> },
  { path: 'purchase-order/:id', element: <PurchaseOrderForm mode="view" /> },
]
