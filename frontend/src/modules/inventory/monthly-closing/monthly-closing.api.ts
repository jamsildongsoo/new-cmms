import { http } from '@/shared/api/http'
export interface Period {
  yearMonth: string
  locked: boolean
  createdBy: string
  createdAt: string
  updatedBy: string | null
  updatedAt: string | null
}
export const monthlyClosingApi = {
  periods: async () => (await http.get<Period[]>('/monthly-closing')).data,
  periodAction: async (month: string, action: 'open' | 'unlock' | 'close') =>
    (await http.post(`/monthly-closing/${month}/${action}`))
      .data,
}
