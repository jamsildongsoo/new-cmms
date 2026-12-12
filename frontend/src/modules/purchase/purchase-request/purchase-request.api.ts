import { http } from '@/shared/api/http'
import type {
  PurchaseItemFields,
  PurchaseDocumentFields,
  PurchaseRequestListFields,
  PurchaseOptionsFields,
} from '../common/purchase.types'
export type PurchaseRequestItem = PurchaseItemFields
export interface PurchaseRequestRecord extends PurchaseDocumentFields {
  purchaseRequestName: string
  requestId: string
  requestDate: string | null
  requiredDate: string | null
  priorityCode: string | null
  items: PurchaseRequestItem[]
}
export type PurchaseRequestOptions = Omit<PurchaseOptionsFields, 'types'>
export interface PurchaseRequestSave {
  documentNo?: string
  purchaseRequestName: string
  siteId?: string | null
  deptId?: string | null
  requesterId?: string
  priorityCode?: string | null
  content?: string | null
  note?: string | null
  attachmentId?: string | null
  requestDate?: string | null
  requiredDate?: string | null
  items: {
    itemId?: string
    materialId: string
    quantity: string
  }[]
}
export type PurchaseRequestListItem = PurchaseRequestListFields
import type { PurchaseListQuery, PurchasePage, PurchaseRequestSearchType } from '../common/purchase.types'
export const purchaseRequestBase = '/purchase-request'
export const purchaseRequestLabel = '구매요청서'
export const purchaseRequestApi = {
  list: async (params: PurchaseListQuery<PurchaseRequestSearchType>) =>
    (
      await http.get<PurchasePage<PurchaseRequestListItem>>(
        purchaseRequestBase,
        { params: { ...params, searchType: params.searchVal?.trim() ? params.searchType : undefined, searchVal: params.searchVal?.trim() || undefined } },
      )
    ).data,
  get: async (id: string) =>
    (
      await http.get<PurchaseRequestRecord>(
        `${purchaseRequestBase}/${encodeURIComponent(id)}`,
      )
    ).data,
  options: async () =>
    (await http.get<PurchaseRequestOptions>(`${purchaseRequestBase}/options`))
      .data,
  save: async (id: string, body: PurchaseRequestSave, create: boolean) =>
    (
      await http.request<PurchaseRequestRecord>({
        url: create
          ? purchaseRequestBase
          : `${purchaseRequestBase}/${encodeURIComponent(id)}`,
        method: create ? 'POST' : 'PATCH',

        data: body,
      })
    ).data,
  remove: async (id: string) =>
    http.delete(`${purchaseRequestBase}/${encodeURIComponent(id)}`),
}
