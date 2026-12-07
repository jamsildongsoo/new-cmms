import { http } from '@/shared/api/http'
import type { ReportRow } from '../common/report.types'
export const stockApi = {
  options: async () => (await http.get<{
    sites: { value: string; label: string }[]
    warehouses: { siteId: string; value: string; label: string }[]
  }>('/stock-status/options')).data,
  balances: async (params: Record<string, string>) =>
    (
      await http.get<{ warehouses: ReportRow[]; sites: ReportRow[] }>(
        '/stock-status',
        { params },
      )
    ).data,
  ledger: async (params: Record<string, string>) =>
    (await http.get<{
      inventoryDocumentId: string
      postingDate: string
      siteId: string
      warehouseId: string
      type: string
      kind: string | null
      materialId: string
      quantityChange: string
      amountChange: string
      balanceQuantity: string
      balanceAmount: string
    }[]>('/stock-ledger', { params })).data,
  monthly: async (month: string) =>
    (await http.get<{ warehouses: Record<string, string>[]; nextMonth: string }>(
      '/stock-ledger/monthly', { params: { month } },
    )).data,
}
