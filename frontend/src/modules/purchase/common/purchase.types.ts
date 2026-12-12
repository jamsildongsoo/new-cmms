import type { AuditFields } from '@/shared/types/audit'
import type { DocumentStatus } from '@/shared/constants/document-status'
export interface PurchaseItemFields {
  itemId: string
  materialId: string
  materialName: string
  spec: string | null
  baseUnit: string
  quantity: string
}
export interface PurchaseDocumentFields extends AuditFields {
  companyId: string
  documentNo: string
  status: DocumentStatus
  siteId: string | null
  deptId: string | null
  requesterId: string
  typeCode: string | null
  content: string | null
  note: string | null
  attachmentId: string | null
}

export interface PurchaseRequestListFields {
  requestId: string
  documentNo: string
  purchaseRequestName: string
  requestDate: string | null
  requiredDate: string | null
  siteId: string | null
  deptId: string | null
  requesterId: string
  priorityCode: string | null
  purchaseOrderStatus: string
  status: DocumentStatus
}
export interface PurchaseOptionsFields {
  materials: {
    materialId: string
    materialName: string
    spec: string | null
    baseUnit: string
  }[]
  sites: { value: string; label: string }[]
  departments: { value: string; label: string }[]
  users: { value: string; label: string }[]
  types: { value: string; label: string }[]
}

// API 계약: backend/src/purchase/common/purchase-search.dto.ts 및 각 목록 응답과 함께 수정한다.
export type PurchaseRequestSearchType = 'id' | 'documentNo' | 'purchaseRequestName' | 'createdBy'
export type PurchaseOrderSearchType = 'id' | 'documentNo' | 'purchaseOrderName' | 'createdBy'
export interface PurchaseListQuery<TSearchType extends string> {
  page?: number
  searchVal?: string
  searchType?: TSearchType
}
export interface PurchasePage<T> {
  items: T[]
  total: number
  page: number
  limit: number
}
