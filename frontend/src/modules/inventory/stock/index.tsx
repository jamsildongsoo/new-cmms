import type { RouteObject } from 'react-router-dom'
import { StockReport } from './StockReport'
import { StockHistoryReport } from './StockHistoryReport'
import { MonthlyLedgerReport } from './MonthlyLedgerReport'
export const stockRoutes: RouteObject[] = [
  { path: 'stock-status', element: <StockReport /> },
  { path: 'stock-history', element: <StockHistoryReport /> },
  { path: 'stock-ledger', element: <MonthlyLedgerReport /> },
]
