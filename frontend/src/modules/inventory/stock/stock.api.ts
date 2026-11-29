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
}
