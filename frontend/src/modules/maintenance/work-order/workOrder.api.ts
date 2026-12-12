import { http } from "@/shared/api/http";
import type { AuditFields } from "@/shared/types/audit";
import type { DocumentStatus } from "@/shared/constants/document-status";
export interface WorkOrderItem {
  itemId?: string;
  sequence?: number;
  item: string;
  workMethod: string;
  cost: number;
  labor: number;
}
export interface WorkOrderPayload {
  attachmentId: string | null;
  documentNo: string;
  workOrderName: string;
  plannerId: string | null;
  refModule: string | null;
  refId: string | null;
  equipmentId: string;
  workDate: string;
  typeCode: string | null;
  content: string | null;
  note: string | null;
  items: Omit<WorkOrderItem, "sequence">[];
}
export interface WorkOrder extends AuditFields, WorkOrderPayload {
  companyId: string;
  workOrderId: string;
  siteId: string | null;
  deptId: string | null;
  status: DocumentStatus;
  cost: number;
  labor: number;
  deleteYn: string;
  items: WorkOrderItem[];
}
export interface WorkOrderOptions {
  sites: { value: string; label: string }[];
  departments: { value: string; label: string }[];
  equipment: { value: string; label: string }[];
  types: { value: string; label: string }[];
  siteId: string | null;
  deptId: string | null;
  requests: {
    workRequestId: string;
    documentNo: string;
    workRequestName: string;
    status: DocumentStatus;
  }[];
}
export interface WorkOrderSearch {
  page?: number;
  searchVal?: string;
  searchType?: "id" | "documentNo" | "workOrderName" | "equipmentId" | "createdBy";
}
export type WorkOrderListItem = Pick<
  WorkOrder,
  | "workOrderId"
  | "documentNo"
  | "workOrderName"
  | "equipmentId"
  | "typeCode"
  | "deptId"
  | "plannerId"
  | "status"
> & { resultCloseYn: boolean | null };
export interface WorkOrderPage {
  items: WorkOrderListItem[];
  total: number;
  page: number;
  limit: number;
}
export async function getWorkOrders(params: WorkOrderSearch = {}) {
  return (await http.get<WorkOrderPage>("/work-order", { params })).data;
}
export async function getWorkOrder(id: string) {
  return (await http.get<WorkOrder>(`/work-order/${encodeURIComponent(id)}`))
    .data;
}
export async function getWorkOrderOptions() {
  return (await http.get<WorkOrderOptions>("/work-order/options")).data;
}
export async function createWorkOrder(payload: WorkOrderPayload) {
  return (await http.post<WorkOrder>("/work-order", payload)).data;
}
export async function updateWorkOrder(id: string, payload: WorkOrderPayload) {
  return (
    await http.patch<WorkOrder>(
      `/work-order/${encodeURIComponent(id)}`,
      payload,
    )
  ).data;
}
export async function deleteWorkOrder(id: string) {
  return (await http.delete<WorkOrder>(`/work-order/${encodeURIComponent(id)}`))
    .data;
}
export interface WorkOrderResult {
  companyId: string;
  workOrderId: string;
  content: string | null;
  attachmentId: string | null;
  cost: number;
  labor: number;
  closeYn: boolean;
}
export interface WorkOrderResultPayload {
  content?: string | null;
  attachmentId?: string | null;
  cost?: number;
  labor?: number;
  closeYn?: boolean;
}
export async function getWorkOrderResult(id: string) {
  return (
    await http.get<WorkOrderResult | null>(
      `/work-order/${encodeURIComponent(id)}/result`,
    )
  ).data;
}
export async function saveWorkOrderResult(
  id: string,
  payload: WorkOrderResultPayload,
) {
  return (
    await http.put<WorkOrderResult>(
      `/work-order/${encodeURIComponent(id)}/result`,
      payload,
    )
  ).data;
}
