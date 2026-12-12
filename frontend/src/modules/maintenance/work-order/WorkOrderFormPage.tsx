import { moduleDocumentPath } from "@/shared/constants/modules";
import { DocumentAudit } from "@/shared/ui/DocumentAudit";
import { AttachmentManager } from "@/modules/attachments";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useAuth } from "@/modules/auth";
import { toMessage } from "@/shared/api/errors";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { codeName } from "@/shared/lib/codeName";
import type { FormMode } from "@/shared/types/form";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { Input } from "@/shared/ui/Input";
import { Select } from "@/shared/ui/Select";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { Textarea } from "@/shared/ui/Textarea";
import {
  createWorkOrder,
  deleteWorkOrder,
  getWorkOrder,
  getWorkOrderOptions,
  updateWorkOrder,
  type WorkOrder,
  type WorkOrderOptions,
} from "./workOrder.api";
import {
  emptyForm,
  toForm,
  toPayload,
  type WorkOrderForm,
} from "./workOrderForm";
import { WorkOrderDetails } from "./WorkOrderDetails";
import { WorkOrderResultModal } from "./WorkOrderResultModal";
import { toWorkOrderDraft } from "./approvalDraft";

export function WorkOrderFormPage({ mode }: { mode: FormMode }) {
  const id = useParams().workOrderId;
  const [params] = useSearchParams();
  return (
    <Editor
      key={`${mode}:${id ?? ""}`}
      mode={mode}
      id={id}
      initialRef={mode === "create" ? (params.get("refId") ?? "") : ""}
    />
  );
}
function Editor({
  mode,
  id,
  initialRef,
}: {
  mode: FormMode;
  id?: string;
  initialRef: string;
}) {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [document, setDocument] = useState<WorkOrder | null>(null);
  const [form, setForm] = useState<WorkOrderForm>(emptyForm);
  const [options, setOptions] = useState<WorkOrderOptions>({
    sites: [],
    departments: [],
    equipment: [],
    types: [],
    requests: [],
    siteId: null,
    deptId: null,
  });
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(JSON.stringify(emptyForm));
  const confirmLeave = useUnsavedChanges(JSON.stringify(form) !== baseline);
  useEffect(() => {
    let active = true;
    Promise.all([
      getWorkOrderOptions(),
      mode !== "create" && id ? getWorkOrder(id) : Promise.resolve(null),
    ])
      .then(([choices, row]) => {
        if (!active) return;
        setOptions(choices);
        if (row) {
          setDocument(row);
          setForm(toForm(row));
          setBaseline(JSON.stringify(toForm(row)));
        } else
          setForm({
            ...emptyForm,
            refModule: initialRef ? "WRKREQ" : "",
            refId: initialRef,
          });
        setReady(true);
      })
      .catch((e) => active && setError(toMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [mode, id, initialRef]);
  const isNew = mode === "create" && !document;
  const owner = document?.createdBy === user?.userId;
  const required =
    mode === "create"
      ? "WRKORD:create"
      : mode === "edit"
        ? "WRKORD:update"
        : "WRKORD:read";
  if (!hasPermission(required)) return <Navigate to="/work-order" replace />;
  const readOnly = isNew
    ? !hasPermission("WRKORD:create")
    : !(owner && document?.status === "D" && hasPermission("WRKORD:update"));
  const blocked = loading || saving || attachmentBusy || !ready;
  const disabled = readOnly || blocked;
  const planDisabled = disabled || Boolean(document?.status === "C");
  const update = (key: Exclude<keyof WorkOrderForm, "items">, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const selectReference = (value: string) => {
    const request = options.requests.find((row) => row.workRequestId === value);
    setForm((current) => ({
      ...current,
      refModule: value ? "WRKREQ" : "",
      refId: value,
      ...(request
        ? {
            workOrderName: current.workOrderName || request.workRequestName,
            equipmentId: current.equipmentId,
          }
        : {}),
    }));
  };
  const reference = options.requests.find(
    (row) => row.workRequestId === form.refId,
  );
  const save = async (submit: boolean) => {
    if (disabled || !formRef.current?.reportValidity()) return;
    setSaving(true);
    setError(null);
    try {
      const saved = isNew
        ? await createWorkOrder(toPayload(form))
        : await updateWorkOrder(document!.workOrderId, toPayload(form));
      setDocument(saved);
      setForm(toForm(saved));
      setBaseline(JSON.stringify(toForm(saved)));
      if (submit)
        navigate("/approvals/new", {
          state: { prefill: toWorkOrderDraft(saved) },
        });
      else if (isNew)
        navigate(`/work-order/${encodeURIComponent(saved.workOrderId)}`, {
          replace: true,
        });
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (
      !document ||
      !owner ||
      document.status !== "D" ||
      !hasPermission("WRKORD:delete") ||
      blocked ||
      !window.confirm("이 초안 문서를 삭제하시겠습니까?")
    )
      return;
    setSaving(true);
    try {
      await deleteWorkOrder(document.workOrderId);
      navigate("/work-order");
    } catch (e) {
      setError(toMessage(e));
      setSaving(false);
    }
  };
  return (
    <form
      ref={formRef}
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void save(false);
      }}
      className="document-form space-y-4 rounded-lg border border-slate-200 bg-white p-4 md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          작업오더 {document?.workOrderId && <span className="text-sm font-medium text-slate-500">{document.workOrderId}</span>} {document && <StatusBadge status={document.status} />}
        </h1>
        <div className="page-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              if (confirmLeave()) navigate("/work-order");
            }}
          >
            목록
          </Button>
          {document?.status === "C" && (
            <Button
              type="button"
              variant="secondary"
              disabled={blocked}
              onClick={() => setResultOpen(true)}
            >
              실적 입력
            </Button>
          )}
          {document?.status === "D" && owner && (
            <Button
              type="button"
              variant="danger"
              disabled={blocked}
              onClick={() => void remove()}
            >
              삭제
            </Button>
          )}
          {!readOnly && (
            <>
              <Button variant="secondary" type="submit" disabled={blocked}>
                임시저장
              </Button>
              <Button
                type="button"
                disabled={blocked}
                onClick={() => void save(true)}
              >
                상신
              </Button>
            </>
          )}
        </div>
      </div>
      {loading && <p className="text-xs text-slate-500">불러오는 중…</p>}
      {error && (
        <div
          role="alert"
          className="border border-red-200 bg-red-50 p-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}
      <div className="grid grid-cols-12 gap-3">
        <Field label="작업명" required className="col-span-6">
          <Input
            value={form.workOrderName}
            required
            disabled={planDisabled}
            onChange={(e) => update("workOrderName", e.target.value)}
          />
        </Field>
        <Field label="대상 설비번호" required className="col-span-3">
          <Select
            value={form.equipmentId}
            required
            disabled={planDisabled}
            onChange={(e) => update("equipmentId", e.target.value)}
          >
            <option value="">선택</option>
            {options.equipment.map((e) => (
              <option key={e.value} value={e.value}>
                {codeName(e.value, e.label)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="사업장" className="col-span-3">
          <Input
            readOnly
            value={codeName(
              document?.siteId ?? options.siteId,
              options.sites.find((r) => r.value === (document?.siteId ?? options.siteId))?.label,
            )}
          />
        </Field>
      </div>
      <div className="grid grid-cols-12 gap-3">
        <Field label="부서" className="col-span-3">
          <Input
            disabled
            value={codeName(
              document?.deptId ?? options.deptId,
              options.departments.find((r) => r.value === (document?.deptId ?? options.deptId))?.label,
            )}
          />
        </Field>
        <Field label="담당자(planner)" className="col-span-3">
          <Input
            value={form.plannerId}
            disabled={planDisabled}
            onChange={(e) => update("plannerId", e.target.value)}
          />
        </Field>
        <Field label="작업일" required className="col-span-3">
          <Input
            type="date"
            required
            value={form.workDate}
            disabled={planDisabled}
            onChange={(e) => update("workDate", e.target.value)}
          />
        </Field>
        <Field label="작업유형" className="col-span-3">
          <Select
            value={form.typeCode}
            disabled={planDisabled}
            onChange={(e) => update("typeCode", e.target.value)}
          >
            <option value="">선택</option>
            {options.types.map((e) => (
              <option key={e.value} value={e.value}>
                {codeName(e.value, e.label)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-12 gap-3">
        <Field label="작업의뢰번호" className="col-span-3">
          <Input
            value={form.refId}
            disabled={planDisabled}
            placeholder="필요시 입력"
            onChange={(e) => selectReference(e.target.value.trim())}
          />
        </Field>
        <Field label="작업의뢰명" className="col-span-3"><Input readOnly value={reference?.workRequestName ?? ""} /></Field>
      </div>
      {form.refId && (
        <Link
          className="text-xs text-blue-700 underline"
          to={moduleDocumentPath("WRKREQ", form.refId) ?? "/work-order"}
        >
          참조 작업의뢰 조회
        </Link>
      )}
      <Field label="작업계획">
        <Textarea
          rows={4}
          value={form.content}
          disabled={planDisabled}
          onChange={(e) => update("content", e.target.value)}
        />
      </Field>
      <WorkOrderDetails
        form={form}
        setForm={setForm}
        readOnly={readOnly}
        disabled={disabled}
      />
      <div className="text-xs text-slate-600">
        계획 외부비용: {document?.cost ?? 0} / 계획 내부공수:{" "}
        {document?.labor ?? 0} M/H
      </div>
      <AttachmentManager
        attachmentId={form.attachmentId}
        refModule="WRKORD"
        refId={document?.workOrderId ?? null}
        disabled={disabled}
        onBusyChange={setAttachmentBusy}
        onError={setError}
        onAttachmentIdChange={(attachmentId) =>
          setForm((current) => ({ ...current, attachmentId }))
        }
      />
      {document && <DocumentAudit record={document} />}
      {resultOpen && document && (
        <WorkOrderResultModal
          workOrderId={document.workOrderId}
          canUpdate={hasPermission("WRKORD:update")}
          onClose={() => setResultOpen(false)}
        />
      )}
    </form>
  );
}
