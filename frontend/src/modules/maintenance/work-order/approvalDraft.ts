import { dateInput } from "@/shared/lib/format";
import { buildFieldTable, type ApprovalDraft } from "@/modules/approvals";
import type { WorkOrder } from "./workOrder.api";
const paragraph = (value: string) => ({
  type: "paragraph",
  content: value ? [{ type: "text", text: value }] : [],
});
export function toWorkOrderDraft(document: WorkOrder): ApprovalDraft {
  const rows = document.items.map((item) => [
    item.item,
    item.workMethod,
    item.cost.toLocaleString(),
    item.labor.toLocaleString(),
  ]);
  const content: unknown[] = [
    buildFieldTable([
      ["문서번호", document.workOrderId],
      ["관리번호", document.documentNo],
      ["작업명", document.workOrderName],
      ["대상 설비", document.equipmentId],
      ["작업일", dateInput(document.workDate)],
      ["참조 작업의뢰", document.refId ?? ""],
      ["작업유형", document.typeCode ?? ""],
      ["사업장", document.siteId ?? ""],
      ["부서", document.deptId ?? ""],
    ]),
    paragraph("작업계획"),
    ...(document.content ?? "").split("\n").map(paragraph),
    paragraph("작업항목"),
  ];
  if (rows.length)
    content.push({
      type: "table",
      content: [["항목", "작업방법", "외부비용", "내부공수(M/H)"], ...rows].map(
        (row, index) => ({
          type: "tableRow",
          content: row.map((value) => ({
            type: index === 0 ? "tableHeader" : "tableCell",
            content: [paragraph(value)],
          })),
        }),
      ),
    });
  else content.push(paragraph("등록된 작업항목이 없습니다."));
  return {
    attachmentId: document.attachmentId,
    refModule: "WRKORD",
    refId: document.workOrderId,
    approvalName: `[작업오더] ${document.workOrderName}`,
    contentJson: { type: "doc", content },
  };
}
