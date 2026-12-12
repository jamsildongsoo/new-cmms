import { dateInput, dateValue } from "@/shared/lib/format";
import type { WorkOrder, WorkOrderPayload } from "./workOrder.api";
export interface WorkOrderForm {
  attachmentId: string | null;
  plannerId: string;
  refModule: string;
  refId: string;
  documentNo: string;
  workOrderName: string;
  equipmentId: string;
  workDate: string;
  typeCode: string;
  content: string;
  note: string;
  items: {
    itemId?: string;
    item: string;
    workMethod: string;
    cost: number;
    labor: number;
  }[];
}
export const emptyForm: WorkOrderForm = {
  attachmentId: null,
  plannerId: "",
  refModule: "",
  refId: "",
  documentNo: "",
  workOrderName: "",
  equipmentId: "",
  workDate: "",
  typeCode: "",
  content: "",
  note: "",
  items: [],
};
export function toForm(row: WorkOrder): WorkOrderForm {
  return {
    attachmentId: row.attachmentId ?? null,
    plannerId: row.plannerId ?? "",
    refModule: row.refModule ?? "",
    refId: row.refId ?? "",
    documentNo: row.documentNo,
    workOrderName: row.workOrderName,
    equipmentId: row.equipmentId,
    workDate: dateInput(row.workDate),
    typeCode: row.typeCode ?? "",
    content: row.content ?? "",
    note: row.note ?? "",
    items: row.items ?? [],
  };
}
export function toPayload(form: WorkOrderForm): WorkOrderPayload {
  return {
    ...form,
    refModule: form.refModule || null,
    refId: form.refId || null,
    workDate: dateValue(form.workDate),
    typeCode: form.typeCode || null,
    content: form.content || null,
    note: form.note || null,
  };
}
